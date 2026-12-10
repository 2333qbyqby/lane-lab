import { describe, expect, it } from 'vitest';
import { MAP, WORLD, analyzeGank, clearSegment, distance, findPath, isWalkable, lanePath, pathLength, visible } from '../src/engine/map';

describe('schematic map geometry', () => {
  it('keeps every lane and tower on walkable geometry, with reverse paths for red', () => {
    expect(MAP.status).toBe('APPROXIMATE');
    for (const lane of ['top','mid','bot'] as const) {
      const blue=lanePath(lane,'blue'), red=lanePath(lane,'red');
      expect(blue.length).toBeGreaterThan(2);
      expect(red).toEqual([...blue].reverse());
      expect(blue.every((p,i)=>i===0||clearSegment(blue[i-1],p))).toBe(true);
      expect(MAP.towers.filter(t=>t.lane===lane)).toHaveLength(6);
      expect(MAP.towers.filter(t=>t.lane===lane).every(t=>blue.some(p=>distance(p,t.pos)===0))).toBe(true);
    }
  });

  it('finds a reproducible wall detour and disallows invalid coordinates', () => {
    const from={x:110,y:250}, to={x:345,y:250};
    expect(isWalkable({x:WORLD+1,y:250})).toBe(false);
    expect(clearSegment(from,to)).toBe(false);
    const walk=findPath(from,to);
    expect(walk).toEqual(findPath(from,to));
    expect(walk[0]).toEqual(from);
    expect(walk.at(-1)).toEqual(to);
    expect(pathLength(walk)).toBeGreaterThan(distance(from,to));
    expect(walk.every((point,i)=>i===0||clearSegment(walk[i-1],point))).toBe(true);
    expect(findPath({x:231,y:167},to)).toEqual([]);
  });

  it('distinguishes range, walls and shared brush when marking vision', () => {
    expect(visible({x:110,y:250},{x:345,y:250},500)).toBe(false);
    expect(visible({x:500,y:500},{x:510,y:500},5)).toBe(false);
    expect(visible({x:500,y:500},{x:510,y:500},20)).toBe(true);
    const inBrush={x:463,y:431}, sameBrush={x:480,y:420};
    expect(visible({x:500,y:500},inBrush,200)).toBe(false);
    expect(visible(sameBrush,inBrush,50)).toBe(true);
  });
});

describe('Gank path explanation', () => {
  it('reports the first sampled vision contact, travel and retreat', () => {
    const s={start:{x:480,y:535},via:[{x:500,y:500}],target:{x:520,y:465},speed:20,wards:[{pos:{x:500,y:500},radius:15}],retreatTo:{x:500,y:500}};
    const a=analyzeGank(s);
    expect(a.reachable).toBe(true);
    expect(a.visibility).toBe('detected');
    expect(a.firstSeenAt).toBeGreaterThan(0);
    expect(a.firstSeenAt).toBeLessThan(a.seconds!);
    expect(a.seconds).toBeCloseTo(a.length/20);
    expect(a.retreat.at(-1)).toEqual(s.retreatTo);
    expect(a.factors.join(' ')).not.toMatch(/\d+%/);
  });

  it('does not fabricate travel time when the speed or a route is invalid', () => {
    const start={x:500,y:500}, target={x:520,y:465};
    expect(analyzeGank({start,target,speed:0}).seconds).toBeNull();
    expect(analyzeGank({start,target:{x:-1,y:0},speed:20}).visibility).toBe('unreachable');
    expect(analyzeGank({start,target,speed:20}).firstSeenAt).toBeNull();
  });
});
