import { MAP, clearSegment, distance, findPath, isWalkable, lanePath, visible } from './map';
import { getRules } from '../data/rules';
import { getChampion } from '../data/champions';
import { parseScenario } from '../data/scenario';
import type { Champion, Command, Frame, Metrics, MinionType, Point, Policy, Projectile, Result, Scenario, SimEvent, Skill, Team, Unit, UnitKind, UnitStats } from './types';

type Actor = Unit & {
  ready: number; target?: string; pending?: { id: string; finish: number };
  route?: Point[]; cursor: number; laneProgress: number; offset: number;
  forced?: { id: string; until: number }; explicit?: string; activeSkill?: ActiveSkill;
  recovery?: Record<string, number>; champion?: Champion;
};
type ActiveSkill = { skill: Skill; point: Point; targetId?: string; finish: number };
type InFlight = Projectile & { speed: number; damage: number; damageType: DamageType; refund?: Skill; label: string; taunt?: boolean };
type DamageType = 'physical' | 'magic' | 'true';
type Impact = Omit<InFlight, 'id' | 'pos' | 'speed'>;
const EPS = 1e-8;
const SAMPLE = .25;
const MINIONS: readonly UnitKind[] = ['melee', 'caster', 'cannon'];
const isMinion = (u: Unit): boolean => MINIONS.includes(u.kind);
const isAlive = (u: Unit | undefined): u is Actor => !!u && u.hp > EPS;
const order = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const round = (n: number) => Math.round(n * 1e6) / 1e6;
const clip = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const pos = (p: Point): Point => ({ x: round(p.x), y: round(p.y) });
const key = (u: Actor, name: string) => (u.recovery?.[name] ?? 0);
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });

type Track = { pts: Point[]; offsets: number[]; len: number };
function buildTrack(pts: Point[]): Track {
  const offsets = [0];
  for (let i = 1; i < pts.length; i++) offsets.push(offsets[i - 1] + distance(pts[i-1], pts[i]));
  return { pts, offsets, len: offsets[offsets.length - 1] };
}
function along(line: Track, at: number, offset = 0): Point {
  at = clip(at, 0, line.len);
  let i = 1;
  while (i < line.pts.length - 1 && line.offsets[i] < at) i++;
  const a = line.pts[i-1], b = line.pts[i], d = distance(a,b) || 1;
  const t = (at - line.offsets[i-1]) / d;
  return { x: a.x + (b.x-a.x)*t + (a.y-b.y)/d*offset, y: a.y + (b.y-a.y)*t + (b.x-a.x)/d*offset };
}
function project(line: Track, p: Point): number {
  let best = Infinity, out = 0;
  for (let i=1; i<line.pts.length; i++) {
    const a = line.pts[i-1], b = line.pts[i], edge = sub(b,a);
    const t = clip(dot(sub(p,a),edge) / (dot(edge,edge)||1), 0, 1);
    const error = distance({ x: a.x + t*edge.x, y: a.y+t*edge.y },p);
    if (error < best) { best = error; out = line.offsets[i-1] + t*(line.offsets[i]-line.offsets[i-1]); }
  }
  return out;
}
function toward(a: Point, b: Point, step: number): Point {
  const d = distance(a,b);
  if (d <= step + EPS) return { ...b };
  const r = step / d;
  return { x:a.x+(b.x-a.x)*r, y:a.y+(b.y-a.y)*r };
}
function makeActor(id: string, team: Team, kind: UnitKind, coords: Point, stats: UnitStats): Actor {
  return { id, team, kind, pos:coords, hp:stats.hp, maxHp:stats.hp, stats:{...stats}, cooldown:0, state:'idle', ready:0, cursor:0, laneProgress:0, offset:0 };
}
export function makeScenario(overrides: Partial<Scenario> = {}): Scenario {
  return { version:1, id:'fresh-scenario', name:'基准兵线', rulesId:'lab-v1', seed:74219, lane:'mid',
    duration:60, championId:'Lux', initial:'even', mode:'setup', policy:'idle', commands:[], ...overrides };
}
export function getFrame(result: Result, time: number): Frame {
  const { frames } = result;
  let low = 0, high = frames.length-1;
  while (low < high) {
    const middle = Math.ceil((low+high)/2);
    if (frames[middle].time <= time+EPS) low=middle;
    else high=middle-1;
  }
  return frames[low];
}
function hash(str: string): string {
  let out=2166136261;
  for (let i=0; i<str.length; i++) out=Math.imul(out ^ str.charCodeAt(i),16777619);
  return (out>>>0).toString(16).padStart(8,'0');
}
function seedOffset(seed: number, ordinal: number): number {
  let n=Math.imul((seed|0) ^ ordinal, 0x45d9f3b);
  n=Math.imul(n^(n>>>16), 0x45d9f3b);
  return (((n^(n>>>16))>>>0)/4294967296 - .5) * 1.6;
}
function damageFactor(defense: number): number {
  return defense >= 0 ? 100/(100+defense) : 2-100/(100-defense);
}

