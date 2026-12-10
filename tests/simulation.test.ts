import { describe, expect, it } from 'vitest';
import { makeScenario, simulate, getFrame } from '../src/engine/sim';
import { distance } from '../src/engine/map';
import { CHAMPIONS } from '../src/data/champions';
import { getRules } from '../src/data/rules';
import type { Command, Frame, Point, Scenario, Unit } from '../src/engine/types';

const blue='blue-champion';
const target='red-w0-melee-2';
const member=(frame:Frame,id:string):Unit|undefined=>frame.units.find(u=>u.id===id);
const defaults=makeScenario({duration:24});
const start=simulate(makeScenario({duration:1})).frames[0];
const targetPoint=member(start,target)!.pos;
const champPoint=member(start,blue)!.pos;

describe('deterministic lane simulation',()=>{
  it('replays the same scenario exactly and leaves the original inputs untouched',()=>{
    const scenario=makeScenario({commands:[{time:1,type:'cast',skillId:'E',point:targetPoint}]});
    const pristine=structuredClone(scenario);
    const first=simulate(scenario), again=simulate(scenario);
    expect(again).toEqual(first);
    expect(scenario).toEqual(pristine);
    expect(first.frames.at(-1)?.time).toBe(scenario.duration);
    expect(getFrame(first,1.01).time).toBe(1);
  });
  it('rejects unknown rule packs, unsupported champion IDs and commands past the horizon',()=>{
    expect(()=>simulate(makeScenario({rulesId:'invented'}))).toThrow();
    expect(()=>simulate(makeScenario({championId:'not-a-champion'}))).toThrow();
    expect(()=>simulate(makeScenario({duration:1,commands:[{time:2,type:'stop'}]}))).toThrow();
  });
  it('spawns symmetric setup, handles count/HP variants, and moves actual minions to combat',()=>{
    const even=simulate(defaults);
    expect(even.frames[0]).toMatchObject({blueCount:6,redCount:6});
    expect(even.events.some(x=>x.type==='windup')).toBe(true);
    expect(even.events.some(x=>x.type==='projectile')).toBe(true);
    expect(even.events.some(x=>x.type==='hit')).toBe(true);
    expect(even.events.some(x=>x.type==='death')).toBe(true);
    expect(simulate(makeScenario({initial:'blue-extra',duration:1})).frames[0].blueCount).toBe(7);
    const low=simulate(makeScenario({initial:'blue-low',duration:1})).frames[0];
    expect(low.blueHp).toBeCloseTo(low.redHp*.6);
    const caster1=member(even.frames[0],'blue-w0-melee-1')!;
    const caster2=member(getFrame(even,3),'blue-w0-melee-1')!;
    expect(distance(caster1.pos,caster2.pos)).toBeGreaterThan(0);
  });
  it('uses versioned clock spawns and cannon cadence rather than a preset animation',()=>{
    const rules=getRules('lab-v1'), result=simulate(makeScenario({mode:'clock',duration:rules.spawnFirst+rules.spawnEvery*2}));
    expect(getFrame(result,rules.spawnFirst-.1).units.filter(u=>u.kind==='melee')).toHaveLength(0);
    expect(result.events.find(e=>e.type==='spawn')?.time).toBe(rules.spawnFirst);
    const firstCannon=result.events.find(e=>e.type==='spawn'&&e.actorId?.includes('cannon'));
    expect(firstCannon?.time).toBe(rules.spawnFirst+rules.spawnEvery*(rules.cannonEvery-1));
    const sensitivity=simulate(makeScenario({mode:'clock',rulesId:'lab-wave-30',duration:result.scenario.duration}));
    expect(sensitivity.events.find(e=>e.type==='spawn'&&e.actorId?.includes('cannon'))?.time).toBe(rules.spawnFirst+rules.spawnEvery);
  });
  it('records individual tower windup, launch, arrival, death and retargeting',()=>{
    const result=simulate(makeScenario({initial:'tower',duration:18}));
    const hits=result.events.filter(e=>e.type==='hit'&&e.actorId==='red-mid-t1');
    expect(hits.length).toBeGreaterThan(0);
    expect(result.events.some(e=>e.type==='tower-entry')).toBe(true);
    expect(new Set(hits.map(e=>e.targetId)).size).toBeGreaterThan(1);
    const first=hits[0];
    expect(result.events.some(e=>e.type==='projectile'&&e.actorId===first.actorId&&e.time<first.time)).toBe(true);
  });
  it('separates a champion attack from allied wave damage and cancels it in windup',()=>{
    const attack:Command={time:0,type:'attack',targetId:target};
    const result=simulate(makeScenario({duration:3,commands:[attack]}));
    const hit=result.events.find(e=>e.type==='hit'&&e.actorId===blue&&e.targetId===target)!;
    expect(hit.time).toBeGreaterThan(0);
    const cancelled=simulate(makeScenario({duration:3,commands:[attack,{time:.1,type:'stop'}]}));
    expect(cancelled.events.some(e=>e.type==='cancel'&&e.actorId===blue)).toBe(true);
    expect(cancelled.events.some(e=>e.type==='hit'&&e.actorId===blue)).toBe(false);
  });
  it('routes hero-on-hero aggro locally and does not treat skill AoE as targeted taunt',()=>{
    const enemy=member(start,'red-champion')!.pos;
    const attacker='red-champion';
    const move:Command={time:0,type:'move',point:{x:(champPoint.x+enemy.x)/2,y:(champPoint.y+enemy.y)/2}};
    const result=simulate(makeScenario({duration:4,championId:'Annie',commands:[move,{time:1.2,type:'cast',skillId:'Q',targetId:attacker}]}));
    expect(result.events.some(e=>e.type==='hit'&&e.actorId===blue&&e.targetId===attacker)).toBe(true);
    expect(result.events.some(e=>e.type==='aggro'&&e.targetId===blue&&e.actorId?.startsWith('red-w'))).toBe(true);
    const area=simulate(makeScenario({duration:2,commands:[{time:0,type:'cast',skillId:'E',point:enemy}]}));
    expect(area.events.some(e=>e.type==='hit'&&e.actorId===blue&&e.targetId===attacker)).toBe(true);
    expect(area.events.some(e=>e.type==='aggro'&&e.targetId===blue)).toBe(false);
  });
  it('computes comparison branches independently from a shared initial state',()=>{
    const base=makeScenario({initial:'blue-low',duration:20});
    const control=simulate(base);
    const useSkill=simulate({...base,commands:[{time:1,type:'cast',skillId:'E',point:targetPoint}]});
    expect(control.frames[0]).toEqual(useSkill.frames[0]);
    expect(control.metrics.manaUsed).toBe(0);
    expect(useSkill.metrics.manaUsed).toBeGreaterThan(0);
    expect(useSkill.signature).not.toBe(control.signature);
    expect(useSkill.metrics.redHp).not.toBe(control.metrics.redHp);
  });
  it('checks actual board geometry when moving and stops the commanded movement',()=>{
    const point:Point={x:champPoint.x-25,y:champPoint.y+10};
    const result=simulate(makeScenario({duration:5,commands:[{time:0,type:'move',point},{time:.5,type:'stop'}]}));
    const stop=member(getFrame(result,.5),blue)!.pos;
    expect(distance(champPoint,stop)).toBeGreaterThan(0);
    expect(distance(stop,point)).toBeGreaterThan(0);
    expect(member(getFrame(result,5),blue)?.pos).toEqual(stop);
  });
});

