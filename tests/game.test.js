import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, hydrateState, purchase, cutCells, claimField, advanceField } from '../src/state.js';
import { WORLD, COLS, ROWS, TOTAL_CELLS, fieldConfig, equipment, UPGRADES, upgradeCost, SAVE_KEY } from '../src/config.js';
import { centerOf, cellsInRadius, nearestUncut, seeded, densePatch, goldenClover, borderCells } from '../src/field.js';
import { load, persist, parseSave, exportSave } from '../src/save.js';
import { Simulation } from '../src/simulation.js';
import { cameraFor, pointerToWorld } from '../src/viewport.js';
const idle={direction:()=>null,pointer:null};
const all=()=>Array.from({length:TOTAL_CELLS},(_,i)=>i);
const simulation=s=>new Simulation(s,()=>{},()=>{});

test('fields are nine times as large, mowing pays once per patch',()=>{
  assert.equal(TOTAL_CELLS,1500*9);
  const s=newState(12); assert.deepEqual(cutCells(s,[0,0,-1,TOTAL_CELLS,1]),{count:2,earnings:2,lucky:0});
  assert.equal(s.coins,2);assert.equal(s.stats.grass,2);assert.equal(s.cutCount,2);assert.equal(cutCells(s,[0]).count,0);
});
test('upgrades enforce costs and caps, modify equipment',()=>{
  const s=newState();assert.equal(purchase(s,'width'),false);
  s.coins=1e8;const cost=upgradeCost(UPGRADES[0],0),before=s.coins;
  assert.equal(purchase(s,'width'),true);assert.equal(s.coins,before-cost);
  assert.ok(equipment(s.levels).radius>25);
  for(let i=1;i<3;i++)assert.equal(purchase(s,'width'),true);
  assert.equal(purchase(s,'width'),false);assert.equal(purchase(s,'unknown'),false);
  for(const def of UPGRADES.filter(u=>u.max===1)){assert.ok(purchase(s,def.id));assert.equal(purchase(s,def.id),false);}
});
test('completion pays exactly once and unlocks next field',()=>{
  const s=newState();assert.equal(advanceField(s),false);
  cutCells(s,all());
  const before=s.coins;assert.ok(claimField(s));assert.equal(s.coins,before+fieldConfig(0).bonus);
  assert.equal(claimField(s),false);assert.equal(s.stats.fields,1);
  assert.ok(advanceField(s,100));assert.equal(s.fieldIndex,1);assert.equal(s.seed,100);assert.ok(s.cut.every(n=>n===0));assert.equal(s.cutCount,0);
  assert.equal(s.stats.grass,TOTAL_CELLS);assert.deepEqual(s.player,newState().player);
});
test('save round trip, version rejection, storage error and reset',()=>{
  const s=newState(21);cutCells(s,[5,6]);s.levels.width=3;s.player={x:1000,y:500};
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  assert.ok(persist(storage,s));assert.deepEqual(load(storage).state,s);
  assert.deepEqual(parseSave(exportSave(s)),s);
  assert.throws(()=>hydrateState({...s,schema:999}));assert.throws(()=>hydrateState({...s,cut:[1]}));
  const reset=newState();assert.ok(persist(storage,reset));assert.deepEqual(load(storage).state,reset);
  assert.equal(reset.coins,0);assert.equal(reset.cutCount,0);assert.ok(Object.values(reset.levels).every(v=>v===0));
  data.set(SAVE_KEY,'invalid json');assert.ok(load(storage).error);
  assert.equal(persist({setItem(){throw Error()}},s),false);
});
test('center/radius geometry and stable field seed',()=>{
  const p=centerOf(0);assert.ok(cellsInRadius(p.x,p.y,25).includes(0));
  const s=newState();s.cut[0]=1;assert.notEqual(nearestUncut(s.cut,p.x,p.y),0);
  const a=seeded(42),b=seeded(42);for(let i=0;i<20;i++)assert.equal(a(),b());
});
test('mower buddies move and earn without input',()=>{
  const s=newState();s.levels.helper=1;const sim=simulation(s);
  for(let i=0;i<240;i++)sim.step(1/60,idle);
  assert.ok(s.cutCount>0);assert.ok(s.coins>0);assert.equal(sim.helpers.length,1);
});
test('helpers finish a large challenge field, including dense grass',()=>{
  const s=newState(127);s.fieldIndex=4;s.levels.helper=3;s.levels.drone=1;
  let completed=0;const sim=new Simulation(s,()=>{},()=>completed++);
  for(let i=0;i<160000&&!sim.finished;i++)sim.step(.05,idle);
  assert.equal(completed,1);assert.ok(s.cut.every(Boolean));
  assert.ok(s.claimedBonus>0);
});
test('every fifth field is a distinct, rewarding challenge',()=>{
  for(let i=0;i<30;i++){
    const stage=fieldConfig(i);assert.equal(stage.challenge,(i+1)%5===0);
    if(stage.challenge){
      assert.ok(stage.bonus>fieldConfig(i-1).bonus);assert.ok(stage.value>fieldConfig(i-1).value);assert.ok(stage.denseTime>fieldConfig(i-1).denseTime);
      const ratio=all().filter(j=>densePatch(stage,42,j)).length/TOTAL_CELLS;
      assert.ok(ratio>.28 && ratio<.65,'challenge density '+ratio);
    }
  }
  assert.equal(fieldConfig(5).name,'The backyard · 2');
});
test('v1 migration centers old cells, retains allowed equipment, refunds retired and excess levels',()=>{
  const raw={schema:1,coins:812,fieldIndex:4,seed:42,cut:Array(1500).fill(0),work:Array(1500).fill(0),levels:{width:4,speed:2,value:1,helper:1},stats:{grass:500,fields:4},settings:{effects:false},bonusClaimed:false};
  raw.cut[12]=1;raw.work[13]=.4;
  const s=hydrateState(raw),offset=30*COLS+50;
  assert.equal(s.coins,812+550+Math.round(140*2.1**3));assert.equal(s.fieldIndex,4);assert.equal(s.cut[offset+12],1);assert.equal(s.work[offset+13],.4);assert.equal(s.cutCount,1);
  assert.deepEqual(s.stats,raw.stats);assert.equal(s.settings.effects,false);
  assert.equal(s.levels.width,3);assert.equal(s.levels.speed,2);assert.equal(s.levels.helper,1);assert.equal(s.levels.value,undefined);
  assert.deepEqual(hydrateState(s),s);
});
test('migration preserves completed fields and paid bonus without duplicate reward',()=>{
  const s=hydrateState({schema:1,seed:1,fieldIndex:0,coins:200,cut:Array(1500).fill(1),bonusClaimed:true,claimedBonus:120,stats:{fields:1,grass:1500}});
  assert.equal(s.cutCount,TOTAL_CELLS);assert.equal(s.claimedBonus,120);assert.equal(claimField(s),false);assert.equal(s.coins,200);assert.ok(advanceField(s));
});
test('thick grass retains partial progress; brush cutter clears instantly',()=>{
  const s=newState(42);s.fieldIndex=4;const stage=fieldConfig(4);
  const i=all().find(i=>densePatch(stage,s.seed,i));const actor=centerOf(i);
  simulation(s).cut(actor,1,.05);assert.equal(s.cut[i],0);assert.ok(s.work[i]>0);
  const restored=parseSave(exportSave(s));assert.equal(restored.work[i],s.work[i]);
  restored.levels.brush=1;simulation(restored).cut(actor,1,.01,true);assert.equal(restored.cut[i],1);assert.equal(restored.coins,stage.value*2);
});
test('twin cutters increase coverage outside the normal deck',()=>{
  const base=newState(1),wings=newState(1);wings.levels.wings=1;
  simulation(base).step(.05,{direction:()=>({x:1,y:0})});simulation(wings).step(.05,{direction:()=>({x:1,y:0})});
  assert.ok(wings.cutCount>base.cutCount*2);
});
test('power sweep clears a large radius, has a cooldown and recharges',()=>{
  const s=newState(1);s.levels.sweep=1;const sim=simulation(s);
  sim.step(.05,{...idle,sweep:true});assert.ok(s.cutCount>170);assert.equal(sim.sweepCooldown,12);
  sim.player.x+=400;const before=s.cutCount;sim.step(.05,{...idle,sweep:true});assert.equal(s.cutCount,before);
  for(let i=0;i<241;i++)sim.step(.05,idle);
  sim.step(.05,{...idle,sweep:true});assert.ok(s.cutCount>before+170);
});
test('detail rake clears isolated grass within range',()=>{
  const s=newState(1),i=Math.floor(ROWS/2)*COLS+Math.floor(COLS/2);
  cutCells(s,[i-1,i+1,i-COLS,i+COLS]);s.levels.rake=1;
  simulation(s).step(.05,idle);assert.equal(s.cut[i],1);
});
test('gold clovers and milestone contracts award distinct extra coins once',()=>{
  const s=newState(44);s.levels.clover=1;s.levels.milestones=1;
  const i=all().find(i=>goldenClover(s.seed,i));assert.equal(cutCells(s,[i]).earnings,5);assert.equal(cutCells(s,[i]).earnings,0);
  const n=TOTAL_CELLS/4;const rest=all().filter(j=>j!==i).slice(0,n-2);cutCells(s,rest);
  const next=all().find(j=>!s.cut[j]&&!goldenClover(s.seed,j));assert.equal(cutCells(s,[next]).earnings,1+fieldConfig(0).bonus/2);
});
test('streak pays an extra 30 coins every 40 patches in uninterrupted mowing',()=>{
  const s=newState(1);s.levels.streak=1;const sim=simulation(s);
  sim.harvest(all().slice(0,39),sim.player,true);assert.equal(s.coins,39);
  sim.harvest([39],sim.player,true);assert.equal(s.coins,70);
  sim.harvest([40],sim.player,true);for(let i=0;i<41;i++)sim.step(.05,idle);assert.equal(sim.streakCount,0);
});
test('edge trimmer targets only perimeter and drone finds grass remotely',()=>{
  const s=newState(2);s.levels.edge=1;const sim=simulation(s);for(let i=0;i<50;i++)sim.step(.05,idle);
  assert.ok(s.cutCount>=10);assert.ok(all().filter(i=>s.cut[i]).every(i=>borderCells.includes(i)));
  s.levels.drone=1;for(let i=0;i<120;i++)sim.step(.05,idle);assert.ok(sim.drone);assert.ok(all().some(i=>s.cut[i]&&!borderCells.includes(i)));
});
test('camera follows player, clamps to field boundaries and correctly maps stationary pointer',()=>{
  const c=cameraFor({x:1380,y:840},1440,810);
  assert.ok(c.width<WORLD.width/2&&c.height<WORLD.height/2);
  assert.deepEqual(pointerToWorld({x:.5,y:.5},c),{x:1380,y:840});
  const next=cameraFor({x:1580,y:840},1440,810);
  assert.equal(pointerToWorld({x:.8,y:.5},next).x-pointerToWorld({x:.8,y:.5},c).x,200);
  const a=cameraFor({x:30,y:30},390,720);assert.equal(a.x,0);assert.equal(a.y,0);
  const b=cameraFor({x:WORLD.width-30,y:WORLD.height-30},390,720);
  assert.equal(b.x+b.width,WORLD.width);assert.equal(b.y+b.height,WORLD.height);
  assert.equal(pointerToWorld(null,c),null);
});
