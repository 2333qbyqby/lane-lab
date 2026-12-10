import type { Champion, Evidence, Skill, UnitStats } from '../engine/types';
import snapshot from './champions-data.json';

export const CHAMPION_DATA_VERSION = snapshot.snapshot;
export const CHAMPION_GAME_PATCH = snapshot.patch;
export const CHAMPION_SOURCE = snapshot.source;
export const CHAMPION_DATA_AS_OF = snapshot.checkedDate;
export const RIOT_TO_LAB_DISTANCE = 0.075;

export const CHAMPION_DATA_SOURCES = {
  riot: 'https://developer.riotgames.com/docs/lol#data-dragon',
  patch: 'https://www.leagueoflegends.com/en-us/news/game-updates/league-of-legends-patch-26-24-notes/',
  roster: snapshot.source,
  rosterEnglish: snapshot.englishSource,
  lookup: (id: string) => `https://ddragon.leagueoflegends.com/cdn/${CHAMPION_DATA_VERSION}/data/en_US/champion/${id}.json`,
  client: (id: string) => `https://raw.communitydragon.org/16.24/game/data/characters/${id.toLowerCase()}/${id.toLowerCase()}.bin.json`,
} as const;

type Id = keyof typeof snapshot.skillSummaries;
type RawChampion = (typeof snapshot.champions)[number];
const unit = (value: number) => Number((value * RIOT_TO_LAB_DISTANCE).toFixed(6));

const ROSTER_INDEX = new Map(snapshot.champions.map(row => [row.id, row]));
const shortNames: Record<Id, string> = {
  Annie: '安妮', Lux: '拉克丝', Ahri: '阿狸', Veigar: '维迦', Chogath: '科加斯', Darius: '德莱厄斯',
};
const cases: Id[] = ['Annie', 'Lux', 'Ahri', 'Veigar', 'Chogath', 'Darius'];
const BASE_LIMITS = '固定使用 1 级基础属性、1 级技能、0 装备与 0 AP；普通攻击时序为客户端字段近似，距离按示意地图换算。其他技能未支持。';

const profiles: Record<Id, {
  windup: number; missile: number; description: string;
  skill: Pick<Skill, 'shape' | 'radius' | 'damage' | 'castTime' | 'damageType'> &
    Partial<Pick<Skill, 'maxTargets' | 'innerRadius' | 'innerMultiplier' | 'onKillRefund' | 'projectileSpeed'>>;
}> = {
  Annie: {
    windup: 0.4327, missile: 1500,
    description: '指定目标魔法弹道；击杀目标时返还法力并缩短冷却。不模拟眩晕层数。',
    skill: { shape: 'target', radius: 0, damage: 80, castTime: 0.25, damageType: 'magic', onKillRefund: true, projectileSpeed: unit(1400) },
  },
  Lux: {
    windup: 0.42815, missile: 1600,
    description: '目标区域爆炸伤害；不模拟减速、显形、手动二段与光芒印记。',
    skill: { shape: 'circle', radius: unit(310), damage: 65, castTime: 0.25, damageType: 'magic' },
  },
  Ahri: {
    windup: 0.3821, missile: 1750,
    description: '只计算 Q 出程的直线魔法伤害。没有回程真实伤害、减速弹道或被动回复。',
    skill: { shape: 'line', radius: unit(50), damage: 35, castTime: 0.25, damageType: 'magic' },
  },
  Veigar: {
    windup: 0.4236, missile: 1500,
    description: '沿直线命中最靠前的两个目标，不模拟 Q 弹道到达时间和击杀叠加法强。',
    skill: { shape: 'line', radius: unit(35), damage: 80, castTime: 0.25, damageType: 'magic', maxTargets: 2 },
  },
  Chogath: {
    windup: 0.34615, missile: 0,
    description: '延迟范围魔法伤害。1 级被动击杀回复 18 生命与 4.72 法力；不模拟击飞、减速与体型变化。',
    skill: { shape: 'circle', radius: unit(230), damage: 80, castTime: 0.625, damageType: 'magic' },
  },
  Darius: {
    windup: 0.35, missile: 0,
    description: '以施法者为圆心，外圈全额、内圈 35% 物理伤害；不模拟流血、回血及蓄力期间穿行。',
    skill: { shape: 'self', radius: unit(425), innerRadius: unit(270), innerMultiplier: .35, damage: 50 + (ROSTER_INDEX.get('Darius')?.stats.attackdamage ?? Number.NaN), castTime: .75, damageType: 'physical' },
  },
};

function statsFor(row: RawChampion, profile: typeof profiles[Id]): UnitStats {
  const stats = row.stats;
  return {
    hp: stats.hp, damage: stats.attackdamage, range: unit(stats.attackrange),
    speed: unit(stats.movespeed), interval: 1 / stats.attackspeed,
    windup: profile.windup, projectileSpeed: unit(profile.missile),
    armor: stats.armor, magicResist: stats.spellblock,
  };
}

function toSimChampion(id: Id): Champion {
  const row = ROSTER_INDEX.get(id);
  if (!row) throw new Error(`Missing pinned Riot champion: ${id}`);
  const profile = profiles[id];
  const summary = snapshot.skillSummaries[id];
  if (!Number.isFinite(profile.skill.damage)) throw new Error(`Missing pinned damage for ${id}`);
  const skill: Skill = {
    id: summary.slot, name: summary.name, ...profile.skill,
    range: profile.skill.shape === 'self' ? 0 : unit(summary.range),
    cooldown: summary.cooldown, cost: summary.cost,
    status: 'APPROXIMATE', source: CHAMPION_DATA_SOURCES.client(id), description: profile.description,
  };
  return {
    id, name: shortNames[id], title: row.title,
    stats: statsFor(row, profile), mana: row.stats.mp, skills: [skill], status: 'APPROXIMATE',
    source: CHAMPION_DATA_SOURCES.lookup(id),
    limitations: `${profile.description} ${BASE_LIMITS}`,
    onKillRestore: id === 'Chogath' ? { hp: 18, mana: 4.72 } : undefined,
    growth: Object.fromEntries(Object.entries(row.stats).filter(([key]) => key.endsWith('perlevel'))),
  };
}

export const CHAMPIONS: Champion[] = cases.map(toSimChampion);
const SIM_INDEX = new Map(CHAMPIONS.map(row => [row.id.toLowerCase(), row]));
export const getChampion = (id: string): Champion => SIM_INDEX.get(id.toLowerCase()) ?? CHAMPIONS[0]!;
export const isSupportedChampion = (id: string): boolean => SIM_INDEX.has(id.toLowerCase());

export interface CatalogChampion extends RawChampion {
  shortName?: string;
  gamePatch: string;
  dataVersion: string;
  updated: string;
  status: Evidence;
  source: string;
  simulated: boolean;
}
export const CHAMPION_CATALOG: CatalogChampion[] = snapshot.champions.map(row => {
  const supported = isSupportedChampion(row.id);
  return {
    ...row, shortName: supported ? shortNames[row.id as Id] : undefined, gamePatch: CHAMPION_GAME_PATCH,
    dataVersion: CHAMPION_DATA_VERSION, updated: CHAMPION_DATA_AS_OF, simulated: supported,
    status: supported ? 'APPROXIMATE' : 'UNSUPPORTED',
    source: CHAMPION_DATA_SOURCES.lookup(row.id),
  };
});
