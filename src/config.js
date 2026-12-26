// All balance values and progression content live here.
export const VERSION = '0.4.0';
export const WORLD = Object.freeze({ width: 2760, height: 1680, margin: 30, cell: 18 });
export const COLS = Math.floor((WORLD.width - WORLD.margin * 2) / WORLD.cell);
export const ROWS = Math.floor((WORLD.height - WORLD.margin * 2) / WORLD.cell);
export const TOTAL_CELLS = COLS * ROWS;
export const SAVE_KEY = 'overgrown.save.v1';
export const SAVE_SCHEMA = 2; // Larger grid; v1 saves are migrated in state.js.

export const UPGRADE_GROUPS = [
  { id: 'mower', label: 'Mower' },
  { id: 'earnings', label: 'Earnings' },
  { id: 'crew', label: 'Crew' },
];

// Two conventional stat upgrades; everything else unlocks a new mechanic.
export const UPGRADES = [
  { id: 'width', group: 'mower', name: 'Wider deck', icon: '↔', description: '+16 cutting diameter per level.', baseCost: 140, growth: 2.8, max: 3 },
  { id: 'speed', group: 'mower', name: 'Better engine', icon: '»', description: '+65 movement speed per level.', baseCost: 220, growth: 2.8, max: 3 },
  { id: 'brush', group: 'mower', name: 'Brush cutter', icon: '✂', description: 'Slice through thick grass instantly.', baseCost: 900, growth: 1, max: 1 },
  { id: 'wings', group: 'mower', name: 'Twin cutters', icon: '✣', description: 'Two spinning side blades cut extra lanes as you move.', baseCost: 1700, growth: 1, max: 1 },
  { id: 'sweep', group: 'mower', name: 'Power sweep', icon: '◎', description: 'Press Space to clear a huge circle. Recharges in 12 seconds.', baseCost: 2500, growth: 1, max: 1 },
  { id: 'rake', group: 'mower', name: 'Detail rake', icon: '✴', description: 'Automatically removes nearby isolated tufts you missed.', baseCost: 3400, growth: 1, max: 1 },
  { id: 'clover', group: 'earnings', name: 'Clover collector', icon: '❋', description: 'Marked golden clovers pay 5× their normal value.', baseCost: 600, growth: 1, max: 1 },
  { id: 'streak', group: 'earnings', name: 'Mowing streak', icon: '⚡', description: 'Get a 30-patch bonus for every 40 patches cut without a 2-second break.', baseCost: 1200, growth: 1, max: 1 },
  { id: 'milestones', group: 'earnings', name: 'Milestone contracts', icon: '⚑', description: 'Earn extra pay at 25%, 50%, 75% and 100% field coverage.', baseCost: 2200, growth: 1, max: 1 },
  { id: 'helper', group: 'crew', name: 'Mower buddy', icon: '◉', description: 'Hire a mower that finds and cuts grass automatically.', baseCost: 1100, growth: 3.5, max: 3 },
  { id: 'edge', group: 'crew', name: 'Edge trimmer', icon: '▧', description: 'Automatically clears the outside border, one patch at a time.', baseCost: 1800, growth: 1, max: 1 },
  { id: 'drone', group: 'crew', name: 'Cleanup drone', icon: '⌘', description: 'Flies across the field seeking missed tufts and trimming patches.', baseCost: 4700, growth: 1, max: 1 },
];

// Exact v0.3 purchase prices for refunds during save migration.
export const LEGACY_UPGRADES = {
  width: [140,2.1,10], speed: [220,2.15,10], blades: [320,2.1,10],
  value: [550,2.55,12], bonus: [410,2.1,12], luck: [480,2.25,10],
  helper: [1100,3,6], helperSpeed: [850,2.35,10], helperWidth: [920,2.4,10],
};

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
  const baseBonus = (stage.bonus + bonusCycle * 400) * 5;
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
      bonus: (600 + bonusCycle * 400) * 10,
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
  const radius = 25 + (levels.width ?? 0) * 8;
  const speed = 245 + (levels.speed ?? 0) * 65;
  return {
    radius, speed, helpers: levels.helper ?? 0,
    brush: !!levels.brush, wings: !!levels.wings, sweep: !!levels.sweep,
    rake: !!levels.rake, clover: !!levels.clover, streak: !!levels.streak,
    milestones: !!levels.milestones, edge: !!levels.edge, drone: !!levels.drone,
    helperSpeed: 175 + speed * .14, helperRadius: Math.max(22, radius * .55),
  };
}

export function completionBonus(stage) { return stage.bonus; }
