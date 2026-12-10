import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {FEATURE,MAP_ASSET,makeRift,pos} from './terrain';
import './rift.css';

const ICON={
 reset:'M3 11a8 8 0 1 1 2 6m-2-6V5m0 6h6',
 top:'M3 3h18v18H3zM6 6h6M6 6v6m12 6h-6m6 0v-6',
 snow:'M12 2v20M3.34 7l17.32 10M3.34 17L20.66 7M8 4l4 4 4-4M8 20l4-4 4 4M3 11l5-2-1-5M17 20l-1-5 5-2M3 13l5 2-1 5M17 4l-1 5 5 2',
 overlay:'M2 5h14v14H2zm8-2h12v14h-4',
 evidence:'M3 4h18v16H3zm7 4v8l6-4z',
} as const;
function button(id:string,label:string,icon:keyof typeof ICON){return `<button id="${id}" type="button" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${ICON[icon]}"/></svg></button>`;}
const PATCH='26.24', PATCH_CLIP='https://www.twitch.tv/thebausffs/clip/AstuteOnerousBarracudaDerp-mAAGKceOk1b3J29L', VOD='https://www.bilibili.com/video/BV1fdChz7EUV/?t=42';
document.body.innerHTML=`
<header class="top"><a class="brand" href="./#map">‹ LANE LAB</a><h1>召唤师峡谷</h1><span class="version" title="Riot 正式服补丁">PATCH ${PATCH}</span></header>
<main class="viewport" id="viewport" aria-label="召唤师峡谷全览">
  <nav class="tools" aria-label="全图视图工具">
    ${button('reset','重置全图','reset')}${button('top','切换正俯视','top')}${button('season','切换冬季外观','snow')}${button('original','切换官方小地图','overlay')}${button('evidence','录像与来源','evidence')}
    <select id="jump" aria-label="跳转地标"><option value="">地标</option>${FEATURE.map(f=>`<option value="${f.id}">${f.name}</option>`).join('')}</select>
  </nav>
  <div id="original-view" class="reference-full" hidden><img src="${MAP_ASSET}" alt="Data Dragon 16.24.1 Map 11 官方小地图"></div>
  <p id="loading" class="center-note" role="status">载入全图</p>
  <p class="notice" id="notice">全图 · 3D 地形重建</p>
  <aside class="compare" id="compare" aria-label="录像与来源" data-open="false">
   <div class="legend"><h2>地图依据</h2><button id="close" aria-label="关闭对照">×</button></div>
   <figure><img src="${MAP_ASSET}" alt="16.24.1 官方 Map 11 小地图"><figcaption><a href="${MAP_ASSET}" target="_blank" rel="noreferrer">Data Dragon 16.24.1 · Map 11 ↗</a></figcaption></figure>
   <p><a href="${PATCH_CLIP}" target="_blank" rel="noreferrer">12 月 9 日 · 补丁日实战 ↗</a><br>00:05 可见雪地路面、岩壁、草丛与针叶树，作为冬季材质对照。</p>
   <p><a href="${VOD}" target="_blank" rel="noreferrer">12 月 8 日实战录播 · 00:42 ↗</a><br>00:27 与 00:42 可见冬季地表、河道与完整小地图。该局补丁未确认，不能当作 26.24 全图录像。</p>
   <p>墙陆、水岸、基地平面来自小地图；高度与树石为重建。未验证碰撞、草丛或视野。</p>
   <label>本地录像对照<input id="local-video" type="file" accept="video/*"></label>
   <video id="video" controls playsinline hidden></video>
  </aside>
</main>`;
const query=<A extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as A;
const notice=query('notice'), el=query('viewport'), load=query('loading'), panel=query('compare'), orig=query('original-view');
function toggle(id:string,on:boolean){query(id).setAttribute('aria-pressed',String(on));}
function displayPanel(on:boolean){panel.dataset.open=String(on);toggle('evidence',on);}
query('evidence').onclick=()=>displayPanel(panel.dataset.open!=='true');
query('close').onclick=()=>displayPanel(false);
let objectUrl:string|null=null;
query<HTMLInputElement>('local-video').onchange=event=>{
 const file=(event.currentTarget as HTMLInputElement).files?.[0];if(!file)return;
 if(objectUrl)URL.revokeObjectURL(objectUrl);
 objectUrl=URL.createObjectURL(file);const video=query<HTMLVideoElement>('video');
 video.src=objectUrl;video.hidden=false;
};
window.addEventListener('pagehide',()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);});
let renderer:T.WebGLRenderer|null=null;
try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch{
 load.hidden=true;orig.hidden=false;notice.textContent='当前设备无法运行 3D · 官方小地图';query<HTMLButtonElement>('top').disabled=true;query<HTMLButtonElement>('season').disabled=true;query<HTMLButtonElement>('reset').disabled=true;query<HTMLSelectElement>('jump').disabled=true;
}
if(renderer)setup(renderer);
function setup(r:T.WebGLRenderer){
 r.setClearColor('#cfdfdc');
 r.setPixelRatio(Math.min(devicePixelRatio,1.65));
 r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.12;
 r.domElement.tabIndex=0;r.domElement.setAttribute('aria-label','可旋转缩放的召唤师峡谷三维地图');r.domElement.dataset.rift='three';
 el.prepend(r.domElement);
 const scene=new T.Scene();
 scene.add(new T.HemisphereLight('#f8fdff','#627a70',2.14));
 const sun=new T.DirectionalLight('#effffa',2.05);sun.position.set(-1050,1550,-650);scene.add(sun);
 const {root,terrain,season}=makeRift();scene.add(root);
 const cam=new T.OrthographicCamera(-600,600,600,-600,1,4500);cam.position.set(0,1190,605);
 const controls=new OrbitControls(cam,r.domElement);
 controls.enableDamping=true;controls.dampingFactor=.14;controls.minPolarAngle=.018;controls.maxPolarAngle=Math.PI*.417;
 controls.minZoom=.75;controls.maxZoom=12;controls.zoomToCursor=true;controls.rotateSpeed=.65;
 controls.mouseButtons.LEFT=T.MOUSE.PAN;controls.mouseButtons.RIGHT=T.MOUSE.ROTATE;
 controls.touches.ONE=T.TOUCH.PAN;controls.touches.TWO=T.TOUCH.DOLLY_ROTATE;
 const pins=FEATURE.map(f=>{
  const b=document.createElement('button');b.type='button';b.className='pin';b.title=f.name;b.setAttribute('aria-label',f.name);b.textContent=f.glyph;
  if(f.id==='blue')b.style.background='#1b6291';if(f.id==='red')b.style.background='#9c4856';
  const p=pos(f.px,f.py);p.y+=17;el.insertBefore(b,panel);
  b.onclick=()=>focus(f.id);
  return {b,p};
 });
 const spot=new T.Mesh(new T.RingGeometry(6,7.4,30).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ecf5c3',side:T.DoubleSide}));spot.visible=false;scene.add(spot);
 let winter=true,vertical=false,reference=false;
 toggle('season',true);toggle('top',false);toggle('original',false);toggle('evidence',false);
 function resize(){
  const w=el.clientWidth,h=el.clientHeight,aspect=w/h;
  const half= Math.max(535,535/aspect);
  Object.assign(cam,{left:-half*aspect,right:half*aspect,top:half,bottom:-half});
  cam.updateProjectionMatrix();r.setSize(w,h,false);
 }
 function reset(){
  controls.target.set(0,0,0);
  cam.position.set(0,1190,vertical?24:605);cam.zoom=1;cam.updateProjectionMatrix();
  controls.update();spot.visible=false;query<HTMLSelectElement>('jump').value='';
  notice.textContent='全图 · 3D 地形重建';
 }
 function focus(id:string){
  const f=FEATURE.find(x=>x.id===id);if(!f){reset();return;}
  const q=pos(f.px,f.py),delta=cam.position.clone().sub(controls.target);
  controls.target.set(q.x,Math.max(q.y,0),q.z);cam.position.copy(controls.target).add(delta);
  cam.zoom=2.8;cam.updateProjectionMatrix();controls.update();
  spot.position.set(q.x,q.y+2,q.z);spot.visible=true;notice.textContent=f.name;
  query<HTMLSelectElement>('jump').value=id;
 }
 query('reset').onclick=()=>reset();
 query('top').onclick=()=>{vertical=!vertical;reset();toggle('top',vertical);};
 query('season').onclick=()=>{winter=!winter;season(winter);toggle('season',winter);};
 query('original').onclick=()=>{reference=!reference;orig.hidden=!reference;toggle('original',reference);};
 query<HTMLSelectElement>('jump').onchange=e=>focus((e.currentTarget as HTMLSelectElement).value);
 const ray=new T.Raycaster();let start:T.Vector2|null=null;
 r.domElement.addEventListener('pointerdown',e=>{if(e.button===0)start=new T.Vector2(e.clientX,e.clientY);});
 r.domElement.addEventListener('pointerup',e=>{
  if(!start||start.distanceTo(new T.Vector2(e.clientX,e.clientY))>5){start=null;return;}
  start=null;
  const b=r.domElement.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
  ray.setFromCamera(new T.Vector2(x*2-1,-y*2+1),cam);
  const hit=ray.intersectObject(terrain)[0];if(hit&&hit.point.y>-24){spot.position.copy(hit.point).add(new T.Vector3(0,2,0));spot.visible=true;}
 });
 r.domElement.addEventListener('keydown',e=>{
  if(e.key==='Home'){reset();e.preventDefault();}
  else if(e.key==='+'||e.key==='-'){cam.zoom=T.MathUtils.clamp(cam.zoom*(e.key==='+'?1.3:1/1.3),.75,12);cam.updateProjectionMatrix();e.preventDefault();}
 });
 const observer=new ResizeObserver(resize);observer.observe(el);resize();reset();
 const project=new T.Vector3();
 r.setAnimationLoop(()=>{
  controls.update();
  r.render(scene,cam);
  for(const {b,p} of pins){
   project.copy(p).project(cam);
   const visible=!reference&&project.z>=-1&&project.z<=1&&Math.abs(project.x)<.99&&Math.abs(project.y)<.99;
   b.hidden=!visible;
   if(visible){b.style.left=`${(project.x/2+.5)*100}%`;b.style.top=`${(-project.y/2+.5)*100}%`;}
  }
 });
 load.hidden=true;el.dataset.ready='true';
}
