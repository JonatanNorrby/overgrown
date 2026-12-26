import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, hydrateState, purchase, cutCells, claimField, advanceField } from '../src/state.js';
import { WORLD, COLS, ROWS, TOTAL_CELLS, fieldConfig, equipment, UPGRADES, upgradeCost, upgradeUnlocked, specialization, PATHS, V2_UPGRADES, SAVE_KEY, ABILITIES } from '../src/config.js';
import { centerOf, cellsInRadius, cellsInCone, nearestUncut, seeded, densePatch, goldenClover, borderCells } from '../src/field.js';
import { load, persist, parseSave, exportSave } from '../src/save.js';
import { Simulation } from '../src/simulation.js';
import { cameraFor, pointerToWorld } from '../src/viewport.js';
const idle={direction:()=>null,pointer:null};
const all=()=>Array.from({length:TOTAL_CELLS},(_,i)=>i);
const simulation=s=>new Simulation(s,()=>{},()=>{});
const def=id=>UPGRADES.find(u=>u.id===id);
const buy=(s,...ids)=>{for(const id of ids)assert.ok(purchase(s,id),'Could not buy '+id);};
const rich=(seed=1)=>{const s=newState(seed);s.coins=1e8;return s;};
const operator=(...ids)=>{const s=rich();buy(s,'workshop','operator',...ids);return s;};
const automation=(...ids)=>{const s=rich();buy(s,'workshop','automation',...ids);return s;};

