import {frames} from './parts.js?v=0.15.0'
import {Workshop} from './workshop.js?v=0.15.0'
import { load, persist, exportSave, parseSave } from './save.js?v=0.15.0';
import { newState } from './state.js?v=0.15.0';
import { Renderer } from './render.js?v=0.15.0';
import { Simulation } from './simulation.js?v=0.15.0';
import { FieldControls } from './input.js?v=0.15.0';
import { UI } from './ui.js?v=0.15.0';
import { mountViewport } from './viewport.js?v=0.15.0';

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
},ids=>{renderer.grow(ids);changed()},indices=>{renderer.wear(indices);changed();},()=>{dirty=true;},(ids,paid)=>{renderer.harvest(ids,paid);changed()});
const field=new FieldControls(canvas,sim,rebuild=>{
  if(rebuild)renderer.rebuild()
  changed();ui.refresh();save()
})
function updateCargo(){
  field.refresh()
  const watch=$('watch'),fleet=state.garage.fleet
  const labels=fleet.map((m,i)=>'R'+String(i+1).padStart(2,'0')+' · '+frames[m.type][0])
  if(watch.dataset.fleet!==labels.join('|')){
    watch.replaceChildren(...labels.map((text,i)=>new Option(text,i)))
    watch.dataset.fleet=labels.join('|')
  }
  watch.value=field.index
  const a=sim.actors[field.index],load=a.b.m.load
  const n=load?load.length:state.cargo.length,counts=load?[0,0,0]:state.cargoCounts
  let value=load?0:state.pending
  if(load)for(const [kind,amount] of load){counts[kind]++;value+=amount}
  $('bonus').textContent=sim.rate.toFixed(1)+' tiles/s'
  $('harvest').classList.toggle('full',n>=a.limit)
  $('bin').textContent='Bin '+n+'/'+a.limit
  $('pending').textContent='✦ '+value.toLocaleString()
  counts.forEach((amount,i)=>{
    const segment=$('bin-track').children[i],label=$('bin-mix').children[i]
    segment.style.width=(100*amount/Math.max(a.limit,n))+'%'
    label.hidden=!amount
    label.textContent=['Lawn','Reeds','Brambles'][i]+' '+amount
  })
  const ships=state.garage.air.ships
  $('dispatch').hidden=!ships.length
  $('dispatch').textContent='In flight '+ships.reduce((n,d)=>n+d.count,0)+' · ✦ '+ships.reduce((n,d)=>n+d.value,0)
  $('guide').textContent=a.job+(a.b.weed?' · GPS '+a.b.weed.name:'')+(a.b.tiles.length?' · '+Math.round(a.b.power*100)+'% power · '+Math.round(a.b.heat)+'% heat':'')
  $('field-description').textContent=sim.actors.length+(sim.actors.length===1?' robot · ':' robots · ')+state.looseCount+' loose · '+state.sold.toLocaleString()+' sold'
}
mountViewport($('game-stage'),$('game-panel'),canvas,()=>{field.down=null})
function changed(){dirty=true;uiDirty=true;}
function save(force=false) {
  if(saveBlocked&&!force){ui.saveStatus(false,true);return false;}
  const ok=persist(storage,state);
  if(ok){dirty=false;saveBlocked=false;}
  ui.saveStatus(ok);return ok;
}
function replaceState(next){
  state=next;renderer.state=state;sim.state=state;ui.state=state;
  renderer.rebuild();sim.reset();field.reset();
  syncSettings();
  changed();ui.refresh();return save(true);
}
function focusGame(){field.clear();canvas.focus({preventScroll:true})}
function toggleUpgrades(){
  if(settings.open)return;
  if(upgradeMenu.open){upgradeMenu.close();return;}
  field.clear();ui.refresh();shop.index=field.index;upgradeMenu.showModal();shop.open();
  $('upgrade-toggle').setAttribute('aria-expanded','true');
}
$('upgrade-toggle').addEventListener('click',toggleUpgrades);
$('upgrade-close').addEventListener('click',()=>upgradeMenu.close());
$('resume-game').addEventListener('click',()=>upgradeMenu.close());
upgradeMenu.addEventListener('close',()=>{

  field.index=Math.min(shop.index,sim.actors.length-1);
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
$('settings-toggle').addEventListener('click',()=>{field.clear();settings.showModal();});
settings.addEventListener('close',()=>{hideReset();focusGame();});
const fullscreen=$('fullscreen-toggle');
fullscreen.hidden=!document.fullscreenEnabled||typeof document.documentElement.requestFullscreen!=='function';
function refreshFullscreen(){
  const active=!!document.fullscreenElement;
  fullscreen.textContent=active?'↙':'⛶';
  fullscreen.setAttribute('aria-label',active?'Exit fullscreen':'Enter fullscreen');
  fullscreen.title=active?'Exit fullscreen':'Enter fullscreen';
  field.clear();
}
fullscreen.addEventListener('click',async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    focusGame();
  }catch{refreshFullscreen();}
});
document.addEventListener('fullscreenchange',refreshFullscreen);
function syncSettings(){
  $('effects-toggle').checked=state.settings.effects;
}
syncSettings();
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
  const saved=replaceState(newState());hideReset();$('settings-status').textContent=!saved?'Progress reset in memory; local save unavailable.':'Progress reset. Your new lawn is ready.';
  $('reset-save').focus();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){field.clear();if(dirty)save();}});
window.addEventListener('pagehide',()=>{if(dirty)save();});
setInterval(()=>{if(dirty)save();},3000);
ui.refresh();if(loaded.error)ui.saveStatus(false,true);else save();
let previous=performance.now(),uiClock=0;
function frame(now){
  const dt=Math.min(.05,(now-previous)/1000);previous=now;
  if(upgradeMenu.open&&!settings.open&&!document.hidden)sim.grow(dt)
  else if(!modalOpen()&&!document.hidden)sim.step(dt)
  renderer.frame(sim,dt,field.camera(),field)
  uiClock+=dt;
  if(uiClock>.09){if(uiDirty)ui.refresh();updateCargo();uiDirty=false;uiClock=0;}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
