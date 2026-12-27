import { SAVE_KEY } from './config.js?v=0.12.1';
import { hydrateState, newState } from './state.js?v=0.12.1';

export function load(storage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    return { state: raw ? hydrateState(JSON.parse(raw)) : newState(), error: null };
  } catch (error) {
    return { state: newState(), error: error.message };
  }
}

export function persist(storage, state) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}

export function parseSave(text) { return hydrateState(JSON.parse(text)); }
export function exportSave(state) { return JSON.stringify(state, null, 2); }
