// Original tactical schematic. Unit distances and polygons are not Riot map data.
import type { Lane, Point, Team } from './types';

export const WORLD = 1000;
type Area = { id: string; name: string; points: Point[] };
type Marker = { id: string; name: string; pos: Point };
const pts = (pairs: readonly (readonly [number, number])[]): Point[] => pairs.map(([x, y]) => ({ x, y }));
const points = (id: string, name: string, vertices: readonly (readonly [number, number])[]): Area => ({ id, name, points: pts(vertices) });
const mirrored = (area: Area): Area => ({ ...area, id: area.id + '-red', points: area.points.map(p => ({ x: WORLD - p.x, y: WORLD - p.y })) });
const lanes: Record<Lane, Point[]> = {
  top: pts([[92,908],[115,806],[85,700],[65,520],[69,336],[90,155],[132,103],[206,74],[366,66],[565,66],[746,74],[847,83],[908,92]]),
  mid: pts([[92,908],[153,851],[246,756],[371,642],[465,545],[500,500],[535,455],[629,358],[754,244],[847,149],[908,92]]),
  bot: pts([[92,908],[153,917],[254,926],[435,934],[634,934],[794,926],[868,897],[910,845],[931,664],[935,480],[915,300],[885,194],[908,92]]),
};
const blueWalls = [
  points('west-bluff', '上野区岩壁', [[151,210],[231,167],[281,182],[303,250],[267,309],[188,294]]),
  points('west-ridge', '上河道岩壁', [[160,335],[228,336],[277,389],[266,452],[184,483],[148,414]]),
  points('west-bowl', '蓝侧野区岩壁', [[129,531],[199,513],[264,537],[285,614],[236,666],[150,635]]),
  points('west-mid', '中路北侧岩壁', [[326,406],[377,420],[416,469],[390,521],[334,553],[311,504]]),
  points('west-lower', '下野区南壁', [[221,831],[322,779],[379,789],[405,840],[358,880],[266,876]]),
  points('east-lower', '下河道南壁', [[502,689],[570,672],[628,720],[621,785],[593,835],[513,840],[467,794]]),
];
const blueBrushes = [
  points('top-brush-a', '上路边草', [[86,111],[120,59],[192,38],[235,41],[214,57],[151,81],[112,125]]),
  points('west-river-brush', '上河道草丛', [[384,319],[416,286],[460,314],[469,359],[435,380],[403,356]]),
  points('west-center-brush', '中路北草', [[429,438],[460,399],[490,400],[499,434],[474,461],[443,459]]),
  points('south-jungle-brush', '下野区入口草', [[377,700],[417,687],[466,707],[456,748],[411,758],[381,736]]),
];
const towerNodes: Record<Lane, readonly [number, number, number]> = { top: [3, 2, 1], mid: [3, 2, 1], bot: [3, 2, 1] };
const towers = (Object.keys(lanes) as Lane[]).flatMap(lane =>
  (['blue', 'red'] as const).flatMap(team =>
    towerNodes[lane].map((i, index) => ({
      id: `${team}-${lane}-t${index + 1}`, team, lane,
      pos: { ...lanes[lane][team === 'blue' ? i : lanes[lane].length - 1 - i] },
    })),
  ),
);
export const MAP = {
  id: 'rift-schematic-1',
  name: '峡谷战术示意图',
  status: 'APPROXIMATE' as const,
  source: 'LANE LAB 原创示意几何；未校准游戏坐标、尺度、地形或视野',
  lanes, towers,
  walls: [...blueWalls, ...blueWalls.map(mirrored)],
  brushes: [...blueBrushes, ...blueBrushes.map(mirrored)],
  river: pts([[49,166],[161,118],[281,161],[357,235],[410,316],[462,424],[521,509],[618,570],[730,616],[832,687],[899,770],[949,855],[852,908],[789,811],[716,748],[606,682],[520,621],[427,564],[355,480],[306,379],[256,278],[166,215],[83,220]]),
  camps: [
    { id: 'blue-west', name: '蓝侧上野区', pos: { x: 290, y: 420 } },
    { id: 'red-east', name: '红侧下野区', pos: { x: 710, y: 580 } },
    { id: 'top-river', name: '上河道入口', pos: { x: 330, y: 276 } },
    { id: 'bot-river', name: '下河道入口', pos: { x: 674, y: 710 } },
  ] satisfies Marker[],
};

