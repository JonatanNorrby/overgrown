import test from 'node:test'
import assert from 'node:assert/strict'
import {collect,unload,newState,hydrateState,cutCells,claimField,advanceField} from '../src/state.js'
import {DEPOT,atDepot,fieldConfig,TOTAL_CELLS} from '../src/config.js'
import {binSize,garage,machine,valid,build,pose,refit,parts,size} from '../src/parts.js'
import {Simulation} from '../src/simulation.js'
import {prestige} from '../src/workshop.js'
import {cameraFor,pointerToWorld} from '../src/viewport.js'
import {parseSave,exportSave,load,persist} from '../src/save.js'
const tile=(id,x,y,r=0)=>({id,x,y,r}),rig=(...tiles)=>({...machine('starter'),tiles})
const rich=()=>({...newState(7),coins:1e6})
const sim=s=>new Simulation(s,()=>{},()=>{})
const idle={direction:()=>null}
const advance=(a,n,input=idle)=>{for(let i=0;i<n;i++)a.step(.05,input)}
test('old saves keep progress and refund once',()=>{
 for(const [schema,levels,cost] of [[1,{width:2},434],[2,{helper:2},4950],[3,{workshop:1,operator:1,brush:1},9580]]){
  const s=rich();s.schema=schema;s.levels=levels;s.cut[2]=1;if(schema===1)s.cut.length=1500
  const next=hydrateState(s);assert.equal(next.coins,s.coins+cost);assert.equal(next.cutCount,1);assert.deepEqual(next.garage,garage());assert.deepEqual(hydrateState(next),next)
 }
})
test('fields and rewards survive transitions',()=>{
 const s=rich();refit(s,0,rig(tile('arm',1,0)),true);assert.equal(TOTAL_CELLS,13500)
 for(let i=0;i<30;i++)assert.equal(fieldConfig(i).challenge,(i+1)%5===0)
 cutCells(s,Array.from(s.cut.keys()));assert.equal(cutCells(s,[0]).count,0);assert.ok(!claimField(s));for(let i=0;i<TOTAL_CELLS;i++)collect(s,i,TOTAL_CELLS);assert.ok(!claimField(s));s.player={...DEPOT};unload(s);assert.ok(claimField(s));assert.ok(!claimField(s));advanceField(s);assert.equal(s.garage.fleet[0].tiles.length,1)
})
test('validate geometry, duplicates, extensions and mount points',()=>{
 for(const m of [rig(tile('arm',0,0)),rig(tile('blade',2,0)),rig(tile('arm',1,1)),rig(tile('arm',1,0),tile('blade',1,0)),rig(tile('missing',1,0))])assert.ok(!valid(m))
 const m=rig(tile('extension',1,0),tile('arm',2,0),tile('arm',3,0),tile('blade',4,0));assert.equal(size(m),9);assert.ok(valid(m))
})
test('refits atomically purchase, move and return parts',()=>{
 const s=newState(),m=rig(tile('blade',1,0));assert.throws(()=>refit(s,0,m,true));assert.deepEqual(s.garage,garage())
 s.coins=550;refit(s,0,m,true);assert.equal(s.coins,0);refit(s,0,rig(),true);assert.equal(s.garage.stock.blade,1)
 refit(s,0,rig(tile('blade',-1,0)),true);assert.equal(s.coins,0);assert.equal(s.garage.stock.blade,0)
})
test('flame strength follows connected tanks divided by jets',()=>{
 const tank=tile('tank',1,0),fire=tile('fire',1,-1)
 const ratio=(...tiles)=>build(rig(...tiles)).tiles.find(t=>t.id==='fire').net.ratio
 assert.equal(ratio(fire,tank),1);assert.ok(ratio(tank,fire,tile('tank',2,0))>1)
 assert.ok(ratio(tank,fire,tile('fire',1,1))<1)
 assert.equal(ratio(tile('fire',-1,0),tank),0)
 assert.equal(ratio(tank,tile('pipe',2,0),tile('fire',3,0)),1)
})
test('flame ignition consumes fuel, regenerates and cuts in its actual direction',()=>{
 const s=rich();refit(s,0,rig(tile('tank',0,-1),tile('fire',0,-2)),true)
 const a=sim(s);advance(a,1);assert.equal(s.cutCount,0);advance(a,1,{...idle,flame:true});assert.ok(s.cutCount>0)
 const net=a.player.b.nets[0];advance(a,25);assert.ok(net.fuel<4);advance(a,160);assert.equal(net.fuel,4)
})
test('moving joint transforms and propulsion',()=>{
 const b=build(rig(tile('joint',1,0),tile('blade',2,0))),p={x:0,y:0,angle:-Math.PI/2}
 pose(b,p,0);assert.equal(b.tiles[1].wx,46);pose(b,p,1);assert.ok(b.tiles[1].wy>20);assert.ok(b.speed<245)
})
test('every component compiles and runs',()=>{
 for(const id of Object.keys(parts)){
  const s=rich();s.garage.tech=['fusion','ballistics'];refit(s,0,rig(tile(id,1,0)),true)
  const a=sim(s);advance(a,45,{direction:()=>({x:1,y:0}),flame:true});assert.ok(s.cutCount>0);assert.ok(Number.isFinite(a.player.b.heat))
 }
})
test('fleet bays deploy custom drones and recall their hardware',()=>{
 const s=rich();refit(s,0,rig(tile('bay',-1,0)),true)
 const d=machine('drone');d.tiles=[tile('blade',1,0)];refit(s,1,d,true)
 const a=sim(s);advance(a,60);assert.ok(s.cutCount>0);assert.equal(a.helpers[0].b.tiles[0].id,'blade')
 refit(s,0,rig(),true);assert.equal(s.garage.stock.blade,1);assert.equal(s.garage.fleet.length,1)
})
test('prestige keeps plans, tech and settings, clears physical parts and awards stars',()=>{
 const s=rich();assert.throws(()=>prestige(s));s.stats.fields=3;s.garage.tech.push('drive');s.garage.plans.push({...rig(tile('arm',1,0)),name:'A'});s.garage.fleet.push(machine('robot'))
 const next=prestige(s);assert.equal(next.garage.stars,3);assert.equal(next.coins,0);assert.equal(next.garage.fleet.length,1);assert.deepEqual(next.garage.plans,s.garage.plans);assert.deepEqual(next.garage.tech,['drive'])
})
test('save round trip, storage errors, validation and camera',()=>{
 const s=rich();s.garage.fleet.push(machine('robot'));assert.deepEqual(parseSave(exportSave(s)),s)
 assert.ok(load({getItem(){throw Error('disabled')}}).error);assert.ok(!persist({},s))
 assert.throws(()=>hydrateState({...s,garage:{}}));assert.throws(()=>hydrateState({...s,schema:999}))
 const p=s.player;assert.deepEqual(pointerToWorld({x:.5,y:.5},cameraFor(p,1440,810)),p)
})
test('helper sweeps final dense patches before player delivery',()=>{
 const s=rich();s.fieldIndex=4;s.garage.fleet.push(machine('robot'));s.cut.fill(1,30);s.cutCount=TOTAL_CELLS-30;const a=sim(s);advance(a,2500);assert.equal(s.cargo.length,30);assert.ok(!a.finished);a.returning=true;advance(a,150);assert.ok(a.finished)
})
test('ground, cargo and delivery are distinct, persistent and pay once',()=>{
 const s=newState(43);cutCells(s,[0,1,2]);assert.equal(s.coins,0)
 assert.ok(collect(s,1,1));assert.ok(!collect(s,2,1));assert.ok(!collect(s,1,2))
 assert.equal(unload(s),0);assert.equal(s.coins,0)
 const next=parseSave(exportSave(s));assert.deepEqual(next,s)
 const amount=next.pending;next.player={...DEPOT};assert.equal(unload(next),amount)
 assert.equal(unload(next),0);assert.equal(next.coins,amount);assert.equal(next.looseCount,2)
 assert.throws(()=>hydrateState({...s,cargo:[0]}))
})
test('old workshop stays intact with no retroactive grass debt',()=>{
 const s=rich();refit(s,0,rig(tile('vac',0,-1)),true);s.schema=4;s.cut[10]=1
 delete s.loose;delete s.cargo
 const n=hydrateState(s);assert.deepEqual(n.garage,s.garage);assert.equal(n.coins,s.coins);assert.equal(n.looseCount,0)
})
test('bin bonuses require adjacent balers and never stack per hopper',()=>{
 const s=rich();refit(s,0,rig(tile('bin',0,1),tile('press',0,2),tile('press',1,1),tile('bin',-1,0)),true)
 assert.equal(binSize(s.garage),1700)
})
test('fresh cuts land, a second pass gathers, return pays on arrival',()=>{
 const s=newState(),a=sim(s)
 advance(a,25,{direction:()=>({x:1,y:0})});assert.ok(s.looseCount>25)
 advance(a,25,{direction:()=>({x:-1,y:0})});assert.ok(s.cargo.length>25)
 a.returning=true;advance(a,15);assert.equal(s.coins,0)
 advance(a,110);assert.ok(atDepot(a.player));assert.ok(s.coins>25);assert.equal(s.pending,0)
})
test('vacuum gathers distant clippings without cutting',()=>{
 const s=rich();refit(s,0,rig(tile('vac',1,0)),true)
 cutCells(s,[45*150+80]);advance(sim(s),1);assert.equal(s.cargo.length,1);assert.equal(s.cutCount,1)
})
test('cleanup gathers the last piles but still requires drop-off',()=>{
 const s=newState();s.cut.fill(1);s.cutCount=TOTAL_CELLS;s.loose[0]=s.loose[1234]=1;s.looseCount=2
 const a=sim(s);a.sweeping=true;advance(a,350)
 assert.equal(s.cargo.length,2);assert.equal(s.coins,0);assert.ok(!a.finished)
 a.returning=true;advance(a,200);assert.ok(a.finished);assert.ok(s.coins>=602)
})
