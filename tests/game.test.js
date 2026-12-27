import test from 'node:test'
import assert from 'node:assert/strict'
import {collect,unload,newState,hydrateState,cutCells,prestigeStars} from '../src/state.js'
import {bounds,edgeOffers,expand} from '../src/lawn.js'
import {DEPOT,atDepot,terrain,TOTAL_CELLS} from '../src/config.js'
import {binSize,garage,machine,valid,build,pose,refit,parts} from '../src/parts.js'
import {Simulation} from '../src/simulation.js'
import {prestige,performanceStats} from '../src/workshop.js'
import {cameraFor,pointerToWorld} from '../src/viewport.js'
import {parseSave,exportSave,load,persist} from '../src/save.js'
const tile=(id,x,y,r=0)=>({id,x,y,r}),rig=(...tiles)=>({...machine('starter'),tiles})
const rich=()=>({...newState(7),coins:1e6})
const sim=s=>new Simulation(s,()=>{},()=>{})
import {install,sellSite} from '../src/irrigation.js'
const advance=(a,n)=>{for(let i=0;i<n;i++)a.step(.05)}
test('old saves keep progress and refund once',()=>{
 for(const [schema,levels,cost] of [[1,{width:2},434],[2,{helper:2},4950],[3,{workshop:1,operator:1,brush:1},9580]]){
  const s=rich();s.schema=schema;s.levels=levels;s.cut.fill(0);s.cut[schema===1?2:4552]=1;if(schema===1)s.cut.length=1500
  const next=hydrateState(s);assert.equal(next.coins,s.coins+cost);assert.equal(next.cutCount,1);assert.deepEqual(next.garage,garage());assert.deepEqual(hydrateState(next),next)
 }
})
test('edge expansion requires money and persists',()=>{
 const s=newState()
 assert.equal(bounds(s.land).total,1476)
 assert.equal(cutCells(s,[0,1,2]).count,0)
 assert.equal(expand(s,0),false)
 assert.equal(edgeOffers(s).length,4)
 assert.equal(edgeOffers(s)[0].cost,350)
 assert.equal(expand(s,0),false)
 s.coins=350;assert.ok(expand(s,0));assert.equal(s.coins,0)
 assert.equal(bounds(s.land).total,2226);assert.equal(s.cut[15*150+50],0)
 assert.deepEqual(hydrateState(s),s)
})
test('validate geometry, duplicates, connections and mount points',()=>{
 for(const m of [rig(tile('arm',0,0)),rig(tile('blade',2,0)),rig(tile('arm',1,1)),rig(tile('saw',1,0),tile('blade',1,0)),rig(tile('missing',1,0))])assert.ok(!valid(m))
 const m=rig(tile('arm',1,0),tile('arm',2,0),tile('arm',3,0),tile('blade',4,0));assert.ok(valid(m))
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
 const a=sim(s);advance(a,1);assert.ok(s.cutCount>0)
 const net=a.player.b.nets[0];assert.ok(net.lit&&net.fuel<4)
 advance(a,98);assert.ok(!net.lit&&net.fuel>3.8)
})
test('moving joint transforms and propulsion',()=>{
 const b=build(rig(tile('joint',1,0),tile('blade',2,0))),p={x:0,y:0,angle:-Math.PI/2}
 pose(b,p,0);assert.equal(b.tiles[1].wx,46);pose(b,p,1);assert.ok(b.tiles[1].wy>20);assert.ok(b.speed<245)
})
test('every component compiles and runs',()=>{
 for(const id of Object.keys(parts)){
  const s=rich();s.garage.tech=['fusion','ballistics'];refit(s,0,rig(tile(id,1,0)),true)
  const a=sim(s);advance(a,45);assert.ok(s.cutCount>0);assert.ok(Number.isFinite(a.player.b.heat))
 }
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
test('land purchases unlock all sides without moving a robot',()=>{
 const s=rich(),a=sim(s)
 for(let i=0;i<4;i++){
  for(let n=0;n<2;n++){
   assert.ok(edgeOffers(s).some(o=>o.i===i))
   assert.ok(expand(s,i));a.resize()
  }
  assert.equal(expand(s,i),false)
 }
 assert.equal(bounds(s.land).total,TOTAL_CELLS-24)
})
test('ground, cargo and delivery are distinct, persistent and pay once',()=>{
 const s=newState(43);cutCells(s,[4550,4551,4552]);assert.equal(s.coins,0)
 assert.ok(collect(s,4551,1));assert.ok(!collect(s,4552,1));assert.ok(!collect(s,4551,2))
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
 assert.equal(binSize(s.garage),180)
})
test('an unattended starter fills its bin, sells at the hut and resumes work',()=>{
 const s=newState(),a=sim(s),jobs=new Set()
 for(let i=0;i<800&&!s.sold;i++){
  advance(a,1);jobs.add(a.player.job)
  if(!s.sold)assert.equal(s.coins,0)
 }
 assert.ok(['Mowing','Collecting','Returning to sell'].every(job=>jobs.has(job)))
 assert.ok(atDepot(a.player));assert.equal(s.sold,60);assert.ok(s.coins>=60)
 advance(a,400);assert.ok(s.sold>=120)
})
test('vacuum gathers distant clippings without cutting',()=>{
 const s=rich();refit(s,0,rig(tile('vac',1,0)),true)
 cutCells(s,[52*150+80]);const a=sim(s);a.player.share=a.player.clients=0;a.tools(a.player,.05);assert.equal(s.cargo.length,1);assert.equal(s.cutCount,1)
})
test('growth waits for collection and does not erase unpaid cargo',()=>{
 const s=newState(),a=sim(s)
 cutCells(s,[4551]);a.grow(4);assert.equal(s.looseCount,1)
 collect(s,4551,1);a.resize();a.grow(.7);assert.equal(s.cutCount,1)
 a.grow(.1);assert.equal(s.cutCount,0);assert.equal(s.cargo.length,1)
 cutCells(s,[4551]);assert.ok(collect(s,4551,2));assert.equal(s.cargo.length,2)
 assert.deepEqual(hydrateState(s),s)
})
test('irrigation regrows only local collected tiles and moves for free',()=>{
 const s=rich();cutCells(s,[4551,4598]);collect(s,4551,10);collect(s,4598,10)
 assert.ok(!install(s,'mist',0));assert.ok(install(s,'mist',4552))
 assert.ok(!install(s,'rotor',4552))
 const a=sim(s);a.grow(.51)
 assert.equal(s.cut[4551],0);assert.equal(s.cut[4598],1)
 assert.deepEqual(parseSave(exportSave(s)),s)
 assert.ok(install(s,'mist',4597,s.sites[0]));assert.equal(s.coins,1e6-320)
 const site=s.sites[0];assert.ok(sellSite(s,site));assert.ok(!sellSite(s,site))
 assert.equal(s.coins,1e6-80)
})
test('retired irrigation attachments refund once and preserve branches',()=>{
 const s=rich(),g=s.garage
 g.fleet[0]=rig(tile('planter',1,0),tile('blade',2,0))
 g.plans.push({...structuredClone(g.fleet[0]),name:'Garden'})
 g.stock.water=g.stock.seed=1;delete s.sites
 const n=hydrateState(s)
 assert.equal(n.coins,1e6+2420)
 for(const m of [n.garage.fleet[0],n.garage.plans[0]])assert.deepEqual(m.tiles,[tile('arm',1,0),tile('blade',2,0)])
 assert.deepEqual(hydrateState(n),n)
})
test('flame cuts out immediately and recovers after cooling',()=>{
 const s=rich();refit(s,0,rig(tile('tank',0,-1),tile('fire',0,-2)),true)
 const a=sim(s),b=a.player.b;b.heat=99.9
 advance(a,1);assert.ok(b.hot);assert.ok(!b.nets[0].lit)
 advance(a,80);assert.ok(b.hot);advance(a,5);assert.ok(!b.hot)
})
test('v0.7 loose clippings outside starter land convert to unpaid cargo',()=>{
 const s=newState();s.schema=5;s.cut.fill(0);s.cut[0]=s.cut[4551]=s.cut[3]=1
 s.loose[0]=s.loose[4551]=1;s.cargo=[3]
 const t=hydrateState(s);assert.equal(t.cargo.length,2);assert.equal(t.looseCount,1);assert.equal(t.coins,0)
 assert.deepEqual(hydrateState(t),t)
})
test('prestige credits sales and previous fields',()=>{
 const s=newState();s.stats.fields=2;s.sold=4999;assert.equal(prestigeStars(s),3)
 s.sold++;assert.equal(prestige(s).garage.stars,4)
})

test('land rings increase clipping prices and offer dense grass',()=>{
 assert.equal(terrain(4551).value,1)
 assert.equal(terrain(3051).value,4)
 assert.equal(terrain(0).value,12)
})
test('smaller bins preserve old overflow until automatically delivered',()=>{
 const s=newState()
 assert.equal(binSize(s.garage),60)
 s.cargo=Array(500).fill(1)
 const n=hydrateState(s),a=sim(n)
 cutCells(n,[4551]);assert.equal(collect(n,4551,a.limit),false)
 advance(a,5);assert.equal(n.pending,500);assert.equal(n.coins,0)
 advance(a,14)
 assert.equal(n.sold,500);assert.equal(n.coins,500)
})
test('outward progression is independent on each side and specialist tools cut faster',()=>{
 const s=rich()
 const positions=[[4550,4400,2150],[6849,6850,6875],[8900,9050,11300],[6800,6799,6774]]
 for(const [side,ids] of positions.entries()){
   for(let depth=1;depth<=2;depth++){
    const box=bounds(s.land)
    s.player=[{x:1380,y:box.top},{x:box.right,y:840},{x:1380,y:box.bottom},{x:box.left,y:840}][side]
    assert.equal(s.cut[ids[depth]],1)
    assert.ok(expand(s,side))
    assert.equal(s.cut[ids[depth]],0)
   }
   assert.deepEqual(ids.map(i=>terrain(i).name),['Lawn','Reeds','Brambles'])
 }
 const a=sim(s)
 for(const [,reeds,brambles] of positions){
   a.contact([reeds,brambles],a.player,.2)
   assert.ok(s.work[brambles]<s.work[reeds]&&s.work[reeds]<1)
   a.contact([reeds],a.player,.15,'sickle')
   a.contact([brambles],a.player,.22,'flail')
   assert.ok(s.cut[reeds]&&s.cut[brambles])
 }
})
import {geometry,tiles,box} from '../src/geometry.js'
import {mounted,machineArt} from '../src/art.js'
import {centerOf} from '../src/field.js'

test('robot chassis have distinct base speeds',()=>{
 for(const [type,base] of Object.entries({starter:175,industrial:155,tractor:130,robot:115,advanced:145}))
  assert.equal(build(machine(type)).speed,base)
})
test('ranged tools reflect power, tank sharing and actual beam width',()=>{
 const b=build(rig(tile('tank',1,0),tile('fire',2,0),tile('fire',1,1)))
 const jet=b.tiles.find(t=>t.id==='fire')
 assert.deepEqual(geometry(b,jet),box(2,4,2))
 assert.deepEqual(geometry(b,{id:'laser'},.4),box(1,4,2))
 const {x,y}=centerOf(6800)
 assert.deepEqual(tiles(x,y,0,geometry(b,{id:'saw'})),[6800,6801,6802,6803])
})
test('rake sweeps a straight five-cell row and rotates to a column',()=>{
 const {x,y}=centerOf(6810),g=geometry({}, {id:'rake'})
 assert.deepEqual(tiles(x,y,-Math.PI/2,g),[6808,6809,6810,6811,6812])
 assert.deepEqual(tiles(x,y,0,g),[6510,6660,6810,6960,7110])
 assert.equal(tiles(x+9,y+9,0,g).length,5)
 const s=rich(),a=sim(s)
 cutCells(s,[6808,6810,6812,6960,6660]);a.gather(x,y,-Math.PI/2,g)
 assert.equal(s.cargo.length,3);assert.equal(s.looseCount,2)
 assert.ok(s.loose[6960] && s.loose[6660])
})
test('square corners count and rectangular contacts translate consistently at any angle',()=>{
 const {x,y}=centerOf(6800)
 assert.equal(tiles(x,y,0,box(3)).length,9)
 for(const dir of [0,Math.PI/2,Math.PI,.78,1.8])for(const id of Object.keys(parts)){
  const g=geometry({},{id,net:{ratio:1}})
  const next=centerOf(6801)
  assert.deepEqual(tiles(next.x,next.y,dir,g),tiles(x,y,dir,g).map(i=>i+1))
 }
})
test('tool heads scale independently along both axes and leave gaps between teeth',()=>{
 const scales=[],rects=[]
 const c=new Proxy({scale:(x,y)=>scales.push([x,y]),fillRect:(...args)=>rects.push(args)}, {get:(o,k)=>o[k]??(()=>{})})
 for(const [id,width,depth] of [['sickle',54,18],['flail',54,36],['chute',54,36],['rake',90,18]]){
  const b=build(rig(tile(id,1,0)));pose(b,{x:0,y:0,angle:0},0)
  scales.length=rects.length=0
  mounted(c,b,b.tiles[0],0,true)
  assert.deepEqual(scales[0],[width/36,depth/12])
 }
 const painted=(x,y)=>rects.some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h)
 assert.ok(painted(1,10));assert.ok(!painted(3,10));assert.ok(painted(34,10))
})
test('all parts render on field and in preview with finite coordinates',()=>{
 const c=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n))})})
 for(const id of Object.keys(parts)){
  const b=build(rig(tile(id,1,0)));pose(b,{x:55,y:80,angle:.6},1)
  for(const preview of [true,false])machineArt(c,b,1,preview)
 }
})

