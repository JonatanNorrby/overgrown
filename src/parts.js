// Cost, mass, power demand and behavior are shared by the shop and field.
export const parts={}
function group(category,rows){
 for(const [id,name,cost,mass,power,info,tech] of rows)
   parts[id]={id,name,cost,mass,power,info,tech,category}
}
group('Frames',[
 ['arm','Steel arm',120,1,0,'Extend the frame. Fit one attachment on top or connect parts beside it.'],
 ['brace','Reinforced arm',650,2,0,'Adds 5 capacity for a heavy part on top or beside it.'],
 ['joint','Rotating joint',3600,3,2,'Spins the parts mounted beyond it.'],
 ['slide','Telescopic arm',2400,2,1,'Extends its branch along the arrow, then retracts.'],
 ['pipe','Fuel pipe',150,1,0,'Join orange fuel parts side to side.'],
 ['split','Splitter',350,1,0,'Four-way fuel junction and power conductor.'],
 ['wire','Power cable',100,0,0,'Low-weight electrical bridge between modules.']
])
group('Harvest',[
 ['planter','Planter',320,2,1,'Grow 2 extra grass patches per second on collected ground anywhere on the lawn.'],
 ['water','Irrigator',850,2,1,'Double each adjacent planter’s output. One irrigator can serve several planters.'],
 ['seed','Seed hopper',1250,3,0,'Add 3 patches per second to every adjacent planter, before irrigation.'],
 ['rake','Grass rake',220,1,0,'Straight 5 × 1 comb. Mount two tiles behind the mower on an arm to catch fallen grass.'],
 ['bin','Grass hopper',450,3,0,'Add 40 spaces to the shared bin, even on a helper.'],
 ['vac','Vacuum',1650,3,2,'Suction gathers an 11 × 11 area. Works anywhere on the frame.'],
 ['press','Baler',2100,4,0,'Doubles the extra space of each adjacent hopper. One baler per hopper is enough.'],
 ['chute','Catcher chute',900,2,0,'Bag fresh cuts in a 3 × 2 strip before they land. Mount beside a blade.']
])
export function binSize(g){
 let size=({starter:60,industrial:120,tractor:220})[g.fleet[0].type]
 for(const m of g.fleet)for(const t of m.tiles)if(t.id==='bin')
  size+=m.tiles.some(v=>v.id==='press'&&near(t,v))?80:40
 return size
}
group('Tools',[
 ['blade','Rotary blade',550,3,2,'2 × 2 spinning cutter. Mount on an arm for more reach.'],
 ['sickle','Sickle bar',680,2,2,'3 × 1 cutter. 5× cutting strength on reeds, 2× on brambles.'],
 ['flail','Flail mower',2300,6,4,'3 × 2 toothed drum. 12× cutting strength on brambles, 4× on reeds.'],
 ['fire','Flamethrower',3300,4,1,'Q burns a strip. Connect a tank directly or through pipes.'],
 ['saw','Chainsaw',1900,4,3,'1 × 4 forward cut. Triple strength on reeds and brambles.'],
 ['laser','Laser',5400,4,6,'1 × 10 beam at full power. High heat.'],
 ['boom','Boomerang',4200,3,3,'Launch a returning blade every 4 seconds.'],
 ['coil','Tesla coil',6800,5,6,'Arc between nearby tufts every 3 seconds.'],
 ['hammer','Shockwave hammer',5200,7,5,'Strike a 9 × 9 area every 6 seconds.'],
 ['frost','Frost cannon',4300,4,4,'Brittle grass takes 3× cutting damage for 4 seconds.'],
 ['launcher','Blade launcher',7600,5,5,'Fire straight spinning blades every 2 seconds.','ballistics'],
 ['oil','Oil sprayer',1700,2,1,'Coat grass for 6 seconds. Flame spreads across oiled neighbors.']
])
group('Support',[
 ['tank','Gas tank',900,3,0,'Regenerates fuel. More connected tanks widen and lengthen flames.'],
 ['gen','Generator',1450,5,-5,'Supply 5 power. Nearby robots share spare output.'],
 ['battery','Battery',1100,3,0,'Store 25 spare energy for periods of high demand.'],
 ['cap','Capacitor',3200,2,0,'Every 8 seconds, discharge stored energy for a 2-second tool boost.'],
 ['cool','Cooling unit',1800,2,1,'Doubles heat loss on neighboring tiles.'],
 ['solar','Solar panel',2700,1,-2,'Lightweight source of 2 power.'],
 ['engine','Engine',2900,5,0,'Increase weight capacity by 16 and improve speed.'],
 ['cpu','Control unit',4800,2,1,'Aim directional tools at grass and fire automatically. Enables robot programs.'],
 ['bay','Drone bay',9200,7,3,'Deploy one custom drone per bay on your mower.'],
 ['reactor','Fusion cell',12000,4,-10,'Compact 10-power generator.','fusion']
])
export const frames={
 starter:['Starter mower',7,24,175,0],industrial:['Industrial mower',11,47,155,15500],
 tractor:['Heavy tractor',15,85,130,36000,'heavy'],robot:['Helper robot',5,14,115,4800],
 advanced:['Advanced robot',7,26,145,14500,'advanced'],drone:['Drone',3,9,205,0]
}
export const research={heavy:['Heavy tractor',2],advanced:['Advanced robot',1],ballistics:['Blade launcher',1],fusion:['Fusion cell',3],drive:['Permanent +10% drive speed',2]}
export const machine=type=>({type,mode:'Nearest',tiles:[]})
export const garage=()=>({fleet:[machine('starter')],stock:{},plans:[],tech:[],stars:0,runs:0})
export const key=p=>p.x+','+p.y
const arms=new Set(['arm','brace','joint','slide'])
export const isArm=id=>arms.has(id)
export const slot=p=>key(p)+(isArm(p.id)?'/arm':'/part')
export const near=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1
export const count=(m,id)=>m.tiles.filter(t=>t.id===id).length
export const core={x:0,y:0,id:'core',r:0}
// Look up only the four neighboring cells. Preserve original mount order
// when two paths could connect the same part to different moving arms.
function neighbors(tiles){
 const cells=new Map()
 tiles.forEach((t,i)=>{
  const k=key(t)
  if(!cells.has(k))cells.set(k,[])
  cells.get(k).push(i)
 })
 return ({x,y})=>[cells.get((x+1)+','+y),cells.get((x-1)+','+y),
  cells.get(x+','+(y+1)),cells.get(x+','+(y-1))]
  .filter(Boolean).flat().sort((a,b)=>a-b).map(i=>tiles[i])
}
export function graph(m){
 // Route the frame through the lower layer regardless of placement order.
 const supports=new Set(m.tiles.filter(t=>isArm(t.id)).map(key))
 const upper=new Map(),base=[]
 for(const t of m.tiles){
  if(!isArm(t.id)&&supports.has(key(t)))upper.set(key(t),t)
  else base.push(t)
 }
 const tree=[{...core,parent:-1}],left=new Set(m.tiles),adjacent=neighbors(base)
 for(let i=0;i<tree.length;i++){
  const t=tree[i]
  if(isArm(t.id)){
   const top=upper.get(key(t))
   if(top&&left.delete(top))tree.push({...top,parent:i})
  }else if(upper.has(key(t)))continue
  for(const p of adjacent(t))if(left.delete(p))tree.push({...p,parent:i})
 }
 return {tree,left}
}
export const modes=['Nearest','Perimeter','Thick grass','Isolated','Follow','Collect']
export function valid(m){
 if(!m||!Object.hasOwn(frames,m.type)||!modes.includes(m.mode)||!Array.isArray(m.tiles))return false
 if(m.tiles.some(p=>!p||(!p.x&&!p.y)||!Object.hasOwn(parts,p.id)||![p.x,p.y,p.r].every(Number.isInteger)||p.r<0||p.r>3))return false
 return !m.tiles.some(p=>p.id==='bay'&&['robot','advanced','drone'].includes(m.type))&&
 new Set(m.tiles.map(slot)).size===m.tiles.length&&!graph(m).left.size
}
export function validateGarage(g){
 const nat=n=>Number.isSafeInteger(n)&&n>=0
 if(!g||!nat(g.stars)||!nat(g.runs)||!Array.isArray(g.tech)||g.tech.some(t=>!Object.hasOwn(research,t))||
 !g.stock||Object.entries(g.stock).some(([id,n])=>!Object.hasOwn(parts,id)||!nat(n))||
 !Array.isArray(g.fleet)||!g.fleet.length||g.fleet.length>32||g.fleet.some((m,i)=>!valid(m)||(['starter','industrial','tractor'].includes(m.type)!==(i===0)))||
 g.fleet.filter(m=>m.type==='drone').length!==count(g.fleet[0],'bay')||
 !Array.isArray(g.plans)||g.plans.length>50||g.plans.some(m=>!valid(m)||typeof m.name!=='string'))throw Error('Invalid machine or blueprint')
 return g
}
export const resale=id=>Math.floor(parts[id].cost*.75)
export function sellSpare(s,id){
 const stock=s.garage.stock
 if(!Object.hasOwn(parts,id)||!(stock[id]>0))throw Error('Select an owned part.')
 const refund=resale(id)
 stock[id]--
 s.coins+=refund
 return refund
}
// One transaction returns removed parts to inventory before pricing missing ones.
export function refit(s,index,m,apply=false){
 const g=s.garage,old=g.fleet[index],stock={...g.stock}
 if(!valid(m))throw Error('Connect parts by an edge. Each tile holds one arm and one attachment.')
 if(!old||old.type!==m.type)throw Error('Select a matching chassis.')
 const add=p=>stock[p.id]=(stock[p.id]||0)+1
 old.tiles.forEach(add)
 let cost=0
 for(const p of m.tiles){
   const d=parts[p.id]
   if(d.tech&&!g.tech.includes(d.tech))throw Error('Research required')
   if(stock[p.id])stock[p.id]--
   else cost+=d.cost
 }
 const diff=count(m,'bay')-count(old,'bay')
 if(g.fleet.length+diff>32)throw Error('Fleet limit reached')
 if(apply){
   if(cost>s.coins)throw Error('Need '+(cost-s.coins).toLocaleString()+' more coins.')
   s.coins-=cost;g.stock=stock;g.fleet[index]=structuredClone(m)
   for(let i=0;i<diff;i++)g.fleet.push(machine('drone'))
   for(let i=0;i>diff;i--){const j=g.fleet.findLastIndex(d=>d.type==='drone');g.fleet.splice(j,1)[0].tiles.forEach(add)}
 }
 return cost
}
export function powerFraction(supply,demand){
 return Math.min(1,supply/Math.max(1,demand))
}
export function build(m,tech=[]){
 const {tree}=graph(m),frame=frames[m.type],nets=[]
 const tiles=tree.slice(1),fuel=new Set(tiles.filter(t=>['tank','pipe','split','fire'].includes(t.id)))
 const around=neighbors(tiles)
 while(fuel.size){
   const group=[fuel.values().next().value];fuel.delete(group[0])
   for(const a of group)for(const b of around(a))if(fuel.delete(b))group.push(b)
   const tanks=group.filter(t=>t.id==='tank').length,jets=group.filter(t=>t.id==='fire').length
   const net={tanks,jets,ratio:jets?Math.min(2,Math.pow(tanks/jets,.75)):0,fuel:tanks*4,max:tanks*4}
   nets.push(net);for(const t of group)t.net=net
 }
 let mass=0,supply=m.type==='drone'?2:4,demand=0
 for(const t of tiles){
   const d=parts[t.id];mass+=d.mass;supply+=Math.max(0,-d.power);demand+=Math.max(0,d.power)
   if(t.id==='planter'){
     const adjacent=around(t)
     t.rate=(2+3*adjacent.filter(v=>v.id==='seed').length)*(adjacent.some(v=>v.id==='water')?2:1)
   }
   t.cooled=around(t).some(v=>v.id==='cool');t.timer=0

 }
 const heavy=new Set(tiles.filter(t=>parts[t.id].mass>=4).map(key))
 const engines=count(m,'engine'),capacity=frame[2]+16*engines+5*tiles.filter(t=>t.id==='brace'&&(heavy.has(key(t))||around(t).some(v=>parts[v.id].mass>=4))).length
 const unloadedSpeed=(frame[3]+Math.min(3,engines)*14)*(tech.includes('drive')?1.1:1)
 const speed=unloadedSpeed/(1+.16*mass/capacity+Math.max(0,mass/capacity-1))
 const battery=25*count(m,'battery'),cap=count(m,'cap')
 return {planting:tiles.reduce((v,t)=>v+(t.rate||0),0),tree,tiles,nets,mass,supply,demand,capacity,unloadedSpeed,speed,battery,charge:battery,cap,stored:0,boost:0,heat:0,hot:false,auto:!!count(m,'cpu'),m,unit:m.type==='drone'?15:['robot','advanced'].includes(m.type)?18:23}
}
export function pose(b,a,time){
 const base=a.angle+Math.PI/2
 Object.assign(b.tree[0],{wx:a.x,wy:a.y,turn:base,dir:a.angle})
 for(const t of b.tiles){
   const p=b.tree[t.parent],ang=p.turn,dx=t.x-p.x,dy=t.y-p.y
   const stretch=p.id==='slide'&&(dx||dy)?(1+Math.sin(time*2))*.75:0
   t.wx=p.wx+b.unit*(dx*Math.cos(ang)-dy*Math.sin(ang)+stretch*Math.cos(p.dir))
   t.wy=p.wy+b.unit*(dx*Math.sin(ang)+dy*Math.cos(ang)+stretch*Math.sin(p.dir))
   t.turn=ang+(t.id==='joint'?time*1.6:0)
   t.dir=t.turn+(t.r-1)*Math.PI/2
 }
}