describe('six runnable champion specimens',()=>{
  for (const champion of CHAMPIONS) {
    const skill=champion.skills[0];
    it(`${champion.id} casts ${skill.id}, changes target health, and cannot immediately recast`,()=>{
      const action:Command={time:0,type:'cast',skillId:skill.id,targetId:target,point:targetPoint};
      const scenario:Scenario=makeScenario({championId:champion.id,duration:3,commands:[action,{...action,time:.1}]});
      const result=simulate(scenario);
      const effects=result.events.filter(e=>e.type==='hit'&&e.actorId===blue&&e.targetId?.startsWith('red-w'));
      expect(result.events.filter(e=>e.type==='cast').length).toBe(1);
      expect(result.events.some(e=>e.type==='rejected')).toBe(true);
      expect(effects.length).toBeGreaterThan(0);
      if(skill.maxTargets) expect(effects.length).toBeLessThanOrEqual(skill.maxTargets);
      if(skill.castTime>0) expect(effects[0].time).toBeGreaterThanOrEqual(skill.castTime);
    });
  }
  it('gives Annie refunds only on credited kills and Cho’Gath restores health from kills',()=>{
    const annie=simulate(makeScenario({championId:'Annie',duration:2,initialHp:{[target]:20},commands:[{time:0,type:'cast',skillId:'Q',targetId:target}]}));
    expect(annie.events.some(e=>e.type==='death'&&e.actorId===blue&&e.targetId===target)).toBe(true);
    expect(annie.events.some(e=>e.type==='passive'&&e.actorId===blue)).toBe(true);
    expect(annie.frames.at(-1)?.mana).toBe(annie.frames[0].units.find(u=>u.id===blue)?.maxMana);
    const cho=simulate(makeScenario({championId:'Chogath',duration:2,initialHp:{[target]:20,[blue]:300},commands:[{time:0,type:'cast',skillId:'Q',point:targetPoint}]}));
    expect(cho.events.some(e=>e.type==='passive'&&e.actorId===blue)).toBe(true);
    expect(member(cho.frames.at(-1)!,blue)?.hp).toBeGreaterThan(300);
  });
});
