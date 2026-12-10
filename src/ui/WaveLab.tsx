import {useEffect,useMemo,useState} from 'react';
import {distance,isWalkable} from '../engine/map';
import {CHAMPIONS,getChampion} from '../data/champions';
import {RULES} from '../data/rules';
import {deserializeScenario} from '../data/scenario';
import {getFrame,makeScenario,simulate} from '../engine/sim';
import type {Command,Point,Scenario,Unit} from '../engine/types';
import {MapCanvas,type MapHit} from './MapCanvas';
import {Action,Icon} from './Icon';
import {exportJson,useStudio} from './store';
import {fmt,KINDS,LANES,Numeric,POLICIES,Select} from './shared';

export const initialOptions:Record<Scenario['initial'],string>={even:'标准对线', 'blue-extra':'蓝方多一个近战兵','blue-low':'蓝方第一波低血量',tower:'塔下兵线'};
const modeOptions:Record<Scenario['mode'],string>={setup:'已交汇的实验起点',clock:'从对局时钟 0:00 出兵'};
const commandName:Record<Command['type'],string>={attack:'普通攻击',move:'移动',cast:'施放技能',stop:'停止',damage:'指定伤害',policy:'切换操作策略','set-hp':'改写当前生命值'};
export function unitName(u:Unit){return `${u.team==='blue'?'蓝':'红'}方 ${KINDS[u.kind]} · ${u.id}`;}
export function ChampionSelect({value,onChange}:{value:string;onChange:(id:string)=>void}){
 const options=CHAMPIONS.filter(c=>c.skills.length>0);
 return <label>实验英雄<select value={value} onChange={e=>onChange(e.currentTarget.value)}>{options.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>;
}
export function ScenarioFields({scenario,onChange,showName=true,advancedOnly=false}:{scenario:Scenario;onChange:(s:Scenario)=>void;showName?:boolean;advancedOnly?:boolean}){
 const edit=(value:Partial<Scenario>)=>onChange({...scenario,...value});
 const [draftName,setDraftName]=useState(scenario.name);
 useEffect(()=>setDraftName(scenario.name),[scenario.name]);
 const minimumDuration=Math.max(1,...scenario.commands.map(c=>c.time));
 return <div className="stack">
   {showName&&<label>实验名称<input value={draftName} maxLength={120} onChange={e=>setDraftName(e.currentTarget.value)} onBlur={()=>{const name=draftName.trim();if(name&&name!==scenario.name)edit({name});else setDraftName(scenario.name);}}/></label>}
   <label>研究规则<select value={scenario.rulesId} onChange={e=>edit({rulesId:e.currentTarget.value})}>{RULES.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
   <Select label="路线" value={scenario.lane} options={LANES} onChange={lane=>edit({lane})}/>
   {!advancedOnly&&<Select label="初始兵线" value={scenario.initial} options={initialOptions} onChange={initial=>edit({initial})}/>}
   <Select label="初始模式" value={scenario.mode} options={modeOptions} onChange={mode=>edit({mode})}/>
   <ChampionSelect value={scenario.championId} onChange={championId=>edit({championId})}/>
   {!advancedOnly&&<Select label="英雄清线策略" value={scenario.policy} options={POLICIES} onChange={policy=>edit({policy})}/>}
   <Numeric label="随机种子" value={scenario.seed} max={2147483647} onChange={seed=>edit({seed:Math.min(2147483647,Math.max(0,Math.trunc(seed)))})}/>
   <Numeric label="推演时长（秒）" value={scenario.duration} min={minimumDuration} max={300} onChange={duration=>edit({duration:Math.max(minimumDuration,Math.min(300,duration))})}/>
 </div>;
}
const commandText=(c:Command):string=>{
 switch(c.type){
  case 'attack':return c.targetId;
  case 'cast':return [c.skillId,c.targetId].filter(Boolean).join(' · ');
  case 'move':return '';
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
 const [point,setPoint]=useState<Point>();
 const [tool,setTool]=useState<'inspect'|'move'|'attack'|'cast'>('inspect');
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
 const update=(s:Scenario)=>{setPlaying(false);setTime(0);setSelected(undefined);setEditing(null);setPoint(undefined);setTool('inspect');setMessage('');onScenario(s);};
 const record=(c:Command)=>{if(scenario.commands.length>=250){setMessage('每个实验最多安排 250 条操作。');return;}onScenario({...scenario,commands:[...scenario.commands,c]});setMessage(`${fmt(c.time)} 秒：已加入${commandName[c.type]}操作。`);};
 const commandTime=Math.min(scenario.duration,Math.round(clamped*20)/20);
 const player=frame.units.find(u=>u.id==='blue-champion');
 const scope=tool==='cast'&&selectedSkill?.shape!=='self'?selectedSkill?.range:undefined;
 function chooseTool(next:typeof tool){setPlaying(false);setMessage('');setTool(current=>current===next?'inspect':next);}
 function interact({point:hit,unitId}:MapHit){
   const unit=frame.units.find(u=>u.id===unitId);
   if(tool==='inspect'){setSelected(unit?.id);return;}
   if(!player){setMessage('英雄已阵亡');return;}
   setPlaying(false);
   if(tool==='move'){
      if(!isWalkable(hit)){setMessage('此处不可通行');return;}
      setPoint(hit);record({time:commandTime,type:'move',point:hit});
   }else if(tool==='attack'){
      if(unit?.team!=='red'){setMessage('请选择敌方单位');return;}
      setPoint(unit.pos);setSelected(unit.id);record({time:commandTime,type:'attack',targetId:unit.id});
   }else if(selectedSkill){
      const target=selectedSkill.shape==='target';
      if(target&&unit?.team!=='red'){setMessage('请选择敌方单位');return;}
      const aim=selectedSkill.shape==='self'?player.pos:target&&unit?unit.pos:hit;
      if(selectedSkill.shape!=='self'&&distance(player.pos,aim)>selectedSkill.range+0.5){setMessage('超出施法距离');return;}
      setPoint(aim);if(target&&unit)setSelected(unit.id);
      record({time:commandTime,type:'cast',skillId:selectedSkill.id,point:aim,...(target&&unit?{targetId:unit.id}:{})});
   }
 }
 const focus=view==='lane'?({top:{x:210,y:210},mid:{x:500,y:500},bot:{x:790,y:790}}[scenario.lane]):undefined;
 const recent=result.events.filter(e=>e.time<=clamped+1e-6).slice(-32).reverse();
 const turningPoint=recent.find(e=>['death','tower-entry','cast','damage'].includes(e.type))??recent[0];
 return <div className="wave-view">
   <header className="work-title">
     <h1>Wave Lab</h1>
     <span className="compact-notice" title="原创示意坐标；研究规则未做客户端实测校准"><Icon name="info" size={16}/> 模型近似</span>
   </header>
   <div className="workbench wave-workbench">
    <section className="panel wave-map" aria-label="兵线地图">
      <div className="map-bar">
       <div className="row"><h2>兵线地图</h2><span className="map-lane">{LANES[scenario.lane]} · {initialOptions[scenario.initial]}</span></div>
       <div className="row"><Action icon="map" label="全局" aria-pressed={view==='global'} onClick={()=>setView('global')}/><Action icon="crosshair" label="单路线" aria-pressed={view==='lane'} onClick={()=>setView('lane')}/></div>
      </div>
      <div className="replay" aria-label="推演时间轴" role="region">
       <div className="row replay-buttons">
         <Action icon={playing?'pause':'play'} label={playing?'暂停推演':'播放推演'} className="primary" onClick={()=>{if(clamped>=scenario.duration)setTime(0);setPlaying(p=>!p);}}>{playing?'暂停':'播放推演'}</Action>
         <Action icon="step" label="步进 0.25 秒" onClick={()=>{setPlaying(false);setTime(t=>Math.min(scenario.duration,t+.25));}}/>
         <Action icon="reset" label="回到起点" onClick={()=>{setPlaying(false);setTime(0);}}/>
       </div>
       <div className="slider-wrap"><input aria-label="回放时间" type="range" min={0} max={scenario.duration} step={.05} value={clamped} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/></div>
       <div className="row replay-readout"><output className="mono time-label" aria-label="当前回放时刻">{fmt(clamped,2)} <small>/ {fmt(scenario.duration,0)} s</small></output><select aria-label="播放倍率" title="播放倍率" value={speed} onChange={e=>setSpeed(e.target.value)}><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></div>
      </div>
      <div className="map-tool-row row" role="group" aria-label="地图工具">
       <Action icon="target" label="查看单位" aria-pressed={tool==='inspect'} onClick={()=>chooseTool('inspect')}/>
       <Action icon="move" label="移动至目标" aria-pressed={tool==='move'} onClick={()=>chooseTool('move')}/>
       <Action icon="attack" label="在地图上普攻" aria-pressed={tool==='attack'} onClick={()=>chooseTool('attack')}/>
       <Action icon="bolt" label="加入施法" aria-pressed={tool==='cast'} disabled={!selectedSkill} onClick={()=>chooseTool('cast')}/>
       <Action icon="stop" label="停止攻击 / 移动" onClick={()=>{setPlaying(false);record({time:commandTime,type:'stop'});}}/>
       {tool!=='inspect'&&<span className="map-tool-guidance">{tool==='move'?'点地面':tool==='attack'||selectedSkill?.shape==='target'?'点敌方单位':'点地图施法'}</span>}
      </div>
      <div data-map-mode={tool}><MapCanvas frame={frame} selected={selected} onMapClick={interact} markers={[
        ...(point?[{pos:point,color:'#ffe2a2'}]:[]),
        ...(scope&&player?[{pos:player.pos,color:'#a8e8fd',radius:scope}]:[]),
      ]} focus={focus}/></div>
      <div className="teams">
        <div className="team-entry blue"><span className="team-symbol circle" aria-hidden="true"/><strong>蓝方</strong><span>{frame.blueCount} 兵</span><small>{fmt(frame.blueHp,0)} HP</small></div>
        <div className="team-entry red"><span className="team-symbol diamond" aria-hidden="true"/><strong>红方</strong><span>{frame.redCount} 兵</span><small>{fmt(frame.redHp,0)} HP</small></div>
      </div>
      {turningPoint&&<p className="recent-event"><Icon name="clock" size={15}/><span className="mono">{fmt(turningPoint.time,2)}s</span><span>{turningPoint.text}</span></p>}
    </section>
    <section className="panel scene-panel" aria-label="场景参数"><div className="row spread"><h2>场景</h2><Action icon="reset" label="恢复默认场景" onClick={()=>{update(makeScenario());setMessage('已恢复默认场景。');}}/></div>
      <Select label="初始兵线" value={scenario.initial} options={initialOptions} onChange={initial=>update({...scenario,initial})}/>
      <Select label="英雄清线策略" value={scenario.policy} options={POLICIES} onChange={policy=>update({...scenario,policy})}/>
      <details className="quiet-details"><summary><Icon name="settings" size={17}/> 更多场景参数</summary><ScenarioFields scenario={scenario} onChange={update} advancedOnly/></details>
      <div className="row scene-file-actions"><Action icon="save" label="保存场景" onClick={()=>{save(scenario);setMessage('场景已保存到当前浏览器。');}}/><Action icon="download" label="导出 JSON" onClick={()=>exportJson('lane-lab-scenario.json',scenario)}/></div>
      {saved.length>0&&<div className="row restore-row"><label>恢复本地场景<select value={loadKey} onChange={e=>setLoadKey(e.target.value)}><option value="">请选择</option>{saved.map(e=><option key={e.key} value={e.key}>{e.scenario.name}</option>)}</select></label><Action icon="folder" label="加载场景" disabled={!loadKey} onClick={()=>{const item=saved.find(x=>x.key===loadKey);if(item){update(item.scenario);setMessage('已恢复所选场景。');}}}/></div>}
      <details className="quiet-details"><summary><Icon name="folder" size={17}/> 导入备份</summary><label>导入场景 JSON<input type="file" accept="application/json,.json" onChange={async e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
        try{if(file.size>500000)throw new Error('场景文件超过 500 KB。');update(deserializeScenario(await file.text()));setMessage('场景已导入。');}catch(err){setMessage(`导入失败：${err instanceof Error?err.message:String(err)}`);}
      }}/></label></details>
    </section>
    <section className="panel inspector" aria-label="单位检查器"><div className="row spread"><h2>单位与行动</h2><Icon name="target" size={18}/></div>
      <label>当前单位<select value={current?.id??''} onChange={e=>setSelected(e.target.value||undefined)}><option value="">选择地图上的单位</option>{frame.units.map(u=><option key={u.id} value={u.id}>{unitName(u)}</option>)}</select></label>
      {current?<div className="stack">
        <p><Icon name="health" size={16}/> {fmt(current.hp,0)} / {fmt(current.maxHp,0)}</p>
        <p className="muted">攻击 {fmt(current.stats.damage)} · 距离 {fmt(current.stats.range)} · 冷却 {fmt(current.cooldown,2)}s</p>

        {current.mana!=null&&<p>资源 {fmt(current.mana,0)} / {fmt(current.maxMana,0)}</p>}
        {current.skills&&<p className="muted">技能冷却：{Object.entries(current.skills).map(([k,v])=>`${k} ${fmt(v,1)}s`).join(' · ')}</p>}
        <details className="quiet-details"><summary><Icon name="health" size={16}/> 编辑生命值</summary><Numeric label="新生命值" value={hp} max={current.maxHp} onChange={setHp}/>
        <button onClick={()=>record({time:commandTime,type:'set-hp',targetId:current.id,hp:Math.max(0,Math.min(current.maxHp,hp))})}>在游标时刻改写生命</button></details>
      </div>:null}
      <label>技能<select value={selectedSkill?.id??''} onChange={e=>{setSkill(e.target.value);chooseTool('cast');}}>{champion?.skills.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    </section>
   </div>
   <div className="status spaced" role="status">{message}</div>
   <section className="panel timeline" aria-label="操作与结果">
      <div className="row spread"><h2>操作与结果</h2><small title="使用同一版本、场景和操作可重现" className="mono">签名 {result.signature}</small></div>
      <div className="grid2">
       <div><h3>计划操作（{scenario.commands.length}）</h3>{scenario.commands.length?<div className="log"><ul>{scenario.commands.map((c,i)=><li key={i}>
          {editing===i?<><Numeric label="计划秒数" value={editTime} max={scenario.duration} step={.05} onChange={setEditTime}/><button onClick={()=>{onScenario({...scenario,commands:scenario.commands.map((v,n)=>n===i?{...v,time:Math.min(scenario.duration,Math.max(0,editTime))}:v)});setEditing(null);}}>确认时间</button></>:<><strong className="mono">{fmt(c.time,2)}s</strong><span>{commandName[c.type]} {commandText(c)}</span><Action icon="edit" label={`修改操作 ${i+1} 的时间`} onClick={()=>{setEditing(i);setEditTime(c.time);}}/></>}
          <Action icon="trash" label={`删除操作 ${i+1}`} onClick={()=>{onScenario({...scenario,commands:scenario.commands.filter((_,n)=>n!==i)});setEditing(null);}}/>
        </li>)}</ul></div>:<p className="muted">无</p>}</div>
       <div><h3>引擎事件（最近 32 条）</h3>{recent.length?<div className="log"><ul>{recent.map((e,i)=><li key={i}><span className="mono good">{fmt(e.time,2)}s</span><span>{e.text}</span></li>)}</ul></div>:<p className="muted">无</p>}</div>
      </div>
   </section>
 </div>;
}
