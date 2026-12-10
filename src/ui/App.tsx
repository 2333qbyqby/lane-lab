import {useEffect,useState} from 'react';
import {CHAMPIONS,CHAMPION_CATALOG} from '../data/champions';
import {ENGINE_VERSION,RULES,RULE_NOTES} from '../data/rules';
import {makeScenario} from '../engine/sim';
import type {Scenario} from '../engine/types';
import {DecisionLab} from './DecisionLab';
import {ChampionLab,ValidationCenter,VersionCenter} from './ReferenceLabs';
import {SpatialLabs} from './SpatialLabs';
import {WaveLab} from './WaveLab';
import {Heading,Tag} from './shared';
import {useStudio} from './store';

const PAGES=[
 ['dashboard','Dashboard','研究总览'],['wave','Wave Lab','逐单位模拟'],['decision','Decision Lab','同源策略分叉'],
 ['champions','Champion Lab','英雄机制目录'],['map','Map Lab','空间坐标与遮挡'],['gank','Gank Analysis','进出路径与视野'],
 ['versions','Version Center','版本与来源'],['validation','Validation Center','回归验证与误差'],
] as const;
type PageId=typeof PAGES[number][0];
const readPage=():PageId=>{
 const page=location.hash.slice(1).replace(/^\//,'');
 return PAGES.some(([p])=>p===page)?page as PageId:'dashboard';
};
function Dashboard({scenario,activate}:{scenario:Scenario;activate:(s:Scenario)=>void}){
 const saved=useStudio(s=>s.saved);
 const current=RULES.find(r=>r.id===scenario.rulesId)??RULES[0];
 return <>
   <Heading index="00 / Tactical research console" title="Dashboard" subtitle="League of Legends 兵线与战术研究平台"/>
   <section className="panel hero">
     <div className="eyebrow">Lane & tactical research</div>
     <h2 style={{fontSize:'clamp(1.4rem,3vw,2.5rem)'}}>第一波兵线，<br/>两种决策，两个可复现的结果。</h2>
     <p>设置相同起点，让逐单位模拟计算攻击、推进和进塔。再用分支曲线与事件时间轴比较你真正改动的操作，而不是猜测兵线走向。</p>
     <div className="row"><a className="button-link primary" href="#wave">打开兵线实验</a><a className="button-link" href="#decision">比较同源分支</a></div>
   </section>
   <div className="grid3">
      <section className="panel"><small>研究规则包</small><div className="mono good">{current.id}</div><p>{current.label}</p><Tag status={current.status}/></section>
      <section className="panel"><small>英雄机制覆盖</small><div className="metric">{CHAMPIONS.length}<small> / {CHAMPION_CATALOG.length}</small></div><p className="muted">可执行样本 / 官方基础数据目录</p></section>
      <section className="panel"><small>游戏客户端实测</small><div className="metric">{RULE_NOTES.filter(x=>String(x.status)==='VERIFIED').length}</div><p className="muted">研究模型可重复，不代表游戏补丁已验证</p></section>
   </div>
   <div className="grid2 spaced">
     <section className="panel"><h2>实验入口</h2><div className="grid2">{PAGES.slice(1).map(([id,name,desc])=><a className="button-link" key={id} href={`#${id}`}><strong>{name}</strong><br/><small>{desc}</small></a>)}</div></section>
     <section className="panel"><h2>最近保存的实验</h2>{saved.length?<div className="log"><ul>{saved.slice(0,8).map(e=><li key={e.key} className="spread"><span>{e.scenario.name}</span><button onClick={()=>activate(e.scenario)}>载入实验</button></li>)}</ul></div>:<p className="muted">暂无保存场景。在 Wave Lab 保存后，会出现在这里。</p>}<h3>当前发行版</h3><p className="muted">引擎 {ENGINE_VERSION}，实验规则与英雄来源分别记录。支持浏览器离线推演与本地备份。</p></section>
   </div>
 </>;
}
export function App(){
 const [page,setPage]=useState<PageId>(readPage);
 const [scenario,setScenario]=useState(()=>makeScenario());
 useEffect(()=>{
    const changed=()=>{setPage(readPage());window.scrollTo(0,0);};
    window.addEventListener('hashchange',changed);
    return ()=>window.removeEventListener('hashchange',changed);
 },[]);
 useEffect(()=>{document.title=`${PAGES.find(([p])=>p===page)?.[1]??'LANE LAB'} · LANE LAB`;},[page]);
 const goWave=(s:Scenario)=>{setScenario(s);location.hash='wave';};
 const body=()=>{
   switch(page){
    case 'wave':return <WaveLab scenario={scenario} onScenario={setScenario}/>;
    case 'decision':return <DecisionLab scenario={scenario} onScenario={setScenario}/>;
    case 'champions':return <ChampionLab scenario={scenario} activate={championId=>goWave({...scenario,championId,commands:[]})}/>;
    case 'map':return <SpatialLabs key="map"/>;
    case 'gank':return <SpatialLabs key="gank" gank/>;
    case 'versions':return <VersionCenter scenario={scenario} onScenario={setScenario}/>;
    case 'validation':return <ValidationCenter/>;
    default:return <Dashboard scenario={scenario} activate={goWave}/>;
   }
 };
 return <div className="shell">
   <a className="skip" href="#main-content" onClick={e=>{e.preventDefault();document.getElementById('main-content')?.focus();}}>跳过导航</a>
   <aside className="sidebar">
      <a className="brand" href="#dashboard" aria-label="LANE LAB 主页"><span className="mark" aria-hidden="true">LL</span><span>LANE <span>LAB</span></span></a>
      <nav className="nav" aria-label="实验室导航">{PAGES.map(([p,title],i)=><a key={p} href={`#${p}`} aria-current={page===p?'page':undefined}><span className="nav-num" aria-hidden="true">{String(i).padStart(2,'0')}</span>{title}</a>)}</nav>
      <div className="sidebar-footer"><p>RESEARCH BUILD</p><p className="mono">ENGINE {ENGINE_VERSION}</p></div>
   </aside>
   <main className="main" id="main-content" tabIndex={-1}><div className="main-inner">
    <div className="topline"><span className="eyebrow">TACTICAL RESEARCH / LOCAL SIMULATION</span><span className="tag approximate">RESEARCH BUILD</span></div>
    {body()}
    <footer className="muted spaced legal">非官方离线研究工具。LANE LAB 与 Riot Games 无关联，未获 Riot Games 背书。League of Legends 与 Riot Games 为 Riot Games, Inc. 的商标。</footer>
   </div></main>
 </div>;
}
