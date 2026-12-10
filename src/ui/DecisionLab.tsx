import {useMemo,useState} from 'react';
import {CartesianGrid,Legend,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {getFrame,simulate} from '../engine/sim';
import type {Command,Policy,Result,Scenario} from '../engine/types';
import {MapCanvas} from './MapCanvas';
import {fmt,Heading,Notice,Numeric,POLICIES,Select} from './shared';
import {ScenarioFields} from './WaveLab';
import {exportJson,useStudio} from './store';

const COLORS=['#5ef2c5','#82b8ff','#ffb47a','#f193c0','#c7a5ff','#fff17b'];
const DEFAULTS:Choice[]=[{id:0,name:'A · 自然交汇',policy:'idle',include:false},{id:1,name:'B · 慢推',policy:'slow',include:false},{id:2,name:'C · 快速清线',policy:'fast',include:false},{id:3,name:'D · 冻结',policy:'freeze',include:false}];
type Choice={id:number;name:string;policy:Policy;include:boolean;sequenceKey?:string};
type Run={baseline:Result; branches:{choice:Choice;result:Result}[]};
type Metric='balance'|'frontline'|'redHp';
const metricOptions:Record<Metric,string>={balance:'小兵数量差（蓝－红）',frontline:'接触线位置（蓝侧 → 红侧）',redHp:'红方剩余小兵生命'};
export function DecisionLab({scenario,onScenario}:{scenario:Scenario;onScenario:(s:Scenario)=>void}){
 const [choices,setChoices]=useState(DEFAULTS);
 const [counter,setCounter]=useState(4);
 const [result,setResult]=useState<Run>();
 const [duration,setDuration]=useState(60);
 const [metric,setMetric]=useState<Metric>('balance');
 const [active,setActive]=useState(0);
 const [time,setTime]=useState(0);
 const [message,setMessage]=useState('');
 const [baseline,setBaseline]=useState(scenario);
 const saved=useStudio(x=>x.saved);
 const save=useStudio(x=>x.record);
 const compatible=saved.filter(x=>x.scenario.lane===baseline.lane&&x.scenario.championId===baseline.championId&&x.scenario.commands.length>0);
 const sameSource=baseline.id===scenario.id&&baseline.commands===scenario.commands&&baseline.seed===scenario.seed;
 const editChoice=(id:number,patch:Partial<Choice>)=>setChoices(c=>c.map(x=>x.id===id?{...x,...patch}:x));
 const compare=()=>{
   const initial:Scenario={...structuredClone(baseline),duration,commands:[]};
   // Initial policy is intentionally shared. Branch inputs first execute at t=0.
   const base=simulate(initial);
   const branches=choices.map(choice=>{
      const savedCommands=compatible.find(x=>x.key===choice.sequenceKey)?.scenario.commands;
      const source=savedCommands??(choice.include?baseline.commands:[]);
      const commands:Command[]=[{type:'policy',time:0,policy:choice.policy},...source.filter(c=>c.time<=duration).slice(0,249)];
      return {choice,result:simulate({...initial,id:initial.id,name:choice.name.trim()||`方案 ${choice.id+1}`,commands})};
   });
   setResult({baseline:base,branches});setActive(0);setTime(0);
   setMessage(`完成 ${branches.length} 个分支；共用规则 ${initial.rulesId}、起点与种子 ${initial.seed}。`);
 };
 const chart=useMemo(()=>{
   if(!result)return [];
   const runDuration=result.baseline.scenario.duration;
   const times=new Set([...Array.from({length:Math.floor(runDuration)+1},(_,i)=>i),runDuration]);
   return Array.from(times).map(t=>{
       const row:Record<string,number|null>={time:t};
       for(const [i,b] of result.branches.entries()){
         const f=getFrame(b.result,t);
         row['b'+i]=metric==='frontline'?f.frontline:metric==='redHp'?f.redHp:f.blueCount-f.redCount;
       }
       return row;
   });
 },[result,metric]);
 const current=result?.branches[active];
 return <>
   <Heading index="02 / Branch analysis" title="Decision Lab" subtitle="从一份初始场景分叉。各方案只更改操作序列；并排检查兵线、生命、进塔时间和事件。"/>
   <div className="grid2">
     <section className="panel"><div className="row spread"><h2>共享初始场景</h2><button onClick={()=>{setBaseline(scenario);setMessage('已复制 Wave Lab 当前场景。');}}>复制 Wave Lab 场景</button></div>
      <p className="muted">基线：{baseline.name}{sameSource?' · 来自当前工作台':''}；可选择带入预测时长内的原时间轴（最多 249 条）。</p>
      <details><summary>编辑共享场景</summary><ScenarioFields scenario={baseline} onChange={setBaseline} showName={false}/><button className="spaced" onClick={()=>{onScenario(baseline);setMessage('已把基线送回 Wave Lab。');}}>设为 Wave Lab 场景</button></details>
      <div className="row">{[30,60,90].map(d=><button key={d} aria-pressed={duration===d} onClick={()=>setDuration(d)}>{d} 秒</button>)}</div>
      <Numeric label="比较时长（秒）" value={duration} min={1} max={180} onChange={n=>setDuration(Math.min(180,Math.max(1,n)))}/>
      <button className="primary" onClick={compare}>运行方案对比</button><div className="status" role="status">{message}</div>
     </section>
     <section className="panel"><div className="row spread"><h2>分支策略</h2><button disabled={choices.length>=6} onClick={()=>{setChoices(c=>[...c,{id:counter,name:`方案 ${counter+1}`,policy:'fast',include:true}]);setCounter(counter+1);}}>添加分支</button></div>
      {choices.map((c,i)=><div key={c.id} className="stack" style={{borderLeft:`3px solid ${COLORS[i]}`,paddingLeft:9}}>
        <div className="row"><label>分支名称<input value={c.name} maxLength={40} onChange={e=>editChoice(c.id,{name:e.target.value})}/></label><Select label="策略" value={c.policy} options={POLICIES} onChange={policy=>editChoice(c.id,{policy})}/></div>
        <div className="row spread"><label className="row"><input type="checkbox" checked={c.include} onChange={e=>editChoice(c.id,{include:e.target.checked})}/> 带入基线时间轴</label><button disabled={choices.length<=2} aria-label={`移除分支 ${i+1}`} onClick={()=>setChoices(v=>v.filter(x=>x.id!==c.id))}>移除</button></div>
        {compatible.length>0&&<label>分支专用时间轴<select value={compatible.some(x=>x.key===c.sequenceKey)?c.sequenceKey??'':''} onChange={e=>editChoice(c.id,{sequenceKey:e.target.value||undefined})}><option value="">不替换</option>{compatible.map(x=><option key={x.key} value={x.key}>{x.scenario.name} · {x.scenario.commands.length} 条操作</option>)}</select></label>}
      </div>)}
      <p className="muted">可从 Wave Lab 保存各自的操作序列。匹配当前英雄和路线时可仅带入操作，保持场景初始条件一致。</p>
     </section>
   </div>
   {!result?<div className="spaced"><Notice>运行对比后显示计算结果，不填充预设数据。</Notice></div>:<>
    <div className="grid2 spaced">
      <section className="panel"><div className="row spread"><h2>比较曲线</h2><Select label="图表指标" value={metric} options={metricOptions} onChange={setMetric}/></div>
       <div className="chart" role="img" aria-label={metricOptions[metric]}><ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{top:10,right:8,left:0,bottom:0}}>
         <CartesianGrid stroke="#273b51" strokeDasharray="3 3"/><XAxis dataKey="time" tick={{fill:'#b0c0d4'}} unit="s"/><YAxis width={46} tick={{fill:'#b0c0d4'}}/><Tooltip contentStyle={{background:'#101b28',border:'1px solid #35465a',color:'#eff6fa'}}/><Legend/>
         {result.branches.map(({choice},i)=><Line key={choice.id} type="linear" dataKey={'b'+i} name={choice.name} stroke={COLORS[i]} dot={false} connectNulls={false} isAnimationActive={false}/>)}
       </LineChart></ResponsiveContainer></div>
      </section>
      <section className="panel"><h2>分支回放</h2><label>正在比较的分支<select value={active} onChange={e=>setActive(Number(e.target.value))}>{result.branches.map((r,i)=><option value={i} key={r.choice.id}>{r.choice.name}</option>)}</select></label>
       {current&&<MapCanvas frame={getFrame(current.result,time)}/>}
       <label>分支回放时间 · {fmt(time,2)}s<input type="range" aria-label="分支回放时间" value={time} min={0} max={result.baseline.scenario.duration} step={.05} onChange={e=>setTime(Number(e.target.value))}/></label>
      </section>
    </div>
    <section className="panel spaced"><div className="row spread"><h2>终局数据</h2><div className="row">{current&&<button onClick={()=>{save(current.result.scenario);setMessage('当前分支已保存，可在 Wave Lab 载入。');}}>保存当前分支</button>}<button onClick={()=>exportJson('lane-lab-branches.json',{baseline:result.baseline.scenario,branches:result.branches.map(b=>({scenario:b.result.scenario,metrics:b.result.metrics,events:b.result.events,signature:b.result.signature}))})}>导出分支报告</button></div></div>
      <div className="table-wrap"><table><thead><tr><th>方案</th><th>剩余蓝 / 红</th><th>生命蓝 / 红</th><th>首次进塔</th><th>死亡</th><th>消耗</th><th>方向</th><th>回城窗口</th></tr></thead><tbody>
       {result.branches.map(({choice,result:r})=><tr key={choice.id}><td>{choice.name}</td><td>{r.metrics.blueCount} / {r.metrics.redCount}</td><td>{fmt(r.metrics.blueHp,0)} / {fmt(r.metrics.redHp,0)}</td><td>{r.metrics.firstTowerTime==null?'—':fmt(r.metrics.firstTowerTime)+' s'}</td><td>{r.metrics.deaths}</td><td>{fmt(r.metrics.manaUsed,0)}</td><td>{r.metrics.direction??'—'}</td><td>{r.metrics.recallWindow??'未验证'}</td></tr>)}
      </tbody></table></div>
      {current&&<details><summary>当前分支死亡与施法顺序</summary><div className="log"><ul>{current.result.events.filter(e=>/death|cast|tower/.test(e.type)).map((e,i)=><li key={i}><span className="mono">{fmt(e.time,2)}s</span>{e.text}</li>)}</ul></div></details>}
      <p className="muted">分支起始条件相同；t=0 后才施加各自策略。确定性输出不是实战胜率或安全回城保证。</p>
    </section>
   </>}
 </>;
}
