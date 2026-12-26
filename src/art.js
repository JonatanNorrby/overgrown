import {WORLD} from './config.js?v=0.11.0'
import {centerOf} from './field.js?v=0.11.0'
import {geometry,tiles} from './geometry.js?v=0.11.0'
// Local axes: the front is up and the crossbar runs left to right.
function head(c,id,width,depth,time){
 c.save();c.scale(width/36,depth/12);c.translate(-18,-6)
 const ink='#192e2a',steel='#92aba9',silver='#e8f4db',brass='#ffbf4a',rust='#a64929'
 function bar(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 if(id==='rake'){
  for(let x=1;x<36;x+=3){
   bar(x-0.25,3,1.5,9,ink);bar(x,3,1,7,steel);bar(x,9,1,2,silver)
  }
  bar(0,0,36,4,ink);bar(.5,.8,35,2,rust);bar(.5,.8,35,.9,brass)
  for(const x of [2,17,32]){bar(x,1,2,2,ink);bar(x,1,1,1,silver)}
  bar(16,3,4,4,ink);bar(17,3,2,3,brass)
 }else if(id==='sickle'){
  bar(0,6,36,5,ink);bar(1,7,34,2,brass)
  for(let x=0;x<36;x+=4){
   const dx=Math.sin(time*32)*.5
   bar(x+.5,4,3,3,steel);bar(x+1+dx,2,2,3,silver);bar(x+1.5+dx,0,1,3,silver)
   bar(x+1,8,1,2,rust)
  }
  bar(15,6,6,6,ink);bar(16,7,4,3,rust)
 }else if(id==='flail'){
  bar(0,1,36,10,ink);bar(2,2,32,8,'#465858')
  for(let i=0;i<8;i++){
   const x=3+4*i,y=2+(i*3+Math.floor(time*23))%7
   bar(x,2,2,8,steel);bar(x-1,y,4,2,ink);bar(x,y,3,1,brass)
  }
  bar(1,0,34,2,rust);bar(1,0,34,.5,'#ffb364')
  for(const x of [0,33]){bar(x,1,3,11,ink);bar(x+.5,2,2,8,steel)}
 }else if(id==='chute'){
  for(let j=0;j<5;j++){
   bar(3*j,j,36-6*j,1.2,ink);bar(1+3*j,j,34-6*j,.6,steel)
  }
  bar(0,0,36,1,'#93ffda');bar(13,5,10,7,ink);bar(14,5,8,6,'#39756d')
  for(let y=6;y<11;y+=2)bar(15,y,6,.6,'#8cdfbf')
 }
 c.restore()
}
export function sprite(c,id,x,y,size,angle=0,time=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size/16,size/16)
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x-8,y-8,w,h)}
 const ink='#182925',metal='#8fa9a4',light='#ddeddb',gold='#ecb14e',red='#e47242',cyan='#75dfdc'
 const color=({tank:red,fire:red,oil:gold,frost:cyan,laser:'#fa7371',battery:'#95d15b',coil:cyan,solar:'#618fc5',reactor:'#bca5ed',cpu:'#74d7ba',pipe:gold,split:gold,gen:gold,engine:gold,cap:'#b3a5fa',bay:cyan,launcher:red})[id]||metal
 const body=(col)=>{box(1,2,14,13,ink);box(2,1,12,13,ink);box(3,2,10,11,col);box(4,3,7,1,light);box(4,12,8,1,'#21342f77')}
 const rotor=()=>{c.save();c.rotate(time*6);for(let i=0;i<4;i++){box(6,0,4,8,ink);box(7,1,2,6,light);box(9,1,2,3,metal);c.rotate(Math.PI/2)}c.restore();box(6,6,4,4,ink);box(7,7,2,2,gold)}
 if(['starter','industrial','tractor','advanced','robot','drone'].includes(id)){
  if(id==='drone')for(const i of [0,11])for(const j of [0,11]){box(i,j,5,5,ink);box(i+1,j+1,3,3,cyan)}
  else for(const i of [0,12]){box(i,2,4,13,ink);for(let j=3;j<15;j+=3)box(i,j,4,1,'#536562')}
  body(({starter:gold,industrial:'#ee8854',tractor:'#db6950',advanced:'#88ccc3',robot:'#9fcabb',drone:cyan})[id])
  box(4,5,8,6,ink);for(let j=6;j<11;j+=2)box(5,j,6,1,metal);box(6,1,4,2,light)
 }else if(['arm','brace','slide','wire','pipe','split','extension'].includes(id)){
  for(let i=0;i<2;i++){box(5,0,6,16,ink);box(6,0,4,16,color);box(6,0,1,16,light);c.rotate(Math.PI/2)}
  box(4,4,8,8,ink);box(5,5,6,6,color);box(7,7,2,2,ink)
  if(id==='brace'||id==='extension')for(const j of [1,12])box(1,j,14,3,metal)
  if(id==='slide'){box(7,0,2,5,gold);box(5,2,6,2,gold)}
 }else if(bars.has(id)){
  head(c,id,16,id==='flail'||id==='chute'?11:6,time)
 }else if(id==='saw'){
  box(5,1,6,14,ink);box(6,0,4,16,metal);box(6,2,4,12,light)
  for(let j=2;j<15;j+=2)box(4,j,8,1,metal)
  box(7,3,2,9,ink);box(5,11,6,4,red)
 }else if(id==='blade'){
  for(let i=0;i<4;i++){box(0,0,5,1,metal);box(0,1,1,3,ink);c.rotate(Math.PI/2)}
  rotor()
 }else if(id==='joint'||id==='cool'){body(id==='cool'?cyan:'#536960');rotor()}
 else if(id==='vac'){
  box(4,4,8,11,ink);box(5,5,6,9,metal)
  box(1,1,14,5,ink);box(2,2,12,1,cyan)
  for(let i=3;i<14;i+=2)box(i,3,1,2,light)
  for(let j=7;j<14;j+=3)box(5,j,6,1,'#327e88')
 }else if(id==='boom'||id==='launcher'){
  box(2,3,12,12,ink);box(3,5,10,8,'#385260')
  for(const x of [1,12]){box(x,1,3,13,ink);box(x+1,2,1,10,metal)}
  if(id==='boom'){
   for(let j=0;j<5;j++){box(6-j,3+j,3,3,gold);box(7+j,3+j,3,3,gold)}
   box(7,4,2,2,light)
  }else{c.save();c.scale(.65,.65);rotor();c.restore();box(4,13,8,1,red)}
 }else if(['fire','frost','laser','oil'].includes(id)){
  box(2,7,12,8,ink);box(3,8,10,5,metal);box(5,8,6,6,color)
  for(let j=10;j<14;j+=2)box(6,j,4,1,ink)
  if(id==='laser'){
   for(const x of [3,10]){box(x,1,3,8,ink);box(x+1,2,1,5,light)}
   box(7,0,2,9,'#ff6167');box(7,2,1,6,'#ffe9dc')
  }else if(id==='oil'){
   box(6,1,4,7,ink);box(1,1,14,4,ink);box(2,2,12,2,gold)
   for(let x=2;x<15;x+=5)box(x,0,2,2,metal)
  }else{
   box(4,0,8,9,ink);box(5,1,6,7,color);box(3,1,10,2,ink)
   box(6,0,4,2,id==='fire'?'#ffbd55':'#edffff')
   for(let i=4;i<8;i+=2)box(4,i,8,1,id==='fire'?'#a53f27':'#4191b6')
  }
 }else{
  if(!['hammer','coil'].includes(id))body(color)
  if(id==='planter'){box(3,8,10,5,'#be6d40');box(2,7,12,2,gold);box(7,3,2,5,'#345e30');box(3,2,5,4,'#a1ee62');box(9,1,4,4,'#65bd53')}
  else if(id==='water'){box(4,4,8,8,'#308cc0');box(6,2,4,9,cyan);box(2,9,12,2,light)}
  else if(id==='seed'){box(3,4,10,8,'#725132');for(let i=0;i<6;i++)box(4+i%3*3,5+Math.floor(i/3)*4,2,3,gold)}
  else if(id==='bin'){box(3,3,10,9,ink);box(4,5,8,6,'#78983a');box(5,4,4,3,'#bce775');box(3,12,10,2,gold)}
  else if(id==='press'){box(3,4,10,8,gold);for(const j of [5,10])box(j,4,1,8,ink);box(2,2,12,2,light)}
  else if(id==='tank'){box(6,0,4,3,ink);for(const j of [5,10])box(2,j,12,2,'#733929');box(7,7,2,3,gold)}
  else if(id==='solar'){for(let j=4;j<13;j+=4){box(3,j,10,1,light);box(j,2,1,11,light)}}
  else if(id==='battery'||id==='cap'){box(6,0,4,2,metal);box(5,7,6,2,ink);box(7,5,2,6,ink)}
  else if(id==='hammer'){box(6,5,4,10,ink);box(7,6,2,8,gold);box(0,2,16,6,ink);box(1,3,14,3,metal);box(2,3,12,1,light);box(6,2,4,6,gold)}
  else if(id==='coil'){box(5,2,6,13,ink);box(7,1,2,12,cyan);for(let i=4;i<13;i+=3){box(2,i,12,2,ink);box(3,i,10,1,gold)}box(6,0,4,3,light);box(3,13,10,2,metal)}
  else {box(4,5,8,7,ink);for(let i=0;i<3;i++)box(5+i*2,6,1,id==='cpu'?2:5,color);if(id==='bay')box(6,7,4,3,cyan)}
 }
 c.restore()
}
const bars=new Set(['sickle','flail','rake','chute'])
const heads=new Set([...bars,'blade','saw'])
export function footprint(c,t,g,fill){
 if(!g.width)return
 c.fillStyle=fill
 const s=WORLD.cell
 for(const p of tiles(t.wx,t.wy,t.dir,g,true))c.fillRect(p.x-s/2+.55,p.y-s/2+.55,s-1.1,s-1.1)
}
function chain(c,g,time){
 const r=g.width/2,l=g.depth
 c.save();c.translate(g.offset-l/2,0)
 c.fillStyle='#21322b';c.fillRect(0,-r,l,2*r)
 c.fillStyle='#98afa9';c.fillRect(2,3-r,l-4,2*r-6)
 c.fillStyle='#edf7e2'
 for(let i=0;i<2;i++){
  for(let x=time*52%6;x<l-3;x+=6)c.fillRect(x,-r,3,4)
  c.translate(l,0);c.rotate(Math.PI)
 }
 c.fillStyle='#435956';c.fillRect(8,-2,l-14,4)
 c.fillStyle='#ec7936';c.fillRect(1,1-r,17,2*r-2)
 c.fillStyle='#303d39';c.fillRect(6,-4,7,8)
 c.restore()
}
export function mounted(c,b,t,time,preview=false){
 const id=t.id,core=id==='core',u=b.unit
 const g=geometry(b,t,preview?1:b.power)
 const live=preview||!b.hot&&b.power>0||id==='rake'||id==='chute'
 c.save();c.translate(t.wx,t.wy);c.rotate(t.dir)
 if(!live&&heads.has(id))c.globalAlpha*=.55
 if(id==='saw')chain(c,g,live?time:0)
 else{
  c.rotate(Math.PI/2)
  if(bars.has(id))head(c,id,g.width,g.depth,live?time:0)
  else sprite(c,core?b.m.type:id,0,0,id==='blade'?g.width:core?u*1.25:u,0,live?time:0)
 }
 c.restore()
}
export function machineArt(c,b,time,preview=false){
 const u=b.unit,core=b.tree[0]
 c.save();c.translate(core.wx,core.wy);c.rotate(core.dir)
 const r=geometry(b,core).width/2
 sprite(c,'blade',0,0,r*2,0,time)
 c.restore()
 for(const t of b.tiles){
  const p=b.tree[t.parent]
  c.strokeStyle=t.net&&p.net===t.net?'#ebaf50':'#86978b';c.lineWidth=u*.28
  c.beginPath();c.moveTo(p.wx,p.wy);c.lineTo(t.wx,t.wy);c.stroke()
  if(p.id==='slide'){
   c.strokeStyle='#e5c181';c.lineWidth=u*.12;c.stroke()
  }
 }
 // Large heads sit below the hubs so adjacent mounts remain readable.
 for(const t of b.tiles)if(heads.has(t.id))mounted(c,b,t,time,preview)
 mounted(c,b,core,time,preview)
 for(const t of b.tiles){
  if(!heads.has(t.id))mounted(c,b,t,time,preview)
  if(preview&&['fire','oil','laser','saw','frost','launcher','boom','slide'].includes(t.id)){
   c.save();c.translate(t.wx,t.wy);c.rotate(t.dir);c.fillStyle='#fff4ae';c.beginPath();c.moveTo(u*.52,0);c.lineTo(u*.29,-u*.13);c.lineTo(u*.29,u*.13);c.fill();c.restore()
  }
 }
}
export function effect(c,e){
 c.save()
 if(e.from){
  c.strokeStyle=e.kind==='pull'?'#d6ffb688':'#a2edff';c.lineWidth=e.kind==='pull'?1:3
  c.beginPath();c.moveTo(e.from.x,e.from.y);c.lineTo(e.to.x,e.to.y);c.stroke()
 }else if(e.kind==='shock'){
  c.globalAlpha=e.life;c.fillStyle='#ffec9c'
  const s=WORLD.cell
  for(const i of e.ids){const p=centerOf(i);c.fillRect(p.x-s/2+1,p.y-s/2+1,s-2,s-2)}
 }else if(e.kind==='spark'){
  c.fillStyle='#ffb745';c.fillRect(e.x-3,e.y-3,6,6)
 }else{
  c.translate(e.x,e.y);c.rotate(e.angle)
  const {depth:d,width:w}=e.g
  if(e.kind==='laser'){
   for(const [size,color] of [[w,'#ff453d44'],[6,'#ff524a'],[2,'#fffbdd']]){
    c.fillStyle=color;c.fillRect(0,-size/2,d,size)
   }
  }else if(d){
   const fire=e.kind==='fire',oil=e.kind==='oil'
   const g=c.createLinearGradient(0,0,d,0)
   g.addColorStop(0,fire?'#fff59ccc':oil?'#4b30249c':'#d0ffffb8')
   g.addColorStop(1,fire?'#ff602b52':oil?'#2d272036':'#57bcfd33')
   c.fillStyle=g;c.fillRect(0,-w/2,d,w)
   for(let j=0;j<(fire?32:12);j++){
    const x=Math.random(),y=Math.random()-.5
    c.fillStyle=fire?(j%2?'#ff8b38':'#ffdf67'):oil?'#362739':'#dbffff'
    c.fillRect(x*(d-8),y*(w-5)-2,fire?8:4,fire?4:2)
   }
  }
 }
 c.restore()
}
