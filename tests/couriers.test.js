import test from 'node:test'
import assert from 'node:assert/strict'
import {newState,hydrateState,cutCells,collect} from '../src/state.js'
import {machine,refit,binSize,build} from '../src/parts.js'
import {Simulation} from '../src/simulation.js'
import {parseSave,exportSave} from '../src/save.js'
import {DEPOT} from '../src/config.js'
import {buyDrone,dispatch,upgrades,dronePrice} from '../src/couriers.js'
const tile=(id,x)=>({id,x,y:0,r:0})
const fresh=()=>({...newState(7),coins:1e6})
const sim=s=>new Simulation(s,()=>{},()=>{})
const step=(a,n)=>{for(let i=0;i<n;i++)a.step(.05)}
function load(s,n){
 const ids=Array.from({length:n},(_,i)=>4551+i)
 cutCells(s,ids)
 for(const i of ids)assert.ok(collect(s,i,60))
}
test('legacy bays become couriers, spares refund once and drone parts return to inventory',()=>{
 const s=fresh(),g=s.garage
 delete g.air
 g.fleet[0].tiles=[tile('bay',1),tile('blade',2),tile('bay',-1)]
 g.fleet.push(machine('robot'),{...machine('drone'),tiles:[tile('laser',1)]},machine('drone'))
 g.plans.push({...machine('drone'),name:'Drone tools'})
 g.stock.bay=1
 const next=hydrateState(s),ng=next.garage
 assert.equal(next.coins,s.coins+dronePrice)
 assert.equal(ng.air.ships.length,2)
 assert.equal(ng.stock.laser,1)
 assert.equal(ng.fleet.length,2)
 assert.deepEqual(ng.fleet[0].tiles,[tile('arm',1),tile('blade',2)])
 assert.equal(ng.plans[0].type,'robot')
 assert.deepEqual(hydrateState(next),next)
})
test('new drones use no mounts, never cut, and deliver once after a midflight reload',()=>{
 const s=fresh();load(s,30)
 const value=s.pending,before=build(s.garage.fleet[0])
 assert.ok(buyDrone(s,'ship'))
 const balance=s.coins,a=sim(s)
 assert.equal(a.actors.length,1);assert.equal(a.player.b.mass,before.mass)
 for(let i=0;i<9;i++)dispatch(s,a.actors,.05,()=>{})
 assert.equal(s.cargo.length,0);assert.equal(s.pending,0)
 assert.equal(s.garage.air.ships[0].value,value)
 assert.equal(s.coins,balance)
 const saved=parseSave(exportSave(s)),reloaded=sim(saved)
 for(let i=0;i<200;i++)dispatch(saved,reloaded.actors,.05,()=>{})
 assert.equal(saved.coins,balance+value)
 assert.equal(saved.sold,30);assert.equal(saved.stats.grass,30)
 assert.equal(saved.garage.air.ships[0].count,0)
})
test('helper load persists across refits, has separate capacity and sells independently without couriers',()=>{
 const s=fresh(),g=s.garage
 g.fleet.push(machine('robot'))
 cutCells(s,[4551]);assert.ok(collect(s,4551,40,g.fleet[1].load))
 const paid=g.fleet[1].load[0][1]
 refit(s,1,{...machine('robot'),tiles:[tile('bin',1)]},true)
 assert.equal(binSize(g,1),80);assert.equal(binSize(g),60)
 const n=hydrateState(s)
 assert.equal(n.garage.fleet[1].load.length,1)
 assert.equal(n.garage.fleet[1].load[0][1],paid)
 n.garage.fleet[1].load=Array.from({length:80},()=>[1,4])
 const balance=n.coins
 step(sim(n),20)
 assert.equal(n.sold,80);assert.equal(n.coins,balance+320)
})
test('two drones reserve different bins and pay only after returning',()=>{
 const s=fresh();load(s,30)
 s.garage.fleet.push(machine('robot'))
 const helper=s.garage.fleet[1]
 helper.load=Array.from({length:20},()=>[2,12])
 buyDrone(s,'ship');buyDrone(s,'ship')
 const a=sim(s),balance=s.coins,profit=s.pending+240
 const tick=()=>dispatch(s,a.actors,.05,()=>{})
 tick();assert.deepEqual(s.garage.air.ships.map(d=>d.target),[0,1])
 for(let i=0;i<8;i++)tick()
 assert.equal(s.coins,balance);assert.equal(helper.load.length,0)
 for(let i=0;i<16;i++)tick()
 assert.equal(s.sold,50);assert.equal(s.coins,balance+profit)
})
test('racks enable two pickups, winches and rotors improve reach and speed, partial bins dispatch on timeout',()=>{
 const s=fresh();load(s,1)
 assert.equal(buyDrone(s,'winch'),false)
 buyDrone(s,'ship')
 for(const id of Object.keys(upgrades))assert.ok(buyDrone(s,id))
 const d=s.garage.air.ships[0]
 s.garage.fleet.push(machine('advanced'))
 s.garage.fleet[1].load=[[1,4]]
 const a=sim(s),tick=()=>dispatch(s,a.actors,.05,()=>{})
 for(let i=0;i<90;i++)tick()
 assert.equal(d.target,-1)
 for(let i=0;i<15&&a.player.wait<5;i++)tick()
 assert.equal(d.y,DEPOT.y+19)
 for(let i=0;i<6;i++)tick()
 assert.equal(d.stops,2);assert.equal(d.count,2);assert.ok(d.returning)
 for(let i=0;i<12;i++)tick()
 assert.equal(s.sold,2)
 for(let i=0;i<2;i++)assert.ok(buyDrone(s,'rotors'))
 assert.equal(buyDrone(s,'rotors'),false)
})
test('a courier catches a moving helper, takes fresh cuts and sells at the hut',()=>{
 const s=fresh()
 s.garage.fleet.push(machine('robot'))
 refit(s,1,{...machine('robot'),tiles:[tile('chute',1)]},true)
 buyDrone(s,'ship')
 const a=sim(s),d=s.garage.air.ships[0],balance=s.coins
 a.helpers[0].x+=240
 let picked=false
 for(let i=0;i<400&&!s.sold;i++){
  step(a,1)
  if(d.count){picked=true;assert.equal(s.coins,balance)}
 }
 assert.ok(picked&&s.sold>0&&s.coins>balance)
 assert.equal(a.actors.length,2)
})
