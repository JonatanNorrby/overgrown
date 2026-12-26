// All balance values and progression content live here.
export const VERSION = '0.5.0';
export const WORLD = Object.freeze({ width: 2760, height: 1680, margin: 30, cell: 18 });
export const COLS = Math.floor((WORLD.width - WORLD.margin * 2) / WORLD.cell);
export const ROWS = Math.floor((WORLD.height - WORLD.margin * 2) / WORLD.cell);
export const TOTAL_CELLS = COLS * ROWS;
export const SAVE_KEY = 'overgrown.save.v1';
export const SAVE_SCHEMA = 3; // Skill tree; schemas 1 and 2 migrate in state.js.

// Purchases are a directed acyclic graph. Branch gates are exclusive for a run.
export const PATHS = [
  { id: 'operator', name: 'Field operator', icon: '✣', description: 'Active mowing, fire, and cutting tools.', lanes: [['brush','flame','embers'],['wings','sweep','rake']], capstone:'overdrive' },
  { id: 'automation', name: 'Robot engineer', icon: '⌘', description: 'Autonomous helpers, patrols, and support robots.', lanes: [['helper','routing','relay'],['edge','drone','salvage']], capstone:'hive' },
];
const node=(id,name,icon,description,baseCost,requires=[],branch=null,extra={})=>({id,name,icon,description,baseCost,requires,branch,max:1,growth:1,...extra});
export const UPGRADES = [
  node('workshop','Field kit','⚒','Unlock the skill tree. Cut thick grass 15% faster.',480),
  node('width','Wider deck','↔','+8 cutting diameter per level.',850,['workshop'],null,{max:2,growth:3.1}),
  node('speed','Better engine','»','+25 movement speed per level.',1000,['workshop'],null,{max:2,growth:3.1}),
  node('clover','Clover collector','❋','Golden clovers pay 3× normal value.',1900,['workshop']),
  node('milestones','Milestone contracts','⚑','Earn 25% of the clear bonus at each quarter of the field.',4500,['clover']),
  node('operator','Operator license','✣','+8 cutting diameter and +15 speed. Locks the Robot engineer path.',3600,['workshop'],'operator',{gate:true}),
  node('automation','Engineering license','⌘','Deploy one small autonomous mower. Locks the Field operator path.',3600,['workshop'],'automation',{gate:true}),
  node('brush','Brush cutter','✂','Your mower cuts thick grass 55% faster.',5500,['operator'],'operator'),
  node('flame','Flamethrower','♨','Q: a brief forward flame cone. 18-second cooldown; thick grass may survive.',12500,['brush'],'operator'),
  node('embers','Smoldering embers','✺','Flamethrower leaves embers that slowly finish scorched tufts.',26000,['flame'],'operator'),
  node('wings','Twin cutters','✣','Two small spinning side blades cut extra lanes.',7000,['operator'],'operator'),
  node('sweep','Power sweep','◎','Space: cut a circle around you. 24-second cooldown.',16000,['wings'],'operator'),
  node('rake','Detail rake','✴','Picks off one nearby isolated tuft every 0.65 seconds.',24000,['sweep'],'operator'),
  node('overdrive','Overdrive','⚡','Every 100 manually cut patches, get a wider deck for 3 seconds.',62000,['embers','rake'],'operator'),
  node('helper','Extra mower buddy','◉','Deploy another small robot. Up to two additional buddies.',5500,['automation'],'automation',{max:2,growth:3.2}),
  node('routing','Survey routes','▦','Robots split the field into separate patrol sectors.',13000,['helper'],'automation'),
  node('relay','Pulse transmitters','◎','Each mower buddy emits a small cutting pulse every 18 seconds.',26000,['routing'],'automation'),
  node('edge','Edge trimmer','▧','A compact robot steadily trims the outside border.',7500,['automation'],'automation'),
  node('drone','Cleanup drone','⌘','A slow-flying drone seeks isolated tufts and cuts small patches.',16500,['edge'],'automation'),
  node('salvage','Rescue protocol','✥','Drone prioritizes damaged grass; buddies seek isolated tufts in the last 10%.',26000,['drone'],'automation'),
  node('hive','Hive mind','❖','Deploy a fourth buddy and improve robot cutting power against dense grass.',65000,['relay','salvage',{id:'helper',level:2}],'automation'),
];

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

export function upgradeCost(definition, level) {
  return Math.round(definition.baseCost * definition.growth ** level);
}

export function specialization(levels) {
  return PATHS.find(path=>levels[path.id]>0)?.id??null;
}
export function unmetRequirements(definition,levels){
  return definition.requires.map(req=>typeof req==='string'?{id:req,level:1}:req).filter(req=>(levels[req.id]??0)<req.level);
}
export function upgradeUnlocked(definition, levels) {
  const path=specialization(levels);
  if(definition.branch&&path&&path!==definition.branch)return false;
  if(definition.branch&&!definition.gate&&path!==definition.branch)return false;
  return unmetRequirements(definition,levels).length===0;
}

export const ABILITIES=Object.freeze({
  flame:{range:112,angle:Math.PI/5,duration:1.0,cooldown:18,power:1.1},
  sweep:{radius:90,cooldown:24,contact:.22},
  wings:{radius:16,offset:8},rake:{range:105,interval:.65},
  pulse:{radius:42,cooldown:18,contact:.20},
  overdrive:{patches:100,duration:3,radius:14},
});
export function equipment(levels) {
  const operator=!!levels.operator,automation=!!levels.automation;
  const radius = 25 + (levels.width ?? 0)*4 + (operator?4:0);
  const speed = 245 + (levels.speed ?? 0)*25 + (operator?15:0);
  return {
    radius,speed,operator,automation,
    helpers:automation?1+(levels.helper??0)+(levels.hive?1:0):0,
    playerPower:1+(levels.workshop ? .15 : 0)+(operator&&levels.brush ? .55 : 0),
    wings:operator&&!!levels.wings,flame:operator&&!!levels.flame,embers:operator&&!!levels.embers,
    sweep:operator&&!!levels.sweep,rake:operator&&!!levels.rake,overdrive:operator&&!!levels.overdrive,
    clover:!!levels.clover,milestones:!!levels.milestones,
    routing:automation&&!!levels.routing,relay:automation&&!!levels.relay,edge:automation&&!!levels.edge,
    drone:automation&&!!levels.drone,salvage:automation&&!!levels.salvage,hive:automation&&!!levels.hive,
    helperSpeed:115,helperRadius:16,helperPower:levels.hive&&automation?1.35:.85,
    droneSpeed:210,droneRadius:22,
  };
}

export function completionBonus(stage) { return stage.bonus; }
