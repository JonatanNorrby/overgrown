// All balance values and progression content live here.
export const VERSION = '0.15.0';
export const WORLD = Object.freeze({ width: 2760, height: 1680, margin: 30, cell: 18 });
export const COLS = Math.floor((WORLD.width - WORLD.margin * 2) / WORLD.cell);
export const ROWS = Math.floor((WORLD.height - WORLD.margin * 2) / WORLD.cell);
export const TOTAL_CELLS = COLS * ROWS;
export const SAVE_KEY = 'overgrown.save.v1';
export const SAVE_SCHEMA = 6;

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

export const lawnStyle={palette:['#446c35','#557d39','#6b9148','#a6c76d']}
export const tiers=[
 {name:'Lawn',value:1,denseThreshold:2,seconds:0},
 {name:'Reeds',value:4,denseThreshold:.72,seconds:.42},
 {name:'Brambles',value:12,denseThreshold:.61,seconds:1.55}
]
export function terrain(i){
 const dx=Math.abs(i%COLS+.5-COLS/2),dy=Math.abs(Math.floor(i/COLS)+.5-ROWS/2)
 if(dx>50||dy>30)return tiers[2]
 if(dx>25||dy>15)return tiers[1]
 return tiers[0]
}
// Reconstruct v0.7 clipping prices only during import.
export function legacyStage(index){
 const level=index+1,challenge=level%5===0
 return {value:challenge?Math.ceil(level*1.4):level,denseThreshold:challenge ? .54 : index ? .8 : 2}
}

export const DEPOT = {x:WORLD.width/2,y:WORLD.height/2,rx:54,ry:45}
export const atDepot=p=>Math.abs(p.x-DEPOT.x)<=DEPOT.rx && Math.abs(p.y-DEPOT.y)<=DEPOT.ry
