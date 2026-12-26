import {DEPOT,atDepot,TOTAL_CELLS} from './config.js?v=0.7.0'
import {Workshop} from './workshop.js?v=0.7.0'
import { load, persist, exportSave, parseSave } from './save.js?v=0.7.0';
import { advanceField, newState } from './state.js?v=0.7.0';
import { Renderer } from './render.js?v=0.7.0';
import { Simulation } from './simulation.js?v=0.7.0';
import { Input } from './input.js?v=0.7.0';
import { UI } from './ui.js?v=0.7.0';
import { mountViewport, cameraFor, pointerToWorld } from './viewport.js?v=0.7.0';

const $=id=>document.getElementById(id);
const canvas=$('field'), settings=$('settings'), upgradeMenu=$('upgrade-menu');
const modalOpen=()=>settings.open||upgradeMenu.open;
let storage;
try { storage=window.localStorage; } catch { storage={getItem(){throw Error('Storage disabled')},setItem(){throw Error('Storage disabled')}}; }
const loaded=load(storage);
let state=loaded.state;
let dirty=!loaded.error, uiDirty=true;
let saveBlocked=!!loaded.error;
const renderer=new Renderer(canvas,state,$('minimap'));
const ui=new UI(state);
const shop=new Workshop(()=>state,()=>{sim.fit();changed();ui.refresh();save()},next=>{replaceState(next);upgradeMenu.close()})
const sim=new Simulation(state,(indices,result,actor)=>{
  renderer.cut(indices,result,actor);changed();
},()=>{changed();ui.refresh();save();input.clear();},indices=>{renderer.wear(indices);changed();},()=>{dirty=true;},(ids,paid)=>{renderer.harvest(ids,paid);changed()});
const input=new Input(canvas,()=>!modalOpen()&&!sim.finished);
function returnTrip(){
  if(modalOpen()||sim.finished||atDepot(sim.player))return
  input.clear();sim.sweeping=false;sim.returning=!sim.returning;canvas.focus({preventScroll:true})
}
$('return').onclick=returnTrip
$('sweep').onclick=()=>{
  input.clear();sim.returning=false;sim.sweeping=!sim.sweeping;canvas.focus({preventScroll:true})
}
window.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()==='e'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)returnTrip()
})
function updateCargo(camera){
  const n=state.cargo.length,full=n>=sim.limit,home=atDepot(sim.player)
  $('harvest').hidden=sim.finished
  $('harvest').classList.toggle('north',camera.y<145&&Math.abs(sim.player.x-DEPOT.x)<310)
  $('harvest').classList.toggle('full',full)
  $('bin').textContent=(full?'FULL ':'Bin ')+n+'/'+sim.limit
  $('pending').textContent='✦ '+state.pending.toLocaleString()+' to sell'
  $('bin-fill').style.width=Math.min(100,n/sim.limit*100)+'%'
  $('return').disabled=home
  $('return').textContent=home?'At depot · Auto-unload':sim.returning?'Cancel return · E':'↑ Return to depot · E'
  const done=state.cutCount===TOTAL_CELLS
  $('sweep').hidden=!done||!state.looseCount||full
  $('sweep').textContent=(sim.sweeping?'Stop sweep':'Sweep remaining')+' · '+state.looseCount
  $('field-description').textContent=done&&!state.looseCount?'Deliver the last load to finish':state.looseCount.toLocaleString()+' loose · Drive over orange piles to collect'
}
mountViewport($('game-stage'),$('game-panel'),canvas,()=>input.clear());
function changed(){dirty=true;uiDirty=true;}
function save(force=false) {
  if(saveBlocked&&!force){ui.saveStatus(false,true);return false;}
  const ok=persist(storage,state);
  if(ok){dirty=false;saveBlocked=false;}
  ui.saveStatus(ok);return ok;
}
function replaceState(next){
  state=next;renderer.state=state;sim.state=state;ui.state=state;
  renderer.rebuild();sim.reset();input.clear();
  $('effects-toggle').checked=state.settings.effects;
  changed();ui.refresh();return save(true);
}
$('next-field').addEventListener('click',()=>{
  if(advanceField(state)){renderer.rebuild();sim.reset();input.clear();changed();ui.refresh();save();canvas.focus({preventScroll:true});}
});
function focusGame(){
  input.clear();
  (sim.finished?$('next-field'):canvas).focus({preventScroll:true});
}
function toggleUpgrades(){
  if(settings.open)return;
  if(upgradeMenu.open){upgradeMenu.close();return;}
  input.clear();ui.refresh();upgradeMenu.showModal();shop.open();
  $('upgrade-toggle').setAttribute('aria-expanded','true');
}
$('upgrade-toggle').addEventListener('click',toggleUpgrades);
$('upgrade-close').addEventListener('click',()=>upgradeMenu.close());
$('resume-game').addEventListener('click',()=>upgradeMenu.close());
upgradeMenu.addEventListener('close',()=>{

  $('upgrade-toggle').setAttribute('aria-expanded','false');
  if(!settings.open)focusGame();
});
upgradeMenu.addEventListener('click',e=>{
  if(e.target!==upgradeMenu)return;
  const r=upgradeMenu.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)upgradeMenu.close();
});
window.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()!=='u'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select,[contenteditable="true"]'))return;
  if(!settings.open){e.preventDefault();toggleUpgrades();}
});
$('settings-toggle').addEventListener('click',()=>{input.clear();settings.showModal();});
settings.addEventListener('close',()=>{hideReset();focusGame();});
const fullscreen=$('fullscreen-toggle');
fullscreen.hidden=!document.fullscreenEnabled||typeof document.documentElement.requestFullscreen!=='function';
function refreshFullscreen(){
  const active=!!document.fullscreenElement;
  fullscreen.textContent=active?'↙':'⛶';
  fullscreen.setAttribute('aria-label',active?'Exit fullscreen':'Enter fullscreen');
  fullscreen.title=active?'Exit fullscreen':'Enter fullscreen';
  input.clear();
}
fullscreen.addEventListener('click',async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    focusGame();
  }catch{refreshFullscreen();}
});
document.addEventListener('fullscreenchange',refreshFullscreen);
$('effects-toggle').checked=state.settings.effects;
$('effects-toggle').addEventListener('change',e=>{state.settings.effects=e.target.checked;if(!e.target.checked){renderer.particles=[];renderer.labels=[];}changed();save();});
$('save-now').addEventListener('click',()=>{
  if(saveBlocked&&!confirm('Replace the unreadable local save with your current game?'))return;
  $('settings-status').textContent=save(true)?'Progress saved.':'Local storage is unavailable. Try exporting your save.';
});
$('export-save').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([exportSave(state)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='overgrown-save.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('settings-status').textContent='Save export created.';
});
$('import-save').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file)return;
  try {
    const next=parseSave(await file.text());
    if(confirm('Replace your current progress with this save?')){replaceState(next);$('settings-status').textContent='Save imported.';}
  } catch(error){$('settings-status').textContent='Could not import: '+error.message;}
  e.target.value='';
});
function hideReset(){
  $('reset-confirm').hidden=true;$('reset-save').hidden=false;
}
$('reset-save').addEventListener('click',()=>{
  $('reset-save').hidden=true;$('reset-confirm').hidden=false;$('cancel-reset').focus();
});
$('cancel-reset').addEventListener('click',()=>{hideReset();$('reset-save').focus();});
$('confirm-reset').addEventListener('click',()=>{
  const saved=replaceState(newState());hideReset();$('settings-status').textContent=!saved?'Progress reset in memory; local save unavailable.':'Progress reset. Field 1 is ready.';
  $('reset-save').focus();
});
for(const id of ['flame']){
  $(id+'-button').addEventListener('click',()=>{if(!modalOpen()&&!sim.finished){input[id]=true;canvas.focus({preventScroll:true});}});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){input.clear();if(dirty)save();}});
