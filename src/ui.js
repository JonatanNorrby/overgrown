import {VERSION,TOTAL_CELLS,fieldConfig} from './config.js?v=0.7.0'
const $=id=>document.getElementById(id),fmt=new Intl.NumberFormat('en-US')
export class UI{
 constructor(state){this.state=state;$('version').textContent=VERSION}
 refresh(){
    const state=this.state,stage=fieldConfig(state.fieldIndex);
    $('coins').textContent=fmt.format(state.coins);
    $('menu-coins').textContent='✦ '+fmt.format(state.coins);
    $('field-number').textContent='FIELD '+String(state.fieldIndex+1).padStart(2,'0')+(stage.challenge?' · CHALLENGE':'');
    $('field-number').classList.toggle('challenge',stage.challenge);
    $('field-name').textContent=stage.name;
    $('field-description').textContent=stage.description;
    $('game-panel').classList.toggle('challenge-field',stage.challenge);
    $('dense-legend').hidden=state.fieldIndex===0;
    $('bonus').textContent='+'+fmt.format(state.bonusClaimed && state.claimedBonus!==null ? state.claimedBonus : stage.bonus);
    const count=state.cutCount;
    const percentage=count===TOTAL_CELLS?100:Math.floor(count/TOTAL_CELLS*100);
    $('progress-value').textContent=percentage+'%';
    $('progress-fill').style.width=percentage+'%';
    $('progress-track').setAttribute('aria-valuenow',percentage);
    $('field-hint').classList.toggle('gone',count>0);
    $('hint-text').textContent=stage.challenge?'Hold over thick grass to clear it':'Mow with WASD or drag. Loop back to collect.';
    $('flame-button').hidden=state.bonusClaimed||!state.garage.fleet[0].tiles.some(t=>t.id==='fire')
    $('completion').hidden=!state.bonusClaimed;
    if(state.bonusClaimed)$('completion-text').textContent=state.claimedBonus===null?'You cleared every patch!':'You cleared every patch and earned '+fmt.format(state.claimedBonus)+' bonus leaf coins.';
  }
  saveStatus(ok, saveloadError=false){
    $('save-status').textContent=ok?'● Progress saved':saveloadError?'● Save could not load':'● Save unavailable';
  }
}
