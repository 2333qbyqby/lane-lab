import { describe, expect, it } from 'vitest';
import { getChampion } from '../src/data/champions';
import { makeScenario, simulate } from '../src/engine/sim';
import type { Command, Result } from '../src/engine/types';

const hero = 'blue-champion';
const melee = 'red-w0-melee-2';
const caster = 'red-w0-caster-2';
const at = (slot: string, opts: { targetId?: string; time?: number } = {}) => ({
  type: 'cast' as const, skillId: slot, time: opts.time ?? 0, targetId: opts.targetId,
});
const spellHits = (result: Result) => {
  const name = getChampion(result.scenario.championId).skills[0].name;
  return result.events.filter(e => e.type === 'hit' && e.actorId === hero && e.text === name);
};
const isRedMinion = (id?: string) => id?.startsWith('red-w0-') ?? false;

function run(championId: string, commands: Command[], initialHp?: Record<string, number>): Result {
  const result = simulate(makeScenario({ championId, duration: 2, commands, initialHp }));
  const model = getChampion(championId);
  expect(result.events.filter(e => e.type === 'cast')).toHaveLength(1);
  expect(result.events.find(e => e.type === 'cast')?.amount).toBe(model.skills[0].cost);
  expect(result.events.filter(e => e.type === 'rejected')).toEqual([]);
  expect(spellHits(result).some(h => isRedMinion(h.targetId) && (h.amount ?? 0) > 0)).toBe(true);
  return result;
}

describe('champion skills are executed by the deterministic wave simulator', () => {
  it('Annie Q launches a targeted projectile, last-hits a minion and refunds mana', () => {
    const r = run('Annie', [at('Q', { targetId: melee })], { [melee]: 40 });
    const landed = spellHits(r)[0];
    expect(spellHits(r)).toHaveLength(1);
    expect(landed).toMatchObject({ targetId: melee, amount: expect.any(Number) });
    const fired = r.events.find(e => e.type === 'projectile' && e.actorId === hero && e.targetId === melee);
    expect(fired).toBeDefined();
    expect(landed.time).toBeGreaterThan(fired!.time);
    expect(r.events.some(e => e.type === 'death' && e.actorId === hero && e.targetId === melee)).toBe(true);
    expect(r.events.some(e => e.type === 'passive' && e.actorId === hero && e.targetId === melee)).toBe(true);
    expect(r.frames.at(-1)?.mana).toBe(getChampion('Annie').mana);
    expect(r.frames.at(-1)?.units.find(u => u.id === hero)?.skills?.Q).toBeLessThan(1);
  });

  it('Lux E applies area damage to multiple minions, but not allied minions', () => {
    const r = run('Lux', [at('E', { targetId: melee })]);
    const hits = spellHits(r);
    expect(hits.filter(h => isRedMinion(h.targetId)).length).toBeGreaterThan(1);
    expect(hits.every(h => !h.targetId?.startsWith('blue-'))).toBe(true);
    expect(hits.find(h => h.targetId === melee)?.amount).toBe(65);
  });

  it('Ahri Q applies its modeled outbound hit once to each enemy along the line', () => {
    const r = run('Ahri', [at('Q', { targetId: caster })]);
    const hits = spellHits(r);
    expect(hits.find(h => h.targetId === caster)?.amount).toBe(35);
    expect(new Set(hits.map(h => h.targetId)).size).toBe(hits.length);
    expect(hits.length).toBeGreaterThan(1);
  });

  it('Veigar Q stops at the nearest two of at least three geometrically eligible minions', () => {
    const approach: Command = { time: 0, type: 'move', point: { x: 485, y: 479 } };
    const scenario = makeScenario({ championId: 'Veigar', duration: 2, commands: [approach] });
    const spell = getChampion('Veigar').skills[0];
    const aim = simulate(scenario).frames
      .filter(f => f.time >= 1.75)
      .flatMap(frame => {
        const origin = frame.units.find(u => u.id === hero)!.pos;
        const candidates = frame.units.filter(u => isRedMinion(u.id));
        return Array.from({ length: 720 }, (_, i) => {
          const angle = i * Math.PI / 360;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          return {
            time: frame.time - spell.castTime,
            point: { x: origin.x + dx * 10, y: origin.y + dy * 10 },
            onRay: candidates.map(u => ({ id: u.id, x: u.pos.x - origin.x, y: u.pos.y - origin.y }))
              .map(u => ({ id: u.id, along: u.x * dx + u.y * dy, cross: Math.abs(u.x * dy - u.y * dx) }))
              .filter(u => u.along > 0 && u.along < spell.range && u.cross < spell.radius - .01)
              .sort((a, b) => a.along - b.along),
          };
        });
      }).find(option => option.onRay.length >= 3);
    expect(aim).toBeDefined();
    const r = run('Veigar', [approach, { ...at('Q', { time: aim!.time }), point: aim!.point }]);
    expect(spellHits(r).map(h => h.targetId)).toEqual(aim!.onRay.slice(0, 2).map(u => u.id));
    expect(spellHits(r).every(h => h.amount === 80)).toBe(true);
  });

  it('Cho’Gath Q waits for the delay and an actual last hit restores health and mana', () => {
    const r = run('Chogath', [at('Q', { targetId: melee })], { [melee]: 35, [hero]: 500 });
    const hits = spellHits(r);
    expect(hits.every(h => h.time >= .625)).toBe(true);
    expect(r.events.some(e => e.type === 'death' && e.actorId === hero && e.targetId === melee)).toBe(true);
    expect(r.events.some(e => e.type === 'passive' && e.actorId === hero && e.targetId === melee && e.amount === 18)).toBe(true);
    expect(r.frames.at(-1)?.units.find(u => u.id === hero)?.hp).toBe(518);
    expect(r.frames.at(-1)?.mana).toBeCloseTo(224.72, 4);
  });

  it('Darius Q strikes both inner and outer radii for different physical damage', () => {
    const s = makeScenario({ championId: 'Darius', duration: 2 });
    const v = simulate(s).frames[0];
    const a = v.units.find(u => u.id === hero)!;
    const b = v.units.find(u => u.id === melee)!;
    const point = { x: a.pos.x + (b.pos.x-a.pos.x)*.44, y: a.pos.y + (b.pos.y-a.pos.y)*.44 };
    const r = run('Darius', [{ time: 0, type: 'move', point }, at('Q', { time: .65 })]);
    const farther = run('Darius', [at('Q', { time: .65 })]);
    const damageTo = (result: Result) => spellHits(result).find(h => h.targetId === melee)?.amount;
    expect(damageTo(farther)).toBe(114);
    expect(damageTo(r)).toBe(39.9);
  });
});
