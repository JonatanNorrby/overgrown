import { WORLD, COLS, ROWS, TOTAL_CELLS } from './config.js?v=0.10.0';
const {margin,cell} = WORLD;

export function centerOf(index) {
  return { x: margin + (index % COLS + .5) * cell, y: margin + (Math.floor(index / COLS) + .5) * cell };
}
export function cellsInRadius(x,y,radius) {
  const result=[];
  const minCol=Math.max(0,Math.floor((x-radius-margin)/cell));
  const maxCol=Math.min(COLS-1,Math.floor((x+radius-margin)/cell));
  const minRow=Math.max(0,Math.floor((y-radius-margin)/cell));
  const maxRow=Math.min(ROWS-1,Math.floor((y+radius-margin)/cell));
  for (let row=minRow;row<=maxRow;row++) for(let col=minCol;col<=maxCol;col++) {
    const idx=row*COLS+col, p=centerOf(idx);
    if ((p.x-x)**2+(p.y-y)**2<=radius**2) result.push(idx);
  }
  return result;
}
export function nearestUncut(cut,x,y,excluded=new Set(),predicate=()=>true) {
  let nearest=-1, distance=Infinity;
  for(let i=0;i<TOTAL_CELLS;i++) {
    if(cut[i]||excluded.has(i)||!predicate(i)) continue;
    const p=centerOf(i), d=(p.x-x)**2+(p.y-y)**2;
    if(d<distance) { nearest=i; distance=d; }
  }
  return nearest;
}
// A stable PRNG keeps the same scenery and blades after reloading.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ a >>> 15,1|a);
    t ^= t + Math.imul(t ^ t >>> 7,61|t);
    return ((t ^ t >>> 14) >>> 0)/4294967296;
  };
}

// Hashes and broad waves create repeatable clusters without storing a second
// field grid. Both the renderer and simulation use this exact terrain profile.
export function cellRandom(seed, index, salt=0) {
  let n = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt+1, 0x85ebca77)) >>> 0;
  n ^= n >>> 16; n = Math.imul(n, 0x7feb352d);
  n ^= n >>> 15; n = Math.imul(n, 0x846ca68b);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}

export function densePatch(stage, seed, index) {
  const col = index % COLS, row = Math.floor(index / COLS);
  const phase = cellRandom(seed, 0, 8) * Math.PI * 2;
  const wave = (Math.sin(col*.48 + row*.22 + phase) + Math.cos(row*.63 - col*.17 + phase*1.6) + 2) / 4;
  return wave*.75 + cellRandom(seed,index,3)*.25 > stage.denseThreshold;
}

// A small subset of patches has a visible golden clover.
export const goldenClover=(seed,index)=>cellRandom(seed,index,22)<.055;
export function isolated(cut,i){
  const c=i%COLS,r=Math.floor(i/COLS);
  return (c===0||cut[i-1])&&(c===COLS-1||cut[i+1])&&
    (r===0||cut[i-COLS])&&(r===ROWS-1||cut[i+COLS]);
}
// Clockwise perimeter traversal, so a border robot physically follows the edge.
export const borderCells=[
  ...Array.from({length:COLS},(_,i)=>i),
  ...Array.from({length:ROWS-1},(_,r)=>(r+1)*COLS+COLS-1),
  ...Array.from({length:COLS-1},(_,c)=>TOTAL_CELLS-2-c),
  ...Array.from({length:ROWS-2},(_,r)=>(ROWS-2-r)*COLS),
];
export function cellsInCone(x,y,angle,range,halfAngle){
  const cosine=Math.cos(halfAngle),dx=Math.cos(angle),dy=Math.sin(angle);
  return cellsInRadius(x,y,range).filter(i=>{
    const p=centerOf(i),a=p.x-x,b=p.y-y,d=Math.hypot(a,b);
    return d<1||dx*a+dy*b>=d*cosine;
  });
}

// A straight tool sweeps a disk from its mount to its tip.
export function cellsAlong(x,y,angle,length,radius){
 const ux=Math.cos(angle),uy=Math.sin(angle)
 const endX=x+ux*length,endY=y+uy*length
 const left=Math.max(0,Math.floor((Math.min(x,endX)-radius-margin)/cell))
 const right=Math.min(COLS-1,Math.floor((Math.max(x,endX)+radius-margin)/cell))
 const top=Math.max(0,Math.floor((Math.min(y,endY)-radius-margin)/cell))
 const bottom=Math.min(ROWS-1,Math.floor((Math.max(y,endY)+radius-margin)/cell))
 const ids=[]
 for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
  const i=row*COLS+col,p=centerOf(i),dx=p.x-x,dy=p.y-y
  const d=Math.min(length,Math.max(0,dx*ux+dy*uy))
  if((dx-d*ux)**2+(dy-d*uy)**2<=radius**2)ids.push(i)
 }
 return ids
}
