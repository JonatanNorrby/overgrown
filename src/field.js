import { WORLD, COLS, ROWS, TOTAL_CELLS } from './config.js?v=0.14.0';
const {margin,cell} = WORLD;

export function centerOf(index) {
  return { x: margin + (index % COLS + .5) * cell, y: margin + (Math.floor(index / COLS) + .5) * cell };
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
