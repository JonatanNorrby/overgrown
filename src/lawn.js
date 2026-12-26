import {COLS,ROWS,WORLD,TOTAL_CELLS} from './config.js?v=0.11.6'
export const directions=['North','East','South','West']
export const starter=()=>[0,0,0,0]
export const growthSeconds=.75
export function bounds([n,e,s,w]){
 const l=50-25*w,r=100+25*e,t=30-15*n,b=60+15*s
 const px=i=>WORLD.margin+i*WORLD.cell
 return {l,r,t,b,left:px(l),right:px(r),top:px(t),bottom:px(b),cols:r-l,rows:b-t,total:(r-l)*(b-t)-24}
}
export function growable(box,i){
 const x=i%COLS,y=Math.floor(i/COLS)
 return x>=box.l&&x<box.r&&y>=box.t&&y<box.b&&
 !(Math.abs(x+.5-COLS/2)<3&&Math.abs(y+.5-ROWS/2)<2)
}
export function edgeOffers(s){
 const b=bounds(s.land),{x,y}=s.player
 const gaps=[y-b.top,b.right-x,b.bottom-y,x-b.left]
 const cost=[350,650,1100,1700,2500,3500,4800,6500][s.land.reduce((a,b)=>a+b,0)]
 return directions.flatMap((name,i)=>s.land[i]<2&&gaps[i]<=35?
 [{name,i,cost,area:i%2?25*b.rows:15*b.cols}]:[])
}
export function expand(s,i){
 const deal=edgeOffers(s).find(d=>d.i===i)
 if(!deal||s.coins<deal.cost)return false
 const old=bounds(s.land)
 s.coins-=deal.cost;s.land[i]++
 const next=bounds(s.land)
 for(let j=0;j<TOTAL_CELLS;j++)if(!growable(old,j)&&growable(next,j))s.cut[j]=0
 return true
}
export function perimeter(b){
 const ring=[]
 for(let x=b.l;x<b.r;x++)ring.push(b.t*COLS+x)
 for(let y=b.t+1;y<b.b;y++)ring.push(y*COLS+b.r-1)
 for(let x=b.r-2;x>=b.l;x--)ring.push((b.b-1)*COLS+x)
 for(let y=b.b-2;y>b.t;y--)ring.push(y*COLS+b.l)
 return ring
}
