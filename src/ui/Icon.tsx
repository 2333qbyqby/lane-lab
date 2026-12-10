import type {ButtonHTMLAttributes,ReactNode} from 'react';
const PATHS={
  dashboard:'M3 3h7v7H3zm11 0h7v4h-7zM3 14h7v7H3zm11-3h7v10h-7z',
  wave:'M2 11h4l2.5-5 4.5 12 3-7h6M3 4h18v16H3z',
  decision:'M6 4v10a5 5 0 0 0 5 5h6m-3-3 3 3-3 3M6 10h10m-3-3 3 3-3 3',
  champions:'M12 2l8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5zM8 12l3 3 5-6',
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
  gank:'M4 20h6a6 6 0 0 0 6-6V5m-4 4 4-4 4 4M4 16v4h4',
  versions:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
  validation:'M8 12l3 3 5-6m5 3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  play:'M8 5l12 7-12 7z',
  pause:'M8 5v14m8-14v14',
  reset:'M3 11a8 8 0 1 1 2 6m-2-6V5m0 6h6',
  step:'M5 6l10 6-10 6zm14 0v12',
  save:'M4 3h13l3 3v15H4zm4 0v6h8V3m-8 18v-7h8v7',
  download:'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
  folder:'M3 7V5h7l2 2h9v13H3z',
  chevron:'M9 5l7 7-7 7',
  crosshair:'M12 2v4m0 12v4M2 12h4m12 0h4m-3 0a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',
  settings:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-5 2v4',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zm-9-5v5l3 2',
  stop:'M6 6h12v12H6z',
  move:'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3',
  bolt:'M13 2L5 13h6l-1 9 9-12h-6z',
  attack:'M5 19l6-6m-3-2 5 5m-2-3 7-8 2-1-1 3-6 8',
  health:'M12 21l-8-8a5 5 0 0 1 7-7l1 1 1-1a5 5 0 0 1 7 7z',
  edit:'M4 20l4-1 12-12-4-4L4 15zm10-15 4 4',
  trash:'M4 7h16m-14 0 1 14h10l1-14M9 7V4h6v3m-5 4v6m4-6v6',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 11v6m0-10v.5',
  shield:'M12 3l8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6z',
  flag:'M5 21V4m0 0c5-4 8 4 14 0v10c-6 4-9-4-14 0',
  check:'M5 12l4 4L19 6',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zm-5 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  help:'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.5m9-5.5a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
} as const;
export type IconName=keyof typeof PATHS;
export function Icon({name,size=19}:{name:IconName;size?:number}){
 return <svg className="ui-icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[name]}/></svg>;
}
type ActionProps=ButtonHTMLAttributes<HTMLButtonElement>&{icon:IconName;label:string;children?:ReactNode};
export function Action({icon,label,children,className='',...props}:ActionProps){
 return <button type="button" aria-label={label} title={label} className={`action ${children?'action-text':'action-icon'} ${className}`} {...props}><Icon name={icon}/>{children}</button>;
}
