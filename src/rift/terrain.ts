import * as T from 'three';
import grid from './map11-grid.json';

export const MAP_ASSET='https://ddragon.leagueoflegends.com/cdn/16.24.1/img/map/map11.png';
export const EXTENT=1024;
export const FEATURE=[
 {id:'baron',name:'纳什男爵坑',glyph:'B',px:169,py:152},
 {id:'dragon',name:'小龙坑',glyph:'D',px:342,py:360},
 {id:'mid',name:'中路过河处',glyph:'M',px:254,py:257},
 {id:'blue',name:'蓝方基地',glyph:'◆',px:62,py:459},
 {id:'red',name:'红方基地',glyph:'◆',px:462,py:55},
] as const;
const N=grid.size;
const mask=Uint8Array.from(atob(grid.raster),c=>c.charCodeAt(0));
const at=(x:number,y:number)=>mask[Math.min(N-1,Math.max(0,y))*N+Math.min(N-1,Math.max(0,x))]??0;
export const tile=(x:number,y:number)=>at(Math.round(x),Math.round(y));
// Render our local classification as a navigation image; it works without the asset CDN.
export function navigationMap():string {
 const canvas=document.createElement('canvas');canvas.width=N;canvas.height=N;
 const ctx=canvas.getContext('2d');if(!ctx)return '';
 const image=ctx.createImageData(N,N);
 const colors=[[25,44,51],[146,167,117],[44,74,61],[41,133,164],[126,149,154]];
 for(let i=0;i<mask.length;i++){
  const c=colors[mask[i]]??colors[0],n=i*4;
  image.data[n]=c[0];image.data[n+1]=c[1];image.data[n+2]=c[2];image.data[n+3]=255;
 }
 ctx.putImageData(image,0,0);
 for(const f of FEATURE){
  ctx.beginPath();ctx.arc(f.px/2,f.py/2,f.id==='red'||f.id==='blue'?6:3,0,Math.PI*2);
  ctx.fillStyle=f.id==='red'?'#ff7770':f.id==='blue'?'#82d4f9':'#dbefcf';ctx.fill();
 }
 return canvas.toDataURL();
}
export function pos(px:number,py:number){return new T.Vector3((px/512-.5)*EXTENT, height(px/2,py/2), (py/512-.5)*EXTENT);}
export function height(x:number,y:number){
 const i=Math.round(x),j=Math.round(y),k=at(i,j);
 if(!k)return -29;
 if(k===3)return -6;
 if(k!==2)return k===4?5:1.5+Math.sin(i*.19)*Math.cos(j*.24)*1.4;
 let occupancy=0;
 for(let z=-3;z<=3;z++)for(let w=-3;w<=3;w++)occupancy+=at(i+w,j+z)===2?1:0;
 return 9+20*occupancy/49+Math.sin(i*.19+j*.17)*2;
}
const palettes={
 summer:['#1a3437','#657a4d','#455d50','#266f7e','#677d78'],
 winter:['#243542','#bdcece','#758b9a','#4393ad','#9eaebc'],
};
const dirt=['#162b30','#a2a183','#8d9998','#278590','#819493'];
const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
const deterministic=(x:number,y:number)=>{const u=Math.sin(x*127.1+y*311.7)*43758.5453123;return u-Math.floor(u);};
export const LANE_POLYLINES=[[[59,454],[39,362],[43,254],[43,107],[53,64],[103,41],[242,41],[367,45],[464,55]],[[60,455],[133,381],[198,311],[254,257],[325,188],[391,122],[462,55]],[[62,457],[109,471],[236,473],[380,475],[411,469],[430,460],[454,462],[468,460],[471,449],[470,444],[465,437],[463,430],[463,422],[470,407],[471,257],[470,130],[456,60]]] as const;
function pathDist(x:number,z:number){
 let d=Infinity;
 for(const path of LANE_POLYLINES)for(let i=1;i<path.length;i++){
 const a=path[i-1],b=path[i];const dx=b[0]-a[0],dy=b[1]-a[1];
 const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dy)/(dx*dx+dy*dy)));
 d=Math.min(d,Math.hypot(x-a[0]-dx*t,z-a[1]-dy*t));
 }
 return d;
}
const LANE_IDS=['top','mid','bot'] as const;
// Sample the drawn lane centreline against the same rendered surface as the view.
export function lanePaths(){
 return LANE_POLYLINES.map((line,index)=>{
  const points:T.Vector3[]=[];
  for(let i=0;i<line.length-1;i++){
   const [x,y]=line[i],[a,b]=line[i+1];
   const steps=Math.ceil(Math.hypot(a-x,b-y)/2.5);
   for(let k=0;k<steps;k++){const u=k/steps;points.push(pos(x+(a-x)*u,y+(b-y)*u));}
  }
  points.push(pos(...line[line.length-1] as readonly [number,number]));
  return {lane:LANE_IDS[index],points};
 });
}
export function makeRift(){
 const root=new T.Group(),ground=new T.PlaneGeometry(EXTENT,EXTENT,N-1,N-1);
 ground.rotateX(-Math.PI/2);
 const p=ground.attributes.position,colors=new Float32Array(p.count*3);
 const river=new T.Group(),models=new T.Group();
 const treeStem=new T.InstancedMesh(new T.CylinderGeometry(1.2,1.8,10,5),new T.MeshStandardMaterial({color:'#554a3e',roughness:1}),5000);
 const treeCrown=new T.InstancedMesh(new T.ConeGeometry(6,17,7),new T.MeshStandardMaterial({color:'#ffffff',roughness:1,flatShading:true}),10000);
 const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(7,0),new T.MeshStandardMaterial({color:'#ffffff',roughness:.96,flatShading:true}),5000);
 const obj=new T.Object3D();let stems=0,crowns=0,rock=0;
 const rockTone:number[]=[],treeTone:number[]=[];
 for(let j=1;j<N-1;j+=2)for(let i=1;i<N-1;i+=2){
   if(at(i,j)!==2) continue;
   const q=deterministic(i,j),r=deterministic(i+128,j),w=deterministic(i,j+150);
   const x=(((i+(r-.5)*1.55)/(N-1))-.5)*EXTENT;
   const z=(((j+(w-.5)*1.55)/(N-1))-.5)*EXTENT;
   const y=height(i,j),s=.6+r*.85;
   if(y<20||q<.19){
    obj.position.set(x,y-2,z);obj.rotation.set(w*.65,q*6.28,w*.23);obj.scale.set(s*1.32,s*(.76+w*.53),s*.91);obj.updateMatrix();
    rocks.setMatrixAt(rock++,obj.matrix);rockTone.push(w);continue;
   }
   if(q>.62)continue;
   obj.rotation.set(0,q*6.28,0);obj.position.set(x,y+4*s,z);obj.scale.set(s,s,s);obj.updateMatrix();
   treeStem.setMatrixAt(stems++,obj.matrix);
   for(const [level,scale] of [[10,1.15],[18,.8]]){
    obj.position.set(x,y+level*s,z);obj.scale.set(s*scale,s*scale,s*scale);obj.updateMatrix();
    treeCrown.setMatrixAt(crowns++,obj.matrix);treeTone.push(w);
   }
 }
 treeStem.count=stems;treeCrown.count=crowns;rocks.count=rock;
 for(const m of [treeStem,treeCrown,rocks]){m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();models.add(m);}
 const rippleMat=new T.MeshBasicMaterial({color:'#a5d9e4',transparent:true,opacity:.13,depthWrite:false});
 const ripple=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),rippleMat,740);
 let waves=0;for(let j=4;j<N-4;j+=3)for(let i=4;i<N-4;i+=3){if(at(i,j)!==3||at(i+1,j)!==3||at(i-1,j)!==3)continue;const r=deterministic(i,j);if(r>.58)continue;obj.position.set((i/(N-1)-.5)*EXTENT,-5.7,(j/(N-1)-.5)*EXTENT);obj.rotation.set(0,-.55+r*.7,0);obj.scale.set(2+r*10,1,.2+r*.55);obj.updateMatrix();ripple.setMatrixAt(waves++,obj.matrix);}
 ripple.count=waves;ripple.instanceMatrix.needsUpdate=true;ripple.computeBoundingSphere();river.add(ripple);
 const waterRings=FEATURE.slice(0,2).map(({id,px,py})=>{
  const c=pos(px,py);const ring=new T.Mesh(new T.RingGeometry(12,13,42).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:id==='baron'?'#c59de0':'#ecc899',transparent:true,opacity:.55,side:T.DoubleSide}));
  ring.position.set(c.x,-5.5,c.z);return ring;
 });
 river.add(...waterRings);
 for(let k=0;k<p.count;k++)p.setY(k,height(k%N,Math.floor(k/N)));
 // Compact road-distance lookup, only where a lane can cross open pixels.
 const roads=new Float32Array(p.count);for(let k=0;k<p.count;k++)roads[k]=pathDist((k%N)*2,Math.floor(k/N)*2);
 ground.computeVertexNormals();
 ground.setAttribute('color',new T.BufferAttribute(colors,3));
 const surface=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){
  const kind=at(i%N,Math.floor(i/N));
  surface[i*2]=kind===4?1:kind===1?T.MathUtils.smoothstep(12-roads[i],0,5):0;
  surface[i*2+1]=kind===3?1:0;
 }
 ground.setAttribute('riftSurface',new T.BufferAttribute(surface,2));
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94});
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=`attribute vec2 riftSurface;
  varying vec2 vRiftSurface;
  varying vec3 vRiftPosition;
  `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vRiftSurface=riftSurface;
    vRiftPosition=transformed;`);
  shader.fragmentShader=`varying vec2 vRiftSurface;
  varying vec3 vRiftPosition;
  float riftHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 pos=vRiftPosition.xz;
    float diag=1.0-smoothstep(85.0,210.0,max(abs(pos.x),abs(pos.y)));
    vec2 brick=mix(pos,mat2(.707,-.707,.707,.707)*pos,diag)/vec2(6.3,4.8);
    brick.x+=mod(floor(brick.y),2.0)*.5;
    vec2 inner=abs(fract(brick)-.5);
    float pixels=max(fwidth(brick.x),fwidth(brick.y));
    float mortar=smoothstep(.40,.47+min(.35,pixels),max(inner.x,inner.y))*(1.0-smoothstep(.22,.68,pixels));
    float stone=.94+riftHash(floor(brick))*.12-mortar*.17;
    float grain=(riftHash(floor(pos*1.3))-.5)*(1.0-smoothstep(.45,1.45,fwidth(pos.x)))*.11;
    float water=.965+.035*sin(pos.x*.34+pos.y*.19+sin(pos.x*.10-pos.y*.19));
    diffuseColor.rgb*=mix(mix(1.0+grain,stone+grain,vRiftSurface.x),water,vRiftSurface.y);
  `);
 };
 const terrain=new T.Mesh(ground,mat);root.add(terrain,models,river);
 function season(winter:boolean){
  const swatches=(winter?palettes.winter:palettes.summer).map(c=>new T.Color(c));
  const lane = new T.Color(winter?'#84949a':'#a59778');
  const seam = new T.Color(winter?'#657984':'#766c58');
  const stone=(winter?['#32414b','#cfdbde','#a6b8c0','#4c8ea7','#bac8d1']:dirt).map(c=>new T.Color(c)),c=new T.Color();
  for(let k=0;k<p.count;k++){
   const x=k%N,y=Math.floor(k/N),type=at(x,y),n=deterministic(x,y);
   c.copy(swatches[type]).lerp(stone[type],type===1?(Math.sin(x*.13)*Math.cos(y*.12)+1)*.045:n*.27);
   const d=roads[k],joint=y%5===0||((x+(Math.floor(y/5)%2)*3)%7===0);
   if(type===1)c.lerp(lane,T.MathUtils.smoothstep(12-d,0,5)*.79);
   if(type===4)c.lerp(lane,.24+(d<16?.19:0));
   if((type===4||(type===1&&d<6))&&joint)c.lerp(seam,type===4?.18:.25);
   const strata=Math.sin(x*.21+y*.11)*Math.cos(y*.28-x*.09);
   if(type===1&&d>14)c.multiplyScalar(1+strata*.084);
   if(type===2)c.multiplyScalar(1+strata*.09);
   c.multiplyScalar(blend(.93,1.07,n));
   c.toArray(colors,k*3);
  }
  ground.attributes.color.needsUpdate=true;
  const tree=new T.Color(winter?'#334d62':'#25473b'),treeHigh=new T.Color(winter?'#d7e7e8':'#6a8752');
  const low=new T.Color(winter?'#4f6271':'#4d5b50'),high=new T.Color(winter?'#a4b5bd':'#7d8975');
  treeTone.forEach((v,i)=>treeCrown.setColorAt(i,c.copy(tree).lerp(treeHigh,v*(winter?.87:.64))));
  rockTone.forEach((v,i)=>rocks.setColorAt(i,c.copy(low).lerp(high,v)));
  if(treeCrown.instanceColor)treeCrown.instanceColor.needsUpdate=true;
  if(rocks.instanceColor)rocks.instanceColor.needsUpdate=true;
 }
 season(false);
 return {root,terrain,season};
}
