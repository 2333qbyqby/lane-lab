import { describe, it, expect } from 'vitest';
import { InstancedMesh, Vector3 } from 'three';
import {makeMinionWaves,riftWaveSchedule,type RiftLanePath} from '../src/rift/minions';

const paths: RiftLanePath[] = [
  {lane:'mid',points:[new Vector3(-349,2,353),new Vector3(0,2,0),new Vector3(349,2,-353)]},
  {lane:'top',points:[new Vector3(-349,2,353),new Vector3(-370,2,-330),new Vector3(349,2,-353)]},
  {lane:'bot',points:[new Vector3(-349,2,353),new Vector3(370,2,330),new Vector3(349,2,-353)]},
];
describe('Rift scale-model skirmishes',()=>{
  it('calculates opening and phase-transition wave configurations',()=>{
    const opening=riftWaveSchedule(91);
    expect(opening.map(w=>[w.at,w.melee,w.caster,w.cannon])).toEqual([[30,3,3,0],[60,3,3,0],[90,3,3,1]]);
    const late=riftWaveSchedule(1812);
    expect(late.find(w=>w.at===840)).toMatchObject({melee:3,caster:3,cannon:0});
    expect(late.find(w=>w.at===865)).toMatchObject({melee:2,caster:3,cannon:1});
    expect(late.at(-1)).toMatchObject({at:1810,melee:3,caster:2,cannon:1});
  });
  it('launches six near-varying members per team per lane at 0:30',()=>{
    const waves=makeMinionWaves(paths);
    expect(waves.snapshot().alive).toBe(0);
    waves.update(29.95);
    expect(waves.snapshot().alive).toBe(0);
    waves.update(.05);
    expect(waves.snapshot()).toMatchObject({wave:1,alive:36});
    for(const lane of ['mid','top','bot']){
      for(const team of ['blue','red']){
        const u=waves.snapshot().units.filter(x=>x.lane===lane&&x.team===team);
        expect(u.map(x=>x.kind)).toEqual(['melee','melee','melee','caster','caster','caster']);
      }
    }
    expect(waves.firstContact('mid')).toBeLessThan(waves.firstContact('top'));
    waves.dispose();
  });
  it('halts opposing marching formations, launches bolts, lands hits, and loses units',()=>{
    const waves=makeMinionWaves(paths);
    waves.reset(waves.firstContact('mid')+2);
    const a=waves.snapshot();
    const blue=a.units.filter(u=>u.lane==='mid'&&u.wave===1&&u.team==='blue');
    const red=a.units.filter(u=>u.lane==='mid'&&u.wave===1&&u.team==='red');
    expect(a.fighting).toBeGreaterThan(0);
    expect(a.launched).toBeGreaterThan(0);
    expect(a.hits).toBeGreaterThan(0);
    expect(Math.max(...blue.map(u=>u.station))).toBeLessThan(Math.min(...red.map(u=>u.station)));
    waves.update(24);
    expect(waves.snapshot().deaths).toBeGreaterThan(0);
    waves.dispose();
  });
  it('keeps playback deterministic across sub-tick frame cadences and time jumps',()=>{
    const a=makeMinionWaves(paths),b=makeMinionWaves(paths);
    a.reset(41);
    for(let i=0;i<800;i++)b.update(.05125);
    expect(b.snapshot()).toEqual(a.snapshot());
    a.reset(0);
    expect(a.snapshot()).toEqual({elapsed:0,wave:0,alive:0,fighting:0,bolts:0,launched:0,hits:0,deaths:0,units:[]});
    expect(a.root.children.every(o=>o instanceof InstancedMesh&&o.count===0)).toBe(true);
    a.dispose();b.dispose();
  });
  it('renders detailed melee, hood and siege geometry in a bounded number of instanced batches',()=>{
    const waves=makeMinionWaves(paths);
    waves.reset(91.5);
    const a=waves.snapshot(),batches=waves.root.children as InstancedMesh[];
    expect(a.units.filter(u=>u.wave===3&&u.kind==='cannon')).toHaveLength(6);
    expect(batches.every(o=>o.isInstancedMesh)).toBe(true);
    expect(batches.some(o=>o.name.includes('shield')&&o.count>0)).toBe(true);
    expect(batches.some(o=>o.name.includes('blade')&&o.count>0)).toBe(true);
    expect(batches.some(o=>o.name.includes('wheel')&&o.count>0)).toBe(true);
    expect(batches.length).toBeLessThan(30);
    waves.dispose();
  });
});
