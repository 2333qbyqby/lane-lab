import {useEffect,useMemo,useState} from 'react';
import {CHAMPIONS,getChampion} from '../data/champions';
import {RULES} from '../data/rules';
import {deserializeScenario} from '../data/scenario';
import {getFrame,simulate} from '../engine/sim';
import type {Command,Point,Scenario,Unit} from '../engine/types';
import {MapCanvas} from './MapCanvas';
import {exportJson,useStudio} from './store';
import {fmt,Heading,KINDS,LANES,Notice,Numeric,POLICIES,Select,Tag} from './shared';

export const initialOptions:Record<Scenario['initial'],string>={even:'标准对线', 'blue-extra':'蓝方多一个近战兵','blue-low':'蓝方第一波低血量',tower:'塔下兵线'};
const modeOptions:Record<Scenario['mode'],string>={setup:'已交汇的实验起点',clock:'从对局时钟 0:00 出兵'};
const commandName:Record<Command['type'],string>={attack:'普通攻击',move:'移动',cast:'施放技能',stop:'停止',damage:'指定伤害',policy:'切换操作策略','set-hp':'改写当前生命值'};
export function unitName(u:Unit){return `${u.team==='blue'?'蓝':'红'}方 ${KINDS[u.kind]} · ${u.id}`;}
export function ChampionSelect({value,onChange}:{value:string;onChange:(id:string)=>void}){
 const options=CHAMPIONS.filter(c=>c.skills.length>0);
 return <label>实验英雄<select value={value} onChange={e=>onChange(e.currentTarget.value)}>{options.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>;
}
export function ScenarioFields({scenario,onChange,showName=true}:{scenario:Scenario;onChange:(s:Scenario)=>void;showName?:boolean}){
 const edit=(value:Partial<Scenario>)=>onChange({...scenario,...value});
 const [draftName,setDraftName]=useState(scenario.name);
 useEffect(()=>setDraftName(scenario.name),[scenario.name]);
 const minimumDuration=Math.max(1,...scenario.commands.map(c=>c.time));
 return <div className="stack">
   {showName&&<label>实验名称<input value={draftName} maxLength={120} onChange={e=>setDraftName(e.currentTarget.value)} onBlur={()=>{const name=draftName.trim();if(name&&name!==scenario.name)edit({name});else setDraftName(scenario.name);}}/></label>}
   <label>研究规则<select value={scenario.rulesId} onChange={e=>edit({rulesId:e.currentTarget.value})}>{RULES.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
   <Select label="路线" value={scenario.lane} options={LANES} onChange={lane=>edit({lane})}/>
   <Select label="初始兵线" value={scenario.initial} options={initialOptions} onChange={initial=>edit({initial})}/>
   <Select label="初始模式" value={scenario.mode} options={modeOptions} onChange={mode=>edit({mode})}/>
   <ChampionSelect value={scenario.championId} onChange={championId=>edit({championId})}/>
   <Select label="英雄清线策略" value={scenario.policy} options={POLICIES} onChange={policy=>edit({policy})}/>
   <Numeric label="随机种子" value={scenario.seed} max={2147483647} onChange={seed=>edit({seed:Math.min(2147483647,Math.max(0,Math.trunc(seed)))})}/>
   <Numeric label="推演时长（秒）" value={scenario.duration} min={minimumDuration} max={300} onChange={duration=>edit({duration:Math.max(minimumDuration,Math.min(300,duration))})}/>
 </div>;
}
const commandText=(c:Command):string=>{
 switch(c.type){
  case 'attack':return c.targetId;
  case 'cast':return [c.skillId,c.targetId,c.point?`(${fmt(c.point.x,0)}, ${fmt(c.point.y,0)})`:null].filter(Boolean).join(' · ');
  case 'move':return `(${fmt(c.point.x,0)}, ${fmt(c.point.y,0)})`;
  case 'damage':return `${c.targetId} −${c.amount}`;
  case 'set-hp':return `${c.targetId} = ${c.hp}`;
  case 'policy':return POLICIES[c.policy];
  case 'stop':return '';
 }
};
export function WaveLab({scenario,onScenario}:{scenario:Scenario;onScenario:(s:Scenario)=>void}){
 const [time,setTime]=useState(0);
 const [playing,setPlaying]=useState(false);
 const [selected,setSelected]=useState<string>();
 const [message,setMessage]=useState('');
 const [view,setView]=useState<'global'|'lane'>('global');
 const [point,setPoint]=useState<Point>({x:500,y:500});
 const [hp,setHp]=useState(250);
 const [skill,setSkill]=useState('');
 const [speed,setSpeed]=useState('1');
 const [editing,setEditing]=useState<number|null>(null);
 const [editTime,setEditTime]=useState(0);
 const [loadKey,setLoadKey]=useState('');
 const saved=useStudio(x=>x.saved),save=useStudio(x=>x.record);
 const result=useMemo(()=>simulate(scenario),[scenario]);
 const clamped=Math.min(scenario.duration,time),frame=getFrame(result,clamped);
 const current=frame.units.find(u=>u.id===selected);
 const champion=getChampion(scenario.championId);
 const selectedSkill=champion?.skills.find(s=>s.id===skill)??champion?.skills[0];
 useEffect(()=>{
    if(!playing)return;
    let last=performance.now();
    let raf=0;
    const tick=(now:number)=>{
      const delta=Math.min(.15,(now-last)/1000)*Number(speed);
      last=now;
      setTime(t=>Math.min(scenario.duration,t+delta));
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(raf);
 },[playing,speed,scenario.duration]);
 useEffect(()=>{if(clamped>=scenario.duration&&playing)setPlaying(false);},[clamped,scenario.duration,playing]);
 const update=(s:Scenario)=>{setPlaying(false);setTime(0);setSelected(undefined);setEditing(null);setMessage('');onScenario(s);};
 const record=(c:Command)=>{if(scenario.commands.length>=250){setMessage('每个实验最多安排 250 条操作。');return;}onScenario({...scenario,commands:[...scenario.commands,c]});setMessage(`${fmt(c.time)} 秒：已加入${commandName[c.type]}操作。`);};
 const commandTime=Math.min(scenario.duration,Math.round(clamped*20)/20);
 const focus=view==='lane'?({top:{x:210,y:210},mid:{x:500,y:500},bot:{x:790,y:790}}[scenario.lane]):undefined;
 const recent=result.events.filter(e=>e.time<=clamped+1e-6).slice(-32).reverse();
 return <>
   <Heading index="01 / Simulation workbench" title="Wave Lab" subtitle="逐单位计算出兵、移动、攻击和死亡。修改条件后重放同一条操作时间轴，地图由模拟快照驱动。"/>
   <Notice>研究包使用原创地图与近似规则；不是任何补丁的精确复刻。竞技结论需要真实客户端对照。</Notice>
   <div className="workbench spaced">
    <section className="panel" aria-label="场景参数"><h2>场景参数</h2><ScenarioFields scenario={scenario} onChange={update}/>
      <div className="row"><button type="button" onClick={()=>{save(scenario);setMessage('场景已保存到当前浏览器。');}}>保存场景</button><button type="button" onClick={()=>exportJson('lane-lab-scenario.json',scenario)}>导出 JSON</button></div>
      <label>恢复本地场景<select value={loadKey} onChange={e=>setLoadKey(e.target.value)}><option value="">请选择</option>{saved.map(e=><option key={e.key} value={e.key}>{e.scenario.name}</option>)}</select></label>
      <label>导入场景 JSON<input type="file" accept="application/json,.json" onChange={async e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
        try{if(file.size>500000)throw new Error('场景文件超过 500 KB。');update(deserializeScenario(await file.text()));setMessage('场景已导入。');}catch(err){setMessage(`导入失败：${err instanceof Error?err.message:String(err)}`);}
      }}/></label><button type="button" disabled={!loadKey} onClick={()=>{const item=saved.find(x=>x.key===loadKey);if(item){update(item.scenario);setMessage('已恢复所选场景。');}}}>加载场景</button>
    </section>
    <section className="panel" aria-label="兵线地图"><div className="row spread"><h2>兵线地图</h2><Tag status="APPROXIMATE"/></div>
      <div className="row"><button type="button" aria-pressed={view==='global'} onClick={()=>setView('global')}>全局</button><button type="button" aria-pressed={view==='lane'} onClick={()=>setView('lane')}>单路线</button><span className="mono muted">签名 {result.signature}</span></div>
      <MapCanvas frame={frame} selected={selected} onEntity={setSelected} onPoint={setPoint} markers={[{pos:point,color:'#ffe2a2'}]} focus={focus}/>
      <div className="row map-legend"><span className="blue">● 蓝方</span><span className="red">● 红方</span><span>● 弹道 / 目标点</span><span>拖动平移；点击选择单位或落点</span></div>
      <div className="row spread"><span>蓝方 <strong className="blue">{frame.blueCount} 兵 / {fmt(frame.blueHp,0)} HP</strong></span><span>红方 <strong className="red">{frame.redCount} 兵 / {fmt(frame.redHp,0)} HP</strong></span></div>
    </section>
    <section className="panel inspector" aria-label="单位检查器"><h2>单位检查器</h2>
      <label>当前单位<select value={current?.id??''} onChange={e=>setSelected(e.target.value||undefined)}><option value="">选择地图上的单位</option>{frame.units.map(u=><option key={u.id} value={u.id}>{unitName(u)}</option>)}</select></label>
      {current?<div className="stack">
        <div className="mono">{current.id}</div><p>生命 {fmt(current.hp,0)} / {fmt(current.maxHp,0)}　状态 {current.state}</p>
        <p className="muted">攻击 {fmt(current.stats.damage)} · 距离 {fmt(current.stats.range)} · 冷却 {fmt(current.cooldown,2)}s</p>
        <p className="muted">目标 {current.targetId??'—'} · 坐标 {fmt(current.pos.x,0)}, {fmt(current.pos.y,0)}</p>
        {current.mana!=null&&<p>资源 {fmt(current.mana,0)} / {fmt(current.maxMana,0)}</p>}
        {current.skills&&<p className="muted">技能冷却：{Object.entries(current.skills).map(([k,v])=>`${k} ${fmt(v,1)}s`).join(' · ')}</p>}
        <Numeric label="新生命值" value={hp} max={current.maxHp} onChange={setHp}/>
        <button onClick={()=>record({time:commandTime,type:'set-hp',targetId:current.id,hp:Math.max(0,Math.min(current.maxHp,hp))})}>在游标时刻改写生命</button>
        <button disabled={current.team!=='red'} onClick={()=>record({time:commandTime,type:'attack',targetId:current.id})}>在游标时刻普攻</button>
      </div>:<p className="muted">点击地图单位或使用上方选择框检查其属性。</p>}
      <h3>在游标时刻安排行动</h3>
      <div className="grid2"><Numeric label="目标 X" value={Math.round(point.x)} max={1000} onChange={x=>setPoint(p=>({...p,x:Math.max(0,Math.min(1000,x))}))}/><Numeric label="目标 Y" value={Math.round(point.y)} max={1000} onChange={y=>setPoint(p=>({...p,y:Math.max(0,Math.min(1000,y))}))}/></div>
      <div className="row"><button onClick={()=>record({time:commandTime,type:'move',point})}>移动至目标</button><button onClick={()=>record({time:commandTime,type:'stop'})}>停止攻击 / 移动</button></div>
      <label>技能<select value={selectedSkill?.id??''} onChange={e=>setSkill(e.target.value)}>{champion?.skills.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <button disabled={!selectedSkill||(selectedSkill.shape==='target'&&current?.team!=='red')} onClick={()=>{if(selectedSkill)record({time:commandTime,type:'cast',skillId:selectedSkill.id,point,...(current?{targetId:current.id}:{})});}}>加入施法</button>
    </section>
   </div>
   <div className="status spaced" role="status">{message}</div>
   <section className="panel timeline" aria-label="推演时间轴">
      <div className="row spread"><h2>推演时间轴</h2><div className="row"><button className="primary" onClick={()=>{if(clamped>=scenario.duration)setTime(0);setPlaying(p=>!p);}}>{playing?'暂停推演':'播放推演'}</button><button onClick={()=>{setPlaying(false);setTime(0);}}>回到起点</button><button onClick={()=>{setPlaying(false);setTime(t=>Math.min(scenario.duration,t+.25));}}>步进 0.25 秒</button></div></div>
      <label>回放时间 <span className="mono">{fmt(clamped,2)} / {fmt(scenario.duration,0)} s</span><input aria-label="回放时间" type="range" min={0} max={scenario.duration} step={.05} value={clamped} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/></label>
      <div className="row spread"><label>播放倍率<select value={speed} onChange={e=>setSpeed(e.target.value)}><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label><span className="muted mono">固定步长计算 · 显示帧率不影响结果</span></div>
      <div className="grid2">
       <div><h3>计划操作（{scenario.commands.length}）</h3>{scenario.commands.length?<div className="log"><ul>{scenario.commands.map((c,i)=><li key={i}>
          {editing===i?<><Numeric label="计划秒数" value={editTime} max={scenario.duration} step={.05} onChange={setEditTime}/><button onClick={()=>{onScenario({...scenario,commands:scenario.commands.map((v,n)=>n===i?{...v,time:Math.min(scenario.duration,Math.max(0,editTime))}:v)});setEditing(null);}}>确认时间</button></>:<><strong className="mono">{fmt(c.time,2)}s</strong><span>{commandName[c.type]} {commandText(c)}</span><button aria-label={`修改操作 ${i+1} 的时间`} onClick={()=>{setEditing(i);setEditTime(c.time);}}>改时间</button></>}
          <button aria-label={`删除操作 ${i+1}`} onClick={()=>{onScenario({...scenario,commands:scenario.commands.filter((_,n)=>n!==i)});setEditing(null);}}>删除</button>
        </li>)}</ul></div>:<p className="muted">还未安排操作。选择单位或坐标后，在游标时刻添加。</p>}</div>
       <div><h3>引擎事件（最近 32 条）</h3>{recent.length?<div className="log"><ul>{recent.map((e,i)=><li key={i}><span className="mono good">{fmt(e.time,2)}s</span><span>{e.text}</span></li>)}</ul></div>:<p className="muted">此时尚未发生事件。</p>}</div>
      </div>
   </section>
 </>;
}