test('workshop zoom ignores invisible reach and fits physical heads',async()=>{
 const {modelExtent}=await import('../src/art.js')
 const b={unit:23},part={wx:0,wy:0,dir:0}
 for(const id of ['laser','vac','hammer','fire','coil'])assert.equal(modelExtent(b,{...part,id}),11.5)
 assert.equal(modelExtent(b,{...part,id:'rake'}),45)
 assert.equal(modelExtent(b,{...part,id:'saw'}),63)
})
test('workshop shows sustained tool losses and speed relative to upgraded unloaded speed',()=>{
 const laser=tile('laser',1,0)
 const stats=(...tiles)=>performanceStats(build(rig(...tiles),['drive']))
 assert.deepEqual(stats(laser,tile('battery',0,1))[1],['power-stat','Power 6/4 W','2 W short','Tool cycles −33% on own supply'])
 assert.equal(stats(laser,tile('solar',0,1))[1][2],'')
 const heavy=[1,2,3,-1,-2,-3].map(x=>tile('flail',x,0))
 assert.equal(stats(...heavy.slice(0,3),heavy[3])[0][2],'')
 assert.deepEqual(stats(...heavy)[0],['load-stat','Load 36/24','12 over','Speed 111 · −43% vs unloaded'])
 const upgraded=stats(...heavy,tile('engine',0,1),tile('engine',0,-1))[0]
 assert.equal(upgraded[2],'')
 assert.match(upgraded[3],/−12% vs unloaded/)
})
test('mixed bin counts track terrain even when clipping prices match',()=>{
 const s=rich()
 for(let n=0;n<2;n++){
  s.player={x:1380,y:bounds(s.land).top}
  assert.ok(expand(s,0))
 }
 const ids=[4551,3051,51]
 cutCells(s,ids)
 assert.ok(s.loose[3051]>=4&&s.loose[51]>=12)
 s.loose[3051]=s.loose[51]=12
 for(const i of ids)assert.ok(collect(s,i,3))
 const next=parseSave(exportSave(s))
 assert.deepEqual(next.cargoCounts,[1,1,1])
 next.player={...DEPOT}
 assert.equal(unload(next),s.pending)
 assert.deepEqual(next.cargoCounts,[0,0,0])
})
test('older mixed cargo keeps its value and recovers colors',()=>{
 const s=newState()
 delete s.cargoCounts
 s.cargo=[1,3,2,4,6,12,5,10,15,30]
 const next=hydrateState(s)
 assert.deepEqual(next.cargoCounts,[2,4,4])
 assert.equal(next.pending,88)
})
test('workshop growth runs after refitting without moving or harvesting',()=>{
 const s=rich()
 cutCells(s,[4551,4552,4553])
 collect(s,4551,3);collect(s,4552,3)
 const a=sim(s),pos={...s.player}
 a.grow(.76)
 assert.equal(s.cutCount,2)
 install(s,'mist',4554);a.fit()
 a.grow(.51)
 assert.equal(s.cutCount,1)
 assert.equal(s.looseCount,1)
 assert.equal(s.cargo.length,2)
 assert.deepEqual(s.player,pos)
 assert.equal(a.time,0)
})

