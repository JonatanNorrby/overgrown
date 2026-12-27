import {edgeOffers,expand} from './lawn.js?v=0.13.0'
import {atDepot,DEPOT,tiers,terrain,COLS,WORLD} from './config.js?v=0.13.0'
import {Workshop} from './workshop.js?v=0.13.0'
import { load, persist, exportSave, parseSave } from './save.js?v=0.13.0';
import { newState } from './state.js?v=0.13.0';
import { Renderer } from './render.js?v=0.13.0';
import { Simulation } from './simulation.js?v=0.13.0';
import { Input } from './input.js?v=0.13.0';
import { UI } from './ui.js?v=0.13.0';
import { mountViewport, cameraFor, pointerToWorld } from './viewport.js?v=0.13.0';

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
const input=new Input(canvas,()=>!modalOpen(),()=>edgeOffers(state).length>0,()=>state.settings.mouseSteering);
let landKey=''
function updateOffers(){
  const offers=edgeOffers(state)
  const key=offers.map(o=>[o.i,o.cost,state.coins>=o.cost].join('/')).join(',')
  if(landKey===key)return
  landKey=key;$('land').replaceChildren()
  if(offers.length){
    const help=document.createElement('span')
    help.textContent=state.settings.mouseSteering?'Click or drag on the lawn to steer away':'Use WASD, arrows or a touch drag to steer away'
    $('land').append(help)
  }
  for(const o of offers){
    const button=document.createElement('button')
    button.disabled=state.coins<o.cost
    button.textContent='Expand '+o.name+' · '+tiers[state.land[o.i]+1].name+' · +'+o.area+' tiles · ✦ '+o.cost
    button.onclick=()=>{
      if(!expand(state,o.i))return
      input.clear();sim.resize();renderer.rebuild();changed();ui.refresh();save();updateOffers();canvas.focus({preventScroll:true})
    }
    $('land').append(button)
  }
}
function updateCargo(){
  updateOffers()
  $('bonus').textContent=sim.rate>1.34?'+'+sim.rate.toFixed(1)+'/s':'1 / 0.75 s'
  const n=state.cargo.length,full=n>=sim.limit,home=atDepot(sim.player)
  $('harvest').classList.toggle('full',full)
  $('bin').textContent=(full?'FULL ':'Bin ')+n+'/'+sim.limit
  $('pending').textContent='✦ '+state.pending.toLocaleString()+' to sell'
  const scale=Math.max(n,sim.limit)
  state.cargoCounts.forEach((amount,i)=>{
    const segment=$('bin-track').children[i],label=$('bin-mix').children[i]
    segment.style.width=(100*amount/scale)+'%'
    label.hidden=!amount
    const text=tiers[i].name+' '+amount
    if(label.textContent!==text)label.textContent=text
  })
  const ships=state.garage.air.ships,dispatch=$('dispatch')
  dispatch.hidden=!ships.length&&!sim.helpers.length
  if(!dispatch.hidden){
    const stored=sim.helpers.reduce((n,a)=>n+a.b.m.load.length,0)
    const flying=ships.reduce((n,d)=>n+d.count,0)
    dispatch.textContent=[sim.helpers.length?'Helpers '+stored:'',ships.length?'In flight '+flying+' · ✦ '+ships.reduce((n,d)=>n+d.value,0):''].filter(Boolean).join(' · ')
  }
  const p=sim.player,angle=Math.atan2(DEPOT.y-p.y,DEPOT.x-p.x)
  const arrow='→↘↓↙←↖↑↗'[(Math.round(angle*4/Math.PI)+8)%8]
  const cell=Math.min(sim.box.b-1,Math.floor((p.y-WORLD.margin)/WORLD.cell))*COLS+Math.min(sim.box.r-1,Math.floor((p.x-WORLD.margin)/WORLD.cell))
  const zone=terrain(cell)
  $('guide').textContent=home?'At hut · Loads sold here':ships.some(d=>d.target===0)?'Courier en route':full&&ships.length?'Bin full · Awaiting pickup':full?arrow+' Bin full · Drive to hut':arrow+' Hut · '+state.looseCount+' loose · '+zone.name
  $('field-description').textContent='Drive to a fence to buy land · '+state.sold.toLocaleString()+' sold'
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
  syncSettings();
  changed();ui.refresh();return save(true);
}
function focusGame(){input.clear();canvas.focus({preventScroll:true})}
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
function syncSettings(){
  $('effects-toggle').checked=state.settings.effects;
  $('mouse-steering').checked=state.settings.mouseSteering;
  canvas.style.cursor=state.settings.mouseSteering?'crosshair':'default';
  landKey=null;
}
syncSettings();
$('mouse-steering').addEventListener('change',e=>{
  input.clear();
  state.settings.mouseSteering=e.target.checked;
  syncSettings();changed();save();
});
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
for(const id of ['flame']){
  $(id+'-button').addEventListener('click',()=>{if(!modalOpen()){input[id]=true;canvas.focus({preventScroll:true});}});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){input.clear();if(dirty)save();}});
window.addEventListener('pagehide',()=>{if(dirty)save();});
setInterval(()=>{if(dirty)save();},3000);
ui.refresh();if(loaded.error)ui.saveStatus(false,true);else save();
let previous=performance.now(),uiClock=0;
function frame(now){
  const dt=Math.min(.05,(now-previous)/1000);previous=now;
  const before=cameraFor(sim.player,canvas.width,canvas.height);
  if(upgradeMenu.open&&!settings.open&&!document.hidden)sim.grow(dt)
  else if(!modalOpen()&&!document.hidden)sim.step(dt,{direction:()=>input.direction(),pointer:pointerToWorld(input.pointer,before),...input.consumeAbilities()});
  const camera=cameraFor(sim.player,canvas.width,canvas.height);
  renderer.frame(sim,dt,camera);
  const b=sim.player.b
  const jets=b.nets.filter(n=>n.jets),fuel=jets.reduce((v,n)=>v+n.fuel,0)
  const firing=jets.some(n=>n.lit)
  const heat=Math.round(b.heat)
  const label=b.tiles.length?'Power '+Math.round(b.power*100||0)+'% · Heat '+heat+'%'+(jets.length?' · Fuel '+fuel.toFixed(1):''):''
  const info=$('overdrive-indicator');info.hidden=!label
  if(info.textContent!==label)info.textContent=label
  info.style.setProperty('--heat',heat+'%')
  info.classList.toggle('hot',b.hot||heat>=75)
  const flame=$('flame-button')
  flame.disabled=b.hot||!jets.some(n=>n.tanks&&n.fuel>.01)
  const caption=b.hot?'Cooling':firing?'Firing':flame.disabled?'No fuel':'♨ Flame · Q'
  if(flame.textContent!==caption)flame.textContent=caption
  uiClock+=dt;
  if(uiClock>.09){if(uiDirty)ui.refresh();updateCargo();uiDirty=false;uiClock=0;}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
