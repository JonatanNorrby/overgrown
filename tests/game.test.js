import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, hydrateState, purchase, cutCells, claimField, advanceField } from '../src/state.js';
import { TOTAL_CELLS, fieldConfig, equipment, UPGRADES, upgradeCost, SAVE_KEY } from '../src/config.js';
import { centerOf, cellsInRadius, nearestUncut, seeded } from '../src/field.js';
import { load, persist, parseSave, exportSave } from '../src/save.js';
import { Simulation } from '../src/simulation.js';

test('mowing pays once per patch, ignores invalid cells',()=>{
  const s=newState(12); assert.deepEqual(cutCells(s,[0,0,-1,TOTAL_CELLS,1]),{count:2,earnings:2});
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
