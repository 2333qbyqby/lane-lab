import {describe, expect, it} from 'vitest';
import {CHAMPIONS} from '../src/data/champions';
import {RULES} from '../src/data/rules';
import {deserializeScenario,parseScenario,serializeScenario} from '../src/data/scenario';
import type {Scenario} from '../src/engine/types';
const scenario:Scenario={version:1,id:'round-trip',name:'场景往返',rulesId:RULES[0].id,seed:74219,lane:'mid',duration:60,championId:CHAMPIONS[0].id,initial:'even',mode:'setup',policy:'idle',commands:[{time:2,type:'move',point:{x:460,y:460}},{time:3,type:'stop'}]};
describe('scene serialization',()=>{
 it('round-trips stable inputs and operation order',()=>expect(deserializeScenario(serializeScenario(scenario))).toEqual(scenario));
 it('blocks unknown rule packs and out-of-duration commands',()=>{
  expect(()=>parseScenario({...scenario,rulesId:'not-installed'})).toThrow();
  expect(()=>parseScenario({...scenario,commands:[{time:61,type:'stop'}]})).toThrow();
 });
 it('rejects unbounded or malformed imports',()=>{
  expect(()=>deserializeScenario(' '.repeat(500_001))).toThrow();
  expect(()=>parseScenario({...scenario,seed:Infinity})).toThrow();
  expect(()=>parseScenario({...scenario,commands:[{time:2,type:'move',point:{x:1001,y:0}}]})).toThrow();
 });
});
