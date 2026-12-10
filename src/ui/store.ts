import {create} from 'zustand';
import {persist} from 'zustand/middleware';
import type {Scenario} from '../engine/types';

export interface Entry {key:string;scenario:Scenario;savedAt:string}
interface Studio { saved:Entry[]; record:(scenario:Scenario)=>void; forget:(key:string)=>void }
export const useStudio = create<Studio>()(persist((set)=>({
 saved:[],
 record:(scenario)=>set(state=>({saved:[{key:crypto.randomUUID?.()??`${Date.now()}`,scenario:structuredClone(scenario),savedAt:new Date().toISOString()},...state.saved].slice(0,40)})),
 forget:(key)=>set(state=>({saved:state.saved.filter(e=>e.key!==key)})),
}),{name:'lane-lab-studio-v1'}));

export function exportJson(filename:string,data:unknown){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
 const a=document.createElement('a');
 a.href=url;a.download=filename;
 a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
