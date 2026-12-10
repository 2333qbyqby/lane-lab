import * as T from 'three';
import type { Lane, MinionType, Team } from '../engine/types';
import { getRules } from '../data/rules';

/** Timing evidence, not a claim of client-faithful reconstruction. Models are original meshes. */
export const RIFT_MINION_EVIDENCE = {
  status: 'APPROXIMATE',
  timing: 'https://www.leagueoflegends.com/en-us/news/game-updates/patch-26-1-notes/#minions',
  aggro: 'https://www.leagueoflegends.com/en-us/news/game-updates/league-of-legends-patch-26-10-notes/#minion-aggro',
  patch: 'https://www.leagueoflegends.com/en-us/news/game-updates/league-of-legends-patch-26-24-notes/',
  limits: 'Illustrative formations, ranges, targeting and animations; no champions, tower AI, inhibitor states or exact engine timing. The 26.10 champion-to-minion aggro rule is outside this minion-only playback.',
} as const;

export interface RiftLanePath { lane: Lane; points: readonly T.Vector3[] }
export interface RiftMinionOptions { heightAt?: (x: number, z: number) => number }
export interface WavePlan { index:number; at:number; melee:number; caster:number; cannon:number }
const TICK=.05, WAVE_FIRST=30, MIDGAME=14*60, LATEGAME=30*60;
const MAX_TIME=60*60;
const SOURCED_MOVE_SPEED=350;
const RIFT_SCALE=1024/15000;
const BASE_SPEED=SOURCED_MOVE_SPEED*RIFT_SCALE;
const rules=getRules('lab-v1');

/** Mid-game cannon alternation and transition alignment are modeled, not runtime verified. */
export function riftWaveSchedule(endSeconds:number):WavePlan[] {
  if(!Number.isFinite(endSeconds))return [];
  const list:WavePlan[]=[];
  for(let at=WAVE_FIRST,index=1;at<=Math.min(endSeconds,MAX_TIME);index++) {
    const cannon=at<=MIDGAME?index%3===0:at<25*60?index%2===1:true;
    list.push({index,at,melee:at>MIDGAME&&at<LATEGAME&&cannon?2:3,caster:at>=LATEGAME?2:3,cannon:Number(cannon)});
    at+=at<MIDGAME?30:at+25<LATEGAME?25:20;
  }
  return list;
}
const SCHEDULE=riftWaveSchedule(MAX_TIME);
const TEAM_PALETTES={
 blue:{ink:0x183751,cloth:0x186aae,trim:0x3baaf4,bright:0x9fdafe,metal:0x92aebf,edge:0xdbeaf3,eye:0x99f6ff},
 red:{ink:0x46203a,cloth:0xb02d48,trim:0xf05752,bright:0xffbd90,metal:0x997589,edge:0xffcd9a,eye:0xffbe68},
} as const;
const TEAM_ORDER: Team[]=['blue','red'];
const KINDS:MinionType[]=['melee','cannon','caster'];
const BODY={
  melee:{range:8.3,wind:.29,interval:.8,body:2.9,muzzle:4.8,inFlight:0},
  caster:{range:26,wind:.36,interval:1.5,body:2.1,muzzle:6.1,inFlight:72},
  cannon:{range:31,wind:.49,interval:1.17,body:3.7,muzzle:4.8,inFlight:90},
} as const;
const EPS=1e-7;
const clamp=T.MathUtils.clamp;

