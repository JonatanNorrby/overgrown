// All balance values and progression content live here.
export const VERSION = '0.1.0';
export const WORLD = Object.freeze({ width: 960, height: 600, margin: 30, cell: 18 });
export const COLS = Math.floor((WORLD.width - WORLD.margin * 2) / WORLD.cell);
export const ROWS = Math.floor((WORLD.height - WORLD.margin * 2) / WORLD.cell);
export const TOTAL_CELLS = COLS * ROWS;
export const SAVE_KEY = 'overgrown.save.v1';
export const SAVE_SCHEMA = 1;

export const UPGRADES = [
  { id: 'width', name: 'Wider deck', icon: '↔', description: 'Mow a larger area in a single pass.', baseCost: 45, growth: 1.8, max: 10 },
  { id: 'speed', name: 'Better engine', icon: '»', description: 'Move faster across the field.', baseCost: 70, growth: 1.85, max: 10 },
  { id: 'value', name: 'Fresh clippings', icon: '✦', description: 'Earn more leaf coins per patch.', baseCost: 100, growth: 2.15, max: 12 },
  { id: 'helper', name: 'Mower buddy', icon: '◉', description: 'An automatic mower clears grass for you.', baseCost: 220, growth: 2.7, max: 6 },
];

export const FIELDS = [
  { name: 'The backyard', description: "A little overgrown. Nothing you can't handle.", bonus: 120, value: 1, palette: ['#446c35','#557d39','#6b9148','#a6c76d'] },
  { name: 'Clover meadow', description: 'A sunlit meadow full of stubborn little clovers.', bonus: 220, value: 2, palette: ['#3b713f','#56874a','#74a354','#a6cb7e'] },
  { name: 'Wildflower orchard', description: 'Tall grass has reclaimed this old orchard.', bonus: 380, value: 3, palette: ['#526d34','#718d42','#91aa58','#c1cc7d'] },
  { name: 'The old pasture', description: 'One sprawling patch of wild green.', bonus: 600, value: 4, palette: ['#3c6552','#4d8264','#79a57a','#b0cf91'] },
];

export function fieldConfig(index) {
  const stage = FIELDS[index % FIELDS.length];
  const cycle = Math.floor(index / FIELDS.length);
  return { ...stage, name: cycle ? stage.name + ' · ' + (cycle + 1) : stage.name, value: stage.value + cycle * 4, bonus: stage.bonus + cycle * 400 };
}

export function upgradeCost(definition, level) {
  return Math.round(definition.baseCost * definition.growth ** level);
}

export function equipment(levels) {
  return {
    radius: 25 + levels.width * 4.5,
    speed: 245 + levels.speed * 38,
    multiplier: 1 + levels.value,
    helpers: levels.helper,
  };
}
