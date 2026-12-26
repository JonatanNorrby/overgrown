import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, hydrateState, purchase, cutCells, claimField, advanceField } from '../src/state.js';
import { TOTAL_CELLS, fieldConfig, equipment, UPGRADES, upgradeCost, SAVE_KEY, completionBonus } from '../src/config.js';
import { centerOf, cellsInRadius, nearestUncut, seeded, densePatch, cellRandom } from '../src/field.js';
import { load, persist, parseSave, exportSave } from '../src/save.js';
import { Simulation } from '../src/simulation.js';

test('mowing pays once per patch, ignores invalid cells',()=>{
  const s=newState(12); assert.deepEqual(cutCells(s,[0,0,-1,TOTAL_CELLS,1]),{count:2,earnings:2,lucky:0});
  assert.equal(s.coins,2);assert.equal(s.stats.grass,2);assert.equal(cutCells(s,[0]).count,0);
});
test('upgrades enforce costs and caps, modify equipment',()=>{
  const s=newState();assert.equal(purchase(s,'width'),false);
  s.coins=1e8;const cost=upgradeCost(UPGRADES[0],0),before=s.coins;
  assert.equal(purchase(s,'width'),true);assert.equal(s.coins,before-cost);
  assert.ok(equipment(s.levels).radius>25);
  for(let i=1;i<10;i++)assert.equal(purchase(s,'width'),true);
  assert.equal(purchase(s,'width'),false);assert.equal(purchase(s,'unknown'),false);
});
test('completion pays exactly once and unlocks next field',()=>{
  const s=newState();assert.equal(advanceField(s),false);
  cutCells(s,Array.from({length:TOTAL_CELLS},(_,i)=>i));
  const before=s.coins;assert.ok(claimField(s));assert.equal(s.coins,before+fieldConfig(0).bonus);
  assert.equal(claimField(s),false);assert.equal(s.stats.fields,1);
  assert.ok(advanceField(s,100));assert.equal(s.fieldIndex,1);assert.equal(s.seed,100);assert.ok(s.cut.every(n=>n===0));
  assert.equal(s.stats.grass,TOTAL_CELLS);
});
test('save round trip, version rejection, storage error',()=>{
  const s=newState(21);cutCells(s,[5,6]);s.levels.width=3;
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  assert.ok(persist(storage,s));assert.deepEqual(load(storage).state,s);
  assert.deepEqual(parseSave(exportSave(s)),s);
  assert.throws(()=>hydrateState({...s,schema:999}));assert.throws(()=>hydrateState({...s,cut:[1]}));
  data.set(SAVE_KEY,'invalid json');assert.ok(load(storage).error);
  assert.equal(persist({setItem(){throw Error()}},s),false);
});
test('center/radius geometry and stable field seed',()=>{
  const p=centerOf(0);assert.ok(cellsInRadius(p.x,p.y,25).includes(0));
  const s=newState();s.cut[0]=1;assert.notEqual(nearestUncut(s.cut,p.x,p.y),0);
  const a=seeded(42),b=seeded(42);for(let i=0;i<20;i++)assert.equal(a(),b());
});
test('automatic mower moves and earns without input',()=>{
  const s=newState();s.levels.helper=1;
  let cut=0;const sim=new Simulation(s,(_,result)=>cut+=result.count,()=>{});
  for(let i=0;i<240;i++)sim.step(1/60,{direction:()=>null,pointer:null});
  assert.ok(cut>0);assert.ok(s.coins>0);assert.equal(sim.helpers.length,1);
});
test('automatic mower eventually clears every patch',()=>{
  const s=newState();s.levels.helper=2;
  let finished=0;const sim=new Simulation(s,()=>{},()=>finished++);
  for(let i=0;i<60000&&!sim.finished;i++)sim.step(.05,{direction:()=>null,pointer:null});
  assert.equal(finished,1);assert.ok(s.cut.every(Boolean));
});

test('every fifth field is a distinct, rewarding challenge',()=>{
  for(let i=0;i<30;i++){
    const stage=fieldConfig(i);
    assert.equal(stage.challenge,(i+1)%5===0);
    if(stage.challenge){
      assert.ok(stage.bonus>fieldConfig(i-1).bonus);
      assert.ok(stage.value>fieldConfig(i-1).value);
      assert.ok(stage.denseTime>fieldConfig(i-1).denseTime);
      const ratio=Array.from({length:TOTAL_CELLS},(_,j)=>densePatch(stage,42,j)).filter(Boolean).length/TOTAL_CELLS;
      assert.ok(ratio>.28 && ratio<.65,'challenge density '+ratio);
    }
  }
  assert.equal(fieldConfig(5).name,'The backyard · 2');
});

test('each original upgrade is pricier throughout its entire level range',()=>{
  const prior={width:[45,1.8],speed:[70,1.85],value:[100,2.15],helper:[220,2.7]};
  assert.equal(UPGRADES.length,9);
  for(const [id,[base,growth]] of Object.entries(prior)){
    const def=UPGRADES.find(u=>u.id===id);
    for(let l=0;l<def.max;l++)assert.ok(upgradeCost(def,l)>Math.round(base*growth**l));
  }
});

