// All balance values and progression content live here.
export const VERSION = '0.7.0';
export const WORLD = Object.freeze({ width: 2760, height: 1680, margin: 30, cell: 18 });
export const COLS = Math.floor((WORLD.width - WORLD.margin * 2) / WORLD.cell);
export const ROWS = Math.floor((WORLD.height - WORLD.margin * 2) / WORLD.cell);
export const TOTAL_CELLS = COLS * ROWS;
export const SAVE_KEY = 'overgrown.save.v1';
export const SAVE_SCHEMA = 5;

export const V3_UPGRADES = {"workshop":[480,1,1],"width":[850,3.1,2],"speed":[1000,3.1,2],"clover":[1900,1,1],"milestones":[4500,1,1],"operator":[3600,1,1],"automation":[3600,1,1],"brush":[5500,1,1],"flame":[12500,1,1],"embers":[26000,1,1],"wings":[7000,1,1],"sweep":[16000,1,1],"rake":[24000,1,1],"overdrive":[62000,1,1],"helper":[5500,3.2,2],"routing":[13000,1,1],"relay":[26000,1,1],"edge":[7500,1,1],"drone":[16500,1,1],"salvage":[26000,1,1],"hive":[65000,1,1]};
export const V2_UPGRADES = {
  width:[140,2.8,3], speed:[220,2.8,3], brush:[900,1,1], wings:[1700,1,1],
  sweep:[2500,1,1], rake:[3400,1,1], clover:[600,1,1], streak:[1200,1,1],
  milestones:[2200,1,1], helper:[1100,3.5,3], edge:[1800,1,1], drone:[4700,1,1],
};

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

export const DEPOT = {x:WORLD.width/2,y:85,rx:110,ry:55}
export const atDepot=p=>Math.abs(p.x-DEPOT.x)<=DEPOT.rx && Math.abs(p.y-DEPOT.y)<=DEPOT.ry
