import { LEGACY_UPGRADES,V2_UPGRADES,V3_UPGRADES,SAVE_SCHEMA,atDepot,WORLD,COLS,ROWS,TOTAL_CELLS,terrain,tiers,legacyStage } from './config.js?v=0.15.0';
import {newAirFleet,newCourier,deliver,dronePrice} from './couriers.js?v=0.15.0'
import {validateSites} from './irrigation.js?v=0.15.0'
import { garage,validateGarage,graph } from './parts.js?v=0.15.0';
import { densePatch, goldenClover } from './field.js?v=0.15.0';

export function newSeed() { return Math.floor(Math.random() * 0x7fffffff); }
import {starter,bounds,growable} from './lawn.js?v=0.15.0'
const spawn=()=>({x:WORLD.width/2,y:WORLD.height/2+140});
export function newState(seed = newSeed()) {
  const box=bounds(starter())
  return { land:starter(),sites:[],growth:0,sold:0,schema: SAVE_SCHEMA, coins: 0, loose:Array(TOTAL_CELLS).fill(0), looseCount:0, cargo:[], cargoCounts:[0,0,0], pending:0, seed, cut: Array.from({length:TOTAL_CELLS},(_,i)=>+!growable(box,i)), work: Array(TOTAL_CELLS).fill(0), cutCount:0, player:spawn(), garage:garage(), stats: { grass: 0, fields: 0 }, settings: { effects: true } };
}

