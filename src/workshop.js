import {dronePrice,buyDrone,upgrades} from './couriers.js?v=0.15.0'
import {tiers} from './config.js?v=0.15.0'
import {isArm,slot,resale,sellSpare,powerFraction,binSize,parts,frames,machine,build,pose,refit,modes,count,key,graph,research} from './parts.js?v=0.15.0'
import {sprite,machineArt,mounted,modelExtent} from './art.js?v=0.15.0'
import {prestigeStars,newState} from './state.js?v=0.15.0'
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US')
function el(tag,text,parent,click){
 const node=document.createElement(tag);node.textContent=text;parent.append(node)
 if(click)node.onclick=click
 return node
}
export function prestige(s){
 if(!prestigeStars(s))throw Error('Sell 2,500 clippings first.')
 const next=newState(),g=s.garage
 next.settings={...s.settings}
 Object.assign(next.garage,{stars:g.stars+prestigeStars(s),tech:[...g.tech],plans:structuredClone(g.plans),runs:g.runs+1})
 return next
}
export function performanceStats(b){
 const excess=b.mass-b.capacity,short=b.demand-b.supply
 const loss=Math.round(100*(1-b.speed/b.unloadedSpeed))
 const cycles=Math.round(100*powerFraction(b.supply,b.demand))
 return [
  ['load-stat','Load '+b.mass+'/'+b.capacity,excess>0?excess+' over':'',
   'Speed '+Math.round(b.speed)+(b.mass?' · '+(loss?'−'+loss:'<1')+'% vs unloaded':' · unloaded')],
  ['power-stat','Power '+b.demand+'/'+b.supply+' W',short>0?short+' W short':'',
   short>0?'Tool cycles −'+(100-cycles)+'% on own supply':'Tool cycles 100%']
 ]
}
export class Workshop{
 constructor(get,commit,replace){
  Object.assign(this,{get,commit,replace,grid:$('grid'),tab:'Harvest',index:0,id:'rake',r:0})
  const grid=this.grid
  $('fit-view').onclick=()=>{this.resetView();this.draw()}
  $('zoom-in').onclick=()=>this.zoom(.8)
  $('zoom-out').onclick=()=>this.zoom(1.25)
  grid.onwheel=e=>{
   e.preventDefault()
   if(!this.pan&&!this.drag)this.zoom(e.deltaY>0?1.2:1/1.2,e)
  }
  $('fleet').onchange=e=>{this.index=+e.target.value;this.open()}
  $('gps-target').onchange=e=>this.edit(m=>{m.weed=e.target.value||null})
  $('program').onchange=e=>this.edit(m=>m.mode=e.target.value)
  $('rotate').onclick=()=>this.rotate()
  $('remove').onclick=()=>{if(this.selected)this.erase(this.selected);else{this.id=null;this.spare=null;this.draw('Tap a tile to return it to inventory.')}}
  $('sell').onclick=()=>this.sell()
  $('clear-build').onclick=()=>this.edit(m=>m.tiles=[])
  $('undo').onclick=()=>this.undo()
  window.addEventListener('keydown',e=>{if($('upgrade-menu').open&&e.key.toLowerCase()==='r'&&!e.target.matches('input,select')&&!e.ctrlKey&&!e.metaKey)this.rotate()})
  grid.onpointermove=e=>{
   if(this.pan){
    const dx=e.clientX-this.pan.x,dy=e.clientY-this.pan.y
    if(!this.pan.moved&&Math.hypot(dx,dy)<6)return
    this.pan.moved=true;this.autoFit=false;this.ghost=null
    grid.classList.add('panning')
    const scale=this.span/grid.getBoundingClientRect().width
    this.cx=this.pan.cx-dx*scale;this.cy=this.pan.cy-dy*scale
    this.draw();return
   }
   if(!this.drag&&e.pointerType!=='mouse')return
   if(!this.id&&!this.drag)return
   const p=this.pos(e);if(this.ghost&&key(p)===key(this.ghost))return;this.ghost=p;this.draw($('notice').textContent)
  }
  grid.onpointerleave=()=>{this.ghost=null;this.draw($('notice').textContent)}
  grid.onpointercancel=()=>{this.pan=null;grid.classList.remove('panning');this.drag=null;this.ghost=null;this.draw()}
  grid.oncontextmenu=e=>{e.preventDefault();this.erase(this.pos(e))}
  grid.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary)return
   const p=this.pos(e);this.drag=this.selected&&key(this.selected)===key(p)?this.selected:this.at(p);grid.setPointerCapture(e.pointerId)
   if(!this.drag)this.pan={x:e.clientX,y:e.clientY,cx:this.cx,cy:this.cy}
  }
  grid.onpointerup=e=>{
   if(e.button!==0||!e.isPrimary)return
   const moved=this.pan?.moved
   this.pan=null;grid.classList.remove('panning')
   if(moved)return
   const p=this.pos(e),t=this.drag;this.drag=null;this.ghost=null
   if(t&&key(p)!==key(t))this.edit(m=>Object.assign(m.tiles.find(a=>slot(a)===slot(t)),p))
   else this.place(p)
  }
  grid.ondragover=e=>e.preventDefault()
  grid.ondrop=e=>{e.preventDefault();this.place(this.pos(e))}
 }
 get g(){return this.get().garage}
 get m(){return this.g.fleet[this.index]}
 resetView(){
  this.autoFit=true;this.cx=0;this.cy=0;this.span=7
  this.pan=null;this.drag=null;this.ghost=null
 }
 zoom(factor,e){
  const next=Math.max(3,Math.min(this.span*factor,Math.max(50,this.fitSpan*2)))
  if(e){
   const r=this.grid.getBoundingClientRect()
   this.cx+=((e.clientX-r.left)/r.width-.5)*(this.span-next)
   this.cy+=((e.clientY-r.top)/r.height-.5)*(this.span-next)
  }
  this.span=next;this.autoFit=false;this.ghost=null;this.draw()
 }
 pos(e){
  const r=this.grid.getBoundingClientRect()
  return {x:Math.floor(this.cx+((e.clientX-r.left)/r.width-.5)*this.span+.5),
          y:Math.floor(this.cy+((e.clientY-r.top)/r.height-.5)*this.span+.5)}
 }
 at(p){
  const stack=this.m.tiles.filter(t=>key(t)===key(p))
  return stack.find(t=>!isArm(t.id))||stack[0]
 }
 canMount(t,id){
  return !!(t&&isArm(t.id)&&id&&!isArm(id)&&(this.mounting||this.drag))
 }
 open(){
  if(!this.m)this.index=0
  this.resetView();this.mounting=false
  this.last=null;this.selected=null;this.spare=null;this.ghost=null;this.render()
 }
 undo(){
  if(!this.last)return
  this.get().garage=this.last.g;this.get().coins=this.last.coins
  this.last=null;this.commit();this.open()
 }
 sell(){
  if(this.selected)return this.erase(this.selected,true)
  const id=this.spare
  if(!id||!this.g.stock[id])return
  const previous={g:structuredClone(this.g),coins:this.get().coins}
  const refund=sellSpare(this.get(),id)
  this.last=previous;this.spare=null
  this.commit();this.render('Sold '+parts[id].name+' for ✦ '+fmt(refund)+'.')
 }
 edit(fn,ask=false,sale=null){
  try{
   const m=structuredClone(this.m);fn(m)
   const cost=refit(this.get(),this.index,m)
   if(ask&&!confirm('Fit this blueprint for '+fmt(cost)+' coins? Replaced parts return to storage.'))return
   const previous={g:structuredClone(this.g),coins:this.get().coins}
   refit(this.get(),this.index,m,true)
   const refund=sale?sellSpare(this.get(),sale):0
   this.last=previous;this.selected=null;this.spare=null
   this.commit();this.render(sale?'Sold '+parts[sale].name+' for ✦ '+fmt(refund)+'.':cost?'Installed for '+fmt(cost)+' coins.':'Build updated.')
  }catch(e){this.draw(e.message)}
 }
 erase(p,selling=false){
  const part=this.m.tiles.includes(p)?p:this.at(p)
  if(!part)return
  this.edit(m=>{
   m.tiles=m.tiles.filter(t=>slot(t)!==slot(part))
   m.tiles=graph(m).tree.slice(1).map(({x,y,r,id})=>({x,y,r,id}))
  },false,selling?part.id:null)
 }
 place(p){
  this.spare=null
  if(!p.x&&!p.y){this.selected=null;this.draw('Center deck · choose a part, then tap a neighboring tile.');return}
  if(!this.id)return this.erase(p)
  const t=this.at(p)
  if(t&&!this.canMount(t,this.id)){
   this.mounting=false
   const lower=this.m.tiles.find(v=>isArm(v.id)&&key(v)===key(p))
   const stacked=lower&&lower!==t
   this.selected=stacked&&this.selected===t?lower:t
   const other=this.selected===t?lower:t
   this.draw(parts[this.selected.id].name+' selected. '+(stacked?'Tap again for '+parts[other.id].name+'.':'Rotate, remove, sell for 75%, or drag to move.'))
   return
  }
  this.edit(m=>m.tiles.push({...p,r:this.r,id:this.id}))
 }
 rotate(){
  if(this.selected)this.edit(m=>{const t=m.tiles.find(v=>slot(v)===slot(this.selected));t.r=(t.r+1)%4})
  else{this.r=(this.r+1)%4;this.draw()}
 }
 render(msg){
  const fleet=$('fleet'),program=$('program'),nav=$('categories')
  fleet.replaceChildren();program.replaceChildren();nav.replaceChildren()
  this.g.fleet.forEach((m,i)=>el('option','R'+String(i+1).padStart(2,'0')+' · '+frames[m.type][0],fleet).value=i)
  fleet.value=this.index
  const gps=$('gps-target')
  gps.hidden=!count(this.m,'gps')
  gps.replaceChildren()
  if(!gps.hidden){
   el('option','GPS · All weeds',gps).value=''
   for(const t of tiers)el('option','GPS · '+t.name,gps).value=t.name
   gps.value=this.m.weed||''
   gps.title='Only cut the selected weed. Loose clippings of any type can still be collected.'
  }
  for(const mode of modes)if(this.index||mode!=='Follow')el('option',mode,program)
  program.value=this.m.mode;program.hidden=false;program.disabled=!count(this.m,'cpu')
  program.title='Add a control unit to program this machine'
  $('undo').disabled=!this.last
  for(const tab of ['Harvest','Tools','Frames','Support','Fleet','Drones','Plans','Prestige']){
   const b=el('button',tab,nav,()=>{this.tab=tab;this.spare=null;this.render();$('catalog').scrollTop=0})
   b.classList.toggle('active',this.tab===tab)
  }
  this.list();this.draw(msg)
 }
 list(){
  const c=$('catalog'),g=this.g,s=this.get(),y=c.scrollTop;c.replaceChildren()
  const note=text=>el('p',text,c)
  const row=(id,title,desc,cost,click)=>{
   const b=el('button','',c,click);b.className='part-row'
   const icon=el('canvas','',b);icon.width=icon.height=48;sprite(icon.getContext('2d'),id,24,24,48)
   const info=el('div','',b);el('strong',title,info);el('small',desc,info)
   el('span',cost,b).className='price';return b
  }
  if(this.tab==='Drones'){
   const air=g.air,n=air.ships.length
   const buy=id=>{
    if(!buyDrone(s,id))return
    this.last=null;this.commit();this.render(id==='ship'?'Courier ready.':'Courier fleet upgraded.')
   }
   el('h3',n+' courier'+(n===1?'':'s')+' · '+air.ships.reduce((sum,d)=>sum+d.count,0)+' clippings in flight',c)
   note('Couriers collect from working robots to save return trips. They empty a bin at half capacity or after 5 seconds with cargo. You earn coins on delivery.')
   row('drone','Courier drone','Carries a whole bin. Uses no mower space, weight or power.',n>=32?'Fleet full':'✦ '+fmt(dronePrice),()=>buy('ship')).disabled=n>=32||s.coins<dronePrice
   el('h3','Fleet upgrades',c)
   note('Applies to every courier you own and buy.')
   for(const [id,u] of Object.entries(upgrades)){
    const level=air[id],price=u.prices[level]
    const stat=u.stat(level)+(price?' → '+u.stat(level+1):'')+' '+u.unit
    row(u.icon,u.name+' · '+level+'/'+u.prices.length,stat,price?'✦ '+fmt(price):'Max',()=>buy(id)).disabled=!n||!price||s.coins<price
   }
  }else if(this.tab==='Fleet'){
   note('Robots mow, gather and sell automatically. Add a helper or replace the first robot’s chassis. Couriers can empty bins in the field.')
   for(const [id,[name,n,weight,speed,cost,tech]] of Object.entries(frames)){
    if(!cost)continue
    const locked=tech&&!g.tech.includes(tech),main=['industrial','tractor'].includes(id)
    const b=row(id,name,'Unlimited grid · '+weight+' load · '+speed+' speed',locked?'Research':'✦ '+fmt(cost),()=>{
     if(s.coins<cost)return this.draw('Not enough coins.')
     if(main){
      if(!confirm('Replace the first robot’s chassis? Mounted parts return to inventory.'))return
      refit(s,0,machine(g.fleet[0].type),true);g.fleet[0]=machine(id);this.index=0
     }else{
      if(g.fleet.length>=32)return this.draw('Fleet full.')
      this.index=g.fleet.push(machine(id))-1
     }
     s.coins-=cost;this.commit();this.open()
    })
    b.disabled=!!locked||(main&&frames[g.fleet[0].type][1]>=n)
   }
  }else if(this.tab==='Plans'){
   note('Save the current machine. Rebuild on a matching chassis using stored parts first. Plans survive prestige.')
   const name=el('input','',c);name.placeholder='Blueprint name';name.maxLength=36
   el('button','Save blueprint',c,()=>{
    if(g.plans.length>=50)return this.draw('Limit of 50 blueprints.')
    g.plans.push({type:this.m.type,mode:this.m.mode,weed:this.m.weed??null,tiles:structuredClone(this.m.tiles),name:name.value.trim()||'Design '+(g.plans.length+1)});this.last=null;this.commit();this.render('Blueprint saved.')
   })
   g.plans.forEach((m,i)=>{
    let price
    try{price='✦ '+fmt(refit(s,this.index,m))}catch(e){price=e.message}
    const b=row(m.type,m.name,frames[m.type][0]+' · '+m.tiles.length+' parts',price,()=>this.edit(d=>{d.tiles=structuredClone(m.tiles);d.mode=m.mode;d.weed=m.weed??null},true))
    b.disabled=!price.startsWith('✦')
    el('button','Delete '+m.name,c,()=>{if(confirm('Delete this blueprint?')){g.plans.splice(i,1);this.last=null;this.commit();this.render()}})
   })
  }else if(this.tab==='Prestige'){
   el('h3','★ '+g.stars+' research stars · Run '+(g.runs+1),c)
   note('Earn one star per 2,500 clippings sold. Sold this run · '+fmt(s.sold)+'. Prestige starts over with a Scout robot. Land, irrigation, coins, parts and fleet reset. Research, blueprints and settings stay.')
   el('button','Prestige for '+prestigeStars(s)+' ★',c,()=>{if(confirm('Start a new run? This clears coins, land, machines and parts. You keep research and blueprints.')){this.index=0;this.replace(prestige(s))}}).disabled=!prestigeStars(s)
   for(const [id,[name,cost]] of Object.entries(research)){
    const owned=g.tech.includes(id)
    el('button',name+' · '+(owned?'Researched':cost+' ★'),c,()=>{g.stars-=cost;g.tech.push(id);this.last=null;this.commit();this.render()}).disabled=owned||g.stars<cost
   }
  }else{
   if(this.tab==='Tools')note('First expansion in each direction brings reeds ('+tiers[1].value+' coins each). Fit a sickle bar. The second brings brambles ('+tiers[2].value+' coins each). Try a flail or combine frost and a chainsaw.')
   else if(this.tab==='Harvest')note('Fit parts on arms or free edges. Tap a stack again to select its arm. Robots sell full bins at the hut. Fit GPS from Support to target one weed type. Add a control unit for custom routes. Place sprinklers from the field toolbar.')
   else note('Mount parts on arms or free edges. Placement buys it. Drag mounted parts to move. Removing a support stores detached parts too.')
   for(const d of Object.values(parts).filter(d=>d.category===this.tab)){
    const locked=d.tech&&!g.tech.includes(d.tech),held=g.stock[d.id]||0
    const choose=()=>{this.mounting=true;this.selected=null;this.spare=held?d.id:null;this.id=d.id;this.r=0;this.draw(held?d.name+' in storage · Sell one for 75% or mount it on the grid.':undefined);for(const n of c.querySelectorAll('button'))n.classList.toggle('active',n===b)}
    const b=row(d.id,d.name,d.info+' · '+d.mass+' wt · '+(d.power<0?'+':'')+(-d.power)+' W',locked?'Research':held?held+' owned':'✦ '+fmt(d.cost),choose)
    b.disabled=!!locked;b.classList.toggle('active',this.id===d.id);b.draggable=!locked
    b.ondragstart=e=>{choose();e.dataTransfer.setData('text/plain',d.id)}
   }
  }
  c.scrollTop=y
 }
 draw(msg){
  const sale=this.selected?.id||this.spare,sell=$('sell')
  sell.disabled=!sale
  sell.textContent=sale?'Sell ✦ '+fmt(resale(sale)):'Sell'
  sell.title=sale?'Sell one '+parts[sale].name+' for 75% of its price':'Select a mounted part or a spare to sell'
  const b=build(this.m,this.g.tech),ctx=this.grid.getContext('2d')
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#192f26';ctx.fillRect(0,0,720,720)
  pose(b,{x:0,y:0,angle:-Math.PI/2},0)
  const unit=b.unit
  this.fitSpan=7
  for(const t of b.tree){
   this.fitSpan=Math.max(this.fitSpan,2*Math.ceil(modelExtent(b,t)/unit+.5)+1)
  }
  if(this.autoFit)this.span=this.fitSpan
  ctx.translate(360,360);ctx.scale(720/this.span/unit,720/this.span/unit)
  ctx.translate(-this.cx*unit,-this.cy*unit)
  // Paint only visible cells. At overview scales skip subpixel grid lines.
  if(this.span<=120){
   const half=this.span/2+.5
   for(let i=Math.ceil(this.cx-half);i<=this.cx+half;i++)for(let j=Math.ceil(this.cy-half);j<=this.cy+half;j++){
    ctx.fillStyle=(i+j)%2?'#203b30':'#233e32'
    ctx.fillRect((i-.5)*unit+.25,(j-.5)*unit+.25,unit-.5,unit-.5)
   }
  }
  const tile=this.drag||this,occupied=this.ghost&&this.at(this.ghost)
  const ghost=this.ghost&&tile.id&&(this.ghost.x||this.ghost.y)&&
   (!occupied||this.canMount(occupied,tile.id))&&{
    id:tile.id,wx:this.ghost.x*unit,wy:this.ghost.y*unit,dir:(tile.r-1)*Math.PI/2}
  const preview=()=>{ctx.save();ctx.globalAlpha=.65;mounted(ctx,b,ghost,0,true);ctx.restore()}
  if(ghost&&isArm(ghost.id))preview()
  machineArt(ctx,b,0,true)
  if(ghost&&!isArm(ghost.id))preview()
  if(this.selected){ctx.strokeStyle=isArm(this.selected.id)?'#85e6ed':'#ffdc8c';ctx.lineWidth=1;ctx.strokeRect((this.selected.x-.5)*unit,(this.selected.y-.5)*unit,unit,unit)}
  const metrics=$('metrics');metrics.replaceChildren()
  const tag=(str,warn)=>el('span',str,metrics).className=warn?'warning':''
  for(const [id,title,over,detail] of performanceStats(b)){
   const stat=$(id)
   if(stat.dataset.summary===title+over+detail)continue
   stat.dataset.summary=title+over+detail
   stat.classList.toggle('over',!!over)
   stat.replaceChildren()
   el('strong',title,stat)
   if(over)el('b',over,stat)
   el('span',detail,stat)
  }
  tag(b.tiles.length+' parts');tag('Battery '+b.battery);tag('Bin '+(this.index?this.m.load.length:this.get().cargo.length)+'/'+binSize(this.g,this.index))
  for(const net of b.nets)if(net.jets)tag(net.tanks+' tanks → '+net.jets+' jets · '+Math.round(net.ratio*100)+'%',!net.tanks)
  $('notice').textContent=msg||((this.id?parts[this.id].name+' '+['↑','→','↓','←'][this.r]:'Remove')+' · Drag empty space to pan. Scroll to zoom. Fit all recenters.')
 }
}
