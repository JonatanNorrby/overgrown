import { WORLD, COLS, ROWS, TOTAL_CELLS } from './config.js';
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
export function nearestUncut(cut,x,y,excluded=new Set()) {
  let nearest=-1, distance=Infinity;
  for(let i=0;i<TOTAL_CELLS;i++) {
    if(cut[i]||excluded.has(i)) continue;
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