export function lanePath(lane: Lane, team: Team): Point[] {
  const result = MAP.lanes[lane].map(p => ({ ...p }));
  return team === 'blue' ? result : result.reverse();
}
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const EPS = 1e-8;
const cross = (a: Point, b: Point, p: Point) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
function onSegment(a: Point, b: Point, p: Point): boolean {
  return Math.abs(cross(a, b, p)) <= EPS &&
    p.x >= Math.min(a.x, b.x) - EPS && p.x <= Math.max(a.x, b.x) + EPS &&
    p.y >= Math.min(a.y, b.y) - EPS && p.y <= Math.max(a.y, b.y) + EPS;
}
function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  if (Math.max(a.x,b.x) < Math.min(c.x,d.x) - EPS || Math.max(c.x,d.x) < Math.min(a.x,b.x) - EPS ||
      Math.max(a.y,b.y) < Math.min(c.y,d.y) - EPS || Math.max(c.y,d.y) < Math.min(a.y,b.y) - EPS) return false;
  const p = cross(a,b,c), q = cross(a,b,d), r = cross(c,d,a), s = cross(c,d,b);
  return ((p > EPS && q < -EPS || p < -EPS && q > EPS) && (r > EPS && s < -EPS || r < -EPS && s > EPS)) ||
    onSegment(a,b,c) || onSegment(a,b,d) || onSegment(c,d,a) || onSegment(c,d,b);
}
function inside(p: Point, polygon: Point[]): boolean {
  let result = false;
  for(let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    if (onSegment(a,b,p)) return true;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < a.x + (b.x-a.x) * (p.y-a.y) / (b.y-a.y)) result = !result;
  }
  return result;
}
const within = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.y >= 0 && p.x <= WORLD && p.y <= WORLD;
export const isWalkable = (p: Point): boolean => within(p) && !MAP.walls.some(area => inside(p,area.points));
export function clearSegment(a: Point, b: Point): boolean {
  return isWalkable(a) && isWalkable(b) && !MAP.walls.some(({points: vertices}) =>
    vertices.some((c,i) => segmentsIntersect(a,b,c,vertices[(i+1)%vertices.length])));
}
export function visible(observer: Point, target: Point, radius: number): boolean {
  if (!Number.isFinite(radius) || radius < 0 || distance(observer,target) > radius || !clearSegment(observer,target)) return false;
  const shelters = MAP.brushes.filter(area => inside(target,area.points));
  return !shelters.length || shelters.some(area => inside(observer,area.points));
}

// Eight-neighbor A*, exact polygon-edge traversal checks then line-of-sight smoothing.
// This is a point-agent local navigation approximation with 20-unit lattice spacing.
const grid = 20, side = WORLD / grid + 1, nodeCount = side * side;
const at = (index: number): Point => ({x: index % side * grid, y: Math.floor(index/side) * grid});
function adjacent(p: Point): number[] {
  const xs = [Math.floor(p.x/grid),Math.ceil(p.x/grid)], ys = [Math.floor(p.y/grid),Math.ceil(p.y/grid)];
  const candidates = new Set<number>();
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const x of xs) for (const y of ys) {
    const gx=x+dx, gy=y+dy;
    if (gx >= 0 && gy >= 0 && gx < side && gy < side) {
      const index=gy*side+gx;
      if (!candidates.has(index) && clearSegment(p,at(index))) candidates.add(index);
    }
  }
  return [...candidates];
}
export function findPath(from: Point, to: Point): Point[] {
  if (!isWalkable(from) || !isWalkable(to)) return [];
  if (distance(from,to) <= EPS) return [{...from}];
  if (clearSegment(from,to)) return [{...from},{...to}];
  const starts=adjacent(from), end=new Set(adjacent(to));
  if (!starts.length || !end.size) return [];
  const cost=new Float64Array(nodeCount).fill(Infinity), prev=new Int32Array(nodeCount).fill(-1);
  const queue = new Set<number>();
  for (const index of starts) { cost[index]=distance(from,at(index)); queue.add(index); }
  while(queue.size) {
    let best=-1, score=Infinity;
    for(const index of queue) {
      const f=cost[index]+distance(at(index),to);
      if(f < score - EPS || Math.abs(f-score) <= EPS && index < best) {best=index;score=f;}
    }
    if(end.has(best)) {
      const result: Point[]=[{...to}];
      for(let i=best;i>=0;i=prev[i]) result.push(at(i));
      result.push({...from});
      result.reverse();
      const smooth: Point[] = [result[0]];
      for(let i=0;i<result.length-1;) {
        let j=result.length-1;
        while(j>i+1 && !clearSegment(result[i],result[j])) j--;
        smooth.push(result[j]); i=j;
      }
      return smooth.filter((p,i) => i===0 || distance(p,smooth[i-1])>EPS);
    }
    queue.delete(best);
    const bx=best%side, by=Math.floor(best/side), a=at(best);
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
      const x=bx+dx,y=by+dy;
      if((dx===0&&dy===0)||x<0||x>=side||y<0||y>=side) continue;
      const i=y*side+x, b=at(i), next=cost[best]+distance(a,b);
      if(next+EPS<cost[i] && clearSegment(a,b)) {cost[i]=next;prev[i]=best;queue.add(i);}
    }
  }
  return [];
}

