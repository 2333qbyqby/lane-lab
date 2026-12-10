import {describe,expect,it} from 'vitest';
import {EXTENT,lanePaths,makeRift,tile} from '../src/rift/terrain';

describe('Rift terrain reference',()=>{
 it('keeps each simulated lane centerline off the reference cliff and void pixels',()=>{
  for(const {points} of lanePaths()){
   expect(points.length).toBeGreaterThan(100);
   for(let i=1;i<points.length;i++)for(let j=0;j<=8;j++){
    const p=points[i-1].clone().lerp(points[i],j/8);
    const kind=tile((p.x/EXTENT+.5)*256,(p.z/EXTENT+.5)*256);
    if(kind===2||kind===0)throw new Error(`Lane enters model boundary at ${p.x}, ${p.z} (${kind})`);
   }
  }
 });
 it('switches season without altering terrain vertex positions',()=>{
  const {terrain,season}=makeRift();
  const base=Array.from(terrain.geometry.attributes.position.array), regular=Array.from(terrain.geometry.attributes.color.array);
  season(true);
  expect(Array.from(terrain.geometry.attributes.position.array)).toEqual(base);
  expect(Array.from(terrain.geometry.attributes.color.array)).not.toEqual(regular);
  season(false);
  expect(Array.from(terrain.geometry.attributes.color.array)).toEqual(regular);
 });
});
