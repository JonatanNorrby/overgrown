import { LEGACY_UPGRADES,V2_UPGRADES,V3_UPGRADES,SAVE_SCHEMA,atDepot,WORLD,COLS,ROWS,TOTAL_CELLS,fieldConfig } from './config.js?v=0.7.0';
import { garage,validateGarage } from './parts.js?v=0.7.0';
import { densePatch, goldenClover } from './field.js?v=0.7.0';

export function newSeed() { return Math.floor(Math.random() * 0x7fffffff); }
const spawn=()=>({x:WORLD.width/2,y:WORLD.height/2});
export function newState(seed = newSeed()) {
  return { schema: SAVE_SCHEMA, coins: 0, loose:Array(TOTAL_CELLS).fill(0), looseCount:0, cargo:[], pending:0, fieldIndex: 0, seed, cut: Array(TOTAL_CELLS).fill(0), work: Array(TOTAL_CELLS).fill(0), cutCount:0, player:spawn(), garage:garage(), stats: { grass: 0, fields: 0 }, settings: { effects: true }, bonusClaimed: false, claimedBonus: null };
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
  if (!raw || typeof raw !== 'object' || ![1,2,3,4,SAVE_SCHEMA].includes(raw.schema)) throw new Error('Unsupported or invalid save version.');
  if (!Array.isArray(raw.cut) || raw.cut.some(v=>v!==0 && v!==1)) throw new Error('Invalid saved field.');
  const state = newState(integer(raw.seed, 1, 0x7fffffff));
  state.coins = integer(raw.coins);
  state.fieldIndex = integer(raw.fieldIndex,0,100000);
  if(raw.schema>=4){
    state.garage=validateGarage(raw.garage);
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
  state.cutCount=state.cut.reduce((sum,v)=>sum+v,0);
  // Previously mown cells were already paid in older versions.
  if(raw.schema===SAVE_SCHEMA){
    if(!Array.isArray(raw.loose)||raw.loose.length!==TOTAL_CELLS||
      raw.loose.some((v,i)=>v!==0&&(v!==1||!state.cut[i]))||
      !Array.isArray(raw.cargo)||raw.cargo.length>TOTAL_CELLS||
      new Set(raw.cargo).size!==raw.cargo.length||
      raw.cargo.some(i=>!Number.isInteger(i)||!state.cut[i]||raw.loose[i]))throw Error('Invalid clippings.')
    state.loose=[...raw.loose];state.looseCount=state.loose.reduce((a,b)=>a+b,0)
    state.cargo=[...raw.cargo]
    const stage=fieldConfig(state.fieldIndex)
    for(const i of state.cargo)state.pending+=price(state,stage,i)
  }
  state.stats = { grass: integer(raw.stats?.grass), fields: integer(raw.stats?.fields) };
  state.settings.effects = raw.settings?.effects !== false;
  state.bonusClaimed = raw.bonusClaimed === true && !state.pending && !state.looseCount && state.cutCount===TOTAL_CELLS;
  state.claimedBonus = state.bonusClaimed && Number.isSafeInteger(raw.claimedBonus) && raw.claimedBonus >= 0 ? raw.claimedBonus : null;
  return state;
}

export function cutCells(state, indices) {
  let count=0
  for (const i of indices) {
    if (!Number.isInteger(i) || i < 0 || i >= TOTAL_CELLS || state.cut[i]) continue
    state.cut[i]=1;state.work[i]=0;state.loose[i]=1;count++
  }
  state.cutCount+=count;state.stats.grass+=count;state.looseCount+=count
  return {count}
}

function price(s,stage,i){
  return stage.value*(densePatch(stage,s.seed,i)?2:1)*(goldenClover(s.seed,i)?3:1)
}
export function collect(s,i,limit,stage=fieldConfig(s.fieldIndex)){
  if(!s.loose[i]||s.cargo.length>=limit)return false
  s.loose[i]=0;s.looseCount--;s.cargo.push(i);s.pending+=price(s,stage,i)
  return true
}
export function unload(s){
  if(!atDepot(s.player)||!s.cargo.length)return 0
  const amount=s.pending
  s.coins+=amount;s.cargo=[];s.pending=0
  return amount
}

export function claimField(state) {
  if (state.looseCount || state.cargo.length || state.bonusClaimed || state.cutCount!==TOTAL_CELLS) return false;
  state.bonusClaimed = true;
  state.claimedBonus = fieldConfig(state.fieldIndex).bonus;
  state.coins += state.claimedBonus;
  state.stats.fields++;
  return true;
}

export function advanceField(state, seed = newSeed()) {
  if (!state.bonusClaimed) return false;
  state.fieldIndex++;
  state.seed = seed;
  state.cut = Array(TOTAL_CELLS).fill(0);
  state.work = Array(TOTAL_CELLS).fill(0);
  state.cutCount=0;state.player=spawn();
  state.bonusClaimed = false;
  state.claimedBonus = null;
  return true;
}
