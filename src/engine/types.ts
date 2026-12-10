export type Point = { x: number; y: number };
export type Team = 'blue' | 'red';
export type Lane = 'top' | 'mid' | 'bot';
export type MinionType = 'melee' | 'caster' | 'cannon';
export type UnitKind = MinionType | 'tower' | 'champion';
export type Evidence = 'VERIFIED' | 'APPROXIMATE' | 'UNVERIFIED' | 'UNSUPPORTED';
export interface UnitStats { hp:number; damage:number; range:number; speed:number; interval:number; windup:number; projectileSpeed:number; armor:number; magicResist?:number }
export interface Skill { id:string; name:string; shape:'target'|'circle'|'line'|'self'; range:number; radius:number; damage:number; cooldown:number; cost:number; castTime:number; damageType?:'physical'|'magic'|'true'; minionMultiplier?:number; source:string; status:Evidence; description:string; maxTargets?:number; innerRadius?:number; innerMultiplier?:number; onKillRefund?:boolean; projectileSpeed?:number }
export interface Champion { id:string; name:string; title?:string; stats:UnitStats; mana:number; skills:Skill[]; status:Evidence; source:string; limitations:string; growth?:Record<string,number>; passive?:'third-hit'; onKillRestore?:{hp:number; mana:number} }
export interface Rules { id:string; engineVersion:string; label:string; source:string; status:Evidence; tick:number; spawnFirst:number; spawnEvery:number; cannonEvery:number; meleeCount:number; casterCount:number; aggroRange:number; aggroSeconds:number; stats:Record<MinionType|'tower',UnitStats> }
export type Command = {time:number; type:'attack'; targetId:string} | {time:number; type:'move'; point:Point} | {time:number; type:'cast'; skillId:string; targetId?:string; point?:Point} | {time:number; type:'stop'} | {time:number; type:'damage'; targetId:string; amount:number} | {time:number; type:'policy'; policy:Policy} | {time:number; type:'set-hp'; targetId:string; hp:number};
export type Policy = 'idle'|'slow'|'fast'|'freeze';
export interface Scenario { version:1; id:string; name:string; rulesId:string; seed:number; lane:Lane; duration:number; championId:string; initial:'even'|'blue-extra'|'blue-low'|'tower'; mode:'setup'|'clock'; policy:Policy; commands:Command[]; initialHp?:Record<string,number> }
export interface Unit { id:string; team:Team; kind:UnitKind; pos:Point; hp:number; maxHp:number; targetId?:string; cooldown:number; state:string; stats:UnitStats; mana?:number; maxMana?:number; skills?:Record<string,number> }
export interface Projectile { id:string; sourceId:string; targetId:string; pos:Point }
export interface SimEvent { time:number; type:string; actorId?:string; targetId?:string; amount?:number; text:string }
export interface Frame {time:number; units:Unit[]; projectiles:Projectile[]; blueCount:number; redCount:number; blueHp:number; redHp:number; frontline:number|null; mana:number}
export interface Metrics { blueCount:number; redCount:number; blueHp:number; redHp:number; frontline:number|null; firstTowerTime:number|null; deaths:number; manaUsed:number; championPos?:Point; direction?:string; recallWindow?:string }
export interface Result {scenario:Scenario; frames:Frame[]; events:SimEvent[]; metrics:Metrics; signature:string}
