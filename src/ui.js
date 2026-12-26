import { VERSION, UPGRADES, UPGRADE_GROUPS, TOTAL_CELLS, fieldConfig, upgradeCost, upgradeUnlocked, equipment, completionBonus } from './config.js?v=0.3.0';

const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat('en-US');
export class UI {
  constructor(state, onPurchase){
    this.state=state;this.upgradeElements=new Map();this.category='mower';
    $('version').textContent=VERSION;
    this.tabs=new Map();
    for(const group of UPGRADE_GROUPS){
      const tab=document.createElement('button');
      tab.type='button';tab.className='upgrade-tab';tab.textContent=group.label;
      tab.addEventListener('click',()=>{this.category=group.id;this.refresh();});
      $('upgrade-tabs').append(tab);this.tabs.set(group.id,tab);
    }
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
      this.upgradeElements.set(def.id,{card,button,level:card.querySelector('.level')});
    }
  }
  refresh(){
    const state=this.state,stage=fieldConfig(state.fieldIndex);
    const gear=equipment(state.levels);
    $('coins').textContent=fmt.format(state.coins);
    $('menu-coins').textContent=fmt.format(state.coins);
    $('lifetime').textContent=fmt.format(state.stats.grass);
    $('fields').textContent=fmt.format(state.stats.fields);
    $('field-number').textContent='FIELD '+String(state.fieldIndex+1).padStart(2,'0')+(stage.challenge?' · CHALLENGE':'');
    $('field-number').classList.toggle('challenge',stage.challenge);
    $('field-name').textContent=stage.name;
    $('field-description').textContent=stage.description;
    $('game-panel').classList.toggle('challenge-field',stage.challenge);
    $('dense-legend').hidden=state.fieldIndex===0;
    $('bonus').textContent='+'+fmt.format(state.bonusClaimed && state.claimedBonus!==null ? state.claimedBonus : completionBonus(stage,state.levels));
    const count=state.cut.reduce((sum,v)=>sum+v,0);
    const percentage=count===TOTAL_CELLS?100:Math.floor(count/TOTAL_CELLS*100);
    $('progress-value').textContent=percentage+'%';
    $('progress-fill').style.width=percentage+'%';
    $('progress-track').setAttribute('aria-valuenow',percentage);
    $('field-hint').classList.toggle('gone',count>0);
    $('hint-text').textContent=stage.challenge?'Hold over thick grass to clear it':'Move over the grass to mow';
    const affordable=UPGRADES.filter(u=>upgradeUnlocked(u,state.levels) && state.levels[u.id]<u.max && state.coins>=upgradeCost(u,state.levels[u.id])).length;
    $('upgrade-count').hidden=affordable===0;
    $('upgrade-count').textContent=String(affordable);
    $('upgrade-toggle').setAttribute('aria-label',affordable?'Open upgrades ('+affordable+' affordable)':'Open upgrades');
    for(const group of UPGRADE_GROUPS){
      const tab=this.tabs.get(group.id);
      const hasAffordable=UPGRADES.some(u=>u.group===group.id && upgradeUnlocked(u,state.levels) && state.levels[u.id]<u.max && state.coins>=upgradeCost(u,state.levels[u.id]));
      tab.classList.toggle('active',this.category===group.id);
      tab.classList.toggle('affordable',hasAffordable);
      tab.setAttribute('aria-pressed',String(this.category===group.id));
    }
    for(const def of UPGRADES){
      const {card,button,level}=this.upgradeElements.get(def.id),l=state.levels[def.id],cost=upgradeCost(def,l);
      const unlocked=upgradeUnlocked(def,state.levels);
      card.hidden=def.group!==this.category;
      button.textContent=l>=def.max?'Maxed':'✦ '+fmt.format(cost);
      button.disabled=!unlocked||l>=def.max||state.coins<cost;
      level.textContent=unlocked?'LVL '+l+' / '+def.max:'Requires a buddy';
    }
    const score=state.levels.width+state.levels.speed;
    $('tool-name').textContent=score>=12?'Industrial mower':score>=7?'Ride-on mower':score>=3?'Power mower':'Hand mower';
    $('tool-stats').textContent='Cut width '+Math.round(gear.radius*2)+' · '+gear.multiplier+'× coins · '+gear.helpers+' '+(gear.helpers===1?'buddy':'buddies');
    $('tool-details').textContent='Blade power '+Math.round(gear.bladePower*100)+'% · Clear bonus '+Math.round(gear.bonusMultiplier*100)+'% · Lucky '+(gear.luckyChance*100).toFixed(1)+'%';
    $('completion').hidden=!state.bonusClaimed;
    if(state.bonusClaimed)$('completion-text').textContent=state.claimedBonus===null?'You cleared every patch!':'You cleared every patch and earned '+fmt.format(state.claimedBonus)+' bonus leaf coins.';
  }
  saveStatus(ok, saveloadError=false){
    $('save-status').textContent=ok?'● Progress saved':saveloadError?'● Save could not load':'● Save unavailable';
  }
}