export interface GankInput { start: Point; target: Point; speed: number; wards?: {pos: Point; radius: number}[]; retreatTo?: Point; via?: Point[] }
export interface GankResult {
  path: Point[]; length: number; seconds: number | null; reachable: boolean; firstSeenAt: number | null;
  firstSeenPoint: Point | null; visibility: 'detected' | 'unseen' | 'unreachable';
  retreat: Point[]; retreatLength: number; factors: string[];
}
export const pathLength = (path: Point[]): number => path.slice(1).reduce((n,p,i) => n+distance(path[i],p),0);
export function analyzeGank(input: GankInput): GankResult {
  const {start,target,speed,wards=[],retreatTo,via=[]}=input, stops=[start,...via,target];
  const canTime=Number.isFinite(speed) && speed>0, factors: string[]=[];
  const none: GankResult={path:[],length:0,seconds:null,reachable:false,firstSeenAt:null,firstSeenPoint:null,visibility:'unreachable',retreat:[],retreatLength:0,factors};
  const path: Point[]=[];
  for(let i=1;i<stops.length;i++) {
    const seg=findPath(stops[i-1],stops[i]);
    if(!seg.length) { factors.push(`第 ${i} 段不可达：检查端点是否位于墙体或地图边界外。`); return none; }
    path.push(...(i===1?seg:seg.slice(1)));
  }
  const length=pathLength(path), seconds=canTime?length/speed:null;
  const detects=(p: Point)=>wards.some(ward=>visible(ward.pos,p,ward.radius));
  let firstSeenPoint: Point | null=null, seenDistance: number | null=null;
  if(detects(path[0])) { firstSeenPoint=path[0]; seenDistance=0; }
  let walked=0;
  for(let i=1;i<path.length && firstSeenPoint===null;i++) {
    const a=path[i-1], b=path[i], span=distance(a,b), samples=Math.max(1,Math.ceil(span/2));
    for(let k=1;k<=samples;k++) {
      const f=k/samples, p={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
      if(detects(p)) {firstSeenPoint=p;seenDistance=walked+span*f;break;}
    }
    walked+=span;
  }
  const retreat=retreatTo ? findPath(target,retreatTo) : [];
  if (firstSeenPoint) factors.push(`经过可见区域：首次检测距起点约 ${seenDistance?.toFixed(1)} 地图单位。`);
  else factors.push(wards.length ? '按所配置视野及墙体/草丛模型，采样路径未被发现。' : '未配置视野来源，不能据此判定安全。');
  if (!canTime) factors.push('速度无效，未计算时间。');
  if (retreatTo) factors.push(retreat.length ? '已计算从目标到指定撤退点的可走路线。' : '指定撤退点不可达。');
  factors.push('原创示意地图；点代理、静态视野，约每 2 地图单位采样，不代表实战概率。');
  return {path,length,seconds,reachable:true,firstSeenAt:canTime && seenDistance!==null?seenDistance/speed:null,firstSeenPoint,visibility:firstSeenPoint?'detected':'unseen',retreat,retreatLength:pathLength(retreat),factors};
}