const integer = (n, fallback=0, max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 ? Math.min(n,max) : fallback;
function migrateLegacy(raw,state){
  const oldCols=50,oldRows=30;
  if(raw.cut.length!==oldCols*oldRows)throw new Error('Invalid saved field.');
  // Preserve the original cleared area around the new map's center.
  const dx=Math.floor((COLS-oldCols)/2),dy=Math.floor((ROWS-oldRows)/2);
  for(let i=0;i<raw.cut.length;i++){
    const j=(Math.floor(i/oldCols)+dy)*COLS+i%oldCols+dx;
    state.cut[j]=raw.cut[i];
    const work=raw.work?.[i];
    if(!state.cut[j]&&Number.isFinite(work)&&work>=0&&work<1)state.work[j]=work;
  }
  if(raw.bonusClaimed===true&&raw.cut.every(Boolean)){state.cut.fill(1);state.work.fill(0);}
}
// Workshop migration. Refund every old purchase so no path is chosen
// for the player, and no existing coins or field progress are lost.
function refundLegacy(raw,state){
  const catalog=raw.schema===1?LEGACY_UPGRADES:raw.schema===2?V2_UPGRADES:V3_UPGRADES;
  for(const [id,[base,growth,max]] of Object.entries(catalog)){
    const old=integer(raw.levels?.[id],0,max);
    for(let i=0;i<old;i++)state.coins+=Math.round(base*growth**i);
  }
}
export function hydrateState(raw) {
  if (!raw || typeof raw !== 'object' || ![1,2,3,4,5,SAVE_SCHEMA].includes(raw.schema)) throw new Error('Unsupported or invalid save version.');
  if (!Array.isArray(raw.cut) || raw.cut.some(v=>v!==0 && v!==1)) throw new Error('Invalid saved field.');
  const state = newState(integer(raw.seed, 1, 0x7fffffff));
  state.coins = integer(raw.coins);

  if(raw.schema>=4){
    // Retired extensions are refunded once. Free arms preserve connected branches.
    const g=structuredClone(raw.garage)
    let retired=g.stock?.extension??0
    if(!Number.isSafeInteger(retired)||retired<0)throw Error('Invalid inventory')
    if(g.stock)delete g.stock.extension
    for(const m of [...g.fleet,...g.plans])for(const t of m.tiles){
      if(t.id==='extension'){
        if(g.fleet.includes(m))retired++
        t.id='arm'
      }
    }
    // Convert deployed bays into standalone couriers. Replace structural
    // bays with arms only where removing the mount breaks connectivity.
    if(!g.air){
      g.air=newAirFleet()
      const drones=g.fleet.filter(m=>m.type==='drone')
      if(drones.length!==g.fleet[0].tiles.filter(t=>t.id==='bay').length)throw Error('Invalid bays.')
      for(const d of drones){
        g.air.ships.push(newCourier())
        for(const t of d.tiles)g.stock[t.id]=(g.stock[t.id]||0)+1
      }
      g.fleet=g.fleet.filter(m=>m.type!=='drone')
      for(const m of g.fleet.slice(1))m.load=[]
      for(const plan of g.plans)if(plan.type==='drone')plan.type='robot'
      for(const m of [...g.fleet,...g.plans]){
        for(const bay of m.tiles.filter(t=>t.id==='bay')){
          const rest=m.tiles.filter(t=>t!==bay)
          if(graph({tiles:rest}).left.size)bay.id='arm'
          else m.tiles=rest
        }
      }
      state.coins+=integer(g.stock.bay)*dronePrice
      delete g.stock.bay
    }
    const retiredParts={planter:320,water:850,seed:1250}
    for(const [id,value] of Object.entries(retiredParts)){
      state.coins+=integer(g.stock[id])*value
      delete g.stock[id]
    }
    for(const m of [...g.fleet,...g.plans]){
      if(m===g.fleet[0]&&m.mode==='Follow')m.mode='Nearest'
      for(const t of m.tiles.filter(t=>Object.hasOwn(retiredParts,t.id))){
        if(g.fleet.includes(m))state.coins+=retiredParts[t.id]
        const rest=m.tiles.filter(v=>v!==t)
        if(graph({tiles:rest}).left.size)t.id='arm'
        else m.tiles=rest
      }
    }
    state.garage=validateGarage(g)
    state.coins+=retired*2200
  }else refundLegacy(raw,state);
  if(raw.schema===1){migrateLegacy(raw,state);}
  else{
    if(raw.cut.length!==TOTAL_CELLS)throw new Error('Invalid saved field.');
    state.cut=[...raw.cut];
    if(Array.isArray(raw.work)&&raw.work.length===TOTAL_CELLS)
      state.work=raw.work.map((v,i)=>!state.cut[i]&&Number.isFinite(v)&&v>=0&&v<1?v:0);
    if(Number.isFinite(raw.player?.x)&&Number.isFinite(raw.player?.y)){
      state.player={x:Math.max(WORLD.margin,Math.min(WORLD.width-WORLD.margin,raw.player.x)),y:Math.max(WORLD.margin,Math.min(WORLD.height-WORLD.margin,raw.player.y))};
    }
  }
  if(raw.schema===SAVE_SCHEMA){
    if(!Array.isArray(raw.land)||raw.land.length!==4||raw.land.some(v=>!Number.isInteger(v)||v<0||v>2))throw Error('Invalid lawn.')
    state.land=[...raw.land]
    state.growth=Number.isFinite(raw.growth)&&raw.growth>=0&&raw.growth<1?raw.growth:0
    state.sold=integer(raw.sold)
    if(!Array.isArray(raw.loose)||raw.loose.length!==TOTAL_CELLS||
      raw.loose.some((v,i)=>integer(v)!==v||v&&!state.cut[i])||
      !Array.isArray(raw.cargo)||raw.cargo.some(v=>!integer(v)))throw Error('Invalid harvest.')
    state.cargo=[...raw.cargo];state.loose=[...raw.loose]
  }
  // Previously mown cells were already paid in older versions.
  if(raw.schema===5){
    if(!Array.isArray(raw.loose)||raw.loose.length!==TOTAL_CELLS||
      raw.loose.some((v,i)=>v!==0&&(v!==1||!state.cut[i]))||
      !Array.isArray(raw.cargo)||raw.cargo.length>TOTAL_CELLS||
      new Set(raw.cargo).size!==raw.cargo.length||
      raw.cargo.some(i=>!Number.isInteger(i)||!state.cut[i]||raw.loose[i]))throw Error('Invalid clippings.')
    const stage=legacyStage(integer(raw.fieldIndex,0,100000))
    state.cargo=raw.cargo.map(i=>price(state,stage,i))
    state.loose=raw.loose.map((v,i)=>v?price(state,stage,i):0)
  }
  const box=bounds(state.land)
  for(let i=0;i<TOTAL_CELLS;i++){
    if(!growable(box,i)){
      if(state.loose[i])state.cargo.push(state.loose[i])
      state.cut[i]=1;state.work[i]=0;state.loose[i]=0
    }else{
      state.cutCount+=state.cut[i]
      if(state.loose[i])state.looseCount++
    }
  }
  // Older saves recorded sale amounts only. Recover the old base prices
  // and their dense/clover multiples without changing the amount owed.
  const counts=raw.cargoCounts
  if(raw.schema===SAVE_SCHEMA&&Array.isArray(counts)&&counts.length===tiers.length&&
     counts.every(n=>Number.isSafeInteger(n)&&n>=0)&&counts.reduce((a,b)=>a+b,0)===state.cargo.length){
    state.cargoCounts=[...counts]
  }else{
    for(const v of state.cargo){
      const tier=raw.schema!==SAVE_SCHEMA?0:[5,10,15,30].includes(v)?2:[2,4,6,12].includes(v)?1:0
      state.cargoCounts[tier]++
    }
  }
  state.pending=state.cargo.reduce((a,b)=>a+b,0)
  if(raw.schema<SAVE_SCHEMA)state.player=spawn()
  state.player.x=Math.min(box.right,Math.max(box.left,state.player.x))
  state.player.y=Math.min(box.bottom,Math.max(box.top,state.player.y))
  state.stats = { grass: integer(raw.stats?.grass), fields: integer(raw.stats?.fields) };
  state.sites=validateSites(state.land,raw.sites??[]);
  state.settings.effects = raw.settings?.effects !== false;
  return state;
}

export function cutCells(state, indices) {
  let count=0
  for (const i of indices) {
    if (!Number.isInteger(i) || i < 0 || i >= TOTAL_CELLS || state.cut[i]) continue
    state.cut[i]=1;state.work[i]=0;state.loose[i]=price(state,terrain(i),i);count++
  }
  state.cutCount+=count;state.stats.grass+=count;state.looseCount+=count
  return {count}
}

function price(s,stage,i){
  return stage.value*(densePatch(stage,s.seed,i)?2:1)*(goldenClover(s.seed,i)?3:1)
}
export function collect(s,i,limit,load=null){
  if(!s.loose[i]||(load||s.cargo).length>=limit)return false
  const tier=tiers.indexOf(terrain(i)),value=s.loose[i]
  if(load)load.push([tier,value])
  else{s.cargoCounts[tier]++;s.cargo.push(value);s.pending+=value}
  s.loose[i]=0;s.looseCount--
  return true
}
export function unload(s){
  if(!atDepot(s.player)||!s.cargo.length)return 0
  const amount=s.pending
  deliver(s,s.cargo.length,amount);s.cargo=[];s.cargoCounts.fill(0);s.pending=0
  return amount
}

export const prestigeStars=s=>s.stats.fields+Math.floor(s.sold/2500)
