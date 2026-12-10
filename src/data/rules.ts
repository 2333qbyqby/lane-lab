import type { Rules } from '../engine/types';
export const ENGINE_VERSION='0.1.0';
const common = { source:'https://www.leagueoflegends.com/en-au/news/game-updates/patch-26-1-notes/#game-start-time', engineVersion:ENGINE_VERSION,status:'APPROXIMATE' as const,tick:0.05,spawnFirst:30,spawnEvery:30,cannonEvery:3,meleeCount:3,casterCount:3,aggroRange:36,aggroSeconds:2.5,stats:{
  melee:{hp:477,damage:12,range:13,speed:26.25,interval:.8,windup:.28,projectileSpeed:0,armor:0},
  caster:{hp:296,damage:24,range:32,speed:26.25,interval:1.5,windup:.35,projectileSpeed:92,armor:0},
  cannon:{hp:912,damage:39,range:30,speed:26.25,interval:1,windup:.35,projectileSpeed:95,armor:0},
  tower:{hp:9000,damage:162,range:57,speed:0,interval:1.2,windup:.22,projectileSpeed:135,armor:60,magicResist:60},
}};
export const RULES:Rules[]=[
  {...common,id:'lab-v1',label:'研究基准 · v1（非官方补丁）'},
  {...common,id:'lab-wave-30',label:'敏感性对照 · 攻城兵每两波',cannonEvery:2}
];
export const getRules=(id:string):Rules=>RULES.find(r=>r.id===id)??RULES[0];
export const RULE_NOTES=[
 {name:'客户端版本',status:'UNVERIFIED',description:'英雄基础属性与技能资料单独标明来源。研究规则包不等于已验证客户端补丁。'},
 {name:'出兵时钟',status:'APPROXIMATE',description:'首波 0:30、第三波首个炮车参考 Riot 26.1 公告；研究窗使用 30 秒间隔和每三波一辆炮车。'},
 {name:'空间与战斗',status:'APPROXIMATE',description:'使用原创建模坐标；位移、攻击范围、仇恨条件、防御塔和伤害参数是明示的实验模型。速度、范围、时序与单位属性不能用作实时客户端预测。'},
 {name:'防御塔优先级',status:'APPROXIMATE',description:'研究模型用形态优先级和确定性目标切换；未验证真实版本中的重置与伤害成长。'},
 {name:'版本差异',status:'UNVERIFIED',description:'两个规则包是敏感性分析配置，不是两套真实补丁。'},
 {name:'高级规则',status:'UNSUPPORTED',description:'客户端寻路网格、等级经济、装备、符文、镀层、召唤物、回放导入及完整真实仇恨验证未实现。'},
] as const;
