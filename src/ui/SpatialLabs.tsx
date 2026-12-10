import {useMemo,useState} from 'react';
import {MAP,WORLD,analyzeGank,distance,findPath,isWalkable,visible} from '../engine/map';
import type {Point} from '../engine/types';
import {MapCanvas} from './MapCanvas';
import {fmt,Heading,Notice,Numeric,Select,Tag} from './shared';

const clamp=(n:number)=>Math.min(WORLD,Math.max(0,n));
function PointFields({name,point,edit}:{name:string;point:Point;edit:(p:Point)=>void}){
 return <div className="grid2"><Numeric label={name+' X'} value={Math.round(point.x)} max={WORLD} onChange={x=>edit({...point,x:clamp(x)})}/><Numeric label={name+' Y'} value={Math.round(point.y)} max={WORLD} onChange={y=>edit({...point,y:clamp(y)})}/></div>;
}
const a={x:500,y:500}, b={x:604,y:377}, ward={x:545,y:465};
const controls={start:'起点',target:'目标',ward:'视野点',retreat:'撤退目标',via:'增加指定途经点'} as const;
type Key=keyof typeof controls;

export function SpatialLabs({gank=false}:{gank?:boolean}){
 const [start,setStart]=useState<Point>(gank?b:a);
 const [target,setTarget]=useState<Point>(gank?a:b);
 const [vision,setVision]=useState<Point>(ward);
 const [retreat,setRetreat]=useState<Point>({x:371,y:642});
 const [via,setVia]=useState<Point[]>([]);
 const [speed,setSpeed]=useState(27);
 const [radius,setRadius]=useState(72);
 const [withWard,setWithWard]=useState(true);
 const [slot,setSlot]=useState<Key>('start');
 const [run,setRun]=useState(false);
 const [analysis,setAnalysis]=useState<ReturnType<typeof analyzeGank>>();
 const perimeter=useMemo(()=>findPath(start,target),[start,target]);
 const setters={start:setStart,target:setTarget,ward:setVision,retreat:setRetreat,via:(p:Point)=>setVia(v=>[...v,p].slice(0,8))};
 const edit=(v:Key,p:Point)=>{setRun(false);setters[v](p);};
 const solve=()=>{setAnalysis(analyzeGank({start,target,speed,wards:withWard?[{pos:vision,radius}]:[],retreatTo:retreat,via}));setRun(true);};
 const inspect=run?analysis:undefined;
 const checkpoints=[{pos:start,color:'#6ab4ff'},{pos:target,color:'#fb6580'},...((!gank||withWard)?[{pos:vision,color:'#f6c574',radius},{pos:vision,color:'#f6c574'}]:[]),...(gank?[{pos:retreat,color:'#e7b4ff'},...via.map(pos=>({pos,color:'#e5e9ef'}))]:[]),...(inspect?.firstSeenPoint?[{pos:inspect.firstSeenPoint,color:'#fc8fbd'}]:[])];
 const nodeCost=perimeter.slice(1).reduce((s,p,i)=>s+distance(p,perimeter[i]),0);
 return <>
  <Heading index={gank?'05 / Threat routes':'04 / Spatial geometry'} title={gank?'Gank Analysis':'Map Lab'} subtitle={gank?'分析从最后露头位置到对线目标的可行路径、视野首次曝光和撤退路径。':'在统一坐标系上查看墙体、草丛、河道、塔位和三条路线。计算墙体绕行距离与视野。'}/>
  <Notice>原创示意地图，单位为模型距离；不使用 Riot 导航网格。可解释的路径与遮挡结果不是 Gank 命中概率。</Notice>
  <div className="grid2 spaced"><section className="panel"><div className="row spread"><h2>{MAP.name}</h2><Tag status={MAP.status}/></div>
    <MapCanvas onPoint={p=>edit(slot,p)} path={gank?inspect?.path:perimeter} retreat={inspect?.retreat} markers={checkpoints} description="可缩放战术地图，显示路线、墙、草丛、视野和战术路径"/>
    <div className="row map-legend"><span className="blue">● 起点</span><span className="red">● 目标</span><span style={{color:'#f6c574'}}>● 视野</span><span className="good">━ 进入路径</span>{gank&&<span style={{color:'#e7b4ff'}}>━ 撤退路径</span>}</div>
    <label>点击地图设置<select value={slot} onChange={e=>setSlot(e.target.value as Key)}>{(gank?Object.keys(controls):['start','target','ward']).map(k=><option key={k} value={k}>{controls[k as Key]}</option>)}</select></label>
   </section>
   <section className="panel"><h2>{gank?'路径配置':'空间测量'}</h2>
    <PointFields name={gank?'最后露头':'起点'} point={start} edit={p=>edit('start',p)}/>
    <PointFields name="对线目标" point={target} edit={p=>edit('target',p)}/>
    <PointFields name="视野点" point={vision} edit={p=>edit('ward',p)}/>
    <Numeric label="视野半径（模型单位）" value={radius} max={WORLD} onChange={n=>{setRun(false);setRadius(clamp(n));}}/>
    {gank?<><label className="row"><input type="checkbox" checked={withWard} onChange={e=>{setRun(false);setWithWard(e.target.checked)}}/>启用对方视野点</label>
        <PointFields name="撤退目标" point={retreat} edit={p=>edit('retreat',p)}/>
        <Numeric label="打野移动速度（模型单位 / 秒）" value={speed} min={1} max={200} onChange={n=>{setRun(false);setSpeed(Math.min(200,Math.max(1,n)));}}/>
        <div className="row spread"><span>自选途经点 · {via.length}/8</span><button disabled={!via.length} onClick={()=>{setRun(false);setVia([]);}}>清空途经点</button></div>
        {via.length>0&&<p className="muted mono">{via.map(p=>`(${fmt(p.x,0)},${fmt(p.y,0)})`).join(' → ')}</p>}
        <button className="primary" onClick={solve}>计算路径</button>
        {inspect?<div className="stack" role="status"><p><strong>{inspect.reachable?'可到达':'不可到达'}</strong> · {inspect.visibility==='detected'?'沿途被发现':inspect.visibility==='unseen'?'未进入已配置视野':'未计算视野'}</p>
        <p>进入：{fmt(inspect.length)} u / {fmt(inspect.seconds)} s　撤退：{inspect.retreat.length?fmt(inspect.retreatLength)+' u':'无可行路径'}</p>
        <p>首次曝光：{inspect.firstSeenAt==null?'—':fmt(inspect.firstSeenAt)+' s'}</p>
        <div className="log"><ul>{inspect.factors.map((f,i)=><li key={i}>{f}</li>)}</ul></div></div>:<p className="muted">移动点位或更改条件后重新计算，避免展示过期路径。</p>}</>:<>
         <div className="grid2"><div><small>直线距离</small><div className="metric">{fmt(distance(start,target))}</div></div><div><small>绕行距离</small><div className="metric">{perimeter.length?fmt(nodeCost):'—'}</div></div></div>
         <p>起点：{isWalkable(start)?'可通行':'受阻'} · 目标：{isWalkable(target)?'可通行':'受阻'}</p>
         <p>目标在配置视野内：{visible(vision,target,radius)?'是':'否'}</p>
         <p className="muted">地图 {MAP.id} · {MAP.walls.length} 个障碍轮廓 · {MAP.brushes.length} 片草丛 · {MAP.towers.length} 个塔位</p></>}
   </section>
  </div>
 </>;
}
