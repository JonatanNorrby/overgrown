import {WORLD,COLS,ROWS} from './config.js?v=0.11.1'
const S=WORLD.cell
export const landingTime=.32,shotSpeed=275,flight=1.3,relay=150
// Width is perpendicular to travel. Offset is measured along the tool axis.
export const box=(width,depth=width,offset=0)=>({width:width*S,depth:depth*S,offset:offset*S})
const reach=(width,length)=>box(width,length,length/2)
export const pickup=box(3),shot=box(2),hop=box(5)
const fixed={
 rake:box(5,1),sickle:box(3,1),flail:box(3,2),chute:box(3,2),vac:box(11),
 hammer:box(9),coil:box(9),saw:box(1,4,1.5),oil:reach(5,6),frost:reach(5,6),
 cpu:box(15),gen:box(2*relay/S),blade:box(2)
}
export function geometry(b,t,power=1){
 const id=t.id
 if(id==='core')return box(b.unit===23?3:2)
 if(id==='fire'){
  const ratio=t.net?.ratio||0
  return ratio?reach(Math.max(1,Math.round(3*ratio)),Math.max(1,Math.round(6*ratio))):box(0)
 }
 if(id==='laser')return reach(1,Math.round(10*power))
 if(id==='launcher'||id==='boom'){
  const distance=shotSpeed*flight*(id==='boom' ? .5 : 1)
  return {...shot,depth:distance+shot.depth,offset:distance/2}
 }
 return fixed[id]||box(0)
}
export function center(x,y,dir,g){
 return {x:x+Math.cos(dir)*g.offset,y:y+Math.sin(dir)*g.offset}
}
// Rasterize one oriented rectangle on the weed lattice. Half-open sides
// prevent counting an extra row when a tool straddles two cell centers.
export function tiles(x,y,dir,g,preview=false){
 if(!g.width||!g.depth)return []
 const u=Math.cos(dir),v=Math.sin(dir),w=g.width/2,d=g.depth/2
 const p=center(x,y,dir,g),ex=Math.abs(u)*d+Math.abs(v)*w,ey=Math.abs(v)*d+Math.abs(u)*w
 const origin=preview?0:WORLD.margin+S/2,ids=[]
 const l=Math.floor((p.x-origin-ex)/S),r=Math.ceil((p.x-origin+ex)/S)
 const top=Math.floor((p.y-origin-ey)/S),bottom=Math.ceil((p.y-origin+ey)/S)
 for(let row=top;row<=bottom;row++)for(let col=l;col<=r;col++){
  if(!preview&&(col<0||row<0||col>=COLS||row>=ROWS))continue
  const cx=origin+col*S,cy=origin+row*S,dx=cx-p.x,dy=cy-p.y
  const a=dx*u+dy*v+1e-7,b=dy*u-dx*v+1e-7
  if(a>=-d&&a<d&&b>=-w&&b<w)ids.push(preview?{x:cx,y:cy}:row*COLS+col)
 }
 return ids
}
