import {useMemo,useState} from 'react';
import {CHAMPION_CATALOG,CHAMPIONS} from '../data/champions';
import {ENGINE_VERSION,RULE_NOTES,RULES} from '../data/rules';
import {getFrame,makeScenario,simulate} from '../engine/sim';
import type {Scenario} from '../engine/types';
import {MapCanvas} from './MapCanvas';
import {fmt,Heading,Notice,Tag} from './shared';

export function ChampionLab({scenario,activate}:{scenario:Scenario;activate:(id:string)=>void}){
 const [query,setQuery]=useState('');
 const [id,setId]=useState(scenario.championId);
 const [preview,setPreview]=useState<ReturnType<typeof simulate>>();
 const item=CHAMPION_CATALOG.find(x=>x.id===id)??CHAMPION_CATALOG[0];
 const modeled=CHAMPIONS.find(c=>c.id===item?.id);
 const shown=CHAMPION_CATALOG.filter(x=>`${x.name} ${x.id} ${x.title}`.toLowerCase().includes(query.trim().toLowerCase()));
 return <>
   <Heading index="03 / Champion mechanics" title="Champion Lab" subtitle="分离官方基础数据与实验机制。未支持的英雄仍可查阅，但不会出现在模拟选择器中。"/>
   <div className="grid2">
     <section className="panel"><label>搜索英雄<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="名称、英文 ID 或称号"/></label>
      <p className="muted">{shown.length} / {CHAMPION_CATALOG.length} 个资料条目 · {CHAMPIONS.length} 个可执行样本</p>
      <div className="catalog"><table><thead><tr><th>英雄</th><th>模拟范围</th></tr></thead><tbody>{shown.map(x=><tr key={x.id}><td><button aria-pressed={x.id===id} onClick={()=>{setId(x.id);setPreview(undefined);}}>{x.name}</button><small>　{x.id}</small></td><td><Tag status={x.status}/></td></tr>)}</tbody></table>{!shown.length&&<p className="muted">没有符合的英雄。</p>}</div>
     </section>
     {item&&<section className="panel"><div className="row spread"><h2>{item.name} · {item.title}</h2><Tag status={item.status}/></div>
       <p className="muted">基础属性来自固定 Data Dragon 数据包；与模拟地图单位不同。</p>
       <div className="table-wrap"><table><thead><tr><th>官方数据字段</th><th>原始值</th></tr></thead><tbody>{Object.entries(item.stats).filter(([,v])=>typeof v==='number').map(([k,v])=><tr key={k}><td className="mono">{k}</td><td>{String(v)}</td></tr>)}</tbody></table></div>
       <a href={item.source} target="_blank" rel="noreferrer">查看数据来源</a>
       {modeled?<><h3>可执行技能样本</h3><div className="stack">{modeled.skills.map(s=><article key={s.id} className="stack">
          <div className="row spread"><strong>{s.name} · {s.id}</strong><Tag status={s.status}/></div>
          <p className="muted">{s.description}</p>
          <p className="mono muted">{s.shape} · 范围 {s.range} · 冷却 {s.cooldown}s · 消耗 {s.cost} · 演示基础伤害 {s.damage}</p>
          <a href={s.source} target="_blank" rel="noreferrer">技能来源</a>
        </article>)}</div>
        <p className="muted">{modeled.limitations}</p>
        <div className="row"><button className="primary" onClick={()=>activate(modeled.id)}>在 Wave Lab 使用</button><button onClick={()=>setPreview(simulate({...scenario,championId:modeled.id,policy:'fast',commands:[],duration:30}))}>运行 30 秒清线样本</button></div>
        {preview&&<div className="stack"><div className="row"><strong>样本结果</strong><span className="mono">{preview.signature}</span></div>
          <MapCanvas frame={getFrame(preview,30)}/><p>终局蓝方 {preview.metrics.blueCount} · 红方 {preview.metrics.redCount} · 消耗 {fmt(preview.metrics.manaUsed,0)}</p>
        </div>}</>:<Notice>仅资料条目。普攻、技能和被动均未接入模拟，不会生成推演结果。</Notice>}
     </section>}
   </div>
 </>;
}