import {Workshop} from '../src/workshop.js'
import {Renderer} from '../src/render.js'
function testShop(s){
 return Object.assign(Object.create(Workshop.prototype),{index:0,id:'blade',get:()=>s,commit(){},render(){},draw(){}})
}
test('selling a support stores its branch and undo restores parts and coins',()=>{
 const s=rich()
 refit(s,0,rig(tile('arm',1,0),tile('blade',2,0)),true)
 const shop=testShop(s),before=structuredClone(s)
 shop.place({x:1,y:0});shop.sell()
 assert.equal(s.coins,before.coins+90)
 assert.equal(shop.m.tiles.length,0)
 assert.equal(shop.g.stock.arm,0)
 assert.equal(shop.g.stock.blade,1)
 shop.sell();assert.equal(s.coins,before.coins+90)
 shop.undo();assert.deepEqual(s,before)
})
test('selling a mounted tool or stored spare pays once per copy and rounds down',()=>{
 const s=rich()
 refit(s,0,rig(tile('blade',1,0),tile('blade',-1,0)),true)
 const shop=testShop(s),coins=s.coins
 shop.place({x:1,y:0});shop.sell()
 assert.equal(s.coins,coins+412)
 assert.equal(shop.m.tiles.length,1)
 shop.erase({x:-1,y:0})
 assert.equal(shop.g.stock.blade,1)
 shop.spare='blade';shop.sell();shop.sell()
 assert.equal(s.coins,coins+824)
 assert.equal(shop.g.stock.blade,0)
 const saved=parseSave(exportSave(s))
 assert.equal(saved.coins,coins+824)
 assert.equal(saved.garage.stock.blade,0)
 shop.undo();assert.equal(shop.g.stock.blade,1);assert.equal(s.coins,coins+412)
})
test('dropped crops have distinct sprites in flight and on the ground',()=>{
 const pile=(i,h)=>{
  const pixels=[]
  const ctx=new Proxy({fillRect(x,y,w,d){pixels.push([this.fillStyle,x,y,w,d])}},{get:(o,k)=>o[k]??(()=>{})})
  Renderer.prototype.pile.call({state:{seed:7}},ctx,i,h)
  return pixels
 }
 for(const [i,color] of [[3051,'#ffbf38'],[0,'#e34b59']]){
  const sprite=pile(i,0)
  assert.ok(sprite.some(p=>p[0]===color))
  assert.deepEqual(pile(i,12),sprite)
  assert.notDeepEqual(pile(4551,0),sprite)
 }
})
test('unlimited connected builds survive edits, blueprints and saves beyond 360 parts',()=>{
 const s=rich()
 const chain=Array.from({length:400},(_,i)=>tile('arm',-i-1,0))
 const m=rig(...chain,tile('blade',-401,0))
 for(const type of ['starter','industrial','tractor','robot','advanced'])assert.ok(valid({...m,type}))
 refit(s,0,m,true)
 s.garage.plans.push({...structuredClone(m),name:'Long build'})
 const next=parseSave(exportSave(s))
 assert.deepEqual(next.garage,s.garage)
 const shop=testShop(next)
 shop.erase({x:-400,y:0})
 assert.equal(shop.m.tiles.length,399)
 assert.equal(shop.g.stock.blade,1)
 assert.equal(build(shop.m).tree.length,400)
})
test('retired grid extensions refund once and preserve links in plans and builds',()=>{
 const s=rich(),m=rig(tile('extension',1,0),tile('rake',2,0))
 s.garage.fleet[0]=m;s.garage.stock.extension=2
 s.garage.plans.push({...structuredClone(m),name:'Saved'})
 const n=hydrateState(s)
 assert.equal(n.coins,s.coins+6600)
 assert.equal(n.garage.fleet[0].tiles[0].id,'arm')
 assert.equal(n.garage.plans[0].tiles[0].id,'arm')
 assert.deepEqual(hydrateState(n),n)
})
test('workshop zoom keeps the tile under the cursor in place after panning',()=>{
 const shop=testShop(rich())
 shop.grid={getBoundingClientRect:()=>({width:700,height:700,left:0,top:0})}
 shop.resetView();shop.fitSpan=7;shop.cx=-100;shop.cy=450
 const e={clientX:550,clientY:250}
 shop.zoom(.8,e)
 assert.deepEqual(shop.pos(e),{x:-98,y:449})
 shop.resetView()
 assert.deepEqual(shop.pos(e),{x:2,y:-1})
})
test('arms carry one part on top and still connect a branch, in either placement order',()=>{
 for(const id of ['arm','brace','joint','slide']){
  const support=tile(id,1,0),top=tile('laser',1,0),side=tile('blade',2,0)
  assert.ok(!valid(rig(support,tile('arm',1,0))))
  assert.ok(!valid(rig(support,top,tile('tank',1,0))))
  for(const m of [rig(support,top,side),rig(top,side,support)]){
   assert.ok(valid(m))
   const b=build(m)
   pose(b,{x:40,y:20,angle:1.9},.8)
   const arm=b.tiles.find(t=>t.id===id),laser=b.tiles.find(t=>t.id==='laser')
   assert.equal(b.tree[laser.parent],arm)
   assert.equal(b.tree[b.tiles.find(t=>t.id==='blade').parent],arm)
   assert.deepEqual([laser.wx,laser.wy,laser.dir],[arm.wx,arm.wy,arm.dir])
   assert.equal(b.demand,parts[id].power+8)
   assert.equal(b.capacity,id==='brace'?29:24)
  }
 }
})
test('stacked networks preserve adjacent fuel and cooling bonuses',()=>{
 const b=build(rig(tile('tank',1,0),tile('arm',1,0),tile('arm',2,0),tile('fire',2,0),
  tile('cool',2,1),tile('arm',2,1)))
 assert.equal(b.nets[0].ratio,1)
 assert.equal(b.tiles.find(t=>t.id==='fire').cooled,true)

})
test('workshop mounts, rotates and sells each layer independently across saves and undo',()=>{
 const s=rich(),p={x:1,y:0}
 refit(s,0,rig(tile('arm',1,0),tile('rake',2,0)),true)
 const shop=testShop(s),coins=s.coins
 shop.mounting=true;shop.r=0;shop.place(p)
 assert.equal(s.coins,coins-parts.blade.cost)
 assert.equal(shop.m.tiles.length,3)
 shop.place(p);assert.equal(shop.selected.id,'blade')
 shop.rotate()
 assert.equal(shop.at(p).r,1)
 assert.equal(shop.m.tiles[0].r,0)
 s.garage.plans.push({...structuredClone(shop.m),name:'Stack'})
 assert.deepEqual(parseSave(exportSave(s)).garage,s.garage)
 shop.place(p);shop.sell()
 assert.equal(shop.at(p).id,'arm')
 assert.equal(shop.m.tiles.length,2)
 shop.undo();shop.place(p);shop.place(p)
 assert.equal(shop.selected.id,'arm')
 shop.sell();assert.equal(shop.at(p).id,'blade')
 assert.equal(shop.m.tiles.length,2)
 assert.equal(s.coins,coins-parts.blade.cost+90)
})
test('arm pixels draw before tool heads on the field and in the workshop',()=>{
 const b=build(rig(tile('rake',1,0),tile('arm',1,0)))
 pose(b,{x:0,y:0,angle:-Math.PI/2},0)
 for(const preview of [true,false]){
  const calls=[]
  const ctx=new Proxy({fillRect:(...a)=>calls.push(a.join(','))},{get:(o,k)=>o[k]??(()=>{})})
  machineArt(ctx,b,0,preview)
  const arm=calls.indexOf('-3,-8,6,16'),rake=calls.indexOf('0,0,36,4')
  assert.ok(arm>=0&&rake>arm)
 }
})