window.addEventListener('pagehide',()=>{if(dirty)save();});
setInterval(()=>{if(dirty)save();},3000);
ui.refresh();if(loaded.error)ui.saveStatus(false,true);else save();
let previous=performance.now(),uiClock=0;
function frame(now){
  const dt=Math.min(.05,(now-previous)/1000);previous=now;
  const before=cameraFor(sim.player,canvas.width,canvas.height);
  if(!modalOpen()&&!document.hidden)sim.step(dt,{direction:()=>input.direction(),pointer:pointerToWorld(input.pointer,before),...input.consumeAbilities()});
  const camera=cameraFor(sim.player,canvas.width,canvas.height);
  renderer.frame(sim,dt,camera);
  const b=sim.player.b
  const label=b.tiles.length?'Power '+Math.round(b.power*100||0)+'% · Heat '+Math.round(b.heat)+'%'+(b.hot?' · Cooling':'')+(b.nets.some(n=>n.jets)?' · Fuel '+Math.round(b.nets.reduce((v,n)=>v+n.fuel,0)):''):''
  const info=$('overdrive-indicator');info.hidden=!label||sim.finished
  if(info.textContent!==label)info.textContent=label
  $('flame-button').textContent=sim.player.burst>0?'Firing':'♨ Flame · Q'
  uiClock+=dt;
  if(uiClock>.09){if(uiDirty)ui.refresh();updateCargo(camera);uiDirty=false;uiClock=0;}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
