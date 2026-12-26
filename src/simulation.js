import {bounds,perimeter,growthSeconds,growable} from './lawn.js?v=0.8.0'
import {DEPOT,atDepot,TOTAL_CELLS,terrain,lawnStyle} from './config.js?v=0.8.0'
import {cellsInRadius,cellsInCone,centerOf,nearestUncut,densePatch,isolated} from './field.js?v=0.8.0'
import {binSize,build,pose,count} from './parts.js?v=0.8.0'
import {collect,unload,cutCells} from './state.js?v=0.8.0'
const bound=(n,min,max)=>Math.max(min,Math.min(max,n))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function move(a,t,dt,box){
 const x=bound(t.x,box.left,box.right)-a.x,y=bound(t.y,box.top,box.bottom)-a.y,d=Math.hypot(x,y)
 if(d<.1)return false
 const f=Math.min(1,dt*a.b.speed/d)
 a.x+=x*f;a.y+=y*f;a.angle=Math.atan2(y,x);return true
}
export class Simulation{
 constructor(state,onCut,onGrow=()=>{},onWork=()=>{},onMove=()=>{},onHarvest=()=>{}){
  Object.assign(this,{state,onCut,onGrow,onWork,onMove,onHarvest});this.reset()
 }
 reset(){
  this.sweeping=false;this.returning=false;this.landing=new Map();this.picked=[];this.time=0;this.effects=[];this.shots=[];this.oil=new Map();this.frost=new Map()
  this.resize();this.stage=lawnStyle
  this.dense=Array.from({length:TOTAL_CELLS},(_,i)=>densePatch(terrain(i),this.state.seed,i))
  this.actors=[];this.fit()
 }
 resize(){
  this.box=bounds(this.state.land);this.border=perimeter(this.box)
  this.soil=[];this.rate=1/growthSeconds
  for(let i=0;i<TOTAL_CELLS;i++)if(this.state.cut[i]&&!this.state.loose[i]&&growable(this.box,i))this.soil.push(i)
  for(const a of this.actors||[])a.edge=0
 }
 grow(dt){
  const s=this.state
  this.rate=this.actors.reduce((sum,{b})=>sum+(b.hot?0:b.planting*b.power),1/growthSeconds)
  if(!this.soil.length){s.growth=0;return}
  s.growth+=dt*this.rate
  const ids=[]
  while(s.growth>=1&&this.soil.length){
   const j=Math.floor(Math.random()*this.soil.length),i=this.soil[j]
   this.soil[j]=this.soil.at(-1);this.soil.pop()
   s.cut[i]=0;s.cutCount--;s.growth--;ids.push(i)
  }
  if(!this.soil.length)s.growth=0
  if(ids.length)this.onGrow(ids)
 }
 fit(){
  const g=this.state.garage
  this.limit=binSize(g)
  this.actors=g.fleet.map((m,i)=>{
   const prev=this.actors.find(a=>a.b.m===m)
   if(prev)return prev
   const a={...this.state.player,angle:-Math.PI/2,b:build(m,g.tech),target:-1,burst:0,scan:0,edge:0}
   pose(a.b,a,this.time);return a
  })
  this.player=this.actors[0];this.helpers=this.actors.slice(1)
 }
 contact(ids,a,amount){
  const done=[],partial=[],s=this.state
  for(const i of ids){
   if(s.cut[i])continue
   if(!this.dense[i]||(s.work[i]+=amount*(this.frost.has(i)?3:1)/this.stage.denseTime)>=1)done.push(i)
   else partial.push(i)
  }
  if(partial.length)this.onWork(partial)
  if(done.length){
   for(const i of done)this.landing.set(i,this.time+.23)
   this.onCut(done,cutCells(s,done),a)
  }
 }
 gather(x,y,r,fresh=false){
  const s=this.state
  if(!s.looseCount||s.cargo.length>=this.limit)return
  for(const i of cellsInRadius(x,y,r)){
   if(!fresh&&this.landing.has(i))continue
   if(collect(s,i,this.limit)){
    this.landing.delete(i);this.picked.push(i);this.soil.push(i)
    if(s.settings.effects&&r>40)this.effects.push({kind:'pull',from:centerOf(i),to:{x,y},life:.12})
   }
  }
 }
 scavenger(a,reserved){
  const s=this.state
  if(!s.looseCount||s.cargo.length>=this.limit)return null
  if(!s.loose[a.pick]||reserved.has(a.pick)){
   let best=Infinity;a.pick=-1
   for(let i=0;i<TOTAL_CELLS;i++)if(s.loose[i]&&!reserved.has(i)){
    const p=centerOf(i),d=(a.x-p.x)**2+(a.y-p.y)**2
    if(d<best){best=d;a.pick=i}
   }
  }
  if(a.pick<0)return null
  reserved.add(a.pick);return centerOf(a.pick)

 }
 target(a,reserved){
  const cut=this.state.cut,b=a.b,mode=b.auto?b.m.mode:'Nearest'
  let i=-1
  const borderCells=this.border
  if(mode==='Perimeter'){
   while(a.edge<borderCells.length&&cut[borderCells[a.edge]])a.edge++
   i=borderCells[a.edge]??-1
  }
  if(mode==='Thick grass'||mode==='Isolated')i=nearestUncut(cut,a.x,a.y,reserved,j=>mode==='Thick grass'?this.dense[j]:isolated(cut,j))
  if(i<0)i=nearestUncut(cut,a.x,a.y,reserved)
  return i
 }
 tools(a,dt,trigger){
  const b=a.b,s=this.state,A=this.effects
  let supply=b.supply
  for(const other of this.actors)if(a!==other&&b.demand>b.supply&&dist(a,other)<150)supply+=other.share
  supply-=a.share*a.clients
  if(b.cap&&supply>b.demand&&b.stored<8){
   const n=Math.min(2*b.cap,supply-b.demand);supply-=n;b.stored+=n*dt
  }
  b.boost=Math.max(0,b.boost-dt)
  if(b.cap&&b.charge>0&&b.stored<8){
   const transfer=Math.min(2*dt,b.charge,8-b.stored);b.charge-=transfer;b.stored+=transfer
  }
  if(b.stored>=8){b.boost=2;b.stored=0}
  const power=Math.min(1,(supply+b.charge/Math.max(.001,dt))/Math.max(1,b.demand))
  b.charge=Math.max(0,Math.min(b.battery,b.charge+(supply-b.demand)*dt))
  b.power=power
  b.heat=Math.max(0,b.heat-(b.hot?18:7)*dt)
  if(b.heat<=25)b.hot=false
  if(trigger&&!b.hot)a.burst=1.6
  a.burst=Math.max(0,a.burst-dt)
  const auto=b.auto||a!==this.player
  let heat=0
  for(const n of b.nets){
   n.fuel=Math.min(n.max,n.fuel+dt*n.tanks*.42)
   n.lit=!!(n.ratio&&power&&!b.hot&&n.fuel>.01&&(a.burst>0||auto&&this.time%5<1.5))
   if(n.lit)n.fuel=Math.max(0,n.fuel-dt*n.jets*n.ratio)
  }
  if(b.hot||!power)return
  // Underpowered modules skip work cycles, including on ordinary grass.
  b.phase=(b.phase??0)+power
  if(b.phase<1)return
  b.phase-=1
  const strength=b.boost?1.55:1
  for(const t of b.tiles){
   const id=t.id,x=t.wx,y=t.wy,p={x,y}
   t.timer-=dt*strength
   if(b.auto&&['fire','laser','oil','frost','launcher','boom','saw'].includes(id)){
    if(t.aim==null||s.cut[t.aim]||this.time>=t.rescan){
     t.rescan=this.time+.25
     t.aim=cellsInRadius(x,y,135).filter(i=>!s.cut[i]).sort((i,j)=>dist(p,centerOf(i))-dist(p,centerOf(j)))[0]??-1
    }
    if(t.aim>=0){const q=centerOf(t.aim);t.dir=Math.atan2(q.y-y,q.x-x)}
   }
   const angle=t.dir,ux=Math.cos(angle),uy=Math.sin(angle)
   const fx=(kind,r,extra={})=>A.push({kind,x,y,r,angle,...extra})
   const cone=(r,w)=>cellsInCone(x,y,angle,r,w)
   const hit=(ids,n=dt*strength)=>this.contact(ids,p,n)
   const warm=n=>heat+=n*(t.cooled ? .45 : 1)
   if(id==='blade')hit(cellsInRadius(x,y,b.unit*.75))
   if(id==='vac')this.gather(x,y,108)
   if(id==='fire'&&t.net.lit){
    const r=98*t.net.ratio,w=.38+.1*t.net.ratio,ids=cone(r,w),spread=new Set(ids)
    for(const i of ids)if(this.oil.has(i)) {
     const q=centerOf(i)
     for(const j of cellsInRadius(q.x,q.y,42))if(this.oil.has(j)){spread.add(j);if(!s.cut[j])A.push({...centerOf(j),kind:'spark',r:10})}
    }
    hit([...spread],dt*strength*1.35);fx('fire',r,{w});warm(23)
   }
   if(id==='oil'||id==='frost'){
    const map=id==='oil'?this.oil:this.frost
    for(const i of cone(115,.65))if(!s.cut[i])map.set(i,this.time+(id==='oil'?6:4))
    fx(id,115,{w:.65})
   }
   if(id==='saw'||id==='laser'){
    const r=id==='saw'?46:185*power,ids=new Set()
    for(let d=0;d<r;d+=8)for(const i of cellsInRadius(x+d*ux,y+d*uy,id==='saw'?13:10))ids.add(i)
    hit([...ids],dt*strength*(id==='saw'?3:1));fx(id,r);warm(id==='laser'?14:3)
   }
   if(id==='hammer'&&t.timer<=0){hit(cellsInRadius(x,y,85),.32);t.timer=6;A.push({kind:'ring',x,y,r:85,life:.55});warm(100)}
   if(id==='coil'&&t.timer<=0){
    let last=p;const ids=[]
    for(let k=0;k<12;k++){
     const i=cellsInRadius(last.x,last.y,k?44:90).find(i=>!s.cut[i]&&!ids.includes(i))
     if(i===undefined)break
     ids.push(i);const to=centerOf(i);A.push({kind:'arc',from:last,to,life:.35});last=to
    }
    hit(ids,.25);t.timer=3
   }
   if((id==='boom'||id==='launcher')&&t.timer<=0){
    this.shots.push({x,y,ux,uy,id,age:0});t.timer=id==='boom'?4:2
   }
  }
  b.heat=Math.min(100,b.heat+heat*dt*power);if(b.heat>=100){b.hot=true;a.burst=0;for(const n of b.nets)n.lit=false}
 }
 step(dt,input){

  if(dt<=0)return
  this.time+=dt
  for(const [i,t] of this.landing)if(this.time>=t)this.landing.delete(i)
  const s=this.state,claimed=new Set()
  const d=input.direction()
  if(input.pointer||d)this.returning=this.sweeping=false
  if(!s.looseCount||s.cargo.length>=this.limit)this.sweeping=false
  this.effects=this.effects.filter(e=>(e.life-=dt)>0)
  for(const map of [this.oil,this.frost])for(const [i,t] of map)if(this.state.cut[i]||t<this.time)map.delete(i)
  const p=this.player,target=d?{x:p.x+d.x*100,y:p.y+d.y*100}:input.pointer,reserved=new Set()
  for(const a of this.actors){
   a.clients=this.actors.filter(o=>o!==a&&dist(o,a)<150&&o.b.demand>o.b.supply).length
   a.share=a.clients&&count(a.b.m,'gen')?Math.max(0,a.b.supply-a.b.demand)/a.clients:0
  }
  for(const a of this.actors){
   let dest=this.returning?DEPOT:target
   const sweeping=a===p?this.sweeping:(s.cutCount===this.box.total||a.b.auto&&a.b.m.mode==='Collect')
   if(sweeping)dest=this.scavenger(a,claimed)
   else if(a!==p){
    if(a.target<0||this.state.cut[a.target]||reserved.has(a.target))a.target=this.target(a,reserved)
    if(a.target>=0)reserved.add(a.target)
    dest=a.target>=0?centerOf(a.target):null
    if(a.b.auto&&a.b.m.mode==='Follow'&&dist(a,p)>105)dest=p
   }
   if(dest&&move(a,dest,dt,this.box)&&a===p){this.state.player={x:p.x,y:p.y};this.onMove()}
   pose(a.b,a,this.time)
   if(dest&&!sweeping&&!(a===p&&this.returning))this.contact(cellsInRadius(a.x,a.y,a===p?25:a.b.unit),a,dt)
   this.tools(a,dt,a===p&&input.flame)
  }
  for(const s of this.shots){
   const speed=s.id==='boom'&&s.age>=.65?-275:275
   s.x+=s.ux*dt*speed;s.y+=s.uy*dt*speed;s.age+=dt
   this.contact(cellsInRadius(s.x,s.y,17),s,dt*2)
  }
  this.shots=this.shots.filter(s=>s.age<1.3)
  for(const a of this.actors){
   this.gather(a.x,a.y,34)
   for(const t of a.b.tiles){
    if(t.id==='rake')this.gather(t.wx,t.wy,48)
    if(t.id==='chute')this.gather(t.wx,t.wy,35,true)
   }
  }
  if(atDepot(p))this.returning=false
  const paid=unload(s)
  if(this.picked.length||paid){this.onHarvest(this.picked,paid);this.picked=[]}
  this.grow(dt)
 }
}