/** Pure fixed-step research simulation. Clock, geometry, and actions share world units and seconds. */
export function simulate(input: Scenario): Result {
  const scenario = parseScenario(input);
  const rules = getRules(scenario.rulesId);
  const player = getChampion(scenario.championId);
  const sampleStep = Math.max(1,Math.round(SAMPLE/rules.tick));
  const steps = Math.floor(scenario.duration/rules.tick + EPS);
  const line = buildTrack(lanePath(scenario.lane,'blue'));
  const towers=MAP.towers.filter(t => t.lane===scenario.lane);
  const center=line.len/2, opponents: Team[]=['blue','red'];
  const blueId='blue-champion', redId='red-champion';
  let policy: Policy = scenario.policy, time = 0, waveNo = 0, flightNo=0, nextAction=0;
  let nextWave = scenario.mode==='clock' ? rules.spawnFirst : rules.spawnEvery;
  let firstTowerTime: number|null=null, manaUsed = 0, deaths = 0;
  const towerReports = new Set<string>();
  const actors=new Map<string,Actor>();
  let flights: InFlight[]=[];
  const frames: Frame[]=[];
  const events: SimEvent[]=[];
  const actions=scenario.commands.map((action,i)=>({action,i})).sort((a,b)=>a.action.time-b.action.time || a.i-b.i);
  const log = (type:string, text:string, actorId?: string, targetId?:string, amount?:number) =>
    events.push({time, type, text, actorId, targetId, amount: amount===undefined ? undefined : round(amount)});
  const det = (a: Actor, b: Actor) => distance(a.pos,b.pos);
  const targetValid = (a:Actor,b:Actor|undefined,range=Infinity): boolean => isAlive(b) && a.team!==b.team && det(a,b)<=range+EPS && clearSegment(a.pos,b.pos);
  const join = (unit: Actor) => {
    const custom = scenario.initialHp?.[unit.id];
    if(custom!==undefined && Number.isFinite(custom)) unit.hp=clip(custom,0,unit.maxHp);
    actors.set(unit.id,unit);
  };
  for (const tower of towers) join(makeActor(tower.id,tower.team,'tower',{...tower.pos},rules.stats.tower));
  function addChampion(id:string, team:Team, progress:number, offset:number) {
    const position=along(line,progress,offset);
    const a=makeActor(id,team,'champion',isWalkable(position)?position:along(line,progress),player.stats);
    a.maxMana=player.mana; a.mana=player.mana; a.champion=player; a.recovery={};
    join(a);
  }
  const towerFight=scenario.initial==='tower'?towers.find(t=>t.team==='red'):undefined;
  const encounter=towerFight ? project(line,towerFight.pos)-rules.stats.tower.range*.55 : center;
  addChampion(blueId,'blue',encounter-22,-7);
  addChampion(redId,'red',encounter+22,12);
  function spawn(group:number, preset:boolean) {
    for(const team of opponents) {
      const sign=team==='blue'?1:-1;
      const types: MinionType[]=[...Array<MinionType>(rules.meleeCount).fill('melee'),...Array<MinionType>(rules.casterCount).fill('caster')];
      if(preset ? scenario.initial==='tower' : group%rules.cannonEvery===0) types.push('cannon');
      if(preset && team==='blue' && scenario.initial==='blue-extra') types.push('melee');
      const counters={melee:0,caster:0,cannon:0};
      for(const kind of types) {
        const form=++counters[kind];
        const depth=preset ? 7+(kind==='melee'?0:kind==='caster'?16:8)+(form===4?6:0) : 3+(kind==='melee'?0:kind==='caster'?16:8);
        const station=preset?encounter-sign*depth:team==='blue'?depth:line.len-depth;
        const offset=sign*((form-2)*6+seedOffset(scenario.seed,group*17+form));
        const position=along(line,station,offset);
        const a=makeActor(`${team}-w${group}-${kind}-${form}`,team,kind,isWalkable(position)?position:along(line,station),rules.stats[kind]);
        a.offset=offset; a.laneProgress=station; a.state='march';
        if(preset && team==='blue' && scenario.initial==='blue-low') a.hp*=.6;
        join(a);
        log('spawn','小兵生成',a.id);
      }
    }
  }
  if(scenario.mode==='setup') spawn(0,true);

  function reject(command: Command, reason: string) {
    log('rejected',`${command.type} 未执行：${reason}`,blueId,'targetId' in command ? command.targetId : undefined);
  }
  function cancel(a:Actor) {
    if(a.pending) log('cancel','取消攻击前摇',a.id,a.pending.id);
    a.pending=undefined;
    a.explicit=undefined;
    a.target=undefined;
  }
  function championsHelp(attacker:Actor, target:Actor) {
    if(attacker.kind!=='champion'||target.kind!=='champion') return;
    for(const a of actors.values()) {
      if(!isAlive(a)||a.team!==target.team||a.kind==='champion') continue;
      const radius=a.kind==='tower'?a.stats.range:rules.aggroRange;
      if(det(a,target)>radius || !visible(a.pos,attacker.pos,radius)) continue;
      if(a.forced?.id!==attacker.id) log('aggro','附近单位响应求援',a.id,attacker.id);
      a.forced={id:attacker.id,until:time+rules.aggroSeconds};
    }
  }
  function takeHit(hit:Impact) {
    const target=actors.get(hit.targetId), attacker=actors.get(hit.sourceId);
    if(!isAlive(target)) return;
    const defense=hit.damageType==='magic' ? target.stats.magicResist??0 : target.stats.armor;
    const amount=Math.max(0,hit.damage*(hit.damageType==='true'?1:damageFactor(defense)));
    const actual=Math.min(amount,target.hp);
    if(hit.taunt && isAlive(attacker)) championsHelp(attacker,target);
    target.hp=Math.max(0,target.hp-amount);
    log('hit',hit.label,hit.sourceId,target.id,actual);
    if(target.hp<=EPS) {
      target.hp=0; target.state='dead'; target.pending=undefined; target.activeSkill=undefined; target.target=undefined;
      deaths++;
      log('death','单位阵亡',hit.sourceId,target.id);
      if(isAlive(attacker) && attacker.champion) {
        const restore=attacker.champion.onKillRestore;
        if(restore) {
          attacker.hp=Math.min(attacker.maxHp,attacker.hp+restore.hp);
          attacker.mana=Math.min(attacker.maxMana??0,(attacker.mana??0)+restore.mana);
          log('passive','击杀恢复生命与法力',attacker.id,target.id,restore.hp);
        }
        if(hit.refund?.onKillRefund) {
          attacker.mana=Math.min(attacker.maxMana??0,(attacker.mana??0)+hit.refund.cost);
          if(attacker.recovery) attacker.recovery[hit.refund.id]=time+Math.max(0,key(attacker,hit.refund.id)-time)*.5;
          log('passive','击杀返还技能法力并缩短剩余冷却',attacker.id,target.id,hit.refund.cost);
        }
      }
    }
  }
  function strike(impact: Impact, from: Point, speed: number, immediate: Impact[]) {
    if(speed > EPS) {
      flights.push({ ...impact, id:`shot-${++flightNo}`, pos:{...from}, speed });
      log('projectile','弹道发射',impact.sourceId,impact.targetId);
    } else immediate.push(impact);
  }
  function useCommand(command:Command) {
    const a=actors.get(blueId);
    if(command.type==='set-hp'||command.type==='damage') {
      const target=actors.get(command.targetId);
      if(!isAlive(target)) return reject(command,'目标不存在或已阵亡');
      if(command.type==='set-hp') {
        const hp=clip(command.hp,0,target.maxHp);
        log('edit','实验干预：修改当前生命值',blueId,target.id,hp);
        if(hp>EPS) target.hp=hp;
        else takeHit({sourceId:'research-edit',targetId:target.id,damage:target.hp,damageType:'true',label:'实验干预'});
      } else takeHit({sourceId:'research-edit',targetId:target.id,damage:command.amount,damageType:'true',label:'实验干预'});
      return;
    }
    if(command.type==='policy') { policy=command.policy; if(isAlive(a)) cancel(a); log('policy',`改用行动策略：${policy}`,blueId); return; }
    if(!isAlive(a)) return reject(command,'英雄已经阵亡');
    if(command.type==='stop') {
      cancel(a); a.route=undefined; policy='idle'; a.state='idle'; log('stop','停止移动与普通攻击',a.id); return;
    }
    if(command.type==='move') {
      if(a.activeSkill) return reject(command,'施法过程中');
      const route=findPath(a.pos,command.point);
      if(route.length<2) return reject(command,'没有可达路径');
      cancel(a); a.route=route; a.cursor=1; a.state='move'; log('move','开始按空间路径移动',a.id); return;
    }
    if(command.type==='attack') {
      const target=actors.get(command.targetId);
      if(!isAlive(target)||a.team===target.team) return reject(command,'请选择存活的敌方目标');
      if(a.activeSkill) return reject(command,'施法过程中');
      cancel(a); a.explicit=target.id; a.route=undefined; log('command','下达普通攻击指令',a.id,target.id); return;
    }
    const skill=(a.champion?.skills??[]).find(s=>s.id.toLowerCase()===command.skillId.toLowerCase());
    if(!skill || skill.status==='UNSUPPORTED') return reject(command,'该技能尚未支持');
    if(a.activeSkill || key(a,skill.id)>time+EPS) return reject(command,'技能施放中或正在冷却');
    if((a.mana??0)<skill.cost-EPS) return reject(command,'法力不足');
    const enemy=command.targetId?actors.get(command.targetId):undefined;
    let point=skill.shape==='self'?a.pos:command.point??enemy?.pos;
    if(!point && skill.shape!=='target') {
      const closest=[...actors.values()].filter(u=>u.team!==a.team && isAlive(u) && isMinion(u) && det(a,u)<=skill.range)
        .sort((u,v)=>det(a,u)-det(a,v) || order(u.id,v.id))[0];
      point=closest?.pos;
    }
    if(skill.shape==='target' && (!isAlive(enemy)||!targetValid(a,enemy,skill.range)||enemy.kind==='tower')) return reject(command,'目标不在施法范围内');
    if(!point || (skill.shape!=='self' && distance(a.pos,point)>skill.range+EPS)) return reject(command,'施法地点不在范围内');
    if(skill.shape==='line' && distance(a.pos,point)<EPS) return reject(command,'直线技能需要方向');
    cancel(a); a.route=undefined;
    a.mana=(a.mana??0)-skill.cost;
    manaUsed+=skill.cost;
    if(a.recovery) a.recovery[skill.id]=time+skill.cooldown;
    a.activeSkill={skill, targetId:enemy?.id,point:{...point},finish:time+skill.castTime};
    a.state='casting'; log('cast',`施放 ${skill.name}`,a.id,enemy?.id,skill.cost);
  }
  function finishSkill(a: Actor, cast: ActiveSkill, immediate: Impact[]) {
    const {skill,point,targetId}=cast;
    const enemies=[...actors.values()].filter(u=>u.team!==a.team && isAlive(u) && u.kind!=='tower');
    let ordered: Actor[]=[];
    const ray=sub(point,a.pos), rayLen=distance(point,a.pos);
    const axis=rayLen>EPS?{x:ray.x/rayLen,y:ray.y/rayLen}:{x:0,y:0};
    if(skill.shape==='target') {
      ordered=enemies.filter(u=>u.id===targetId);
    } else if(skill.shape==='line') {
      ordered=enemies.filter(u => {
        const d=sub(u.pos,a.pos), parallel=dot(d,axis);
        return parallel>=-EPS && parallel<=skill.range+EPS && Math.abs(d.x*axis.y-d.y*axis.x)<=skill.radius+EPS;
      }).sort((u,v)=>dot(sub(u.pos,a.pos),axis)-dot(sub(v.pos,a.pos),axis)||order(u.id,v.id));
    } else {
      const c=skill.shape==='self'?a.pos:point;
      ordered=enemies.filter(u=>distance(c,u.pos)<=skill.radius+EPS)
        .sort((u,v)=>distance(c,u.pos)-distance(c,v.pos)||order(u.id,v.id));
    }
    if(skill.maxTargets!==undefined) ordered=ordered.slice(0,skill.maxTargets);
    if(!ordered.length) log('miss',`${skill.name} 未命中`,a.id);
    for(const u of ordered) {
      const inner=skill.shape==='self' && skill.innerRadius!==undefined && distance(a.pos,u.pos)<skill.innerRadius;
      const damage=skill.damage*(inner?(skill.innerMultiplier??1):1)*(isMinion(u)?(skill.minionMultiplier??1):1);
      strike({ sourceId:a.id,targetId:u.id,damage,damageType:skill.damageType??'magic',refund:skill,label:skill.name,taunt:skill.shape==='target' },a.pos,skill.projectileSpeed??0,immediate);
    }
  }
  function chooseTarget(a:Actor, active:Actor[]): Actor|undefined {
    const force=a.forced;
    if(force && force.until>=time-EPS) {
      const forced=actors.get(force.id);
      if(targetValid(a,forced,a.kind==='tower'?a.stats.range:rules.aggroRange))
        return forced;
    }
    const current=a.target?actors.get(a.target):undefined;
    const range=a.kind==='tower'?a.stats.range:Math.max(rules.aggroRange,a.stats.range);
    if(current && targetValid(a,current,range) && current.kind!=='champion') return current;
    const priority=(u:Actor)=>{
      if(a.kind==='tower') return u.kind==='cannon'?0:u.kind==='melee'?1:u.kind==='caster'?2:u.kind==='champion'?3:4;
      return isMinion(u)?0:u.kind==='tower'?1:2;
    };
    return active.filter(u=>targetValid(a,u, range) && (u.kind!=='champion' || a.kind==='tower' || visible(a.pos,u.pos,range)) && !(a.kind==='tower' && u.kind==='tower'))
      .sort((u,v)=>priority(u)-priority(v)||det(a,u)-det(a,v)||order(u.id,v.id))[0];
  }
  function assign(a:Actor,target?:Actor) {
    if(a.target!==target?.id && target) log('target','选定攻击目标',a.id,target.id);
    a.target=target?.id;
  }
  function prepAttack(a:Actor, target:Actor) {
    a.state='attack';
    if(a.ready>time+EPS || a.pending || !targetValid(a,target,a.stats.range)) return;
    a.pending={id:target.id,finish:time+a.stats.windup};
    a.ready=time+a.stats.interval;
    log('windup','攻击前摇开始',a.id,target.id);
  }
  function follow(a:Actor, step:number) {
    const route=a.route;
    if(!route) return false;
    while(a.cursor<route.length && step>EPS) {
      const goal=route[a.cursor], dist=distance(a.pos,goal);
      if(dist>step+EPS) { a.pos=toward(a.pos,goal,step); return true; }
      a.pos={...goal}; a.cursor++; step-=dist;
    }
    if(a.cursor>=route.length) a.route=undefined;
    return true;
  }
  function advanceChampion(a: Actor, active: Actor[]) {
    if(a.activeSkill||a.pending) return;
    if(a.id!==blueId) { a.state='idle'; return; }
    if(follow(a,a.stats.speed*rules.tick)) { a.state='move'; return; }
    const explicit=a.explicit?actors.get(a.explicit):undefined;
    if(isAlive(explicit)) {
      if(targetValid(a,explicit,a.stats.range)) {
        assign(a,explicit); prepAttack(a,explicit);
      } else {
        const route=findPath(a.pos,explicit.pos);
        if(route.length>1) {
          a.state='move';
          a.route=route; a.cursor=1; follow(a,a.stats.speed*rules.tick);
          a.route=undefined;
        }
      }
      return;
    }
    a.explicit=undefined;
    if(policy==='idle') { a.state='idle'; assign(a); return; }
    let targets=active.filter(u=>isMinion(u) && targetValid(a,u,a.stats.range));
    const incoming=(u:Actor)=>flights.filter(f=>f.targetId===u.id).reduce((v,f)=>v+f.damage*damageFactor(u.stats.armor),0);
    if(policy==='slow'||policy==='freeze') {
      targets=targets.filter(u => u.hp-incoming(u)>EPS && u.hp<=a.stats.damage*damageFactor(u.stats.armor)+EPS);
      if(policy==='freeze') {
        const blue=active.filter(u=>u.team==='blue' && isMinion(u) && det(a,u)<rules.aggroRange*2).length;
        const red=active.filter(u=>u.team==='red' && isMinion(u) && det(a,u)<rules.aggroRange*2).length;
        if(red-blue<=2) targets=[];
      }
    }
    const selected=targets.sort((u,v)=>u.hp-v.hp||det(a,u)-det(a,v)||order(u.id,v.id))[0];
    assign(a,selected);
    if(selected) prepAttack(a,selected); else a.state='idle';
  }
  function advanceNonChampion(a:Actor, active:Actor[]) {
    if(a.pending) return;
    const target=chooseTarget(a,active);
    assign(a,target);
    if(target && targetValid(a,target,a.stats.range)) { prepAttack(a,target); return; }
    if(a.kind==='tower') { a.state='idle'; return; }
    const step=a.stats.speed*rules.tick;
    const old=a.pos;
    if(target && det(a,target)>a.stats.range) {
      const next=toward(old,target.pos,Math.min(step,det(a,target)-a.stats.range));
      if(clearSegment(old,next)) { a.pos=next; a.state='chase'; return; }
    }
    const sign=a.team==='blue'?1:-1;
    // Recover the closest lane station after an aggro detour; walk to the next path point.
    const here=project(line,old);
    const desired=clip(Math.max(a.laneProgress*sign,here*sign)*sign+sign*step,0,line.len);
    const look=along(line,desired,a.offset);
    const next=toward(old,look,step);
    const centerNext=toward(old,along(line,desired),step);
    const recover=toward(old,along(line,here),step);
    if(clearSegment(old,next)) a.pos=next;
    else if(clearSegment(old,centerNext)) a.pos=centerNext;
    else if(clearSegment(old,recover)) a.pos=recover;
    a.laneProgress=project(line,a.pos);
    const stop=(sign===1? a.laneProgress>=line.len-EPS : a.laneProgress<=EPS);
    a.state=stop?'lane-end':'march';
  }
  function makeFrame(): Frame {
    const living=[...actors.values()].filter(isAlive);
    const friendly=living.filter(u=>u.team==='blue'&&isMinion(u));
    const hostile=living.filter(u=>u.team==='red'&&isMinion(u));
    const k=(a:Actor)=>project(line,a.pos);
    const a=friendly.length?Math.max(...friendly.map(k)):null;
    const b=hostile.length?Math.min(...hostile.map(k)):null;
    const frontline=a===null?b:b===null?a:(a+b)/2;
    const units=living.map((u):Unit=>({
      id:u.id,team:u.team,kind:u.kind,pos:pos(u.pos),hp:round(u.hp),maxHp:u.maxHp,targetId:u.pending?.id??u.target,
      cooldown:round(Math.max(0,u.ready-time)),state:u.state,stats:{...u.stats},mana:u.mana===undefined?undefined:round(u.mana),maxMana:u.maxMana,
      skills:u.recovery?Object.fromEntries((u.champion?.skills??[]).map(s=>[s.id,round(Math.max(0,key(u,s.id)-time))])):undefined,
    }));
    return {
      time,units,projectiles:flights.map(f=>({id:f.id,sourceId:f.sourceId,targetId:f.targetId,pos:pos(f.pos)})),
      blueCount:friendly.length,redCount:hostile.length,
      blueHp:round(friendly.reduce((sum,u)=>sum+u.hp,0)),redHp:round(hostile.reduce((sum,u)=>sum+u.hp,0)),
      frontline:frontline===null?null:round(frontline/line.len*100),mana:round(actors.get(blueId)?.mana??0),
    };
  }
  for(let tick=0;tick<=steps;tick++) {
    time=round(tick*rules.tick);
    while(time+EPS>=nextWave) {
      spawn(++waveNo,false);
      nextWave+=rules.spawnEvery;
    }
    while(nextAction<actions.length && actions[nextAction].action.time<=time+EPS) useCommand(actions[nextAction++].action);
    // Resolve airborne impacts and simultaneous windup completions before making new decisions.
    const impacts: Impact[]=[];
    const remaining: InFlight[]=[];
    for(const f of flights) {
      const target=actors.get(f.targetId);
      if(!isAlive(target)) { log('miss','弹道失去目标',f.sourceId,f.targetId); continue; }
      const step=f.speed*rules.tick;
      if(distance(f.pos,target.pos)<=step+EPS) impacts.push(f);
      else { f.pos=toward(f.pos,target.pos,step); remaining.push(f); }
    }
    flights=remaining;
    for(const hit of impacts) takeHit(hit);
    const immediate: Impact[]=[];
    for(const a of actors.values()) {
      if(!isAlive(a)) continue;
      if(a.activeSkill && a.activeSkill.finish<=time+EPS) {
        const cast=a.activeSkill; a.activeSkill=undefined; a.state='idle'; finishSkill(a,cast,immediate);
      }
      const windup=a.pending;
      if(!windup||windup.finish>time+EPS) continue;
      a.pending=undefined;
      if(a.explicit===windup.id) a.explicit=undefined;
      const enemy=actors.get(windup.id);
      if(!isAlive(enemy)||!targetValid(a,enemy,a.stats.range)) { log('miss','前摇结束时目标不可达',a.id,windup.id); continue; }
      const damage=a.stats.damage;
      strike({ sourceId:a.id,targetId:enemy.id,damage,damageType:'physical',label:'普通攻击',taunt:true },a.pos,a.stats.projectileSpeed,immediate);
    }
    for(const hit of immediate) takeHit(hit);
    const active=[...actors.values()].filter(isAlive);
    for(const t of active) if(t.kind==='tower'&&!towerReports.has(t.id)) {
      const unit=active.find(u=>isMinion(u)&&targetValid(t,u,t.stats.range));
      if(unit) {
        if(firstTowerTime===null) firstTowerTime=time;
        towerReports.add(t.id); log('tower-entry','小兵首次进入防御塔攻击范围',unit.id,t.id);
      }
    }
    if(tick%sampleStep===0 || tick===steps) frames.push(makeFrame());
    if(tick===steps) break;
    for(const a of active) {
      if(a.kind==='champion') advanceChampion(a,active);
      else advanceNonChampion(a,active);
    }
  }
  const first=frames[0], end=frames[frames.length-1];
  const frontlineDelta=first.frontline===null||end.frontline===null?null:end.frontline-first.frontline;
  const metrics: Metrics={
    blueCount:end.blueCount,redCount:end.redCount,blueHp:end.blueHp,redHp:end.redHp,frontline:end.frontline,firstTowerTime,deaths,manaUsed:round(manaUsed),
    championPos:end.units.find(u=>u.id===blueId)?.pos,
    direction:frontlineDelta===null?'无兵线':Math.abs(frontlineDelta)<1?'基本持平':frontlineDelta>0?'向红方推进':'向蓝方推进',
    recallWindow:'未评估（未建模敌方回线与召回风险）',
  };
  return {scenario,frames,events,metrics,signature:hash(JSON.stringify({frames,events,metrics}))};
}