test('fields remain nine times as large, mowing pays once per patch',()=>{
  assert.equal(TOTAL_CELLS,1500*9);
  const s=newState(12); assert.deepEqual(cutCells(s,[0,0,-1,TOTAL_CELLS,1]),{count:2,earnings:2,lucky:0});
  assert.equal(s.coins,2);assert.equal(s.stats.grass,2);assert.equal(s.cutCount,2);assert.equal(cutCells(s,[0]).count,0);
});
test('all nodes are reachable, tree is acyclic, and layout matches branch membership',()=>{
  const ids=new Set(UPGRADES.map(u=>u.id));assert.equal(ids.size,UPGRADES.length);
  for(const n of UPGRADES)for(const r of n.requires)assert.ok(ids.has(typeof r==='string'?r:r.id));
  for(const path of PATHS){
    const s=rich();buy(s,'workshop',path.id,'width','width','speed','speed','clover','milestones');
    for(const lane of path.lanes)for(const id of lane){assert.equal(def(id).branch,path.id);buy(s,id);}
    if(path.id==='automation')buy(s,'helper');
    buy(s,path.capstone);
    for(const n of UPGRADES.filter(u=>u.branch===path.id))assert.ok(s.levels[n.id]>0);
    for(const n of UPGRADES.filter(u=>u.branch&&u.branch!==path.id))assert.equal(purchase(s,n.id),false);
  }
});
test('gateways require root, charge exactly once and permanently exclude other path',()=>{
  const s=rich();assert.equal(specialization(s.levels),null);
  for(const u of UPGRADES.filter(u=>u.id!=='workshop'))assert.equal(purchase(s,u.id),false);
  buy(s,'workshop');const before=s.coins;buy(s,'operator');
  assert.equal(s.coins,before-def('operator').baseCost);assert.equal(specialization(s.levels),'operator');
  assert.equal(purchase(s,'operator'),false);assert.equal(purchase(s,'automation'),false);
  assert.equal(purchase(s,'helper'),false);assert.equal(purchase(s,'flame'),false);
  buy(s,'brush','flame');assert.equal(purchase(s,'overdrive'),false);assert.equal(equipment(s.levels).helpers,0);
  const restored=parseSave(exportSave(s));assert.equal(specialization(restored.levels),'operator');assert.equal(purchase(restored,'automation'),false);
});
test('robot capstone requires both lanes and max helper rank; gate and skills survive field advance',()=>{
  const s=automation('helper','routing','relay','edge','drone','salvage');
  assert.equal(purchase(s,'hive'),false);buy(s,'helper','hive');assert.equal(equipment(s.levels).helpers,4);
  assert.equal(purchase(s,'helper'),false);assert.equal(purchase(s,'operator'),false);
  cutCells(s,all());assert.ok(claimField(s));assert.ok(advanceField(s));
  assert.equal(specialization(s.levels),'automation');assert.equal(equipment(s.levels).helpers,4);
  assert.equal(purchase(s,'operator'),false);assert.equal(specialization(newState().levels),null);
});
test('retained upgrade prices are higher, conventional stats reduced and capped',()=>{
  for(const [id,[base,growth]] of Object.entries(V2_UPGRADES)){
    const u=def(id);if(!u)continue;
    for(let i=0;i<u.max;i++)assert.ok(upgradeCost(u,i)>Math.round(base*growth**i),id+' cheaper');
  }
  const s=newState();assert.equal(purchase(s,'workshop'),false);s.coins=1e8;buy(s,'workshop','width','width','speed','speed');
  assert.equal(purchase(s,'width'),false);assert.equal(equipment(s.levels).radius,33);assert.equal(equipment(s.levels).speed,295);
  assert.ok(ABILITIES.sweep.radius<145&&ABILITIES.sweep.cooldown>12);
  assert.ok(equipment(automation().levels).helperSpeed<175);assert.ok(equipment(automation().levels).helperRadius<22);
});
test('completion pays exactly once and unlocks next field',()=>{
  const s=newState();assert.equal(advanceField(s),false);cutCells(s,all());
  const before=s.coins;assert.ok(claimField(s));assert.equal(s.coins,before+fieldConfig(0).bonus);
  assert.equal(claimField(s),false);assert.equal(s.stats.fields,1);assert.ok(advanceField(s,100));
  assert.equal(s.fieldIndex,1);assert.equal(s.seed,100);assert.ok(s.cut.every(n=>n===0));assert.equal(s.cutCount,0);
  assert.equal(s.stats.grass,TOTAL_CELLS);assert.deepEqual(s.player,newState().player);
});
test('save round trip, validation, storage error and reset',()=>{
  const s=operator('brush','flame');cutCells(s,[5,6]);s.player={x:1000,y:500};s.timers.flame=12;
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  assert.ok(persist(storage,s));assert.deepEqual(load(storage).state,s);assert.deepEqual(parseSave(exportSave(s)),s);
  assert.throws(()=>hydrateState({...s,schema:999}));assert.throws(()=>hydrateState({...s,cut:[1]}));
  assert.throws(()=>hydrateState({...s,levels:{...s.levels,automation:1}}));
  assert.throws(()=>hydrateState({...s,levels:{...s.levels,brush:0}}));
  assert.throws(()=>hydrateState({...s,levels:{...s.levels,helper:1}}));
  const reset=newState();assert.ok(persist(storage,reset));assert.deepEqual(load(storage).state,reset);
  assert.equal(reset.coins,0);assert.equal(reset.cutCount,0);assert.ok(Object.values(reset.levels).every(v=>v===0));
  data.set(SAVE_KEY,'invalid json');assert.ok(load(storage).error);assert.equal(persist({setItem(){throw Error()}},s),false);
});
test('v2 migration refunds every upgrade and preserves coins, field, location and partial cells',()=>{
  const raw={schema:2,seed:42,fieldIndex:4,coins:900,cut:Array(TOTAL_CELLS).fill(0),work:Array(TOTAL_CELLS).fill(0),levels:{width:3,helper:2,drone:1,flame:1},player:{x:123,y:456},stats:{grass:509,fields:4},settings:{effects:false}};
  raw.cut[12]=1;raw.work[13]=.4;
  const s=hydrateState(raw);
  const refund=140+Math.round(140*2.8)+Math.round(140*2.8**2)+1100+3850+4700;
  assert.equal(s.coins,900+refund);assert.equal(s.fieldIndex,4);assert.equal(s.cut[12],1);assert.equal(s.work[13],.4);assert.equal(s.cutCount,1);
  assert.deepEqual(s.player,raw.player);assert.deepEqual(s.stats,raw.stats);assert.equal(s.settings.effects,false);
  assert.ok(Object.values(s.levels).every(v=>v===0));assert.equal(specialization(s.levels),null);
  assert.deepEqual(hydrateState(s),s);
});
test('v1 migration centers old cells, refunds previous tiers and preserves completed fields',()=>{
  const raw={schema:1,coins:812,fieldIndex:4,seed:42,cut:Array(1500).fill(0),work:Array(1500).fill(0),levels:{width:2,value:1},stats:{grass:500,fields:4},settings:{effects:false}};
  raw.cut[12]=1;raw.work[13]=.4;const s=hydrateState(raw),offset=30*COLS+50;
  assert.equal(s.coins,812+550+140+Math.round(140*2.1));assert.equal(s.cut[offset+12],1);assert.equal(s.work[offset+13],.4);assert.equal(s.cutCount,1);
  const completed=hydrateState({...raw,cut:Array(1500).fill(1),bonusClaimed:true,claimedBonus:120});
  assert.equal(completed.cutCount,TOTAL_CELLS);assert.equal(completed.claimedBonus,120);assert.equal(claimField(completed),false);assert.ok(advanceField(completed));
});
test('every fifth field remains a distinct rewarding challenge',()=>{
  for(let i=0;i<30;i++){
    const stage=fieldConfig(i);assert.equal(stage.challenge,(i+1)%5===0);
    if(stage.challenge){
      assert.ok(stage.bonus>fieldConfig(i-1).bonus);assert.ok(stage.value>fieldConfig(i-1).value);assert.ok(stage.denseTime>fieldConfig(i-1).denseTime);
      const ratio=all().filter(j=>densePatch(stage,42,j)).length/TOTAL_CELLS;assert.ok(ratio>.28&&ratio<.65);
    }
  }
});
test('cutting and cone geometry, stable field seed, camera mapping',()=>{
  const p=centerOf(0);assert.ok(cellsInRadius(p.x,p.y,25).includes(0));
  const s=newState();s.cut[0]=1;assert.notEqual(nearestUncut(s.cut,p.x,p.y),0);
  const a=seeded(42),b=seeded(42);for(let i=0;i<20;i++)assert.equal(a(),b());
  const c=cameraFor({x:1380,y:840},1440,810);assert.ok(c.width<WORLD.width/2);
  assert.deepEqual(pointerToWorld({x:.5,y:.5},c),{x:1380,y:840});
  const next=cameraFor({x:1580,y:840},1440,810);assert.equal(pointerToWorld({x:.8,y:.5},next).x-pointerToWorld({x:.8,y:.5},c).x,200);
  const edge=cameraFor({x:WORLD.width-30,y:WORLD.height-30},390,720);assert.equal(edge.x+edge.width,WORLD.width);assert.equal(edge.y+edge.height,WORLD.height);
  assert.ok(cellsInCone(1380,840,0,100,.5).every(i=>centerOf(i).x>=1380));
});
test('brush cutter improves dense grass contact without instantly clearing it',()=>{
  const s=operator('brush');s.fieldIndex=4;const stage=fieldConfig(4);
  const i=all().find(i=>densePatch(stage,s.seed,i)),actor=centerOf(i),gear=equipment(s.levels);
  simulation(s).cut(actor,1,.05,gear.playerPower);assert.equal(s.cut[i],0);assert.ok(s.work[i]>.05/stage.denseTime);
  const restored=parseSave(exportSave(s));assert.equal(restored.work[i],s.work[i]);
  simulation(restored).cut(actor,1,.4,gear.playerPower);assert.equal(restored.cut[i],1);
});
test('twin cutters increase coverage outside the normal deck',()=>{
  const base=operator(),wings=operator('wings');
  simulation(base).step(.05,{direction:()=>({x:1,y:0})});simulation(wings).step(.05,{direction:()=>({x:1,y:0})});
  assert.ok(wings.cutCount>base.cutCount);assert.ok(wings.cutCount<base.cutCount*3);
});
test('flame cone is directional, bounded, and cooldown persists on reload',()=>{
  const s=operator('brush','flame'),sim=simulation(s);sim.player.angle=0;
  const forward=cellsInCone(sim.player.x,sim.player.y,0,ABILITIES.flame.range,ABILITIES.flame.angle);
  sim.step(.05,{...idle,flame:true});assert.ok(s.cutCount>0&&s.cutCount<80);
  assert.ok(all().filter(i=>s.cut[i]).every(i=>forward.includes(i)));
  assert.equal(sim.flameCooldown,18);
  const restored=parseSave(exportSave(s)),after=simulation(restored);after.player.x+=400;
  const before=restored.cutCount;after.step(.05,{...idle,flame:true});assert.equal(restored.cutCount,before);
  for(let i=0;i<362;i++)after.step(.05,idle);
  after.step(.05,{...idle,flame:true});assert.ok(restored.cutCount>before);
});
test('embers finish previously scorched thick tufts',()=>{
  const s=operator('brush','flame','embers');s.fieldIndex=4;const sim=simulation(s);
  sim.player.angle=0;const i=cellsInCone(sim.player.x,sim.player.y,0,ABILITIES.flame.range,ABILITIES.flame.angle).find(i=>sim.dense[i]);
  assert.ok(i!==undefined);sim.step(.05,{...idle,flame:true});assert.ok(sim.embers.has(i));
  sim.flameTime=0;for(let j=0;j<39;j++)sim.step(.05,idle);
  assert.equal(s.cut[i],1);
});
test('power sweep is smaller, cooldown persists, and dense grass survives partial contact',()=>{
  const s=operator('wings','sweep'),sim=simulation(s);
  sim.step(.05,{...idle,sweep:true});assert.ok(s.cutCount>50&&s.cutCount<100);assert.equal(sim.sweepCooldown,24);
  sim.player.x+=400;const before=s.cutCount;sim.step(.05,{...idle,sweep:true});assert.equal(s.cutCount,before);
  const restored=parseSave(exportSave(s));assert.ok(restored.timers.sweep>23);
  const dense=operator('wings','sweep');dense.fieldIndex=4;const ds=simulation(dense);
  ds.step(.05,{...idle,sweep:true});assert.ok(dense.work.some(v=>v>0));
});
test('detail rake clears isolated grass within shorter range and overdrive rewards active mowing',()=>{
  const s=operator('brush','flame','embers','wings','sweep','rake','overdrive'),i=Math.floor(ROWS/2)*COLS+Math.floor(COLS/2);
  cutCells(s,[i-1,i+1,i-COLS,i+COLS]);const sim=simulation(s);
  sim.step(.05,idle);assert.equal(s.cut[i],1);
  const gear=equipment(s.levels);sim.harvest(all().slice(0,100),sim.player,true);
  assert.ok(sim.playerRadius(gear)>gear.radius);for(let j=0;j<61;j++)sim.step(.05,idle);assert.equal(sim.playerRadius(gear),gear.radius);
});
test('clover and milestone earnings are reduced and rewards pay once',()=>{
  const s=rich(44);buy(s,'workshop','clover','milestones');
  const i=all().find(i=>goldenClover(s.seed,i));assert.equal(cutCells(s,[i]).earnings,3);assert.equal(cutCells(s,[i]).earnings,0);
  const n=TOTAL_CELLS/4;cutCells(s,all().filter(j=>j!==i).slice(0,n-2));
  const next=all().find(j=>!s.cut[j]&&!goldenClover(s.seed,j));assert.equal(cutCells(s,[next]).earnings,1+fieldConfig(0).bonus/4);
});
test('robots are limited to their run and move/earn independently',()=>{
  const s=automation('helper','routing','relay');const sim=simulation(s);
  for(let i=0;i<500;i++)sim.step(.05,idle);
  assert.equal(sim.helpers.length,2);assert.ok(s.cutCount>0);
  assert.ok(sim.helpers.some(h=>h.flash>0)||sim.helpers.some(h=>h.pulse<ABILITIES.pulse.cooldown));
  assert.equal(equipment(operator().levels).helpers,0);
});
test('border trimmer follows perimeter, cleanup drone moves and rescue prioritizes damaged grass',()=>{
  const s=automation('edge'),edgeCuts=[];const sim=new Simulation(s,(ids,result,actor)=>{if(actor===sim.edgeBot)edgeCuts.push(...ids);},()=>{});
  for(let i=0;i<300;i++)sim.step(.05,idle);
  assert.ok(edgeCuts.length>=10);assert.ok(edgeCuts.every(i=>borderCells.includes(i)));
  buy(s,'drone','salvage');const damaged=all().find(i=>i>5000);s.work[damaged]=.4;
  sim.step(.05,idle);assert.ok(sim.drone);assert.equal(sim.drone.target,damaged);
});
test('fully invested robots eventually finish a large challenge field, including dense grass',()=>{
  const s=automation('helper','helper','routing','relay','edge','drone','salvage','hive');s.fieldIndex=4;
  let completed=0;const sim=new Simulation(s,()=>{},()=>completed++);
  for(let i=0;i<250000&&!sim.finished;i++)sim.step(.05,idle);
  assert.equal(completed,1);assert.ok(s.cut.every(Boolean));assert.ok(s.claimedBonus>0);
});
