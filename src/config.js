// All balance values and progression content live here.
export const VERSION = '0.2.0';
export const WORLD = Object.freeze({ width: 960, height: 600, margin: 30, cell: 18 });
export const COLS = Math.floor((WORLD.width - WORLD.margin * 2) / WORLD.cell);
export const ROWS = Math.floor((WORLD.height - WORLD.margin * 2) / WORLD.cell);
export const TOTAL_CELLS = COLS * ROWS;
export const SAVE_KEY = 'overgrown.save.v1';
export const SAVE_SCHEMA = 1; // New optional save properties remain compatible with v1.

export const UPGRADE_GROUPS = [
  { id: 'mower', label: 'Mower' },
  { id: 'earnings', label: 'Earnings' },
  { id: 'crew', label: 'Crew' },
];

export const UPGRADES = [
  { id: 'width', group: 'mower', name: 'Wider deck', icon: '↔', description: '+9 cut width per level.', baseCost: 140, growth: 2.1, max: 10 },
  { id: 'speed', group: 'mower', name: 'Better engine', icon: '»', description: '+38 movement speed per level.', baseCost: 220, growth: 2.15, max: 10 },
  { id: 'blades', group: 'mower', name: 'Sharp blades', icon: '✂', description: 'Cut thick grass 35% faster per level.', baseCost: 320, growth: 2.1, max: 10 },
  { id: 'value', group: 'earnings', name: 'Fresh clippings', icon: '✦', description: '+1× coin yield per level.', baseCost: 550, growth: 2.55, max: 12 },
  { id: 'bonus', group: 'earnings', name: 'Better contracts', icon: '✧', description: '+25% field completion bonus per level.', baseCost: 410, growth: 2.1, max: 12 },
  { id: 'luck', group: 'earnings', name: 'Lucky clover', icon: '❋', description: '+3.5% chance for triple coins per patch.', baseCost: 480, growth: 2.25, max: 10 },
  { id: 'helper', group: 'crew', name: 'Mower buddy', icon: '◉', description: 'Add an automatic mower to the crew.', baseCost: 1100, growth: 3.0, max: 6 },
  { id: 'helperSpeed', group: 'crew', name: 'Buddy motors', icon: '»', description: '+30% base buddy speed per level.', baseCost: 850, growth: 2.35, max: 10, requires: 'helper' },
  { id: 'helperWidth', group: 'crew', name: 'Buddy decks', icon: '↔', description: '+8 buddy cut width per level.', baseCost: 920, growth: 2.4, max: 10, requires: 'helper' },
];

export const FIELDS = [
  { name: 'The backyard', description: "A little overgrown. Nothing you can't handle.", bonus: 120, value: 1, palette: ['#446c35','#557d39','#6b9148','#a6c76d'] },
  { name: 'Clover meadow', description: 'A sunlit meadow full of stubborn little clovers.', bonus: 220, value: 2, palette: ['#3b713f','#56874a','#74a354','#a6cb7e'] },
  { name: 'Wildflower orchard', description: 'Tall grass has reclaimed this old orchard.', bonus: 380, value: 3, palette: ['#526d34','#718d42','#91aa58','#c1cc7d'] },
  { name: 'The old pasture', description: 'One sprawling patch of wild green.', bonus: 600, value: 4, palette: ['#3c6552','#4d8264','#79a57a','#b0cf91'] },
];

export const CHALLENGE_FIELDS = [
  { name: 'The thicket', palette: ['#314a2e','#496439','#728c45','#a3b96b'] },
  { name: 'Bramble meadow', palette: ['#364a36','#526644','#7f9655','#b4c37b'] },
  { name: 'The forgotten garden', palette: ['#3a5034','#5b713c','#8a9b50','#c1c978'] },
];

export function fieldConfig(index) {
  const challenge = (index + 1) % 5 === 0;
  // A fifth field is inserted between each four regular fields.
  // Keep the original value curve based on absolute field number.
  const regularIndex = index - Math.floor(index / 5);
  const stage = FIELDS[regularIndex % FIELDS.length];
  const cycle = Math.floor(regularIndex / FIELDS.length);
  const bonusCycle = Math.floor(index / FIELDS.length);
  const baseBonus = stage.bonus + bonusCycle * 400;
  if (challenge) {
    const challengeIndex = Math.floor(index / 5);
    const special = CHALLENGE_FIELDS[challengeIndex % CHALLENGE_FIELDS.length];
    const repeat = Math.floor(challengeIndex / CHALLENGE_FIELDS.length);
    return {
      ...special,
      name: special.name + (repeat ? ' · ' + (repeat + 1) : ''),
      description: 'Dense, stubborn grass needs extra cutting time. Bigger rewards await.',
      challenge: true, denseThreshold: .54, denseTime: .46,
      value: Math.ceil((index + 1) * 1.4),
      bonus: (600 + bonusCycle * 400) * 2,
    };
  }
  return {
    ...stage,
    name: cycle ? stage.name + ' · ' + (cycle + 1) : stage.name,
    value: index + 1, bonus: baseBonus, challenge: false,
    denseThreshold: index === 0 ? 2 : .80,
    denseTime: .20,
  };
}

export function upgradeCost(definition, level) {
  return Math.round(definition.baseCost * definition.growth ** level);
}

export function upgradeUnlocked(definition, levels) {
  return !definition.requires || (levels[definition.requires] ?? 0) > 0;
}

export function equipment(levels) {
  const radius = 25 + (levels.width ?? 0) * 4.5;
  const speed = 245 + (levels.speed ?? 0) * 38;
  const buddyBaseSpeed = 125 + speed * .14;
  return {
    radius, speed,
    multiplier: 1 + (levels.value ?? 0),
    helpers: levels.helper ?? 0,
    bladePower: 1 + (levels.blades ?? 0) * .35,
    bonusMultiplier: 1 + (levels.bonus ?? 0) * .25,
    luckyChance: (levels.luck ?? 0) * .035,
    helperSpeed: buddyBaseSpeed * (1 + (levels.helperSpeed ?? 0) * .30),
    helperRadius: Math.max(20, radius * .66) + (levels.helperWidth ?? 0) * 4,
  };
}

export function completionBonus(stage, levels) {
  return Math.round(stage.bonus * equipment(levels).bonusMultiplier);
}
