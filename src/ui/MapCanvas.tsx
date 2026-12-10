import {useEffect,useRef,useState} from 'react';
import type {KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent} from 'react';
import type {Application,Graphics} from 'pixi.js';
import {MAP,WORLD} from '../engine/map';
import atlasUrl from './rift-atlas.svg';
import type {Frame,Point} from '../engine/types';
import {Action} from './Icon';

type Marker={pos:Point; color:string; radius?:number};
export type MapHit={point:Point;unitId?:string};
type Props={frame?:Frame;onMapClick?:(hit:MapHit)=>void;selected?:string;onEntity?:(id:string)=>void;onPoint?:(p:Point)=>void;path?:Point[];retreat?:Point[];markers?:Marker[];focus?:Point;description?:string};
type Scene={shapes:Shape[]; width:number; height:number};
type Shape={type:'line';points:Point[];color:string;width?:number} | {type:'circle';pos:Point;color:string;radius:number;alpha?:number;stroke?:string} | {type:'diamond';pos:Point;color:string;radius:number;stroke:string} | {type:'rect';x:number;y:number;w:number;h:number;color:string};
const COLORS={blue:'#6ab4ff',red:'#fb6580',projectile:'#ffd886'};
const tint=(s:string)=>Number.parseInt(s.slice(1),16);
const unitRadius=(kind:string)=>kind==='tower'?11:kind==='champion'?10:kind==='cannon'?8:5;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));

