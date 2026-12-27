import {DEPOT,atDepot,WORLD} from './config.js?v=0.13.0'

export const newAirFleet=()=>({ships:[],rotors:0,winch:0,racks:0})
export const newCourier=()=>({x:DEPOT.x,y:DEPOT.y,count:0,value:0,stops:0,target:-1,returning:false})
export const dronePrice=9200
export const upgrades={
 rotors:{name:'High-speed rotors',icon:'joint',prices:[2400,4800,9000],stat:n=>310+70*n,unit:'speed'},
 winch:{name:'Retractable winch',icon:'slide',prices:[1800,3900,7500],stat:n=>22+18*n,unit:'pickup range'},
 racks:{name:'Multi-stop racks',icon:'bin',prices:[4200,8800],stat:n=>1+n,unit:'bins per trip'}
}
export function buyDrone(s,id){
 const air=s.garage.air
 const price=id==='ship'?dronePrice:upgrades[id]?.prices[air[id]]
 if(!price||s.coins<price||(!air.ships.length&&id!=='ship'))return false
 if(id==='ship'){
  if(air.ships.length>=32)return false
  air.ships.push(newCourier())
 }else air[id]++
 s.coins-=price
 return true
}
const nat=n=>Number.isSafeInteger(n)&&n>=0
export function validateAir(air){
 if(!air||!Array.isArray(air.ships)||air.ships.length>32||
  Object.entries(upgrades).some(([id,u])=>!nat(air[id])||air[id]>u.prices.length)||
  air.ships.some(d=>!d||!Number.isFinite(d.x)||!Number.isFinite(d.y)||d.x<0||d.y<0||d.x>WORLD.width||d.y>WORLD.height||
   !nat(d.count)||!nat(d.value)||d.value<d.count||(!d.count&&d.value)||!nat(d.stops)||d.stops>1+air.racks||
   !Number.isInteger(d.target)||d.target< -1||typeof d.returning!=='boolean'))throw Error('Invalid courier fleet.')
}
export function deliver(s,count,value){
 s.sold+=count;s.coins+=value
 return value
}
function fly(d,to,step,range){
 const dx=to.x-d.x,dy=to.y-d.y,r=Math.hypot(dx,dy)
 if(r<=range)return true
 const f=Math.min(1,step/r)
 d.x+=dx*f;d.y+=dy*f
 return r-step<=range
}
// Helpers keep tier and value together so manual transfers preserve bin colors.
export function handoff(s,helper,limit){
 const load=helper.b.m.load
 while(load.length&&s.cargo.length<limit){
  const [tier,value]=load.pop()
  s.cargo.push(value);s.cargoCounts[tier]++;s.pending+=value
 }
}
export function dispatch(s,actors,dt,changed){
 const air=s.garage.air,ships=air.ships
 if(!ships.length)return 0
 const speed=upgrades.rotors.stat(air.rotors),reach=upgrades.winch.stat(air.winch)
 const loads=actors.map((a,i)=>i?a.b.m.load:s.cargo)
 for(const [i,a] of actors.entries())a.wait=loads[i].length?(a.wait||0)+dt:0
 const claimed=new Set()
 for(const d of ships){
  if(!loads[d.target]?.length||claimed.has(d.target))d.target=-1
  if(d.target>=0)claimed.add(d.target)
 }
 let paid=0
 for(const d of ships){
  if(!d.returning&&d.target<0){
   let best=0
   for(const [i,a] of actors.entries()){
    if(!loads[i].length||claimed.has(i))continue
    const fill=loads[i].length/a.limit
    if(fill<.5&&a.wait<5)continue
    const score=a.wait+5*Math.min(1,fill)
    if(score>best){best=score;d.target=i}
   }
   if(d.target>=0)claimed.add(d.target)
   else if(d.count||d.x!==DEPOT.x||d.y!==DEPOT.y)d.returning=true
   else continue
  }
  if(d.returning){
   fly(d,DEPOT,speed*dt,0)
   if(atDepot(d)){
    paid+=deliver(s,d.count,d.value)
    Object.assign(d,newCourier())
   }
  }else{
   const i=d.target,a=actors[i]
   if(fly(d,a,speed*dt,reach)){
    d.count+=loads[i].length
    if(i===0){
     d.value+=s.pending;s.pending=0;s.cargoCounts.fill(0)
    }else for(const [,value] of loads[i])d.value+=value
    loads[i].length=0;a.wait=0;d.target=-1
    d.returning=++d.stops>=upgrades.racks.stat(air.racks)
   }
  }
  changed()
 }
 return paid
}
