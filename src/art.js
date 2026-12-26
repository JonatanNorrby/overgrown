import {geometry,pickup} from './geometry.js?v=0.10.0'
const tau=Math.PI*2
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
 }else if(id==='rake'){
  // Open steel comb. Only the beam and individual teeth are opaque.
  c.scale(.5,.5)
  for(let i=-15;i<=15;i+=3){
   const h=Math.round(Math.sqrt(256-i*i)*.68)
   box(7.5+i,8-h,1,2*h,metal)
   box(7.5+i,8-h,1,2,light)
   box(7.5+i,6+h,1,2,gold)
  }
  box(-8,6.8,32,2.4,'#714328');box(-8,7,32,1,gold)
  box(6,6,4,4,ink);box(7,7,2,2,light)
 }else if(id==='chute'){
  for(let i=0;i<4;i++){
   box(5,0,6,1,cyan);box(5,1,6,1,metal);box(7.5,2,1,5,metal);c.rotate(Math.PI/2)
  }
  box(5,5,6,6,ink);box(6,6,4,4,metal);box(7,7,2,2,cyan)
 }else if(id==='sickle'){
  box(0,7,16,2,ink);box(0,7,16,1,gold)
  for(let i=1;i<16;i+=2){
   const h=Math.round(Math.sqrt(64-(i-8)**2)*.55)
   box(i-.5,7-h,1,h,light);box(i-.5,9,1,h,metal)
  }
  box(6,6,4,4,'#508465');box(7,7,2,2,light)
 }else if(id==='saw'){
  box(5,1,6,14,ink);box(6,0,4,16,metal);box(6,2,4,12,light)
  for(let j=2;j<15;j+=2)box(4,j,8,1,metal)
  box(7,3,2,9,ink);box(5,11,6,4,red)
 }else if(id==='blade'){
  rotor()
 }else if(id==='flail'){
  c.save();c.rotate(time*8)
  for(let i=0;i<6;i++){box(6,0,4,7,ink);box(7,1,2,5,metal);box(6,0,4,2,gold);c.rotate(Math.PI/3)}
  c.restore();box(6,6,4,4,ink);box(7,7,2,2,light)
 }else if(id==='joint'||id==='cool'){body(id==='cool'?cyan:'#536960');rotor()}
 else if(['fire','frost','laser','oil','launcher','boom','vac'].includes(id)){
  body(metal);box(4,0,8,10,ink);box(5,0,6,8,color);box(4,2,8,2,ink);box(6,4,1,4,light)
  if(id==='vac'){box(1,0,14,3,ink);box(2,1,12,1,cyan)}
  if(id==='boom'){box(2,4,12,2,gold);box(5,2,6,2,gold)}
  if(id==='launcher')rotor()
 }else{
  body(color)
  if(id==='planter'){box(3,8,10,5,'#be6d40');box(2,7,12,2,gold);box(7,3,2,5,'#345e30');box(3,2,5,4,'#a1ee62');box(9,1,4,4,'#65bd53')}
  else if(id==='water'){box(4,4,8,8,'#308cc0');box(6,2,4,9,cyan);box(2,9,12,2,light)}
  else if(id==='seed'){box(3,4,10,8,'#725132');for(let i=0;i<6;i++)box(4+i%3*3,5+Math.floor(i/3)*4,2,3,gold)}
  else if(id==='bin'){box(3,3,10,9,ink);box(4,5,8,6,'#78983a');box(5,4,4,3,'#bce775');box(3,12,10,2,gold)}
  else if(id==='press'){box(3,4,10,8,gold);for(const j of [5,10])box(j,4,1,8,ink);box(2,2,12,2,light)}
  else if(id==='tank'){box(6,0,4,3,ink);for(const j of [5,10])box(2,j,12,2,'#733929');box(7,7,2,3,gold)}
  else if(id==='solar'){for(let j=4;j<13;j+=4){box(3,j,10,1,light);box(j,2,1,11,light)}}
  else if(id==='battery'||id==='cap'){box(6,0,4,2,metal);box(5,7,6,2,ink);box(7,5,2,6,ink)}
  else if(id==='hammer'){box(7,7,2,7,ink);box(0,2,16,6,ink);box(1,3,14,3,light)}
  else if(id==='coil'){for(let i=3;i<13;i+=3)box(1,i,14,2,ink);box(7,0,2,16,cyan)}
  else {box(4,5,8,7,ink);for(let i=0;i<3;i++)box(5+i*2,6,1,id==='cpu'?2:5,color);if(id==='bay')box(6,7,4,3,cyan)}
 }
 c.restore()
}
// Short range tools are drawn at working diameter. Long range tools
// have a mount and a separate world-space beam, projectile or field.
const physical=new Set(['sickle','flail','blade','rake','chute'])
const movingHeads=new Set(['sickle','flail','blade','saw'])
export function footprint(c,t,g,fill){
 if(!g.radius)return
 c.save();c.translate(t.wx,t.wy);c.rotate(t.dir)
 c.fillStyle=fill;c.beginPath()
 if(g.length)c.roundRect(-g.radius,-g.radius,g.length+2*g.radius,2*g.radius,g.radius)
 else if(g.angle){c.moveTo(0,0);c.arc(0,0,g.radius,-g.angle,g.angle)}
 else c.arc(0,0,g.radius,0,tau)
 c.closePath();c.fill();c.restore()
}
function chain(c,g,time){
 const r=g.radius,l=g.length
 c.fillStyle='#283631';c.beginPath();c.roundRect(-r,-r,l+2*r,r*2,r);c.fill()
 c.fillStyle='#a5bdb9';c.beginPath();c.roundRect(2-r,2-r,l+2*r-4,r*2-4,r-2);c.fill()
 c.fillStyle='#e2f0db';c.fillRect(0,-6,l,12)
 c.fillStyle='#425850';c.fillRect(3,-2,l-6,4)
 for(let i=0;i<2;i++){
  c.save();c.translate(i?l:0,0);c.rotate(i?0:Math.PI)
  c.fillStyle='#edf5e6'
  for(let x=(time*55)%7;x<l;x+=7)c.fillRect(-x-2,-r,4,3)
  for(let k=-2;k<=2;k++){
   c.save();c.rotate(k*.6);c.fillRect(r-3,-1.5,3,3);c.restore()
  }
  c.restore()
 }
 c.fillStyle='#c97237';c.fillRect(-8,-9,16,18)
 c.fillStyle='#2e413b';c.fillRect(-4,-4,8,8)
}
function arcs(c,r,color,phase,count=8){
 c.save();c.strokeStyle=color;c.lineWidth=1.35
 for(let k=0;k<count;k++){
  const a=phase+tau*k/count;c.beginPath();c.arc(0,0,r-.7,a,a+1.9/count);c.stroke()
 }
 c.restore()
}
export function mounted(c,b,t,time,preview=false){
 const id=t.id,core=id==='core',u=b.unit
 const g=geometry(b,t,preview?1:b.power)
 const live=preview||!b.hot&&b.power>0
 c.save();c.translate(t.wx,t.wy);c.rotate(t.dir)
 if(id==='vac'&&live){
  arcs(c,g.radius,'#abfff599',time*.32,12)
  for(let k=0;k<12;k++){
   const r=12+(g.radius-12)*(1-(k*.37+time*.75)%1)
   c.rotate(tau/12);c.fillStyle='#befffb99';c.fillRect(r-6,-1,6,2)
  }
 }
 if(id==='coil'&&live)arcs(c,g.radius,'#abedff88',time*.3)
 if(id==='hammer'&&live)arcs(c,g.radius,'#ffcb7a88',time*.25)
 if(id==='cpu'&&live)arcs(c,g.radius,'#9bdbeb77',time*.24)
 if(!live&&movingHeads.has(id))c.globalAlpha*=.55
 if(id==='saw')chain(c,g,live?time:0)
 else{
  c.rotate(Math.PI/2)
  if(physical.has(id))arcs(c,g.radius,id==='rake'||id==='chute'?'#ffeb9977':'#efffd688',0)
  sprite(c,core?b.m.type:id,0,0,physical.has(id)?2*g.radius:core?u*1.25:u,0,live?time:0)
 }
 c.restore()
}
export function machineArt(c,b,time,preview=false){
 const u=b.unit,core=b.tree[0]
 c.save();c.translate(core.wx,core.wy)
 if(b.tiles.some(t=>t.id==='gen'))arcs(c,geometry(b,{id:'gen'}).radius,'#ffeaa755',time*.12,16)
 arcs(c,pickup,'#ffeb9980',0,6)
 const r=geometry(b,core).radius
 arcs(c,r,'#e1f7cabb',time*3)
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
 for(const t of b.tiles)if(physical.has(t.id)||t.id==='saw')mounted(c,b,t,time,preview)
 mounted(c,b,core,time,preview)
 for(const t of b.tiles){
  if(!physical.has(t.id)&&t.id!=='saw')mounted(c,b,t,time,preview)
  if(preview&&['fire','oil','laser','saw','frost','launcher','boom','slide'].includes(t.id)){
   c.save();c.translate(t.wx,t.wy);c.rotate(t.dir);c.fillStyle='#fff4ae';c.beginPath();c.moveTo(u*.52,0);c.lineTo(u*.29,-u*.13);c.lineTo(u*.29,u*.13);c.fill();c.restore()
  }
 }
}
export function effect(c,e){
 c.save();c.strokeStyle='#c8f9ff';c.lineWidth=2
 if(e.from){c.globalAlpha=e.kind==='pull' ? .32 : .9;c.beginPath();c.moveTo(e.from.x,e.from.y);c.lineTo(e.to.x,e.to.y);c.stroke()}
 else{
  c.translate(e.x,e.y);c.rotate(e.angle||0)
  if(e.w){
   const g=c.createRadialGradient(0,0,0,0,0,e.r)
   g.addColorStop(0,e.kind==='fire'?'#ffeb8c':e.kind==='oil'?'#6c483577':'#bdfaffaa');g.addColorStop(1,e.kind==='fire'?'#ff5b2466':'#ffffff05')
   c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.arc(0,0,e.r,-e.w,e.w);c.fill();c.strokeStyle=e.kind==='fire'?'#ffbc5fbb':e.kind==='oil'?'#54311ea8':'#bdfaffb0';c.beginPath();c.arc(0,0,e.r,-e.w,e.w);c.stroke()
   if(e.kind==='fire')for(let i=0;i<20;i++){const a=(Math.random()*2-1)*e.w,d=e.r*Math.random();c.fillStyle=i%2?'#ffbc47':'#ff7939';c.fillRect(d*Math.cos(a),d*Math.sin(a),6,4)}
  }else if(e.kind==='laser'){
   c.lineCap='round';c.beginPath();c.moveTo(0,0);c.lineTo(e.r,0)
   for(const [w,color] of [[e.width*2,'#ff453d66'],[6,'#ff524a'],[2,'#fffbdd']]){
    c.strokeStyle=color;c.lineWidth=w;c.stroke()
   }
  }
  else{c.strokeStyle=e.kind==='spark'?'#ff9b37':'#ffeca4';if(e.kind==='ring'){c.globalAlpha=Math.min(1,e.life*3);c.lineWidth=4;}c.beginPath();c.arc(0,0,e.r,0,tau);c.stroke()}
 }
 c.restore()
}
