import {landingTime,geometry,pickup,relay,shotSpeed,shot,tiles,flight,hop} from './geometry.js?v=0.15.0'
import {bounds,perimeter,growthSeconds,growable} from './lawn.js?v=0.15.0'
import {TOTAL_CELLS,terrain,tiers,DEPOT,atDepot} from './config.js?v=0.15.0'
import {centerOf,nearestUncut,densePatch,isolated} from './field.js?v=0.15.0'
import {binSize,build,pose,count,powerFraction} from './parts.js?v=0.15.0'
import {equipment,growLocal} from './irrigation.js?v=0.15.0'
import {deliver,dispatch} from './couriers.js?v=0.15.0'
import {collect,unload,cutCells} from './state.js?v=0.15.0'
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
  this.landing=new Map();this.picked=[];this.time=0;this.effects=[];this.shots=[];this.oil=new Map();this.frost=new Map()
  this.resize()
  this.resistance=Float64Array.from({length:TOTAL_CELLS},(_,i)=>{
   const zone=terrain(i)
   return zone.seconds*(densePatch(zone,this.state.seed,i)?1.65:1)
  })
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
  this.rate=s.sites.reduce((sum,t)=>sum+equipment[t.kind].rate,1/growthSeconds)
  if(!this.soil.length){s.growth=0;return}
  s.growth+=dt/growthSeconds
  const ids=[]
  while(s.growth>=1&&this.soil.length){
   const j=Math.floor(Math.random()*this.soil.length),i=this.soil[j]
   this.soil[j]=this.soil.at(-1);this.soil.pop()
   s.cut[i]=0;s.cutCount--;s.growth--;ids.push(i)
  }
  growLocal(s,this.soil,dt,ids)
  if(!this.soil.length)s.growth=0
  if(ids.length)this.onGrow(ids)
 }
 fit(){
  const g=this.state.garage
  this.limit=binSize(g)
  this.actors=g.fleet.map((m,i)=>{
   const prev=this.actors.find(a=>a.b.m===m)
   if(prev)return prev
   const a={...(this.actors[i]||this.state.player),job:'Mowing',returning:false,limit:binSize(g,i),angle:-Math.PI/2,b:build(m,g.tech),target:-1,scan:0,edge:0}
   a.b.power=powerFraction(a.b.supply,a.b.demand)
   pose(a.b,a,this.time);return a
  })
  this.player=this.actors[0];this.helpers=this.actors.slice(1)
 }
 contact(ids,a,amount,tool,weed=a.b?.weed){
  const done=[],partial=[],s=this.state
  for(const i of ids){
   if(s.cut[i]||(weed&&terrain(i)!==weed))continue
   const hard=terrain(i)===tiers[2]
   const strength=tool==='sickle'?(hard?2:5):tool==='flail'?(hard?12:4):1
   if(!this.resistance[i]||(s.work[i]+=amount*strength*(this.frost.has(i)?3:1)/this.resistance[i])>=1)done.push(i)
   else partial.push(i)
  }
  if(partial.length)this.onWork(partial)
  if(done.length){
   for(const i of done)this.landing.set(i,this.time+landingTime)
   this.onCut(done,cutCells(s,done),a)
  }
 }
 gather(x,y,dir,g,fresh=false,a=this.player){
  const s=this.state
  if((a.b.m.load||s.cargo).length>=a.limit)return
  for(const i of tiles(x,y,dir,g)){
   if(!fresh&&this.landing.has(i))continue
   if(collect(s,i,a.limit,a.b.m.load)){
    this.landing.delete(i);this.picked.push(i);this.soil.push(i)

   }
  }
 }
 scavenger(a,reserved){
  const s=this.state
  if(!s.looseCount||(a.b.m.load||s.cargo).length>=a.limit)return null
  if(!s.loose[a.pick]||reserved.has(a.pick)||this.landing.has(a.pick)){
   let best=Infinity;a.pick=-1
   for(let i=0;i<TOTAL_CELLS;i++)if(s.loose[i]&&!reserved.has(i)&&!this.landing.has(i)){
    const p=centerOf(i),d=(a.x-p.x)**2+(a.y-p.y)**2
    if(d<best){best=d;a.pick=i}
   }
  }
  if(a.pick<0)return null
  reserved.add(a.pick);return centerOf(a.pick)

 }
 target(a,reserved){
  const cut=this.state.cut,b=a.b,mode=b.auto?b.m.mode:'Nearest'
  const matches=j=>!b.weed||terrain(j)===b.weed
  let i=-1
  const borderCells=this.border
  if(mode==='Perimeter'){
   while(a.edge<borderCells.length&&(cut[borderCells[a.edge]]||!matches(borderCells[a.edge])||reserved.has(borderCells[a.edge])))a.edge++
   i=borderCells[a.edge]??-1
  }
  if(mode==='Thick grass'||mode==='Isolated')i=nearestUncut(cut,a.x,a.y,reserved,j=>matches(j)&&(mode==='Thick grass'?this.resistance[j]:isolated(cut,j)))
  if(i<0)i=nearestUncut(cut,a.x,a.y,reserved,matches)
  return i
 }
 tools(a,dt){
  const b=a.b,s=this.state,A=this.effects
  const eligible=i=>!s.cut[i]&&(!b.weed||terrain(i)===b.weed)
  let supply=b.supply
  for(const other of this.actors)if(a!==other&&b.demand>b.supply&&dist(a,other)<relay)supply+=other.share
  supply-=a.share*a.clients
  if(b.cap&&supply>b.demand&&b.stored<8){
   const n=Math.min(2*b.cap,supply-b.demand);supply-=n;b.stored+=n*dt
  }
  b.boost=Math.max(0,b.boost-dt)
  if(b.cap&&b.charge>0&&b.stored<8){
   const transfer=Math.min(2*dt,b.charge,8-b.stored);b.charge-=transfer;b.stored+=transfer
  }
  if(b.stored>=8){b.boost=2;b.stored=0}
  const power=powerFraction(supply+b.charge/Math.max(.001,dt),b.demand)
  b.charge=Math.max(0,Math.min(b.battery,b.charge+(supply-b.demand)*dt))
  b.power=power
  b.heat=Math.max(0,b.heat-(b.hot?18:7)*dt)
  if(b.heat<=25)b.hot=false

  let heat=0
  for(const n of b.nets){
   n.fuel=Math.min(n.max,n.fuel+dt*n.tanks*.42)
   n.lit=!!(n.ratio&&power&&!b.hot&&n.fuel>.01&&this.time%5<1.5)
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
     t.aim=tiles(x,y,0,geometry(b,{id:"cpu"})).filter(eligible).sort((i,j)=>dist(p,centerOf(i))-dist(p,centerOf(j)))[0]??-1
    }
    if(t.aim>=0){const q=centerOf(t.aim);t.dir=Math.atan2(q.y-y,q.x-x)}
   }
   const angle=t.dir,ux=Math.cos(angle),uy=Math.sin(angle)
   const g=geometry(b,t,power)
   const area=()=>tiles(x,y,angle,g)
   const hit=(ids,n=dt*strength)=>this.contact(ids,p,n,id,b.weed)
   const warm=n=>heat+=n*(t.cooled ? .45 : 1)
   if(['sickle','flail','blade'].includes(id))hit(area())
   if(id==='vac')this.gather(x,y,angle,g,false,a)
   if(id==='fire'&&t.net.lit){
    const ids=area(),spread=new Set(ids)
    for(const i of ids)if(this.oil.has(i)) {
     const q=centerOf(i)
     for(const j of tiles(q.x,q.y,0,hop))if(this.oil.has(j)){spread.add(j);if(!s.cut[j])A.push({...centerOf(j),kind:'spark',r:10})}
    }
    hit([...spread],dt*strength*1.35);A.push({kind:id,x,y,angle,g});warm(23)
   }
   if(id==='oil'||id==='frost'){
    const map=id==='oil'?this.oil:this.frost
    for(const i of area())if(!s.cut[i])map.set(i,this.time+(id==='oil'?6:4))
    A.push({kind:id,x,y,angle,g})
   }
   if(id==='saw'||id==='laser'){
    hit(area(),dt*strength*(id==='saw'?3:1))
    if(id==='laser')A.push({kind:id,x,y,angle,g})
    warm(id==='laser'?14:3)
   }
   if(id==='hammer'&&t.timer<=0){hit(area(),.32);t.timer=6;A.push({kind:'spark',x,y,life:.12});warm(100)}
   if(id==='coil'&&t.timer<=0){
    let last=p;const ids=[]
    for(let k=0;k<12;k++){
     const i=tiles(last.x,last.y,k?0:angle,k?hop:g).find(i=>eligible(i)&&!ids.includes(i))
     if(i===undefined)break
     ids.push(i);const to=centerOf(i);A.push({kind:'arc',from:last,to,life:.35});last=to
    }
    hit(ids,.25);t.timer=3
   }
   if((id==='boom'||id==='launcher')&&t.timer<=0){
    this.shots.push({x,y,ux,uy,id,age:0,weed:b.weed});t.timer=id==='boom'?4:2
   }
  }
  b.heat=Math.min(100,b.heat+heat*dt*power);if(b.heat>=100){b.hot=true;for(const n of b.nets)n.lit=false}
 }
 step(dt){

  if(dt<=0)return
  this.time+=dt
  for(const [i,t] of this.landing)if(this.time>=t)this.landing.delete(i)
  const s=this.state,claimed=new Set()
  let paid=0
  this.effects=this.effects.filter(e=>(e.life-=dt)>0)
  for(const map of [this.oil,this.frost])for(const [i,t] of map)if(this.state.cut[i]||t<this.time)map.delete(i)
  const p=this.player,reserved=new Set()
  for(const a of this.actors){
   a.clients=this.actors.filter(o=>o!==a&&dist(o,a)<relay&&o.b.demand>o.b.supply).length
   a.share=a.clients&&count(a.b.m,'gen')?Math.max(0,a.b.supply-a.b.demand)/a.clients:0
  }
  for(const [index,a] of this.actors.entries()){
   const load=a.b.m.load||s.cargo,n=load.length
   const courier=s.garage.air.ships.some(d=>d.target===index)
   const mode=a.b.auto?a.b.m.mode:'Nearest'
   const full=n>=a.limit
   if(!n)a.returning=false
   if(full&&!courier)a.returning=true
   let dest=null,cutting=false
   if(!a.returning&&!full){
    // Alternate small mowing runs with cleanup so even a bare robot earns coins.
    const cleanup=mode==='Collect'||a.sweeping||s.looseCount>=12*this.actors.length
    if(cleanup)dest=this.scavenger(a,claimed)
    a.sweeping=!!dest
    if(!dest&&(mode!=='Collect'||(index===0&&this.actors.every(v=>v.b.auto&&v.b.m.mode==='Collect')))){
     if(a.target>=0&&(s.cut[a.target]||reserved.has(a.target)))a.target=-1
     if(a.target<0&&this.time>=a.scan){
      a.target=this.target(a,reserved)
      a.scan=a.target<0?this.time+.4:0
     }
     if(a.target>=0){
      reserved.add(a.target);dest=centerOf(a.target);cutting=true
     }
     if(mode==='Follow'&&a!==p&&dist(a,p)>105)dest=p
    }
    if(!dest&&!cleanup)dest=this.scavenger(a,claimed)
    if(!dest&&n&&!courier&&!this.landing.size)a.returning=true
   }
   if(a.returning)dest=DEPOT
   a.job=a.returning?'Returning to sell':full?'Waiting for drone':cutting?'Mowing':dest?'Collecting':a.b.weed&&mode!=='Collect'?'Waiting for '+a.b.weed.name.toLowerCase():'Idle'
   if(dest&&move(a,dest,dt,this.box)&&a===p){s.player={x:p.x,y:p.y};this.onMove()}
   pose(a.b,a,this.time)
   if(cutting)this.contact(tiles(a.x,a.y,a.angle,geometry(a.b,a.b.tree[0])),a,dt)
   this.tools(a,dt)
   if(a.returning&&atDepot(a)){
    if(a===p)paid+=unload(s)
    else{
     paid+=deliver(s,load.length,load.reduce((v,item)=>v+item[1],0))
     load.length=0
    }
    a.returning=false;a.wait=0;a.job='Unloading'
   }
  }
  for(const s of this.shots){
   const next=Math.min(flight,s.age+dt)
   const travel=t=>shotSpeed*(s.id==='boom'?Math.min(t,flight-t):t)
   const delta=travel(next)-travel(s.age)
   s.x+=s.ux*delta;s.y+=s.uy*delta;s.age=next
   this.contact(tiles(s.x,s.y,Math.atan2(s.uy,s.ux),shot),s,dt*2,s.id,s.weed)
  }
  this.shots=this.shots.filter(s=>s.age<flight)
  for(const a of this.actors){
   this.gather(a.x,a.y,a.angle,pickup,false,a)
   for(const t of a.b.tiles){
    if(t.id==='rake')this.gather(t.wx,t.wy,t.dir,geometry(a.b,t),false,a)
    if(t.id==='chute')this.gather(t.wx,t.wy,t.dir,geometry(a.b,t),true,a)
   }
  }
  paid+=dispatch(s,this.actors,dt,this.onMove)
  if(this.picked.length||paid){this.onHarvest(this.picked,paid);this.picked=[]}
  this.grow(dt)
 }
}
