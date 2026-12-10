import { z } from 'zod';
import { RULES } from './rules';
import { CHAMPIONS } from './champions';
import type { Scenario } from '../engine/types';

const coordinate = z.object({x:z.number().finite().min(0).max(1000),y:z.number().finite().min(0).max(1000)}).strict();
const time = z.number().finite().min(0).max(300);
const identifier = z.string().min(1).max(120);
const policy = z.enum(['idle','slow','fast','freeze']);
const command = z.discriminatedUnion('type',[
 z.object({time,type:z.literal('attack'),targetId:identifier}).strict(),
 z.object({time,type:z.literal('move'),point:coordinate}).strict(),
 z.object({time,type:z.literal('cast'),skillId:identifier,targetId:identifier.optional(),point:coordinate.optional()}).strict(),
 z.object({time,type:z.literal('stop')}).strict(),
 z.object({time,type:z.literal('damage'),targetId:identifier,amount:z.number().min(0).max(100000)}).strict(),
 z.object({time,type:z.literal('set-hp'),targetId:identifier,hp:z.number().min(0).max(100000)}).strict(),
 z.object({time,type:z.literal('policy'),policy}).strict(),
]);

export const ScenarioSchema = z.object({
 version:z.literal(1),id:identifier,name:z.string().trim().min(1).max(120),
 rulesId:identifier,seed:z.number().int().min(0).max(0xffffffff),lane:z.enum(['top','mid','bot']),
 duration:z.number().finite().min(1).max(300),championId:identifier,
 initial:z.enum(['even','blue-extra','blue-low','tower']),mode:z.enum(['setup','clock']),policy,
 commands:z.array(command).max(250),
 initialHp:z.record(identifier,z.number().min(0).max(100000)).optional(),
}).strict().superRefine((value,ctx)=>{
 if(!RULES.some(r=>r.id===value.rulesId)) ctx.addIssue({code:'custom',path:['rulesId'],message:'未安装该研究规则包。'});
 if(!CHAMPIONS.some(c=>c.id===value.championId && c.skills.length>0)) ctx.addIssue({code:'custom',path:['championId'],message:'该英雄没有可执行的初始实验配置。'});
 value.commands.forEach((c,i)=>{ if(c.time>value.duration)ctx.addIssue({code:'custom',path:['commands',i,'time'],message:'指令超出实验时长。'}); });
 if(value.initialHp && Object.keys(value.initialHp).length>250)ctx.addIssue({code:'custom',path:['initialHp'],message:'初始生命值覆盖项过多。'});
});
export const parseScenario=(input:unknown):Scenario=>ScenarioSchema.parse(input);
export function deserializeScenario(text:string):Scenario {
 if(text.length>500_000)throw new Error('场景文件超过 500 KB。');
 return parseScenario(JSON.parse(text));
}
export const serializeScenario=(scenario:Scenario)=>JSON.stringify(parseScenario(scenario),null,2);
