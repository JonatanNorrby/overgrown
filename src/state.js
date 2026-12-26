import { UPGRADES, LEGACY_UPGRADES, V2_UPGRADES, PATHS, SAVE_SCHEMA, ABILITIES, WORLD, COLS, ROWS, TOTAL_CELLS, fieldConfig, upgradeCost, upgradeUnlocked, equipment, completionBonus } from './config.js?v=0.5.0';
import { densePatch, goldenClover } from './field.js?v=0.5.0';

export function newSeed() { return Math.floor(Math.random() * 0x7fffffff); }
const spawn=()=>({x:WORLD.width/2,y:WORLD.height/2});
export function newState(seed = newSeed()) {
  return { schema: SAVE_SCHEMA, coins: 0, fieldIndex: 0, seed, cut: Array(TOTAL_CELLS).fill(0), work: Array(TOTAL_CELLS).fill(0), cutCount:0, player:spawn(), timers:{flame:0,sweep:0}, levels: Object.fromEntries(UPGRADES.map(u=>[u.id,0])), stats: { grass: 0, fields: 0 }, settings: { effects: true }, bonusClaimed: false, claimedBonus: null };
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
// New tree starts uncommitted. Refund every old purchase so no path is chosen
// for the player, and no existing coins or field progress are lost.
function refundLegacy(raw,state){
  const catalog=raw.schema===1?LEGACY_UPGRADES:V2_UPGRADES;
  for(const [id,[base,growth,max]] of Object.entries(catalog)){
    const old=integer(raw.levels?.[id],0,max);
    for(let i=0;i<old;i++)state.coins+=Math.round(base*growth**i);
  }
}
function validateTree(levels){
  if(PATHS.filter(p=>levels[p.id]>0).length>1)throw new Error('Save has conflicting run specializations.');
  for(const def of UPGRADES)if(levels[def.id]>0&&!upgradeUnlocked(def,levels))throw new Error('Save contains a skill without its prerequisites: '+def.name);
}
export function hydrateState(raw) {
  if (!raw || typeof raw !== 'object' || ![1,2,SAVE_SCHEMA].includes(raw.schema)) throw new Error('Unsupported or invalid save version.');
  if (!Array.isArray(raw.cut) || raw.cut.some(v=>v!==0 && v!==1)) throw new Error('Invalid saved field.');
  const state = newState(integer(raw.seed, 1, 0x7fffffff));
  state.coins = integer(raw.coins);
  state.fieldIndex = integer(raw.fieldIndex,0,100000);
  if(raw.schema===SAVE_SCHEMA){
    state.levels=Object.fromEntries(UPGRADES.map(u=>[u.id,integer(raw.levels?.[u.id],0,u.max)]));
    validateTree(state.levels);
    for(const id of ['flame','sweep'])if(Number.isFinite(raw.timers?.[id]))state.timers[id]=Math.max(0,Math.min(ABILITIES[id].cooldown,raw.timers[id]));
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
  state.stats = { grass: integer(raw.stats?.grass), fields: integer(raw.stats?.fields) };
  state.settings.effects = raw.settings?.effects !== false;
  state.bonusClaimed = raw.bonusClaimed === true && state.cutCount===TOTAL_CELLS;
  state.claimedBonus = state.bonusClaimed && Number.isSafeInteger(raw.claimedBonus) && raw.claimedBonus >= 0 ? raw.claimedBonus : null;
  return state;
}

export function purchase(state, id) {
  const def = UPGRADES.find(u=>u.id===id);
  if (!def || !upgradeUnlocked(def,state.levels)) return false;
  const level = state.levels[id];
  const cost = upgradeCost(def,level);
  if (level >= def.max || state.coins < cost) return false;
  state.coins -= cost; state.levels[id]++;
  return true;
}

export function cutCells(state, indices) {
  const field = fieldConfig(state.fieldIndex);
  const gear=equipment(state.levels);
  let count = 0, earnings=0, lucky=0;
  const before=state.cutCount;
  for (const i of indices) {
    if (!Number.isInteger(i) || i < 0 || i >= TOTAL_CELLS || state.cut[i]) continue;
    state.cut[i] = 1; state.work[i]=0; count++;
    const value=field.value * (densePatch(field,state.seed,i) ? 2 : 1);
    if(gear.clover&&goldenClover(state.seed,i)){earnings+=value*3;lucky++;}
    else earnings+=value;
  }
  state.cutCount+=count;
  // Award only when actually crossing a threshold; saves need no extra flags.
  if(gear.milestones)earnings+=(Math.floor(state.cutCount*4/TOTAL_CELLS)-Math.floor(before*4/TOTAL_CELLS))*Math.round(field.bonus/4);
  state.coins += earnings; state.stats.grass += count;
  return { count, earnings, lucky };
}

export function claimField(state) {
  if (state.bonusClaimed || state.cutCount!==TOTAL_CELLS) return false;
  state.bonusClaimed = true;
  state.claimedBonus = completionBonus(fieldConfig(state.fieldIndex),state.levels);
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
