import {COLS,WORLD,tiers} from './config.js?v=0.14.0'
import {edgeOffers,expand} from './lawn.js?v=0.14.0'
import {equipment,install,sellSite,fits} from './irrigation.js?v=0.14.0'
import {centerOf} from './field.js?v=0.14.0'
import {pointerToWorld} from './viewport.js?v=0.14.0'

const $=id=>document.getElementById(id)
const clamp=(v,l,r)=>Math.max(l,Math.min(r,v))
const money=n=>'✦ '+n.toLocaleString()
export function overview(box,width,height){
 const scale=Math.min(width/(box.right-box.left+90),height/(box.bottom-box.top+154))
 return {x:(box.left+box.right)/2,y:(box.top+box.bottom)/2,width:width/scale,height:height/scale}
}
export function cellAt(p){
 const x=Math.floor((p.x-WORLD.margin)/WORLD.cell),y=Math.floor((p.y-WORLD.margin)/WORLD.cell)
 return x<0||x>=COLS?-1:y*COLS+x
}
export class FieldControls{
 constructor(canvas,sim,save){
  this.canvas=canvas;this.sim=sim;this.save=save
  this.reset()
  $('overview').onclick=()=>this.overview()
  $('follow').onclick=()=>{this.clear();this.follow=true;this.zoom=Math.max(2,this.zoom)}
  $('watch').onchange=e=>{this.index=+e.target.value;this.follow=true;this.zoom=Math.max(2,this.zoom);this.clear()}
  $('closer').onclick=()=>this.scale(1.3)
  $('farther').onclick=()=>this.scale(1/1.3)
  $('irrigate').onclick=()=>this.menu('irrigate')
  $('expand').onclick=()=>this.menu('expand')
  const point=e=>{
   const r=canvas.getBoundingClientRect()
   return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
  }
  canvas.onwheel=e=>{e.preventDefault();this.scale(e.deltaY<0?1.18:1/1.18,point(e))}
  canvas.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   const {x,y,width,height}=this.camera()
   this.down={p:point(e),x:x+width/2,y:y+height/2}
  }
  canvas.onpointermove=e=>{
   if(!e.isPrimary)return
   const p=point(e),start=this.down,cam=this.camera()
   if(start){
    const dx=p.x-start.p.x,dy=p.y-start.p.y
    if(!start.moved&&Math.hypot(dx*canvas.clientWidth,dy*canvas.clientHeight)<6)return
    start.moved=true;this.follow=false;this.center={x:start.x-dx*cam.width,y:start.y-dy*cam.height}
   }else if(this.kind&&!this.fixed)this.hover=cellAt(pointerToWorld(p,cam))
  }
  canvas.onpointercancel=()=>{this.down=null}
  canvas.onpointerup=e=>{
   if(!e.isPrimary||!this.down)return
   const moved=this.down.moved;this.down=null
   if(moved)return
   const pos=pointerToWorld(point(e),this.camera())
   if(this.kind){
    this.hover=cellAt(pos);this.fixed=true;this.placement();return
   }
   const site=this.sim.state.sites.find(t=>{
    const c=centerOf(t.i)
    return Math.hypot(pos.x-c.x,pos.y-c.y)<Math.max(14,this.camera().width/canvas.clientWidth*10)
   })
   this.clear()
   if(site)this.inspect(site)
  }
  window.addEventListener('keydown',e=>{if(e.key==='Escape')this.clear()})
 }
 reset(){this.index=0;this.overview();this.clear()}
 overview(){this.follow=false;this.center=null;this.zoom=1}
 camera(){
  const {canvas:c,sim}=this,v=overview(sim.box,c.width,c.height)
  this.index=Math.min(this.index,sim.actors.length-1)
  const target=this.follow?sim.actors[this.index]:this.center||v
  const width=v.width/this.zoom,height=v.height/this.zoom
  return {x:clamp(target.x,sim.box.left,sim.box.right)-width/2,y:clamp(target.y,sim.box.top,sim.box.bottom)-height/2,width,height}
 }
 scale(factor,p={x:.5,y:.5}){
  const old=this.camera(),anchor=pointerToWorld(p,old)
  this.zoom=clamp(this.zoom*factor,1,10)
  const now=this.camera()
  this.center={x:anchor.x+(.5-p.x)*now.width,y:anchor.y+(.5-p.y)*now.height}
  if(this.zoom===1)this.overview()
 }
 clear(){
  this.kind=null;this.site=null;this.hover=-1;this.fixed=false;this.panel=null;this.down=null
  $('field-menu').hidden=true
  this.canvas.style.cursor='grab'
 }
 show(text){
  const menu=$('field-menu')
  menu.replaceChildren();menu.hidden=false
  const title=document.createElement('strong');title.textContent=text;menu.append(title)
  const close=document.createElement('button');close.textContent='×';close.className='dismiss'
  close.setAttribute('aria-label','Close field menu');close.onclick=()=>this.clear();menu.append(close)
 }
 button(title,detail,fn,cost=0){
  const b=document.createElement('button'),small=document.createElement('small')
  b.textContent=title;small.textContent=detail;b.append(small);b.onclick=fn
  b.dataset.price=cost;b.disabled=this.sim.state.coins<cost
  $('field-menu').append(b)
  return b
 }
 refresh(){
  $('follow').classList.toggle('active',this.follow)
  $('overview').classList.toggle('active',!this.follow&&!this.center)
  for(const b of $('field-menu').querySelectorAll('[data-price]'))b.disabled=this.sim.state.coins<+b.dataset.price
 }
 menu(id){
  const close=this.panel===id;this.clear()
  if(close)return
  this.panel=id
  const s=this.sim.state
  if(id==='expand'){
   const offers=edgeOffers(s)
   this.show(offers.length?'Buy land':'All land purchased')
   for(const o of offers){
    const zone=tiers[s.land[o.i]+1]
    this.button(o.name+' · '+money(o.cost),zone.name+' · +'+o.area+' tiles · '+zone.value+' coins each',()=>{
     if(!expand(s,o.i))return
     this.sim.resize();this.clear();this.overview();this.save(true)
    },o.cost)
   }
  }else{
   this.show('Grow more on cleared ground')
   for(const [kind,t] of Object.entries(equipment))this.button(t.name+' · '+money(t.price),
    '+'+t.rate+'/s · '+t.radius+' tile radius',()=>this.start(kind),t.price).style.borderLeftColor=t.color
  }
 }
 start(kind,site=null){
  if(this.follow){const {x,y}=this.sim.actors[this.index];this.center={x,y}}
  this.clear();this.follow=false;this.kind=kind;this.site=site
  this.canvas.style.cursor='crosshair'
  this.show('Tap the lawn to position your '+equipment[kind].name.toLowerCase())
 }
 valid(){
  return fits(this.sim.box,this.hover)&&!this.sim.state.sites.some(t=>t!==this.site&&t.i===this.hover)
 }
 placement(){
  const t=equipment[this.kind]
  if(!this.valid()){this.show('Choose an open tile inside the fence');return}
  this.show(t.name+' · +'+t.rate+'/s')
  this.button(this.site?'Move here':'Place · '+money(t.price),'Tap another tile to adjust',()=>{
   if(install(this.sim.state,this.kind,this.hover,this.site)){this.clear();this.save()}
  },this.site?0:t.price)
 }
 inspect(site){
  const t=equipment[site.kind]
  this.site=site
  this.show(t.name+' · +'+t.rate+'/s')
  this.button('Move','Free',()=>this.start(site.kind,site))
  this.button('Sell',money(Math.floor(t.price*.75)),()=>{sellSite(this.sim.state,site);this.clear();this.save()})
 }
}
