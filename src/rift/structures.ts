import * as T from 'three';
import {FEATURE,LANE_POLYLINES,pos,tile} from './terrain';

// Original procedural furnishings. Decorative only: terrain classification and route metrics
// continue to read the minimap-derived grid. Positions are approximately registered, not official prop coordinates.
const geometry = {
 box:()=>new T.BoxGeometry(1,1,1),
 disk:()=>new T.CylinderGeometry(1,1,1,8),
 cap:()=>new T.CylinderGeometry(.67,1,1,6),
 peak:()=>new T.ConeGeometry(1,1,5),
 crystal:()=>new T.OctahedronGeometry(1),
 boulder:()=>new T.DodecahedronGeometry(1),
 leaf:()=>new T.ConeGeometry(1,1,3),
};
type Shape=keyof typeof geometry;
type Material={color:string; glow?:boolean};
type Entry={shape:Shape;material:Material;matrices:T.Matrix4[]};
type Pixel=readonly [number,number];
function laneClearance(px:number,py:number){
 let min=Infinity;
 for(const lane of LANE_POLYLINES)for(let i=1;i<lane.length;i++){
  const a=lane[i-1],b=lane[i],x=b[0]-a[0],y=b[1]-a[1];
  const t=T.MathUtils.clamp(((px-a[0])*x+(py-a[1])*y)/(x*x+y*y),0,1);
  min=Math.min(min,Math.hypot(px-a[0]-t*x,py-a[1]-t*y));
 }
 return min;
}
const dry=(x:number,y:number)=>{const t=tile(x/2,y/2);return t===1||t===4;};
const seed=(x:number,y:number)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
const COLORS={
 navy:'#263f52',slate:'#506577',pale:'#9eafad',silver:'#c1d4d1',blue:'#55c4f2',blueDark:'#427eac',ice:'#bceeff',
 brick:'#694a4b',iron:'#503e48',bronze:'#b38b75',red:'#ed6263',redDark:'#9a4c50',ember:'#ffd398',
 rock:'#506065',rockHi:'#889899',rockDark:'#293d44',pond:'#264650',moss:'#627566',thatch:'#8c9871',
 grass:'#647b5b',tip:'#b3bc82',shade:'#405d50',bloom:'#b3a68c',violet:'#b895ef',gold:'#e6ad62',
};

