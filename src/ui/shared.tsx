import type {ReactNode} from 'react';
import type {Evidence,Lane,Policy,UnitKind} from '../engine/types';
export const LANES:Record<Lane,string>={top:'上路',mid:'中路',bot:'下路'};
export const POLICIES:Record<Policy,string>={idle:'停止攻击',slow:'慢推',fast:'快速清线',freeze:'冻结 / 尾刀'};
export const KINDS:Record<UnitKind,string>={melee:'近战兵',caster:'远程兵',cannon:'炮车兵',tower:'防御塔',champion:'英雄'};
export const fmt=(x:number|null|undefined,d=1)=>x==null?'—':x.toFixed(d);
export function Tag({status}:{status:Evidence}){return <span className={`tag ${status.toLowerCase()}`}>{status}</span>;}
export function Heading({index,title,subtitle,children}:{index:string;title:string;subtitle:string;children?:ReactNode}){return <header className="heading"><div className="eyebrow">{index}</div><h1>{title}</h1><p>{subtitle}</p>{children}</header>;}
export function Notice({children}:{children:ReactNode}){return <div className="notice">{children}</div>;}
export function Select<T extends string>({label,value,options,onChange}:{label:string;value:T;options:Record<T,string>;onChange:(value:T)=>void}){return <label>{label}<select value={value} onChange={e=>onChange(e.currentTarget.value as T)}>{Object.entries(options).map(([id,name])=><option key={id} value={id}>{String(name)}</option>)}</select></label>;}
export function Numeric({label,value,onChange,min=0,max,step=1}:{label:string;value:number;onChange:(value:number)=>void;min?:number;max?:number;step?:number}){return <label>{label}<input type="number" value={value} min={min} max={max} step={step} onChange={e=>{if(e.target.value!==''){const n=Number(e.target.value);if(Number.isFinite(n))onChange(n);}}}/></label>;}