test('old saves keep coins, cut patches, old levels and receive all new defaults',()=>{
  const raw={schema:1,coins:812,fieldIndex:4,seed:42,cut:Array(TOTAL_CELLS).fill(0),levels:{width:3,speed:2,value:1,helper:1},stats:{grass:500,fields:4},settings:{effects:false},bonusClaimed:false};
  raw.cut[12]=1;
  const s=hydrateState(raw);
  assert.equal(s.coins,812);assert.equal(s.fieldIndex,4);assert.equal(s.cut[12],1);
  assert.deepEqual(s.stats,raw.stats);assert.equal(s.settings.effects,false);
  for(const [k,v] of Object.entries(raw.levels))assert.equal(s.levels[k],v);
  for(const k of ['blades','bonus','luck','helperSpeed','helperWidth'])assert.equal(s.levels[k],0);
  assert.ok(s.work.every(v=>v===0));
});

test('thick grass requires sustained contact and retains partial progress on save',()=>{
  const s=newState(42);s.fieldIndex=4;
  const stage=fieldConfig(4);
  const target=Array.from({length:TOTAL_CELLS},(_,i)=>i).find(i=>densePatch(stage,s.seed,i));
  const actor=centerOf(target);
  let progressEvents=0;
  const sim=new Simulation(s,()=>{},()=>{},ids=>{if(ids.includes(target))progressEvents++;});
  sim.cut(actor,25,.05,1);
  assert.equal(s.cut[target],0);assert.ok(s.work[target]>0);assert.ok(progressEvents>0);
  const restored=parseSave(exportSave(s));
  assert.equal(restored.work[target],s.work[target]);
  const after=new Simulation(restored,()=>{},()=>{});
  after.cut(actor,25,.05,1);
  assert.equal(restored.cut[target],0);
  for(let i=0;i<12;i++)after.cut(actor,25,.05,1);
  assert.equal(restored.cut[target],1);assert.equal(restored.work[target],0);
});

test('sharp blades reduce contact time and dense grass awards double',()=>{
  const s=newState(42);s.fieldIndex=4;
  const stage=fieldConfig(4);
  const target=Array.from({length:TOTAL_CELLS},(_,i)=>i).find(i=>densePatch(stage,s.seed,i));
  const actor=centerOf(target);
  s.levels.blades=4;
  const sim=new Simulation(s,()=>{},()=>{});
  sim.cut(actor,1,.20,equipment(s.levels).bladePower);
  assert.equal(s.cut[target],1);
  assert.equal(s.coins,stage.value*2);
});

test('all additional upgrades have mechanical effects and requirements',()=>{
  const s=newState(44);s.coins=1e7;
  const base=equipment(s.levels);
  assert.equal(purchase(s,'helperSpeed'),false);assert.equal(purchase(s,'helperWidth'),false);
  for(const id of ['blades','bonus','luck','helper','helperSpeed','helperWidth'])assert.equal(purchase(s,id),true);
  const gear=equipment(s.levels);
  assert.ok(gear.bladePower>base.bladePower);assert.ok(gear.bonusMultiplier>base.bonusMultiplier);
  assert.ok(gear.luckyChance>base.luckyChance);assert.ok(gear.helperSpeed>base.helperSpeed);
  assert.ok(gear.helperRadius>base.helperRadius);
  const luckyIndex=Array.from({length:TOTAL_CELLS},(_,i)=>i).find(i=>cellRandom(s.seed,i,14)<gear.luckyChance);
  assert.equal(cutCells(s,[luckyIndex]).earnings,3);
  assert.equal(cutCells(s,[luckyIndex]).earnings,0);
  cutCells(s,Array.from({length:TOTAL_CELLS},(_,i)=>i));
  const before=s.coins;assert.ok(claimField(s));
  assert.equal(s.coins-before,completionBonus(fieldConfig(0),s.levels));assert.equal(s.claimedBonus,s.coins-before);
});

test('helpers finish a challenge field including all dense patches without input',()=>{
  const s=newState(127);s.fieldIndex=4;s.levels.helper=2;
  let completed=0;const sim=new Simulation(s,()=>{},()=>completed++);
  for(let i=0;i<60000&&!sim.finished;i++)sim.step(.05,{direction:()=>null,pointer:null});
  assert.equal(completed,1);assert.ok(s.cut.every(Boolean));
  assert.ok(s.claimedBonus>0);
  advanceField(s,901);assert.ok(s.work.every(v=>v===0));assert.equal(s.claimedBonus,null);
});

test('viewport fits the full field in landscape and portrait without cropping',async()=>{
  const {fitField,pointerToWorld,directionToWorld}=await import('../src/viewport.js');
  const landscape=fitField(1440,810);
  assert.equal(landscape.rotated,false);assert.ok(landscape.width<=1440&&landscape.height<=810);
  assert.equal(landscape.canvasWidth/landscape.canvasHeight,1.6);
  const portrait=fitField(390,720);
  assert.equal(portrait.rotated,true);assert.ok(portrait.width<=390&&portrait.height<=720);
  assert.equal(portrait.canvasWidth/portrait.canvasHeight,1.6);
  const rect={left:10,top:20,width:390,height:624};
  assert.deepEqual(pointerToWorld(400,20,rect,true),{x:0,y:0});
  assert.deepEqual(pointerToWorld(10,644,rect,true),{x:960,y:600});
  assert.deepEqual(pointerToWorld(205,332,rect,true),{x:480,y:300});
  assert.deepEqual(pointerToWorld(205,332,rect,false),{x:480,y:300});
  assert.deepEqual(directionToWorld(1,0,true),{x:0,y:-1});
  assert.deepEqual(directionToWorld(0,1,true),{x:1,y:-0});
  assert.deepEqual(directionToWorld(0,-1,false),{x:0,y:-1});
  assert.equal(pointerToWorld(0,0,{width:0,height:0},false),null);
});