export function buildStructures():T.Group {
 const group=new T.Group(), buckets=new Map<string,Entry>(), obj=new T.Object3D();
 group.name='Rift furnishings — original schematic decorations';
 const add=(shape:Shape,color:string,p:T.Vector3,y:number,sx:number,sy:number,sz:number,yaw=0,tilt=0,glow=false)=>{
  const key=shape+'|'+color+'|'+glow;
  if(!buckets.has(key))buckets.set(key,{shape,material:{color,glow},matrices:[]});
  obj.position.set(p.x,p.y+y,p.z); obj.rotation.set(0,yaw,tilt);obj.scale.set(sx,sy,sz);obj.updateMatrix();
  buckets.get(key)!.matrices.push(obj.matrix.clone());
 };
 const teamColors=(red:boolean)=>red?
  {stone:COLORS.iron,face:COLORS.brick,trim:COLORS.bronze,light:COLORS.red,dim:COLORS.redDark,top:COLORS.ember}:
  {stone:COLORS.navy,face:COLORS.slate,trim:COLORS.pale,light:COLORS.blue,dim:COLORS.blueDark,top:COLORS.ice};
 function tower(px:number,py:number,red:boolean,scale=1,axis=0){
  const t=pos(px,py),c=teamColors(red), block=(s:Shape,color:string,y:number,a:number,b:number,z=a,tilt=0,g=false)=>add(s,color,t,y*scale,a*scale,b*scale,z*scale,axis,tilt,g);
  block('disk',c.stone,1.2,10,3);block('disk',c.trim,3.3,8.3,2.3);
  block('cap',c.face,8.3,6.4,9.5);
  block('cap',c.stone,15.5,4.6,9.6);block('disk',c.trim,20.6,5.2,1.7);
  block(red?'cap':'peak',c.face,23.4,5.5,5.3);
  block('crystal',c.light,28.4,2.15,4.5,2.15,0,true);
  for(const sign of [-1,1]){
   const brace=t.clone().add(new T.Vector3(Math.cos(axis)*sign*3.6*scale,0,Math.sin(axis)*sign*3.6*scale));
   add(red?'peak':'cap',c.dim,brace,(red?26:20)*scale,1.9*scale,(red?10:5)*scale,2.0*scale,axis,sign*(red?.23:.07));
  }
 }
 function base(px:number,py:number,red:boolean){
  const p=pos(px,py), c=teamColors(red), yaw=red?-Math.PI*.23:Math.PI*.75;
  add('disk',c.stone,p,.8,36,3.3,32,yaw);
  add('disk',c.trim,p,2.55,34,1.2,30,yaw);
  add('disk',c.face,p,3.24,32.8,1.0,29.0,yaw);
  add('disk',c.dim,p,4.0,15.0,1.3,15,Math.PI/8);
  add('disk',c.trim,p,5.25,13.0,1.8,13,Math.PI/8);
  add('disk',c.stone,p,6.1,10.5,1.3,10.5,Math.PI/8);
  add('crystal',c.light,p,20.4,9.8,16.8,9.8,yaw,.13,true);
  add('crystal',c.top,p,22.2,3.0,12.9,3.0,yaw,.12,true);
  for(let i=0;i<8;i++){
   const a=yaw+i*Math.PI/4;
   const stud=p.clone().add(new T.Vector3(Math.cos(a)*23,0,Math.sin(a)*21));
   add('box',c.trim,stud,3.95,1.1,.52,8.0,-a+Math.PI/2);
   if(i>=2&&i<=6){
    const column=p.clone().add(new T.Vector3(Math.cos(a)*29,0,Math.sin(a)*27));
    add('cap',c.stone,column,8.8,3.6,12,3.6,-a);
    add(red?'peak':'cap',c.dim,column,15.9,2.7,7.3,2.7,-a,red?.22:.06);
    add('crystal',c.light,column,20.1,1.6,2.4,1.6,-a,0,true);
   }
  }
  // Two guards flank the central base exit, leaving the centerline open.
  const forward=red?new T.Vector2(-1,1).normalize():new T.Vector2(1,-1).normalize();
  const side=new T.Vector2(forward.y,-forward.x);
  for(const sign of [-1,1]){
   const x=px+forward.x*24+side.x*sign*11,y=py+forward.y*24+side.y*sign*11;
   if(dry(x,y))tower(x,y,red,.95,yaw);
  }
  // The inhibitors flank the approaches to the three lanes.
  for(const offset of [[-8,-30],[24,-20],[24,8]] as const){
   const x=px+(red?-offset[0]:offset[0]), y=py+(red?-offset[1]:offset[1]);
   if(!dry(x,y))continue;
   const f=pos(x,y);add('disk',c.stone,f,1.5,8,3,8,Math.PI/8);
   add('disk',c.trim,f,3.25,6.5,1.2,6.5);
   add('crystal',c.light,f,7.6,3.4,5.3,3.4,yaw,0,true);
  }
 }
 base(FEATURE[3].px,FEATURE[3].py,false);
 base(FEATURE[4].px,FEATURE[4].py,true);
 const towers:readonly (readonly [number,number,boolean,number,number])[]=[
  [40,355,false,1,0],[43,250,false,1,0],[43,139,false,1,0],
  [366,45,true,0,1],[246,41,true,0,1],[124,41,true,0,1],
  [114,404,false,1,1],[157,355,false,1,1],[201,308,false,1,1],
  [399,115,true,-1,-1],[352,161,true,-1,-1],[310,203,true,-1,-1],
  [129,472,false,0,-1],[236,473,false,0,-1],[369,475,false,0,-1],
  [470,151,true,-1,0],[471,251,true,-1,0],[471,366,true,-1,0],
 ];
 for(const [x,y,red,dx,dy] of towers){
  // Pick a nearby shoulder rather than place a large model on a lane's centerline.
  const choices=[8,10,6,11,-8,-10,-6].map(d=>[x+dx*d,y+dy*d] as const);
  const chosen=choices.find(([u,v])=>dry(u,v)&&laneClearance(u,v)>=5);
  if(chosen)tower(chosen[0],chosen[1],red,.89,Math.atan2(dy,dx));
 }
 function pit(px:number,py:number,baron:boolean){
  const tone=baron?COLORS.violet:COLORS.gold;
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16, r=22+seed(px,i)*5, x=px+Math.cos(a)*r,y=py+Math.sin(a)*r;
   // Raised rim dressing follows only cliff cells so waterside entries remain open.
   if(tile(x/2,y/2)!==2)continue;
   const p=pos(x,y),h=5+seed(i,py)*6;
   add('boulder',i%3===0?COLORS.rockHi:COLORS.rock,p,h*.35,4.1,h,5.4,-a,.12);
   if(i%3===1)add('boulder',COLORS.moss,p,h*.55,3.1,2.2,3.4,-a,.2);
   if(i%5===2){
    add('cap',COLORS.rockDark,p,h*.8,3.75,7.3,3.6,-a);
    add('crystal',tone,p,h*.8+5,2.0,3.6,2,-a,.1,true);
   }
  }
  // Pillars serve as distant landmarks without obstructing the interior floor.
  for(const a of baron?[4.13,4.75,5.22]:[.72,1.17,1.56]){
   const x=px+Math.cos(a)*25,y=py+Math.sin(a)*25;
   if(tile(x/2,y/2)!==2)continue;
   const p=pos(x,y);
   add('cap',COLORS.rockDark,p,4.5,5.5,9,5.5,-a);
   add(baron?'peak':'boulder',baron?'#635678':'#826a54',p,12,4.9,12,3.3,-a,.23);
   add('crystal',tone,p,17,2.6,4.7,2.6,-a,.2,true);
  }
 }
 pit(FEATURE[0].px,FEATURE[0].py,true);
 pit(FEATURE[1].px,FEATURE[1].py,false);
 const patches:readonly Pixel[]=[[53,114],[66,58],[129,52],[316,44],[370,61],[140,173],[211,200],[217,269],[235,282],[277,231],[297,249],[294,318],[344,331],[396,406],[436,421],[459,459],[440,477],[117,457],[74,404],[74,303],[424,280],[421,192],[418,132],[246,456],[321,461],[437,367]];
 for(const [px,py] of patches){
  for(let i=0;i<27;i++){
   const a=i*2.39996323,r=Math.sqrt(i/27)*12;
   const x=px+Math.cos(a)*r*1.38,y=py+Math.sin(a)*r*.62;
   if(!dry(x,y)||laneClearance(x,y)<6.5)continue;
   const p=pos(x,y),q=seed(px+i,py-i),h=2.8+q*5.4, a2=seed(x,y)*Math.PI*2;
   add('boulder',COLORS.shade,p,.6,2.4,1.3,2.0,a2,.1);
   add('leaf',q>.62?COLORS.tip:COLORS.grass,p,h*.44,1.7,h,1.5,a2,.32);
   add('leaf',q<.23?COLORS.thatch:COLORS.shade,p,h*.4,1.35,h*.86,1.15,a2+Math.PI*.61,-.38);
   if(q>.87)add('leaf',COLORS.bloom,p,h*.7,1.0,h*.75,.95,a2,.21);
  }
 }
 const geometries=new Map<Shape,T.BufferGeometry>();
 for(const {shape,material,matrices} of buckets.values()){
  let g=geometries.get(shape);if(!g){g=geometry[shape]();geometries.set(shape,g);}
  const m=new T.MeshStandardMaterial({
    color:material.color,roughness:material.glow?.48:.91,metalness:material.glow?.14:.045,
    flatShading:true,emissive:material.glow?material.color:'#000000',emissiveIntensity:material.glow?.32:0,
  });
  const mesh=new T.InstancedMesh(g,m,matrices.length);
  mesh.name=`rift-${shape}-${material.color.slice(1)}`;
  for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i]);
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
  group.add(mesh);
 }
 return group;
}