test('GPS waits, sells partial loads, then mows only the unlocked weed with deck and tools',()=>{
 const s=rich(),hits=[]
 cutCells(s,[4551]);collect(s,4551,60)
 s.garage.tech.push('ballistics')
 refit(s,0,{...rig(tile('gps',1,0),tile('blade',-1,0),tile('launcher',0,-1)),weed:'Reeds'},true)
 const a=new Simulation(s,ids=>hits.push(...ids))
 advance(a,100)
 assert.equal(a.player.job,'Waiting for reeds')
 assert.equal(s.sold,1);assert.equal(hits.length,0)
 expand(s,0);a.resize()
 advance(a,1200)
 assert.ok(hits.length>0&&hits.every(i=>terrain(i).name==='Reeds'))
 assert.ok(s.sold>1)
})
test('GPS targets are independent of CPU programs, persist and require an installed receiver',()=>{
 const s=rich()
 expand(s,1);expand(s,1)
 s.garage.fleet.push(machine('robot'))
 for(const [index,weed] of ['Lawn','Brambles'].entries()){
  const m={...s.garage.fleet[index],weed,mode:'Perimeter',tiles:[tile('gps',1,0),tile('cpu',-1,0)]}
  refit(s,index,m,true)
 }
 const n=parseSave(exportSave(s)),a=sim(n)
 for(const actor of a.actors){
  const i=a.target(actor,new Set())
  assert.ok(i>=0);assert.equal(terrain(i).name,actor.b.m.weed)
 }
 const m=n.garage.fleet[1]
 assert.ok(!valid({...m,weed:'invalid'}))
 refit(n,1,{...m,tiles:[]},true);a.fit()
 assert.equal(terrain(a.target(a.helpers[0],new Set())).name,'Lawn')
})
