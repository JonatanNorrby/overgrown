import { UPGRADES, SAVE_SCHEMA, TOTAL_CELLS, fieldConfig, upgradeCost, upgradeUnlocked, equipment, completionBonus } from './config.js?v=0.2.0';
import { densePatch, cellRandom } from './field.js?v=0.2.0';

export function newSeed() { return Math.floor(Math.random() * 0x7fffffff); }
export function newState(seed = newSeed()) {
  return { schema: SAVE_SCHEMA, coins: 0, fieldIndex: 0, seed, cut: Array(TOTAL_CELLS).fill(0), work: Array(TOTAL_CELLS).fill(0), levels: Object.fromEntries(UPGRADES.map(u=>[u.id,0])), stats: { grass: 0, fields: 0 }, settings: { effects: true }, bonusClaimed: false, claimedBonus: null };
}

const integer = (n, fallback=0, max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 ? Math.min(n,max) : fallback;

export function hydrateState(raw) {
  if (!raw || typeof raw !== 'object' || raw.schema !== SAVE_SCHEMA) throw new Error('Unsupported or invalid save version.');
  if (!Array.isArray(raw.cut) || raw.cut.length !== TOTAL_CELLS || raw.cut.some(v=>v!==0 && v!==1)) throw new Error('Invalid saved field.');
  const state = newState(integer(raw.seed, 1, 0x7fffffff));
  state.coins = integer(raw.coins);
  state.fieldIndex = integer(raw.fieldIndex,0,100000);
  state.cut = [...raw.cut];
  // v0.1 saves have no partial-work grid or bonus record; defaults migrate them.
  if (Array.isArray(raw.work) && raw.work.length === TOTAL_CELLS) {
    state.work = raw.work.map((v,i)=>!state.cut[i] && Number.isFinite(v) && v >= 0 && v < 1 ? v : 0);
  }
  state.levels = Object.fromEntries(UPGRADES.map(u=>[u.id,integer(raw.levels?.[u.id],0,u.max)]));
  state.stats = { grass: integer(raw.stats?.grass), fields: integer(raw.stats?.fields) };
  state.settings.effects = raw.settings?.effects !== false;
  state.bonusClaimed = raw.bonusClaimed === true && state.cut.every(Boolean);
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
  for (const i of indices) {
    if (!Number.isInteger(i) || i < 0 || i >= TOTAL_CELLS || state.cut[i]) continue;
    state.cut[i] = 1; state.work[i]=0; count++;
    const value=field.value * gear.multiplier * (densePatch(field,state.seed,i) ? 2 : 1);
    // Deterministic per-patch bonus: reloading never rerolls the same grass.
    if(cellRandom(state.seed,i,14)<gear.luckyChance){earnings+=value*3;lucky++;}
    else earnings+=value;
  }
  state.coins += earnings; state.stats.grass += count;
  return { count, earnings, lucky };
}

export function claimField(state) {
  if (state.bonusClaimed || !state.cut.every(Boolean)) return false;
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
  state.bonusClaimed = false;
  state.claimedBonus = null;
  return true;
}