export function VersionCenter({scenario,onScenario}:{scenario:Scenario;onScenario:(s:Scenario)=>void}){
 const [a,setA]=useState(RULES[0].id);
 const [b,setB]=useState(RULES[1]?.id??RULES[0].id);
 const L=RULES.find(r=>r.id===a)??RULES[0],R=RULES.find(r=>r.id===b)??RULES[0];
 const keys=['tick','spawnFirst','spawnEvery','cannonEvery','meleeCount','casterCount','aggroRange','aggroSeconds'] as const;
 const names:Record<typeof keys[number],string>={tick:'固定步长（秒）',spawnFirst:'首波出兵（秒）',spawnEvery:'后续间隔（秒）',cannonEvery:'每几波生成炮车',meleeCount:'每波近战兵',casterCount:'每波远程兵',aggroRange:'仇恨距离（示意）',aggroSeconds:'仇恨持续时间（秒）'};
 const ruleSelect=(label:string,value:string,set:(id:string)=>void)=><label>{label}<select value={value} onChange={e=>set(e.target.value)}>{RULES.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select></label>;
 return <>
  <Heading index="06 / Rule provenance" title="Version Center" subtitle="按版本固定研究参数。规则包、引擎和官方英雄属性源是三件不同的事。"/>
  <div className="grid3">{[['引擎',ENGINE_VERSION],['已选研究规则',scenario.rulesId],['英雄数据快照','Data Dragon 16.24.1']].map(([label,v])=><section className="panel" key={label}><small>{label}</small><h2 className="mono wrap">{v}</h2></section>)}</div>
  <section className="panel spaced"><h2>规则包差异</h2><div className="grid2">{ruleSelect('基准规则',a,setA)}{ruleSelect('对照规则',b,setB)}</div>
    <div className="table-wrap"><table><thead><tr><th>参数</th><th>{L.id}</th><th>{R.id}</th><th>变化</th></tr></thead><tbody>
    {keys.map(k=><tr key={k}><td>{names[k]}</td><td>{L[k]}</td><td>{R[k]}</td><td className={L[k]!==R[k]?'good':''}>{L[k]===R[k]?'相同':`${L[k]} → ${R[k]}`}</td></tr>)}
    {(['melee','caster','cannon','tower'] as const).flatMap(unit=>(['hp','damage','range','speed','interval','windup','projectileSpeed','armor'] as const).map(k=><tr key={unit+k}><td>{unit} · {k}</td><td>{L.stats[unit][k]}</td><td>{R.stats[unit][k]}</td><td>{L.stats[unit][k]===R.stats[unit][k]?'相同':'已改变'}</td></tr>))}
    </tbody></table></div>
    <div className="row"><button onClick={()=>onScenario({...scenario,rulesId:b})}>将对照规则应用到当前场景</button><a href={L.source} target="_blank" rel="noreferrer">规则参考来源</a></div>
  </section>
  <div className="cards spaced">{RULE_NOTES.map(n=><section className="panel" key={n.name}><div className="row spread"><h2>{n.name}</h2><Tag status={n.status}/></div><p className="muted">{n.description}</p></section>)}</div>
 </>;
}

type Check={name:string;status:'pass'|'fail';detail:string};
export function ValidationCenter(){
 const [checks,setChecks]=useState<Check[]>();
 const [running,setRunning]=useState(false);
 const [error,setError]=useState('');
 const verify=()=>{
   setRunning(true);setError('');
   window.setTimeout(()=>{
    try{
      const s=makeScenario({duration:90,initial:'even',mode:'setup',policy:'idle'});
      const a=simulate(s),same=simulate(s);
      const extra=simulate({...s,initial:'blue-extra'});
      const low=simulate({...s,initial:'blue-low'});
      const tower=simulate({...s,initial:'tower'});
      const branches=CHAMPIONS.map(c=>simulate({...s,championId:c.id,duration:30,policy:'fast'}));
      const active=simulate({...s,policy:'fast'});
      const finite=a.frames.every(f=>f.units.every(u=>Number.isFinite(u.hp)&&u.hp>=0&&Number.isFinite(u.pos.x)&&Number.isFinite(u.pos.y)));
      const check=(name:string,ok:boolean,detail:string):Check=>({name,status:ok?'pass':'fail',detail});
      setChecks([
       check('重复运行 · 同输入',a.signature===same.signature&&JSON.stringify(a.events)===JSON.stringify(same.events),`${a.signature} / ${same.signature} · ${a.events.length} 条事件`),
       check('单位生命与坐标有限',finite,`检查 ${a.frames.length} 帧`),
       check('初始数量不对称',getFrame(extra,0).blueCount>getFrame(a,0).blueCount,`${getFrame(extra,0).blueCount} vs ${getFrame(a,0).blueCount}`),
       check('初始生命不对称',getFrame(low,0).blueHp<getFrame(a,0).blueHp,`${fmt(getFrame(low,0).blueHp,0)} vs ${fmt(getFrame(a,0).blueHp,0)} HP`),
       check('策略分支改变事件结果',JSON.stringify(a.events)!==JSON.stringify(active.events),`${a.events.length} vs ${active.events.length} 条事件`),
       check('防御塔场景加载',getFrame(tower,0).units.some(u=>u.kind==='tower'),`首个进塔事件 ${fmt(tower.metrics.firstTowerTime)} s`),
       check('六英雄样本返回结果',branches.length>=6&&branches.every(r=>r.frames.length>1&&r.signature.length>0),`${branches.length} 个方案`),
      ]);
    }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setRunning(false);}
   },0);
 };
 const count=useMemo(()=>checks?.filter(c=>c.status==='pass').length??0,[checks]);
 return <>
  <Heading index="07 / Evidence & repeatability" title="Validation Center" subtitle="运行浏览器中的程序化检查，区分工程回归与真实客户端机制验证。"/>
  <Notice>工程检查通过不等于游戏规则 VERIFIED。这里没有已验证客户端对局样本，也不会把未经验证的项目显示为已验证。</Notice>
  <section className="panel spaced"><div className="row spread"><h2>可运行的快速检查</h2><button className="primary" disabled={running} onClick={verify}>{running?'正在运行…':'运行验证场景'}</button></div>
  <p className="status" role="status">{error?`验证中断：${error}`:checks?`${count} / ${checks.length} 项工程检查通过。`:'等待触发。'}</p>
    {checks&&<div className="table-wrap"><table><thead><tr><th>场景 / 检查</th><th>结果</th><th>观察</th></tr></thead><tbody>{checks.map(c=><tr key={c.name}><td>{c.name}</td><td className={c.status==='pass'?'good':'red'}>{c.status==='pass'?'通过':'未通过'}</td><td className="mono">{c.detail}</td></tr>)}</tbody></table></div>}
  </section>
  <section className="panel spaced"><h2>机制证据与已知限制</h2><div className="table-wrap"><table><thead><tr><th>机制</th><th>状态</th><th>说明</th></tr></thead><tbody>{RULE_NOTES.map(n=><tr key={n.name}><td>{n.name}</td><td><Tag status={n.status}/></td><td>{n.description}</td></tr>)}</tbody></table></div>
  <p className="muted">仓库还包含独立单元测试和浏览器流程。此页展示实际点击后得到的检查结果，不冒充 CI 徽章或真实客户端测试报告。</p></section>
 </>;
}
