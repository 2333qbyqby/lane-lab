import {useEffect,useRef,useState} from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
import type {Application,Graphics} from 'pixi.js';
import {MAP,WORLD} from '../engine/map';
import type {Frame,Point} from '../engine/types';

type Marker={pos:Point; color:string; radius?:number};
type Props={frame?:Frame;selected?:string;onEntity?:(id:string)=>void;onPoint?:(p:Point)=>void;path?:Point[];retreat?:Point[];markers?:Marker[];focus?:Point;description?:string};
type Scene={shapes:Shape[]; width:number; height:number};
type Shape={type:'poly'|'line';points:Point[];color:string;width?:number} | {type:'circle';pos:Point;color:string;radius:number;alpha?:number;stroke?:string} | {type:'rect';x:number;y:number;w:number;h:number;color:string};
const COLORS={bg:'#101d27',river:'#185069',wall:'#2f494b',brush:'#366957',lane:'#53606a',blue:'#6ab4ff',red:'#fb6580',projectile:'#ffd886'};
const tint=(s:string)=>Number.parseInt(s.slice(1),16);
const xy=(p:Point)=>[p.x,p.y];
const unitRadius=(kind:string)=>kind==='tower'?11:kind==='champion'?10:kind==='cannon'?8:5;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));

export function MapCanvas(props:Props){
 const {frame,selected,onEntity,onPoint,path,retreat,markers,focus,description}=props;
 const host=useRef<HTMLDivElement>(null);
 const mount=useRef<HTMLDivElement>(null);
 const pix=useRef<{app:Application;g:Graphics}|null>(null);
 const [pixReady,setPixReady]=useState(false);
 const [zoom,setZoom]=useState(1);
 const [pan,setPan]=useState<Point>({x:0,y:0});
 const [cursor,setCursor]=useState<Point>({x:0,y:0});
 const drag=useRef<{x:number;y:number;pan:Point;moved:boolean}|null>(null);
 const [size,setSize]=useState({width:600,height:600});
 useEffect(()=>{
   const el=host.current;
   if(!el)return;
   const obs=new ResizeObserver(([e])=>{if(e?.contentRect.width && e.contentRect.height)setSize({width:e.contentRect.width,height:e.contentRect.height});});
   obs.observe(el);
   return ()=>obs.disconnect();
 },[]);
 useEffect(()=>{
   let dead=false;
   let app:Application|undefined;
   let initialized=false;
   const el=mount.current;
   if(!el)return;
   void import('pixi.js').then(async mod=>{
      if(dead)return;
      app=new mod.Application();
      await app.init({width:Math.max(1,el.clientWidth),height:Math.max(1,el.clientHeight),background:COLORS.bg,antialias:true,autoStart:false,preference:'webgl', resolution:Math.min(2,window.devicePixelRatio || 1),autoDensity:true});
      initialized=true;
      if(dead){app.destroy(true,{children:true});return;}
      app.canvas.setAttribute('aria-hidden','true');
      el.replaceChildren(app.canvas);
      const g=new mod.Graphics();
      app.stage.addChild(g);
      pix.current={app,g};
      setPixReady(true);
   }).catch(()=>{if(!dead)setPixReady(false)});
   return()=>{dead=true;if(initialized&&pix.current?.app===app){pix.current=null;app?.destroy(true,{children:true});}};
 },[]);
 const side=Math.min(size.width,size.height);
 const scale=side*zoom*(focus?2.4:1)/WORLD;
 const point=(p:Point):Point=>({x:(p.x-(focus?.x??WORLD/2))*scale+size.width/2+pan.x,y:(p.y-(focus?.y??WORLD/2))*scale+size.height/2+pan.y});
 const inverse=(x:number,y:number):Point=>({x:clamp((x-size.width/2-pan.x)/scale+(focus?.x??WORLD/2),0,WORLD),y:clamp((y-size.height/2-pan.y)/scale+(focus?.y??WORLD/2),0,WORLD)});
 const shapes:Shape[]=[];
 const line=(pts:Point[],color:string,width:number)=>{if(pts.length>=2)shapes.push({type:'line',points:pts.map(point),color,width});};
 const poly=(pts:Point[],color:string)=>{if(pts.length>=3)shapes.push({type:'poly',points:pts.map(point),color});};
 const circle=(p:Point,radius:number,color:string,alpha?:number,stroke?:string)=>shapes.push({type:'circle',pos:point(p),radius,color,alpha,stroke});
 // World geometry is expressed in coordinates shared with the simulation and pathfinder.
 poly(MAP.river,COLORS.river);
 for(let i=100;i<WORLD;i+=100){line([{x:i,y:0},{x:i,y:WORLD}],'#1b2934',1);line([{x:0,y:i},{x:WORLD,y:i}],'#1b2934',1);}
 for(const w of MAP.walls)poly(w.points,COLORS.wall);
 for(const b of MAP.brushes)poly(b.points,COLORS.brush);
 for(const l of Object.values(MAP.lanes))line(l,COLORS.lane,Math.max(1,2*zoom));
 for(const c of MAP.camps)circle(c.pos,Math.max(2.5,3*zoom),'#b8985d',.75);
 for(const t of MAP.towers)circle(t.pos,Math.max(3,5*zoom),t.team==='blue'?COLORS.blue:COLORS.red,.38);
 if(retreat)line(retreat,'#e7b4ff',2.5);
 if(path)line(path,'#60f4c4',3.2);
 for(const m of markers??[])circle(m.pos,m.radius?m.radius*scale:7,m.color,m.radius ? .25:1,m.radius?m.color:undefined);
 for(const u of frame?.units??[]){
   const c=u.team==='blue'?COLORS.blue:COLORS.red;
   const r=Math.max(3,unitRadius(u.kind)*Math.min(zoom,2)*.72);
   if(u.id===selected)circle(u.pos,r+4,'#f7faff',.18,'#f7faff');
   circle(u.pos,r,c,u.kind==='tower'?.9:1,u.kind==='champion'?'#e6faf6':'#111923');
   const p=point(u.pos);
   if(u.maxHp>0){
      shapes.push({type:'rect',x:p.x-r,y:p.y-r-5,w:r*2,h:2,color:'#142232'});
      shapes.push({type:'rect',x:p.x-r,y:p.y-r-5,w:r*2*clamp(u.hp/u.maxHp,0,1),h:2,color:'#f3faff'});
   }
 }
 for(const p of frame?.projectiles??[])circle(p.pos,2.7,COLORS.projectile);
 const scene:Scene={shapes,...size};
 useEffect(()=>{
   const p=pix.current;
   if(!p||!pixReady)return;
   p.app.renderer.resize(scene.width,scene.height);
   const g=p.g.clear();
   for(const sh of scene.shapes){
     if(sh.type==='poly')g.poly(sh.points.flatMap(xy)).fill(tint(sh.color));
     else if(sh.type==='line'){
        g.moveTo(sh.points[0].x,sh.points[0].y);
        for(const n of sh.points.slice(1))g.lineTo(n.x,n.y);
        g.stroke({color:tint(sh.color),width:sh.width??1});
     } else if(sh.type==='circle'){
       g.circle(sh.pos.x,sh.pos.y,sh.radius).fill({color:tint(sh.color),alpha:sh.alpha??1});
       if(sh.stroke)g.stroke({color:tint(sh.stroke),width:1});
     } else if(sh.type==='rect')g.rect(sh.x,sh.y,sh.w,sh.h).fill(tint(sh.color));
   }
   p.app.render();
 },[scene,pixReady]);
 const coords=(e:ReactPointerEvent<HTMLDivElement>)=>{const b=e.currentTarget.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};};
 const pointerDown=(e:ReactPointerEvent<HTMLDivElement>)=>{
    const p=coords(e);
    drag.current={...p,pan,moved:false};
    e.currentTarget.setPointerCapture?.(e.pointerId);
 };
 const pointerMove=(e:ReactPointerEvent<HTMLDivElement>)=>{
    const p=coords(e);
    setCursor(inverse(p.x,p.y));
    const d=drag.current;
    if(!d)return;
    if(Math.hypot(p.x-d.x,p.y-d.y)>=4)d.moved=true;
    if(d.moved)setPan({x:d.pan.x+p.x-d.x,y:d.pan.y+p.y-d.y});
 };
 const pointerUp=(e:ReactPointerEvent<HTMLDivElement>)=>{
    const p=coords(e),d=drag.current;
    drag.current=null;
    if(!d||d.moved)return;
    let nearest:string|undefined;
    let best=17;
    for(const u of frame?.units??[]){
      const q=point(u.pos),dist=Math.hypot(p.x-q.x,p.y-q.y);
      if(dist<best){nearest=u.id;best=dist;}
    }
    if(nearest&&onEntity)onEntity(nearest);else onPoint?.(inverse(p.x,p.y));
 };
 return <>
   <div ref={host} className="canvas-wrap" role="img" aria-label={description??'战术地图：蓝色与红色单位、路线、墙体和草丛'} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={()=>{drag.current=null}}>
      <div ref={mount} style={{position:'absolute',inset:0,visibility:pixReady?'visible':'hidden'}}/>
      {!pixReady&&<svg viewBox={`0 0 ${scene.width} ${scene.height}`} aria-hidden="true">{shapes.map((sh,i)=>{
        switch(sh.type){
         case 'poly':return <polygon key={i} points={sh.points.map(p=>`${p.x},${p.y}`).join(' ')} fill={sh.color}/>;
         case 'line':return <polyline key={i} points={sh.points.map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke={sh.color} strokeWidth={sh.width}/>;
         case 'circle':return <circle key={i} cx={sh.pos.x} cy={sh.pos.y} r={sh.radius} fill={sh.color} fillOpacity={sh.alpha} stroke={sh.stroke}/>;
         case 'rect':return <rect key={i} x={sh.x} y={sh.y} width={sh.w} height={sh.h} fill={sh.color}/>;
        }
      })}</svg>}
   </div>
   <div className="row spread canvas-controls">
      <div className="row"><button type="button" aria-label="缩小地图" onClick={()=>setZoom(z=>Math.max(1,z/1.3))}>−</button><button type="button" aria-label="放大地图" onClick={()=>setZoom(z=>Math.min(5,z*1.3))}>+</button><button type="button" onClick={()=>{setZoom(1);setPan({x:0,y:0})}}>重置视野</button></div>
      <span className="mono muted">X {cursor.x.toFixed(0)} · Y {cursor.y.toFixed(0)} · {zoom.toFixed(1)}×</span>
   </div>
 </>;
}