function shieldShape() {
  const s=new T.Shape();
  s.moveTo(-1.52,1.26);s.quadraticCurveTo(0,1.9,1.52,1.26);s.lineTo(1.45,-.43);
  s.quadraticCurveTo(1.22,-1.48,0,-2.04);s.quadraticCurveTo(-1.22,-1.48,-1.45,-.43);s.closePath();
  return new T.ExtrudeGeometry(s,{depth:.2,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.14,bevelThickness:.1,curveSegments:3});
}
function bladeShape() {
  const s=new T.Shape();s.moveTo(-.34,0);s.lineTo(.14,0);s.lineTo(.14,2.51);s.lineTo(-.09,3.03);s.lineTo(-.34,2.4);s.closePath();
  return new T.ExtrudeGeometry(s,{depth:.14,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.07,bevelThickness:.06,curveSegments:1});
}
const geometryFactories={
  box:()=>new T.BoxGeometry(1,1,1),
  ball:()=>new T.IcosahedronGeometry(1,1),
  diamond:()=>new T.OctahedronGeometry(1),
  taper:()=>new T.CylinderGeometry(.48,.63,1,7),
  cone:()=>new T.ConeGeometry(.58,1,8),
  disk:()=>new T.CylinderGeometry(.5,.5,1,12),
  ring:()=>new T.RingGeometry(.79,1,18).rotateX(-Math.PI/2),
  wheel:()=>new T.CylinderGeometry(.5,.5,1,12).rotateZ(Math.PI/2),
  shield:shieldShape,
  blade:bladeShape,
};
type Shape=keyof typeof geometryFactories;
type Surface='rough'|'metal'|'light';
type Part={node:T.Object3D;shape:Shape;surface:Surface;color:number};
type Rig={base:T.Object3D;torso:T.Object3D;legs:T.Object3D[];arms:T.Object3D[];wheels:T.Object3D[];weapon?:T.Object3D;parts:Part[]};
function rigFor(team:Team,kind:MinionType):Rig {
  const p=TEAM_PALETTES[team],base=new T.Object3D(),torso=new T.Object3D(),parts:Part[]=[],legs:T.Object3D[]=[],arms:T.Object3D[]=[],wheels:T.Object3D[]=[];
  base.add(torso);
  const top=kind==='caster'?5.84:kind==='cannon'?4.26:5.88;
  const deep=team==='blue'?0x11232e:0x29191f, hard=team==='blue'?0x526478:0x553e41;
  function piece(shape:Shape,color:number,xyz:number[],size:number[],parent=torso,surface:Surface='rough',rotate:number[]=[0,0,0]){
    const o=new T.Object3D();
    o.position.set(xyz[0],xyz[1],xyz[2]);o.scale.set(size[0],size[1],size[2]);o.rotation.set(rotate[0],rotate[1],rotate[2]);parent.add(o);
    parts.push({node:o,shape,surface,color});return o;
  }
  function hinge(x:number,y:number,z:number,parent=torso){
    const o=new T.Object3D();o.position.set(x,y,z);parent.add(o);return o;
  }
  const halo=piece('ring',p.trim,[0,.16,0],kind==='cannon'?[3.63,1,3.6]:[2.37,1,2.37],base,'light');
  halo.name='faction-ground-rim';
  if(kind==='cannon'){
    const ux=team==='blue'?.98:1.1;
    // Low timber chassis, free wheels, curved metal rails and articulated recoil mount.
    piece('box',deep,[0,1.68,0],[4.75,.95,6.5]);
    piece('box',hard,[0,2.08,-.7],[4.01,.63,4.68]);
    for(const x of [-2.44,2.44]){
      piece('box',p.metal,[x,2.31,-.55],[.31,.57,5.75],torso,'metal');
      const wheel=hinge(x*1.12,1.43,-.5);wheels.push(wheel);
      piece('wheel',deep,[0,0,0],[.63,2.89,2.89],wheel);
      piece('wheel',p.edge,[x>0?.34:-.34,0,0],[.17,2.69,2.69],wheel,'metal');
      piece('wheel',hard,[x>0?.45:-.45,0,0],[.18,2.26,2.26],wheel);
      for(let k=0;k<6;k++){
        const q=k*Math.PI/3;
        piece('box',p.metal,[x>0?.56:-.56,Math.sin(q)*.71,Math.cos(q)*.71],[.14,.25,1.27],wheel,'metal',[q,0,0]);
      }
      piece('wheel',p.trim,[x>0?.67:-.67,0,0],[.2,.79,.79],wheel);
    }
    piece('box',p.cloth,[0,2.64,-2.44],[3.29,1.56,.27]);
    piece('diamond',p.edge,[0,2.77,-2.59],[.68,.53,.11],torso,'metal');
    const gun=hinge(0,3.47,.43);
    piece('ball',p.metal,[0,0,-.63],[1.64,1.31,1.28],gun,'metal');
    piece('taper',p.metal,[0,.16,1.31],[2.45,3.32,2.45],gun,'metal',[Math.PI/2,0,0]);
    piece('disk',p.edge,[0,.16,2.83],[2.49,.46,2.49],gun,'metal',[Math.PI/2,0,0]);
    piece('disk',deep,[0,.16,3.1],[1.51,.12,1.51],gun,'rough',[Math.PI/2,0,0]);
    piece('disk',p.eye,[0,.16,3.18],[.54,.1,.54],gun,'light',[Math.PI/2,0,0]);
    piece('box',p.cloth,[0,2.82,2.96],[4.32,.78,.69]);
    piece('ball',p.cloth,[0,top,-2.1],[1.19,1.13,.87]);
    piece('ball',deep,[0,top,-1.34],[.59,.55,.23]);
    piece('box',p.eye,[0,top+.1,-1.11],[.48,.08,.07],torso,'light');
    base.scale.setScalar(ux);
    return {base,torso,legs,arms,wheels,weapon:gun,parts};
  }

  // Feet, greaves and cloth hinge independently, with an armor/robe silhouette from overhead.
  for(const x of [-.8,.8]){
    const leg=hinge(x,2.33,0);legs.push(leg);
    piece('taper',kind==='melee'?p.metal:p.ink,[0,-.86,0],[.82,1.68,.78],leg,kind==='melee'?'metal':'rough');
    piece('ball',deep,[0,-1.86,.37],[.59,.44,.91],leg);
    if(kind==='melee')piece('ball',p.edge,[0,-.63,.37],[.46,.55,.19],leg,'metal');
  }
  if(kind==='caster'){
    piece('taper',p.cloth,[0,2.79,0],[3.02,3.11,2.64]);
    piece('taper',p.trim,[0,1.4,0],[3.24,.42,2.86]);
    piece('ball',p.cloth,[0,4.39,-.13],[1.74,.78,1.31]);
    piece('shield',p.ink,[0,2.95,-1.08],[.77,.69,.38],torso,'rough',[.07,Math.PI,0]);
    piece('ball',p.cloth,[0,top,-.06],[1.43,1.52,1.28]);
    piece('cone',p.cloth,[0,top+1.29,-.44],[1.55,1.84,1.46],torso,'rough',[-.23,0,-.1]);
    piece('ball',p.trim,[0,top-.27,1.03],[.99,1.03,.4]);
    piece('ball',deep,[0,top-.26,1.31],[.78,.84,.26]);
  }else{
    piece('ball',p.ink,[0,3.75,0],[1.68,1.45,1.04]);
    piece('box',p.cloth,[0,2.73,.22],[2.83,.81,1.72]);
    piece('shield',p.metal,[0,4.1,.69],[.76,.64,.62],torso,'metal');
    piece('diamond',p.trim,[0,4.16,.91],[.58,.81,.22]);
    piece('ball',p.metal,[0,top,0],[1.42,1.31,1.23],torso,'metal');
    piece('box',p.edge,[0,top+.39,1.11],[2.14,.29,.32],torso,'metal',[.1,0,0]);
    piece('ball',deep,[0,top-.16,1.04],[1.05,.51,.31]);
    piece('cone',p.trim,[0,top+1.31,-.04],[.74,1.39,1.38],torso,'rough',[-.28,0,0]);
    if(team==='blue'){
      piece('cone',p.edge,[-1.07,top+.73,-.16],[.59,1.3,.72],torso,'metal',[0,0,.39]);
      piece('cone',p.edge,[1.07,top+.73,-.16],[.59,1.3,.72],torso,'metal',[0,0,-.39]);
    }else{
      piece('diamond',p.edge,[0,top+.54,1.03],[.37,.56,.18],torso,'metal');
      piece('cone',p.edge,[-1.14,top+.77,-.34],[.54,1.38,.57],torso,'metal',[-.2,0,.65]);
      piece('cone',p.edge,[1.14,top+.77,-.34],[.54,1.38,.57],torso,'metal',[-.2,0,-.65]);
    }
  }
  for(const x of [-.38,.38])piece('box',p.eye,[x,top-.19,kind==='caster'?1.50:1.30],[.36,.13,.13],torso,'light');
  for(const x of [-1.57,1.57]){
    const arm=hinge(x,4.51,.06);arms.push(arm);
    piece('ball',kind==='melee'?p.metal:p.cloth,[0,-.01,0],[.85,.81,.92],arm,kind==='melee'?'metal':'rough');
    piece('taper',p.ink,[0,-.91,.2],[.95,1.55,.96],arm,'rough',[-.25,0,0]);
    piece('ball',p.trim,[0,-1.61,.43],[.54,.55,.51],arm);
  }
  const weapon=hinge(.2,-1.52,.58,arms[1]);
  if(kind==='melee'){
    const block=hinge(-.34,-1.02,.65,arms[0]);block.rotation.y=-.26;
    piece('shield',p.edge,[0,0,0],[.86,.81,1.9],block,'metal');
    piece('shield',p.cloth,[0,.02,.41],[.75,.72,.47],block);
    piece('diamond',p.edge,[0,.12,.65],[.47,.72,.19],block,'metal');
    piece('ball',deep,[0,-.28,0],[.25,.47,.25],weapon);
    piece('box',p.metal,[0,.27,0],[1.26,.2,.32],weapon,'metal');
    piece('blade',p.edge,[.09,.33,0],[1.26,1.08,1.11],weapon,'metal');
    weapon.rotation.set(.4,0,-.29);
  }else{
    piece('taper',hard,[0,.88,0],[.42,5.13,.42],weapon);
    piece('disk',p.metal,[0,3.15,0],[.95,.27,.95],weapon,'metal');
    piece('cone',p.edge,[0,3.68,0],[1.08,.87,1.08],weapon,'metal',[Math.PI,0,0]);
    piece('diamond',p.eye,[0,4.04,0],[.64,.82,.64],weapon,'light');
    weapon.rotation.set(-.24,0,.23);
  }
  return {base,torso,legs,arms,wheels,weapon,parts};
}

