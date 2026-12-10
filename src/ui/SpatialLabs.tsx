import {useMemo,useState} from 'react';
import {MAP,WORLD,analyzeGank,distance,findPath,isWalkable,pathLength,visible} from '../engine/map';
import type {Point} from '../engine/types';
import {MapCanvas} from './MapCanvas';
import {Action} from './Icon';
import {fmt,Heading,Numeric,Tag} from './shared';

const a={x:500,y:500}, b={x:604,y:377}, ward={x:545,y:465};
const tools={
 start:{label:'设置起点',icon:'flag'},
 target:{label:'设置目标',icon:'target'},
 ward:{label:'设置视野点',icon:'shield'},
 retreat:{label:'设置撤退目标',icon:'reset'},
 via:{label:'添加途经点',icon:'decision'},
} as const;
type Key=keyof typeof tools;
const measure:Key[]=['start','target','ward','via'];
const routeTools:Key[]=['start','target','ward','retreat','via'];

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
 const [analysis,setAnalysis]=useState<ReturnType<typeof analyzeGank>>();
 const pointList=useMemo(()=>{
   if(gank)return [];
   const stops=[start,...via,target], path:Point[]=[];
   for(let i=1;i<stops.length;i++){
     const segment=findPath(stops[i-1],stops[i]);
     if(!segment.length)return [];
     path.push(...(i===1?segment:segment.slice(1)));
   }
   return path;
 },[gank,start,target,via]);
 const change=()=>setAnalysis(undefined);
 const edit=(p:Point)=>{
   change();
   if(slot==='start')setStart(p);
   else if(slot==='target')setTarget(p);
   else if(slot==='ward'){setVision(p);setWithWard(true);}
   else if(slot==='retreat')setRetreat(p);
   else setVia(v=>v.length<8?[...v,p]:v);
 };
 const solve=()=>setAnalysis(analyzeGank({start,target,speed,wards:withWard?[{pos:vision,radius}]:[],retreatTo:retreat,via}));
 const markerList=[{pos:start,color:'#6ab4ff'},{pos:target,color:'#fb6580'},...(withWard?[{pos:vision,color:'#f6c574',radius},{pos:vision,color:'#f6c574'}]:[]),...(gank?[{pos:retreat,color:'#e7b4ff'}]:[]),...via.map(pos=>({pos,color:'#e5e9ef'})),...(analysis?.firstSeenPoint?[{pos:analysis.firstSeenPoint,color:'#fc8fbd'}]:[])];
 return <>
  <Heading index={gank?'05 / Threat routes':'04 / Spatial geometry'} title={gank?'Gank Analysis':'Map Lab'} subtitle=""/>
  <div className="grid2 spaced spatial-layout">
   <section className="panel">
    <div className="row spread"><h2>{MAP.name}</h2>{gank?<Tag status={MAP.status}/>:<a className="button-link" href="./rift.html">3D 全峡谷 ↗</a>}</div>
    <div className="row map-tool-row" role="group" aria-label="地图点位工具">
      {(gank?routeTools:measure).map(k=><Action key={k} icon={tools[k].icon} label={tools[k].label} data-slot={k} aria-pressed={slot===k} onClick={()=>setSlot(k)} />)}
      <Action icon="trash" label="清空途经点" disabled={!via.length} onClick={()=>{change();setVia([]);}} />
      <span className="map-tool-guidance" aria-live="polite">{slot==='via'?`点击地图添加途经点 · ${via.length}/8`:`点击地图${tools[slot].label}`}</span>
    </div>
    <MapCanvas onMapClick={({point})=>edit(point)} path={gank?analysis?.path:pointList} retreat={analysis?.retreat} markers={markerList} description="可缩放战术地图，点击放置起点、目标和视野"/>
   </section>
   <section className="panel">
    <h2>{gank?'路径分析':'空间测量'}</h2>
    <Numeric label="视野半径（u）" value={radius} max={WORLD} onChange={n=>{change();setRadius(Math.min(WORLD,Math.max(0,n)));}}/>
    {gank?<>
      <label className="row"><input type="checkbox" checked={withWard} onChange={e=>{change();setWithWard(e.target.checked)}}/>启用视野</label>
      <Numeric label="移动速度（u/s）" value={speed} min={1} max={200} onChange={n=>{change();setSpeed(Math.min(200,Math.max(1,n)));}}/>
      <Action icon="gank" label="计算路径" className="primary" onClick={solve}>计算路径</Action>
      {analysis&&<div className="stack" role="status">
       <strong>{analysis.reachable?'可到达':'不可到达'} · {analysis.visibility==='detected'?'沿途被发现':analysis.visibility==='unseen'?(withWard?'未进入已配置视野':'无配置视野'):'未计算视野'}</strong>
       <dl className="data-strip"><div><dt>进入</dt><dd>{analysis.reachable?`${fmt(analysis.length)} u / ${fmt(analysis.seconds)} s`:'—'}</dd></div><div><dt>首次曝光：</dt><dd>{analysis.firstSeenAt==null?'—':fmt(analysis.firstSeenAt)+' s'}</dd></div><div><dt>撤退</dt><dd>{analysis.retreat.length?fmt(analysis.retreatLength)+' u':'无可行路径'}</dd></div></dl>
      </div>}
    </>:<>
      <dl className="data-strip" role="status"><div><dt>直线距离</dt><dd>{fmt(distance(start,target))} u</dd></div><div><dt>绕行距离</dt><dd>{pointList.length?fmt(pathLength(pointList))+' u':'—'}</dd></div><div><dt>目标在视野内</dt><dd>{visible(vision,target,radius)?'是':'否'}</dd></div></dl>
      {(!isWalkable(start)||!isWalkable(target))&&<span className="muted">起点或目标受阻</span>}
    </>}
   </section>
  </div>
 </>;
}
