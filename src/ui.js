import {bounds} from './lawn.js?v=0.11.4'
import {VERSION} from './config.js?v=0.11.4'
const $=id=>document.getElementById(id),fmt=new Intl.NumberFormat('en-US')
export class UI{
 constructor(state){this.state=state;$('version').textContent=VERSION}
 refresh(){
    const state=this.state,box=bounds(state.land);
    $('coins').textContent=fmt.format(state.coins);
    $('menu-coins').textContent='✦ '+fmt.format(state.coins);
    $('field-number').textContent=box.cols+' × '+box.rows+' LAWN'
    $('field-name').textContent=fmt.format(box.total-state.cutCount)+' ready'
    $('dense-legend').hidden=!state.land.some(Boolean)
    const percentage=Math.floor((box.total-state.cutCount)/box.total*100)
    $('progress-value').textContent=percentage+'%';
    $('progress-fill').style.width=percentage+'%';
    $('progress-track').setAttribute('aria-valuenow',percentage);
    $('field-hint').classList.toggle('gone',state.stats.grass>0)
    $('hint-text').textContent=state.settings.mouseSteering?'Steer with your mouse, WASD or arrows.':'Use WASD, arrows or touch. Drive to a fence to expand.'
    $('flame-button').hidden=!state.garage.fleet[0].tiles.some(t=>t.id==='fire')
  }
  saveStatus(ok, saveloadError=false){
    $('save-status').textContent=ok?'● Progress saved':saveloadError?'● Save could not load':'● Save unavailable';
  }
}