type Batch={mesh:T.InstancedMesh;used:number;capacity:number};
class Batches {
  private geometry=new Map<Shape,T.BufferGeometry>();
  private buffers=new Map<string,Batch>();
  private materials:Record<Surface,T.Material>={
    rough:new T.MeshStandardMaterial({color:0xffffff,roughness:.76,flatShading:true}),
    metal:new T.MeshStandardMaterial({color:0xffffff,roughness:.54,metalness:.28,flatShading:true}),
    light:new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),
  };
  private color=new T.Color();
  constructor(private root:T.Group){}
  begin(){for(const batch of this.buffers.values())batch.used=0;}
  draw(shape:Shape,surface:Surface,color:number,matrix:T.Matrix4) {
    const key=shape+'-'+surface;
    let batch=this.buffers.get(key);
    if(!batch || batch.capacity===batch.used){
      let geo=this.geometry.get(shape);
      if(!geo){geo=geometryFactories[shape]();this.geometry.set(shape,geo);}
      const capacity=batch?batch.capacity*2:128,mesh=new T.InstancedMesh(geo,this.materials[surface],capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.name='Minion instances · '+key;mesh.frustumCulled=false;
      if(batch){
        mesh.instanceMatrix.array.set(batch.mesh.instanceMatrix.array);
        if(batch.mesh.instanceColor){
          mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
          mesh.instanceColor.array.set(batch.mesh.instanceColor.array);
        }
        this.root.remove(batch.mesh);batch.mesh.dispose();
      }
      this.root.add(mesh);
      batch={mesh,capacity,used:batch?.used??0};this.buffers.set(key,batch);
    }
    batch.mesh.setMatrixAt(batch.used,matrix);
    batch.mesh.setColorAt(batch.used,this.color.setHex(color));
    batch.used++;
  }
  end(){
    for(const {mesh,used} of this.buffers.values()){
      mesh.count=used;
      if(used){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
    }
  }
  dispose(){
    for(const {mesh}of this.buffers.values()){this.root.remove(mesh);mesh.dispose();}
    for(const g of this.geometry.values())g.dispose();
    for(const m of Object.values(this.materials))m.dispose();
  }
}
interface Track { lane:Lane; p:T.Vector3[]; s:number[]; length:number }
interface Pawn {
  id:number; wave:number; side:Team; kind:MinionType; lane:Track; s:number; offset:number; desiredOffset:number;
  pos:T.Vector3; priorPos:T.Vector3; heading:number; priorHeading:number; hp:number; maxHp:number; cooldown:number; walking:boolean; phase:number; walked:number; priorWalked:number;
  started:number; lastAttack:number; hitAt:number; dyingAt?:number; target?:number; pending?:{ target:number; at:number };
  rig:Rig;
}
interface Bolt { from:number; to:number; team:Team; strength:number; position:T.Vector3; previous:T.Vector3; speed:number }
interface Strike {source:number;target:number;damage:number}
const planar=(a:T.Vector3,b:T.Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
function track(path:RiftLanePath):Track {
  const p=path.points.filter((x,i)=>i===0||planar(x,path.points[i-1])>EPS).map(x=>x.clone()),s=[0];
  for(let i=1;i<p.length;i++)s[i]=s[i-1]+planar(p[i],p[i-1]);
  return {lane:path.lane,p,s,length:s[s.length-1]};
}
function segment(l:Track,s:number){
  let i=1;
  while(i+1<l.s.length&&l.s[i]<s)i++;
  return i;
}
function sample(l:Track,s:number,offset:number,to:T.Vector3,opt:RiftMinionOptions){
  const station=clamp(s,0,l.length),i=segment(l,station),a=l.p[i-1],b=l.p[i],length=(l.s[i]-l.s[i-1])||1;
  const t=(station-l.s[i-1])/length, dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
  to.lerpVectors(a,b,t);
  to.x+=offset*-dz;to.z+=offset*dx;
  const h=opt.heightAt?.(to.x,to.z);
  if(h!==undefined&&Number.isFinite(h))to.y=h;
  return Math.atan2(dx,dz);
}
const opposite=(x:Team)=>x==='blue'?'red':'blue';
const radianDelta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export interface RiftMinionSnapshot {
  elapsed:number; wave:number; alive:number; fighting:number; bolts:number; launched:number; hits:number; deaths:number;
  units: { id:number; lane:Lane; team:Team; kind:MinionType; wave:number; station:number; hp:number; state:'march'|'combat'|'fallen'|'staging' }[];
}
/** Independent Three.js visual approximation, advanced at 20 Hz regardless of paint rate. */
export function makeMinionWaves(paths:readonly RiftLanePath[],opt:RiftMinionOptions={}){
  const lanes=paths.map(track).filter(l=>l.length>8);
  const root=new T.Group();root.name='召唤师峡谷 · 三路兵线演示';
  const batch=new Batches(root),paint=new T.Object3D(),head=new T.Vector3(),vector=new T.Vector3(),viewPos=new T.Vector3();
  const plusZ=new T.Vector3(0,0,1);
  const stash:Record<string,Rig[]>={};
  let pawns:Pawn[]=[],shots:Bolt[]=[];
  let time=0,timeCarry=0,next=0,sequence=0,launched=0,hits=0,deaths=0,tick=0;
  let dirty=true;
  const acquire=(side:Team,kind:MinionType)=>(stash[side+kind]?.pop()??rigFor(side,kind));
  const release=(u:Pawn)=>{(stash[u.side+u.kind]??=[]).push(u.rig);};
  function firstContact(lane:Lane){
    const t=lanes.find(x=>x.lane===lane);
    return t?Math.ceil((WAVE_FIRST+(t.length-BODY.melee.range)/(BASE_SPEED*2))*10)/10:WAVE_FIRST;
  }
  function emitWave(w:WavePlan){
    const count={melee:w.melee,caster:w.caster,cannon:w.cannon};
    for(const lane of lanes)for(const side of TEAM_ORDER)for(const kind of KINDS)for(let i=0;i<count[kind];i++){
      const blue=side==='blue';
      const offset=(blue?1:-1)*(kind==='cannon'?0:(i-(count[kind]-1)*.5)*4.25);
      const lag=(kind==='melee'?0:kind==='cannon'?11:w.cannon?19:13)+i*.8;
      const s=blue?-lag:lane.length+lag;
      const id=++sequence,pos=new T.Vector3(),angle=sample(lane,s,offset,pos,opt)+(blue?0:Math.PI);
      const hp=rules.stats[kind].hp;
      pawns.push({id,wave:w.index,side,kind,lane,s,offset,desiredOffset:offset,pos,priorPos:pos.clone(),heading:angle,priorHeading:angle,hp,maxHp:hp,cooldown:0,walking:false,phase:id%17*.55,walked:0,priorWalked:0,started:-1,lastAttack:-5,hitAt:-5,rig:acquire(side,kind)});
    }
  }
  const deployed=(u:Pawn)=>u.s>=-EPS&&u.s<=u.lane.length+EPS;
  const alive=(u:Pawn|undefined):u is Pawn=>!!u&&u.hp>0;
  function simulationStep(){
    time=++tick*TICK;
    while(next<SCHEDULE.length&&SCHEDULE[next].at<=time+EPS)emitWave(SCHEDULE[next++]);
    const active=pawns.filter(alive),deployedPawns=active.filter(deployed),byId=new Map(active.map(u=>[u.id,u]));
    const byTeam=new Map<string,Pawn[]>();
    for(const u of deployedPawns){const key=u.lane.lane+u.side; const m=byTeam.get(key);if(m)m.push(u);else byTeam.set(key,[u]);}
    const strikes:Strike[]=[];
    const retained:Bolt[]=[];
    for(const bolt of shots){
      const target=byId.get(bolt.to);if(!target)continue;
      head.copy(target.pos);head.y+=BODY[target.kind].body+1.7;
      const room=head.distanceTo(bolt.position);
      if(room<=bolt.speed*TICK){strikes.push({source:bolt.from,target:bolt.to,damage:bolt.strength});continue;}
      bolt.previous.copy(bolt.position);
      bolt.position.lerp(head,bolt.speed*TICK/room);retained.push(bolt);
    }
    shots=retained;
    const moves:{unit:Pawn;next:number;offset:number;heading?:number}[]=[];
    for(const unit of active){
      const {lane,kind,side}=unit, sign=side==='blue'?1:-1, spec=BODY[kind];
      const foe=deployed(unit)?byTeam.get(lane.lane+opposite(side)):undefined;
      if(deployed(unit)&&unit.started<0)unit.started=time;
      if(unit.pending&&unit.pending.at<=time+EPS){
        const aiming=byId.get(unit.pending.target), amount=rules.stats[kind].damage;
        unit.pending=undefined;unit.lastAttack=time;
        if(aiming&&planar(aiming.pos,unit.pos)<=spec.range+2.4){
          if(spec.inFlight){
            const shot=unit.pos.clone();shot.y+=spec.muzzle;
            const toward=new T.Vector3(Math.sin(unit.heading),0,Math.cos(unit.heading)).multiplyScalar(kind==='cannon'?2.8:1);
            shot.add(toward);
            shots.push({from:unit.id,to:aiming.id,team:side,strength:amount,position:shot,previous:shot.clone().sub(toward),speed:spec.inFlight});launched++;
          } else strikes.push({source:unit.id,target:aiming.id,damage:amount});
        }
      }
      let target=foe?.find(v=>v.id===unit.target&&Math.abs(unit.s-v.s)<43&&planar(v.pos,unit.pos)<Math.max(36,spec.range+6));
      if(!target&&foe){
        let best=Math.max(36,spec.range+6);
        for(const f of foe){
          if(Math.abs(unit.s-f.s)>=43)continue;
          const d=planar(f.pos,unit.pos);
          if(d<best){best=d;target=f;}
        }
      }
      unit.target=target?.id;
      const enemyDistance=target?planar(unit.pos,target.pos):Infinity;
      if(target&&enemyDistance<=spec.range){
        if(!unit.pending&&unit.cooldown<=time+EPS){
          unit.pending={target:target.id,at:time+spec.wind};unit.cooldown=time+spec.interval;
        }
        moves.push({unit,next:unit.s,offset:unit.offset,heading:Math.atan2(target.pos.x-unit.pos.x,target.pos.z-unit.pos.z)});
        continue;
      }
      if(unit.pending){moves.push({unit,next:unit.s,offset:unit.offset});continue;}
      const east=target&&target.s<unit.s?-1:target&&target.s>unit.s?1:sign;
      // After the first wave, side-lane boost is an approximation of matched midpoint arrival.
      const mid=lanes.find(l=>l.lane==='mid');
      const adjusted=unit.wave>1&&time<MIDGAME&&lane.lane!=='mid'&&mid ? BASE_SPEED*Math.max(1,lane.length/mid.length) : BASE_SPEED;
      const onField=unit.s>=0&&unit.s<=lane.length;
      const step=adjusted*TICK;
      const proposed=unit.s+east*(target?Math.min(step,Math.abs(target.s-unit.s)):step);
      let offset=unit.offset;
      if(target&&Math.abs(target.s-unit.s)<spec.range+1)offset+=clamp(target.offset-unit.offset,-step*.8,step*.8);
      else offset+=clamp(unit.desiredOffset-unit.offset,-step*.3,step*.3);
      if(onField&&!target&&signedBoundary(unit,proposed)){
        // Stop at the enemy base; no structures/inhibitor state is simulated here.
        moves.push({unit,next:clamp(proposed,0,lane.length),offset});continue;
      }
      moves.push({unit,next:proposed,offset});
    }
    // Apply hits after both factions plan the same tick; launch order is deterministic.
    const summed=new Map<number,number>();
    for(const h of strikes)summed.set(h.target,(summed.get(h.target)??0)+h.damage);
    hits+=strikes.length;
    for(const [id,damage]of summed){const v=byId.get(id);if(v){
      v.hp=Math.max(0,v.hp-damage);v.hitAt=time;
      if(v.hp===0){v.dyingAt=time;v.pending=undefined;v.walking=false;deaths++;}
    }}
    for(const m of moves){
      const u=m.unit;if(!alive(u))continue;
      u.priorPos.copy(u.pos);u.priorHeading=u.heading;u.priorWalked=u.walked;
      u.walking=Math.abs(m.next-u.s)>EPS||Math.abs(m.offset-u.offset)>EPS;
      if(u.walking)u.walked+=Math.abs(m.next-u.s);
      u.s=m.next;u.offset=m.offset;
      const course=sample(u.lane,u.s,u.offset,u.pos,opt)+((u.side==='blue')?0:Math.PI);
      u.heading+=clamp(radianDelta(u.heading,m.heading??course),-.25,.25);
    }
    const keep:Pawn[]=[];
    for(const u of pawns){
      // The endpoint timeout avoids unbounded accumulation in the illustrative no-tower model.
      const atEnd=u.side==='blue'?u.s>=u.lane.length-EPS:u.s<=EPS;
      if((u.dyingAt!==undefined&&time-u.dyingAt>.78)||(atEnd&&time-u.started>145&&u.started>=0))release(u);
      else keep.push(u);
    }
    pawns=keep;dirty=true;
  }
  function signedBoundary(u:Pawn,s:number){return u.side==='blue'?s>u.lane.length:s<0;}
  function drawAt(shape:Shape,surface:Surface,color:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
    paint.position.set(x,y,z);paint.rotation.set(0,angle,0);paint.scale.set(w,h,d);paint.updateMatrix();
    batch.draw(shape,surface,color,paint.matrix);
  }
  function render(alpha=1){
    batch.begin();
    const drawTime=Math.max(0,time-TICK+alpha*TICK);
    for(const u of pawns){
      if(!deployed(u))continue;
      const {rig,kind}=u, age=u.dyingAt===undefined?0:time-u.dyingAt,p=TEAM_PALETTES[u.side];
      viewPos.copy(u.priorPos).lerp(u.pos,alpha);
      const heading=u.priorHeading+radianDelta(u.priorHeading,u.heading)*alpha;
      const walked=T.MathUtils.lerp(u.priorWalked,u.walked,alpha);
      const swing=u.walking?Math.sin(walked*.57+u.phase):0;
      const step=u.walking?Math.abs(Math.sin(walked*.57+u.phase)):0;
      const wind=u.pending?clamp(1-(u.pending.at-drawTime)/BODY[kind].wind,0,1):0;
      const recovery=clamp((drawTime-u.lastAttack)/.32,0,1);
      const strike=time-u.lastAttack>=0 ? Math.sin(Math.PI*.25 + recovery*Math.PI*.75)*(1-recovery) : 0;
      const factor=age?clamp(1-age/.82,.12,1):1;
      const scale=(kind==='cannon'&&u.side==='red'?1.1:1)*factor;
      rig.base.position.copy(viewPos);rig.base.position.y+=age*.7;
      rig.base.scale.setScalar(scale);rig.base.rotation.set(age*2.3,heading,-age*.75);
      rig.torso.position.set(0,step*.28,0);rig.torso.rotation.set(kind==='cannon'?0:-strike*.08,0,swing*.045);
      for(let i=0;i<rig.legs.length;i++)rig.legs[i].rotation.x=swing*(i===0?.51:-.51);
      if(rig.arms.length){
        rig.arms[0].rotation.set(.12-swing*.2,0,-.12);
        rig.arms[1].rotation.set((kind==='melee'?wind*1.30:-wind*.7)-strike*1.72+swing*.23,0,kind==='melee'?wind*-.5:.15);
      }
      for(const w of rig.wheels)w.rotation.x=walked/1.4;
      if(kind==='cannon'&&rig.weapon){rig.weapon.position.z=.43-strike*1.05;rig.weapon.rotation.x=-wind*.20+strike*.24;}
      rig.base.updateMatrixWorld(true);
      for(const part of rig.parts)batch.draw(part.shape,part.surface,part.color,part.node.matrixWorld);
      if(u.hp>0){
        const ratio=u.hp/u.maxHp, height=kind==='cannon'?7.0:9.05;
        const w=kind==='cannon'?5.7:4.5;
        drawAt('box','light',0x151925,viewPos.x,viewPos.y+height,viewPos.z,w,.16,.75);
        drawAt('box','light',p.trim,viewPos.x+(ratio-1)*w*.5,viewPos.y+height+.11,viewPos.z,w*ratio,.16,.51);
        if(time-u.hitAt<.13){
          const pulse=1+(time-u.hitAt)*6;
          drawAt('diamond','light',p.bright,u.pos.x,u.pos.y+BODY[kind].body+1.8,u.pos.z,pulse*.47,pulse*.60,pulse*.45,time*8);
        }
      }
    }
    for(const b of shots){
      const p=TEAM_PALETTES[b.team];
      vector.subVectors(b.position,b.previous);
      const len=Math.max(.25,vector.length());
      viewPos.copy(b.previous).lerp(b.position,alpha);
      paint.position.copy(viewPos).addScaledVector(vector,-.58);
      paint.quaternion.setFromUnitVectors(plusZ,vector.normalize());paint.scale.set(.51,.46,len*1.56);paint.updateMatrix();
      batch.draw('diamond','light',p.trim,paint.matrix);
      drawAt('diamond','light',p.eye,viewPos.x,viewPos.y,viewPos.z,.80,.66,.82,time*6);
    }
    batch.end();dirty=false;
  }
  function update(deltaSeconds:number){
    if(!Number.isFinite(deltaSeconds)||deltaSeconds<=0||time>=MAX_TIME)return;
    // Retain every sub-tick remainder so playback is independent of display timing.
    timeCarry+=Math.min(MAX_TIME-time,deltaSeconds);
    while(timeCarry+EPS>=TICK&&time<MAX_TIME){timeCarry-=TICK;simulationStep();}
    if(dirty||pawns.length||shots.length)render(clamp(timeCarry/TICK,0,1));
  }
  function reset(elapsedSeconds=0){
    for(const u of pawns)release(u);
    time=0;timeCarry=0;next=0;sequence=0;launched=0;hits=0;deaths=0;tick=0;
    pawns=[];shots=[];dirty=true;
    if(Number.isFinite(elapsedSeconds)&&elapsedSeconds>0)update(elapsedSeconds);
    render();
  }
  function snapshot():RiftMinionSnapshot{
    return {elapsed:time,wave:next,alive:pawns.filter(alive).length,fighting:pawns.filter(u=>alive(u)&&u.target!==undefined).length,bolts:shots.length,launched,hits,deaths,
      units:pawns.map(u=>({id:u.id,lane:u.lane.lane,team:u.side,kind:u.kind,wave:u.wave,station:u.s,hp:u.hp,state:!alive(u)?'fallen':!deployed(u)?'staging':u.target!==undefined?'combat':'march'}))};
  }
  return {root,update,reset,firstContact,snapshot,get elapsed(){return time;},dispose:()=>batch.dispose()};
}
