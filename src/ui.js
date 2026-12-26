import { VERSION, UPGRADES, TOTAL_CELLS, fieldConfig, upgradeCost, equipment } from './config.js';

const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat('en-US');
export class UI {
  constructor(state, onPurchase){
    this.state=state;this.upgradeElements=new Map();
    $('version').textContent=VERSION;
    for(const def of UPGRADES){
      const card=document.createElement('article');
      card.className='upgrade';
      card.innerHTML='<div class="upgrade-icon" aria-hidden="true"></div><div><h3></h3><p></p></div><div class="upgrade-meta"><span class="level"></span><button class="buy"></button></div>';
      card.querySelector('.upgrade-icon').textContent=def.icon;
      card.querySelector('h3').textContent=def.name;
      card.querySelector('p').textContent=def.description;
      const button=card.querySelector('button');
      button.addEventListener('click',()=>onPurchase(def.id));
      card.querySelector('button').setAttribute('aria-label','Upgrade '+def.name);
      $('upgrades').append(card);
      this.upgradeElements.set(def.id,{button,level:card.querySelector('.level')});
    }
  }
  refresh(){
    const state=this.state,stage=fieldConfig(state.fieldIndex);
    $('coins').textContent=fmt.format(state.coins);
    $('lifetime').textContent=fmt.format(state.stats.grass);
    $('fields').textContent=fmt.format(state.stats.fields);
    $('field-number').textContent='FIELD '+String(state.fieldIndex+1).padStart(2,'0');
    $('field-name').textContent=stage.name;
    $('field-description').textContent=stage.description;
    $('bonus').textContent='+'+fmt.format(stage.bonus);
    const count=state.cut.reduce((sum,v)=>sum+v,0);
    const percentage=count===TOTAL_CELLS?100:Math.floor(count/TOTAL_CELLS*100);
    $('progress-value').textContent=percentage+'%';
    $('progress-fill').style.width=percentage+'%';
    $('progress-track').setAttribute('aria-valuenow',percentage);
    $('field-hint').classList.toggle('gone',count>0);
    for(const def of UPGRADES){
      const {button,level}=this.upgradeElements.get(def.id),l=state.levels[def.id],cost=upgradeCost(def,l);
      button.textContent=l>=def.max?'Maxed':'✦ '+fmt.format(cost);
      button.disabled=l>=def.max||state.coins<cost;
      level.textContent='LVL '+l+' / '+def.max;
    }
    const gear=equipment(state.levels), score=state.levels.width+state.levels.speed;
    $('tool-name').textContent=score>=12?'Industrial mower':score>=7?'Ride-on mower':score>=3?'Power mower':'Hand mower';
    // Explicit wording avoids edge-case pluralization.
    $('tool-stats').textContent='Cut width '+Math.round(gear.radius*2)+' · '+gear.multiplier+'× coins · '+gear.helpers+' '+(gear.helpers===1?'buddy':'buddies');
    $('completion').hidden=!state.bonusClaimed;
    if(state.bonusClaimed)$('completion-text').textContent='You cleared every patch and earned '+fmt.format(stage.bonus)+' bonus leaf coins.';
  }
  saveStatus(ok, saveloadError=false){
    $('save-status').textContent=ok?'● Progress saved':saveloadError?'● Save could not load':'● Save unavailable';
  }
}