export function MapCanvas(props:Props){
 const {frame,selected,onEntity,onPoint,onMapClick,path,retreat,markers,focus,description}=props;
 const host=useRef<HTMLDivElement>(null);
 const mount=useRef<HTMLDivElement>(null);
 const pix=useRef<{app:Application;g:Graphics}|null>(null);
 const [pixReady,setPixReady]=useState(false);
 const [zoom,setZoom]=useState(1);
 const [pan,setPan]=useState<Point>({x:0,y:0});
 const [cursor,setCursor]=useState<Point|null>(null);
 const [keyAim,setKeyAim]=useState<Point|null>(null);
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
      await app.init({width:Math.max(1,el.clientWidth),height:Math.max(1,el.clientHeight),backgroundAlpha:0,antialias:true,autoStart:false,preference:'webgl', resolution:Math.min(2,window.devicePixelRatio || 1),autoDensity:true});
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
 const circle=(p:Point,radius:number,color:string,alpha?:number,stroke?:string)=>shapes.push({type:'circle',pos:point(p),radius,color,alpha,stroke});
 // The original atlas and every live overlay share one world-to-screen transform.
 const atlasOrigin=point({x:0,y:0});
 const atlasSize=WORLD*scale;
 for(const c of MAP.camps)circle(c.pos,Math.max(2.5,3*zoom),'#d0b487',.70,'#233436');
 for(const t of MAP.towers)circle(t.pos,Math.max(2,4*zoom),t.team==='blue'?COLORS.blue:COLORS.red,.70,'#17272c');
 if(keyAim)circle(keyAim,9,'#f4fbff',.2,'#f4fbff');
 if(retreat){line(retreat,'#142228',5);line(retreat,'#e7b4ff',2.5);}
 if(path){line(path,'#142228',6.4);line(path,'#70ffe1',3.2);}
 for(const m of markers??[])circle(m.pos,m.radius?m.radius*scale:7,m.color,m.radius ? .25:1,m.radius?m.color:undefined);
 for(const u of frame?.units??[]){
   const c=u.team==='blue'?COLORS.blue:COLORS.red;
   const r=Math.max(3,unitRadius(u.kind)*Math.min(zoom,2)*.72);
   if(u.id===selected)circle(u.pos,r+4,'#f7faff',.18,'#f7faff');
   const stroke=u.kind==='champion'?'#e6faf6':'#111923';
   if(u.team==='red'&&u.kind!=='tower')shapes.push({type:'diamond',pos:point(u.pos),radius:r,color:c,stroke});
   else circle(u.pos,r,c,u.kind==='tower'?.9:1,stroke);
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
     if(sh.type==='line'){
        g.moveTo(sh.points[0].x,sh.points[0].y);
        for(const n of sh.points.slice(1))g.lineTo(n.x,n.y);
        g.stroke({color:tint(sh.color),width:sh.width??1});
     } else if(sh.type==='circle'){
       g.circle(sh.pos.x,sh.pos.y,sh.radius).fill({color:tint(sh.color),alpha:sh.alpha??1});
       if(sh.stroke)g.stroke({color:tint(sh.stroke),width:1});
     } else if(sh.type==='diamond'){
       const {x,y}=sh.pos,r=sh.radius;
       g.poly([x,y-r,x+r,y,x,y+r,x-r,y]).fill(tint(sh.color)).stroke({color:tint(sh.stroke),width:1});
     } else if(sh.type==='rect')g.rect(sh.x,sh.y,sh.w,sh.h).fill(tint(sh.color));
   }
   p.app.render();
 },[scene,pixReady]);
 const coords=(e:ReactPointerEvent<HTMLDivElement>)=>{const b=e.currentTarget.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};};
 const pointerDown=(e:ReactPointerEvent<HTMLDivElement>)=>{
    const p=coords(e);
    drag.current={...p,pan,moved:false};
    setKeyAim(null);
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
 const interactive=Boolean(onPoint||onEntity||onMapClick);
 const activate=(p:Point)=>{
    let nearest:string|undefined;
    let best=17;
    for(const u of frame?.units??[]){
      const q=point(u.pos),dist=Math.hypot(p.x-q.x,p.y-q.y);
      if(dist<best){nearest=u.id;best=dist;}
    }
    const worldPoint=inverse(p.x,p.y);
    if(onMapClick)onMapClick({point:worldPoint,unitId:nearest});
    else if(nearest&&onEntity)onEntity(nearest);
    else onPoint?.(worldPoint);
 };
 const pointerUp=(e:ReactPointerEvent<HTMLDivElement>)=>{
    const p=coords(e),d=drag.current;
    drag.current=null;
    if(d&&!d.moved&&Math.hypot(p.x-d.x,p.y-d.y)<4)activate(p);
 };
 const keyDown=(e:ReactKeyboardEvent<HTMLDivElement>)=>{
   if(!interactive)return;
   const aim=keyAim??inverse(size.width/2,size.height/2);
   const step=(e.shiftKey?30:10)/scale;
   const shift:{[key:string]:Point}={ArrowUp:{x:0,y:-step},ArrowDown:{x:0,y:step},ArrowLeft:{x:-step,y:0},ArrowRight:{x:step,y:0}};
   if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(point(aim));return;}
   const d=shift[e.key];
   if(!d)return;
   e.preventDefault();
   const screen=point({x:aim.x+d.x,y:aim.y+d.y});
   const next=inverse(clamp(screen.x,0,size.width),clamp(screen.y,0,size.height));
   setKeyAim(next);setCursor(next);
 };
 return <>
   <div ref={host} className="canvas-wrap" style={{touchAction:'none'}} data-renderer={pixReady?'pixi':'svg'} role="img" tabIndex={interactive?0:undefined} onKeyDown={keyDown} onBlur={()=>setKeyAim(null)} aria-keyshortcuts={interactive?'Up Down Left Right Enter':undefined} aria-label={`${description??'战术地图'}；召唤师峡谷原创示意：蓝方左下、红方右上，三条兵线、河道、纳什男爵坑和小龙坑`} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={()=>{drag.current=null}}>
      <img data-testid="rift-atlas" src={atlasUrl} alt="" aria-hidden="true" draggable={false} style={{position:'absolute',left:atlasOrigin.x,top:atlasOrigin.y,width:atlasSize,height:atlasSize,maxWidth:'none',pointerEvents:'none',userSelect:'none'}}/>
      <div ref={mount} style={{position:'absolute',inset:0,visibility:pixReady?'visible':'hidden'}}/>
      {!pixReady&&<svg viewBox={`0 0 ${scene.width} ${scene.height}`} aria-hidden="true">{shapes.map((sh,i)=>{
        switch(sh.type){
         case 'line':return <polyline key={i} points={sh.points.map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke={sh.color} strokeWidth={sh.width}/>;
         case 'circle':return <circle key={i} cx={sh.pos.x} cy={sh.pos.y} r={sh.radius} fill={sh.color} fillOpacity={sh.alpha} stroke={sh.stroke}/>;
         case 'diamond':return <polygon key={i} points={`${sh.pos.x},${sh.pos.y-sh.radius} ${sh.pos.x+sh.radius},${sh.pos.y} ${sh.pos.x},${sh.pos.y+sh.radius} ${sh.pos.x-sh.radius},${sh.pos.y}`} fill={sh.color} stroke={sh.stroke}/>;
         case 'rect':return <rect key={i} x={sh.x} y={sh.y} width={sh.w} height={sh.h} fill={sh.color}/>;
        }
      })}</svg>}
   </div>
   <div className="row spread canvas-controls">
      <div className="row"><button type="button" aria-label="缩小地图" onClick={()=>setZoom(z=>Math.max(1,z/1.3))}>−</button><button type="button" aria-label="放大地图" onClick={()=>setZoom(z=>Math.min(5,z*1.3))}>+</button><Action icon="expand" label="重置视野" onClick={()=>{setZoom(1);setPan({x:0,y:0});setKeyAim(null)}}/></div>
      <span className="mono muted">{cursor?`X ${cursor.x.toFixed(0)} · Y ${cursor.y.toFixed(0)} · `:''}{zoom.toFixed(1)}×</span>
   </div>
 </>;
}
