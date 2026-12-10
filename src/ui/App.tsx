import {useEffect,useState} from 'react';
import app from '../../package.json';
import {makeScenario} from '../engine/sim';
import type {Scenario} from '../engine/types';
import {DecisionLab} from './DecisionLab';
import {ChampionLab,ValidationCenter,VersionCenter} from './ReferenceLabs';
import {SpatialLabs} from './SpatialLabs';
import {WaveLab} from './WaveLab';
import {Icon} from './Icon';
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
function Dashboard({activate}:{activate:(s:Scenario)=>void}){
 const saved=useStudio(s=>s.saved);
 return <div className="home">
   <section className="home-intro">
      <h1 className="sr-only">Dashboard</h1>
      <h2>第一波兵线</h2>
      <a className="button-link primary action action-text" href="#wave"><Icon name="play"/>开始第一波实验</a>
      <div className="hero-diagram" aria-hidden="true"><svg viewBox="0 0 380 240" fill="none"><path d="M39 207L118 154l84-79 100-37 57-24M93 228l86-72 81-29 65-61" stroke="#b2cfd3" strokeWidth="2"/><path d="M46 201l88-68 59-16 46-49 84-35" stroke="#397784" strokeWidth="2" strokeDasharray="7 6"/><circle cx="130" cy="135" r="9" fill="#16778c"/><circle cx="104" cy="151" r="6" fill="#16778c"/><circle cx="154" cy="130" r="5" fill="#16778c"/><path d="M225 89l8 8-8 8-8-8zM253 71l6 6-6 6-6-6zM273 61l6 6-6 6-6-6z" fill="#b34857"/><circle cx="192" cy="115" r="33" stroke="#73989b" strokeDasharray="4 6"/><path d="M192 106v18m-9-9h18" stroke="#5d9293" strokeWidth="2"/></svg></div>
   </section>
   {saved.length>0&&<section className="panel home-card spaced"><h2>已保存</h2><div className="index-list">{saved.slice(0,8).map(e=><button key={e.key} className="save-row" onClick={()=>activate(e.scenario)}><Icon name="folder"/><span>{e.scenario.name}</span><Icon name="chevron" size={15}/></button>)}</div></section>}
 </div>;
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
    default:return <Dashboard activate={goWave}/>;
   }
 };
 return <div className="shell">
   <a className="skip" href="#main-content" onClick={e=>{e.preventDefault();document.getElementById('main-content')?.focus();}}>跳过导航</a>
   <aside className="sidebar">
      <a className="brand" href="#dashboard" aria-label="LANE LAB 主页"><span className="mark" aria-hidden="true"><Icon name="wave" size={23}/></span><span className="brand-word">LANE <span>LAB</span></span></a>
      <nav className="nav" aria-label="实验室导航">{PAGES.map(([p,title,desc])=><a key={p} href={`#${p}`} aria-label={title} title={`${title} · ${desc}`} aria-current={page===p?'page':undefined}><Icon name={p}/><span>{title}</span></a>)}</nav>
   </aside>
   <main className="main" id="main-content" tabIndex={-1}><div className="main-inner">
    <a href="#versions" className="corner-version mono" aria-label={`应用版本 ${app.version}`} title="应用版本">v{app.version}</a>
    {body()}
    <footer className="muted spaced legal">非官方离线研究工具。LANE LAB 与 Riot Games 无关联，未获 Riot Games 背书。League of Legends 与 Riot Games 为 Riot Games, Inc. 的商标。</footer>
   </div></main>
 </div>;
}
