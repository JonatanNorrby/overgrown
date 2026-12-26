import { VERSION, UPGRADES, PATHS, TOTAL_CELLS, fieldConfig, upgradeCost, upgradeUnlocked, specialization, unmetRequirements, equipment, completionBonus } from './config.js?v=0.5.0';

const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat('en-US');
const defs=new Map(UPGRADES.map(u=>[u.id,u]));
const div=(className)=>{const el=document.createElement('div');el.className=className;return el;};

export class UI {
  constructor(state, onPurchase){
    this.state=state;this.upgradeElements=new Map();this.pathElements=new Map();
    this.onPurchase=onPurchase;this.pendingGate=null;
    $('version').textContent=VERSION;
    const tree=$('upgrades');
    const core=div('core-tree'),root=div('root-node');
    root.append(this.makeNode('workshop'));core.append(root);
    const shared=div('shared-branches');
    for(const lane of [['width'],['speed'],['clover','milestones']]){
      const col=div('skill-lane');
      for(const id of lane)col.append(this.makeNode(id));
      shared.append(col);
    }
    core.append(div('core-fork'),shared);tree.append(core);
    const gateIntro=div('gate-intro');
    gateIntro.innerHTML='<span></span><h3>Choose one gateway</h3><span></span>';
    tree.append(gateIntro);
    const branches=div('path-branches');
    for(const path of PATHS){
      const section=document.createElement('section');section.className='path-tree '+path.id;section.setAttribute('aria-label',path.name+' skill branch');
      const header=div('path-heading');
      const title=document.createElement('h3');title.textContent=path.name;
      const description=document.createElement('p');description.textContent=path.description;
      const status=document.createElement('span');status.className='branch-status';header.append(title,description,status);section.append(header);
      const gate=div('gateway-node');gate.append(this.makeNode(path.id));section.append(gate,div('path-fork'));
      const lanes=div('path-lanes');
      for(const lane of path.lanes){
        const col=div('skill-lane');
        for(const id of lane)col.append(this.makeNode(id));
        lanes.append(col);
      }
      section.append(lanes,div('path-join'));
      const capstone=div('capstone-node');capstone.append(this.makeNode(path.capstone));section.append(capstone);
      branches.append(section);this.pathElements.set(path.id,{section,status});
    }
    tree.append(branches);
    $('cancel-gate').addEventListener('click',()=>this.cancelGate(true));
    $('commit-gate').addEventListener('click',()=>{
      const id=this.pendingGate;
      this.cancelGate();
      if(id)this.onPurchase(id);
      // Restore focus to a usable control instead of leaving it on a hidden dialog.
      $('resume-game').focus({preventScroll:true});
    });
  }
  makeNode(id){
    const def=defs.get(id),card=document.createElement('article');
    card.className='skill-node'+(def.gate?' gateway':'');card.dataset.skill=id;
    card.innerHTML='<div class="skill-node-head"><span class="skill-icon" aria-hidden="true"></span><h4></h4></div><p></p><span class="skill-requirement"></span><button type="button" class="skill-buy"></button>';
    card.querySelector('.skill-icon').textContent=def.icon;
    card.querySelector('h4').textContent=def.name;
    card.querySelector('p').textContent=def.description;
    const button=card.querySelector('button');
    button.setAttribute('aria-label',(def.gate?'Choose ':'Unlock ')+def.name);
    button.addEventListener('click',()=>def.gate?this.askGate(def):this.onPurchase(def.id));
    this.upgradeElements.set(id,{card,button,level:card.querySelector('.skill-requirement')});
    return card;
  }
  askGate(def){
    if(!upgradeUnlocked(def,this.state.levels)||this.state.coins<upgradeCost(def,0)||specialization(this.state.levels))return;
    this.pendingGate=def.id;
    const path=PATHS.find(p=>p.id===def.id),other=PATHS.find(p=>p.id!==def.id);
    $('gate-confirm-title').textContent='Commit to '+path.name+'?';
    $('gate-confirm-text').textContent='Costs '+fmt.format(upgradeCost(def,0))+' coins. '+other.name+' will be unavailable until you reset this run.';
    $('gate-confirm').hidden=false;
    $('cancel-gate').focus({preventScroll:true});
  }
  cancelGate(restore=false){
    const id=this.pendingGate;this.pendingGate=null;$('gate-confirm').hidden=true;
    if(restore&&id)this.upgradeElements.get(id)?.button.focus({preventScroll:true});
  }
  refresh(){
    const state=this.state,stage=fieldConfig(state.fieldIndex);
    const gear=equipment(state.levels),path=specialization(state.levels);
    const pathName=PATHS.find(p=>p.id===path)?.name;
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
    const count=state.cutCount;
    const percentage=count===TOTAL_CELLS?100:Math.floor(count/TOTAL_CELLS*100);
    $('progress-value').textContent=percentage+'%';
    $('progress-fill').style.width=percentage+'%';
    $('progress-track').setAttribute('aria-valuenow',percentage);
    $('field-hint').classList.toggle('gone',count>0);
    $('hint-text').textContent=stage.challenge?'Hold over thick grass to clear it':'Move your mouse or use WASD to explore';
    const affordable=UPGRADES.filter(u=>upgradeUnlocked(u,state.levels) && state.levels[u.id]<u.max && state.coins>=upgradeCost(u,state.levels[u.id])).length;
    $('upgrade-count').hidden=affordable===0;
    $('upgrade-count').textContent=String(affordable);
    $('upgrade-toggle').setAttribute('aria-label',affordable?'Open skill tree ('+affordable+' affordable)':'Open skill tree');
    $('path-status').textContent=path?'Run path: '+pathName+' · Other gateway permanently locked for this run.':'Buy the Field kit to get started. Either gateway commits your current run to that playstyle.';
    $('path-status').dataset.path=path??'none';
    for(const p of PATHS){
      const {section,status}=this.pathElements.get(p.id);
      const bought=path===p.id,locked=!!path&&!bought;
      section.classList.toggle('selected-path',bought);
      section.classList.toggle('closed-path',locked);
      status.textContent=bought?'Selected for this run':locked?'Locked for this run':'Available gateway';
    }
    for(const def of UPGRADES){
      const {card,button,level}=this.upgradeElements.get(def.id),l=state.levels[def.id],cost=upgradeCost(def,l);
      const unlocked=upgradeUnlocked(def,state.levels),owned=l>=def.max,excluded=!!path&&!!def.branch&&path!==def.branch;
      const ready=unlocked&&!owned&&state.coins>=cost;
      card.classList.toggle('owned',owned);
      card.classList.toggle('ready',ready);
      card.classList.toggle('locked',!unlocked&&!owned);
      card.classList.toggle('excluded',excluded);
      button.textContent=owned?(def.gate?'Committed':def.max===1?'Unlocked':'Maxed'):(def.gate?'Choose · ':'')+'✦ '+fmt.format(cost);
      button.disabled=!ready;
      const missing=unmetRequirements(def,state.levels).map(r=>defs.get(r.id).name+(r.level>1?' '+r.level:''));
      level.textContent=excluded?'Other path chosen':!unlocked?(missing.length?'Requires '+missing.join(' + '):'Choose its gateway'):def.max>1?'Rank '+l+' / '+def.max:owned?'Active':def.gate?'Exclusive gateway':'Ready to unlock';
    }
    $('tool-name').textContent=pathName??'Uncommitted';
    $('tool-stats').textContent='Cut width '+Math.round(gear.radius*2)+' · '+gear.helpers+' '+(gear.helpers===1?'buddy':'buddies');
    $('tool-details').textContent=UPGRADES.filter(u=>state.levels[u.id]>0).length+' skills unlocked';
    $('sweep-button').hidden=!gear.sweep||state.bonusClaimed;
    $('flame-button').hidden=!gear.flame||state.bonusClaimed;
    $('completion').hidden=!state.bonusClaimed;
    if(state.bonusClaimed)$('completion-text').textContent=state.claimedBonus===null?'You cleared every patch!':'You cleared every patch and earned '+fmt.format(state.claimedBonus)+' bonus leaf coins.';
  }
  saveStatus(ok, saveloadError=false){
    $('save-status').textContent=ok?'● Progress saved':saveloadError?'● Save could not load':'● Save unavailable';
  }
}
