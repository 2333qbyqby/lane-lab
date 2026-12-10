import { describe, expect, it } from 'vitest';
import {
  CHAMPIONS, CHAMPION_CATALOG, CHAMPION_DATA_VERSION,
  CHAMPION_GAME_PATCH, getChampion, isSupportedChampion, RIOT_TO_LAB_DISTANCE,
} from '../src/data/champions';

describe('pinned Riot champion data and simulated skill coverage', () => {
  it('keeps a complete, unique catalog separate from the executable six', () => {
    expect(CHAMPION_DATA_VERSION).toBe('16.24.1');
    expect(CHAMPION_GAME_PATCH).toBe('26.24');
    expect(CHAMPION_CATALOG).toHaveLength(173);
    expect(new Set(CHAMPION_CATALOG.map(row => row.id)).size).toBe(173);
    expect(CHAMPIONS).toHaveLength(6);
    expect(CHAMPION_CATALOG.filter(row => row.simulated).map(row => row.id).sort())
      .toEqual(CHAMPIONS.map(row => row.id).sort());
    expect(CHAMPION_CATALOG.find(row => row.id === 'Aatrox')?.status).toBe('UNSUPPORTED');
    expect(isSupportedChampion('Aatrox')).toBe(false);
    expect(isSupportedChampion('annie')).toBe(true);
  });

  it('preserves Riot base stats while scaling only schematic distance and speed', () => {
    for (const model of CHAMPIONS) {
      const raw = CHAMPION_CATALOG.find(row => row.id === model.id)!.stats;
      expect(model.stats.hp).toBe(raw.hp);
      expect(model.stats.damage).toBe(raw.attackdamage);
      expect(model.stats.armor).toBe(raw.armor);
      expect(model.stats.magicResist).toBe(raw.spellblock);
      expect(model.mana).toBe(raw.mp);
      expect(model.stats.range).toBeCloseTo(raw.attackrange * RIOT_TO_LAB_DISTANCE);
      expect(model.stats.speed).toBeCloseTo(raw.movespeed * RIOT_TO_LAB_DISTANCE);
      expect(model.stats.interval).toBeCloseTo(1 / raw.attackspeed);
      expect(model.growth?.hpperlevel).toBe(raw.hpperlevel);
    }
  });

  it('uses distinct sourced skill descriptors without pretending live accuracy', () => {
    expect(CHAMPIONS.every(row => row.status === 'APPROXIMATE')).toBe(true);
    expect(CHAMPIONS.every(row => row.skills.every(skill => skill.status === 'APPROXIMATE'))).toBe(true);
    expect(CHAMPIONS.map(row => row.skills[0]?.shape)).toEqual(['target', 'circle', 'line', 'line', 'circle', 'self']);
    expect(getChampion('Annie').skills[0]).toMatchObject({ id: 'Q', damage: 80, cooldown: 4, cost: 60, onKillRefund: true, projectileSpeed: 105 });
    expect(getChampion('Lux').skills[0]).toMatchObject({ id: 'E', damage: 65, radius: 23.25 });
    expect(getChampion('Ahri').skills[0]).toMatchObject({ damage: 35, radius: 3.75 });
    expect(getChampion('Veigar').skills[0]).toMatchObject({ damage: 80, maxTargets: 2 });
    expect(getChampion('Chogath').skills[0]).toMatchObject({ damage: 80, castTime: 0.625 });
    expect(getChampion('Chogath').onKillRestore).toEqual({ hp: 18, mana: 4.72 });
    expect(getChampion('Darius').skills[0]).toMatchObject({ damageType: 'physical', damage: 114, innerMultiplier: .35, innerRadius: 20.25, radius: 31.875 });
  });
});
