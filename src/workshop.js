import {binSize,parts,frames,machine,build,pose,refit,size,modes,count,key,graph,research} from './parts.js?v=0.11.0'
import {geometry,pickup,tiles} from './geometry.js?v=0.11.0'
import {sprite,machineArt,mounted,footprint} from './art.js?v=0.11.0'
import {prestigeStars,newState} from './state.js?v=0.11.0'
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
export class Workshop{
 constructor(get,commit,replace){
  Object.assign(this,{get,commit,replace,grid:$('grid'),tab:'Harvest',index:0,id:'rake',r:0})
  const grid=this.grid
  $('fit-view').onchange=()=>{this.ghost=null;this.draw()}
  $('coverage').onchange=()=>this.draw()
  $('fleet').onchange=e=>{this.index=+e.target.value;this.open()}
  $('program').onchange=e=>this.edit(m=>m.mode=e.target.value)
  $('rotate').onclick=()=>this.rotate()
  $('remove').onclick=()=>{if(this.selected)this.erase(this.selected);else{this.id=null;this.draw('Tap a tile to return it to inventory.')}}
  $('clear-build').onclick=()=>this.edit(m=>m.tiles=[])
  $('undo').onclick=()=>{if(this.last){this.get().garage=this.last.g;this.get().coins=this.last.coins;this.last=null;this.commit();this.open()}}
  window.addEventListener('keydown',e=>{if($('upgrade-menu').open&&e.key.toLowerCase()==='r'&&!e.target.matches('input,select')&&!e.ctrlKey&&!e.metaKey)this.rotate()})
  grid.onpointermove=e=>{
   if(!this.drag&&e.pointerType!=='mouse')return
   if(!this.id&&!this.drag)return
   const p=this.pos(e);if(this.ghost&&key(p)===key(this.ghost))return;this.ghost=p;this.draw($('notice').textContent)
  }
  grid.onpointerleave=()=>{this.ghost=null;this.draw($('notice').textContent)}
  grid.onpointercancel=()=>{this.drag=null;this.ghost=null;this.draw()}
  grid.oncontextmenu=e=>{e.preventDefault();this.erase(this.pos(e))}
  grid.onpointerdown=e=>{
   if(e.button!==0)return
   const p=this.pos(e);this.drag=this.at(p);grid.setPointerCapture(e.pointerId)
  }
  grid.onpointerup=e=>{
   if(e.button!==0)return
   const p=this.pos(e),t=this.drag;this.drag=null;this.ghost=null
   if(t&&key(p)!==key(t))this.edit(m=>Object.assign(m.tiles.find(a=>key(a)===key(t)),p))
   else this.place(p)
  }
  grid.ondragover=e=>e.preventDefault()
  grid.ondrop=e=>{e.preventDefault();this.place(this.pos(e))}
 }
 get g(){return this.get().garage}
 get m(){return this.g.fleet[this.index]}
 pos(e){
  const r=this.grid.getBoundingClientRect(),span=this.span||size(this.m)
  return {x:Math.floor(((e.clientX-r.left)/r.width-.5)*span+.5),y:Math.floor(((e.clientY-r.top)/r.height-.5)*span+.5)}
 }
 at(p){return this.m.tiles.find(t=>key(t)===key(p))}
 open(){
  if(!this.m)this.index=0
  this.last=null;this.selected=null;this.ghost=null;this.render()
 }
 edit(fn,ask=false){
  try{
   const m=structuredClone(this.m);fn(m)
   const cost=refit(this.get(),this.index,m)
   if(ask&&!confirm('Fit this blueprint for '+fmt(cost)+' coins? Replaced parts return to storage.'))return
   if(count(m,'bay')<count(this.m,'bay')&&!confirm('Recall the last drone(s) and store their parts?'))return
   const previous={g:structuredClone(this.g),coins:this.get().coins}
   refit(this.get(),this.index,m,true);this.last=previous;this.selected=null
   this.commit();this.render(cost?'Installed for '+fmt(cost)+' coins.':'Build updated.')
  }catch(e){this.draw(e.message)}
 }
 erase(p){
  if(!this.at(p))return
  this.edit(m=>{
   m.tiles=m.tiles.filter(t=>key(t)!==key(p))
   do{
    m.tiles=graph(m).tree.slice(1).map(({x,y,r,id})=>({x,y,r,id}))
    const limit=(size(m)-1)/2
    m.tiles=m.tiles.filter(t=>Math.max(Math.abs(t.x),Math.abs(t.y))<=limit-(t.id==='extension'?1:0))
   }while(graph(m).left.size||m.tiles.some(t=>Math.max(Math.abs(t.x),Math.abs(t.y))>(size(m)-1)/2-(t.id==='extension'?1:0)))
  })
 }
 place(p){
  if(!p.x&&!p.y){this.selected=null;this.draw('Center deck · choose a part, then tap a neighboring tile.');return}
  if(!this.id)return this.erase(p)
  const t=this.at(p)
  if(t){this.selected=t;this.draw(parts[t.id].name+' selected. Rotate, remove, or drag to move.');return}
  this.edit(m=>m.tiles.push({...p,r:this.r,id:this.id}))
 }
 rotate(){
  if(this.selected)this.edit(m=>{const t=m.tiles.find(v=>key(v)===key(this.selected));t.r=(t.r+1)%4})
  else{this.r=(this.r+1)%4;this.draw()}
 }
 render(msg){
  const fleet=$('fleet'),program=$('program'),nav=$('categories')
  fleet.replaceChildren();program.replaceChildren();nav.replaceChildren()
  this.g.fleet.forEach((m,i)=>el('option',frames[m.type][0]+(i?' #'+i:''),fleet).value=i)
  fleet.value=this.index
  for(const mode of modes)el('option',mode,program)
  program.value=this.m.mode;program.hidden=!this.index;program.disabled=!count(this.m,'cpu')
  program.title='Add a control unit to program this machine'
  $('undo').disabled=!this.last
  for(const tab of ['Harvest','Tools','Frames','Support','Fleet','Plans','Prestige']){
   const b=el('button',tab,nav,()=>{this.tab=tab;this.render();$('catalog').scrollTop=0})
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
  if(this.tab==='Fleet'){
   note('Buy chassis here. A drone bay launches its own editable drone. Select a machine above the grid to customize it.')
   for(const [id,[name,n,weight,speed,cost,tech]] of Object.entries(frames)){
    if(!cost)continue
    const locked=tech&&!g.tech.includes(tech),main=['industrial','tractor'].includes(id)
    const b=row(id,name,n+' × '+n+' · '+weight+' load · '+speed+' speed',locked?'Research':'✦ '+fmt(cost),()=>{
     if(s.coins<cost)return this.draw('Not enough coins.')
     if(main){
      if(!confirm('Replace your main chassis? Mounted parts return to inventory and drones are recalled.'))return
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
    g.plans.push({...structuredClone(this.m),name:name.value.trim()||'Design '+(g.plans.length+1)});this.last=null;this.commit();this.render('Blueprint saved.')
   })
   g.plans.forEach((m,i)=>{
    let price
    try{price='✦ '+fmt(refit(s,this.index,m))}catch(e){price=e.message}
    const b=row(m.type,m.name,frames[m.type][0]+' · '+m.tiles.length+' parts',price,()=>this.edit(d=>{d.tiles=structuredClone(m.tiles);d.mode=m.mode},true))
    b.disabled=!price.startsWith('✦')
    el('button','Delete '+m.name,c,()=>{if(confirm('Delete this blueprint?')){g.plans.splice(i,1);this.last=null;this.commit();this.render()}})
   })
  }else if(this.tab==='Prestige'){
   el('h3','★ '+g.stars+' research stars · Run '+(g.runs+1),c)
   note('Earn one star per 2,500 clippings sold. Sold this run · '+fmt(s.sold)+'. Prestige starts over with a starter mower. Land, coins, parts and fleet reset. Research, blueprints and settings stay.')
   el('button','Prestige for '+prestigeStars(s)+' ★',c,()=>{if(confirm('Start a new run? This clears coins, land, machines and parts. You keep research and blueprints.')){this.index=0;this.replace(prestige(s))}}).disabled=!prestigeStars(s)
   for(const [id,[name,cost]] of Object.entries(research)){
    const owned=g.tech.includes(id)
    el('button',name+' · '+(owned?'Researched':cost+' ★'),c,()=>{g.stars-=cost;g.tech.push(id);this.last=null;this.commit();this.render()}).disabled=owned||g.stars<cost
   }
  }else{
   if(this.tab==='Tools')note('First expansion in each direction brings reeds. Fit a sickle bar. The second brings brambles. Try a flail or combine frost and a chainsaw.')
   else if(this.tab==='Harvest')note('Fit a part on a free edge to buy it. All machines fill one bin. Drive the main mower to the central hut to sell. A control unit enables Collect mode on helpers.')
   else note('Select or drag a part onto a free edge. Placement buys it. Drag mounted parts to move. Removing a support stores detached parts too.')
   for(const d of Object.values(parts).filter(d=>d.category===this.tab)){
    const locked=d.tech&&!g.tech.includes(d.tech),held=g.stock[d.id]||0
    const choose=()=>{this.selected=null;this.id=d.id;this.r=0;this.draw();for(const n of c.querySelectorAll('button'))n.classList.toggle('active',n===b)}
    const b=row(d.id,d.name,d.info+' · '+d.mass+' wt · '+(d.power<0?'+':'')+(-d.power)+' W',locked?'Research':held?held+' owned':'✦ '+fmt(d.cost),choose)
    b.disabled=!!locked;b.classList.toggle('active',this.id===d.id);b.draggable=!locked
    b.ondragstart=e=>{if(this.id!==d.id)choose();e.dataTransfer.setData('text/plain',d.id)}
   }
  }
  c.scrollTop=y
 }
 draw(msg){
  const b=build(this.m,this.g.tech),n=size(this.m),ctx=this.grid.getContext('2d')
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#192f26';ctx.fillRect(0,0,720,720)
  pose(b,{x:0,y:0,angle:-Math.PI/2},0)
  const unit=b.unit
  this.span=n
  if($('fit-view').checked)for(const t of b.tree){
   const mount=t.id==='gen'?b.tree[0]:t
   const g=t.id==='core'?pickup:geometry(b,t)
   for(const p of tiles(mount.wx,mount.wy,mount.dir,g,true)){
    const extent=Math.max(Math.abs(p.x),Math.abs(p.y))+10
    this.span=Math.max(this.span,extent*2/unit)
   }
  }
  ctx.translate(360,360);ctx.scale(720/this.span/unit,720/this.span/unit)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const x=(i-n/2)*unit,y=(j-n/2)*unit
   ctx.fillStyle=(i+j)%2?'#203b30':'#233e32';ctx.fillRect(x+.25,y+.25,unit-.5,unit-.5)
  }
  if($('coverage').checked)for(const t of b.tree){
   if(t.id==='core')footprint(ctx,t,pickup,'#ffc65420')
   footprint(ctx,t.id==='gen'?b.tree[0]:t,geometry(b,t),parts[t.id]?.category==='Harvest'?'#ffc65451':t.id==='fire'?'#ff8b4144':'#c3ee8136')
  }
  machineArt(ctx,b,0,true)
  if(this.selected){ctx.strokeStyle='#ffdc8c';ctx.lineWidth=1;ctx.strokeRect((this.selected.x-.5)*unit,(this.selected.y-.5)*unit,unit,unit)}
  if(this.ghost&&!this.at(this.ghost)&&(this.ghost.x||this.ghost.y)&&(this.drag||this.id)){
   const tile=this.drag||this
   const g={id:tile.id,wx:this.ghost.x*unit,wy:this.ghost.y*unit,dir:(tile.r-1)*Math.PI/2}
   ctx.save();ctx.globalAlpha=.65
   if($('coverage').checked){
    const candidate={...this.m,tiles:[...this.m.tiles.filter(v=>v!==this.drag),{...this.ghost,id:g.id,r:tile.r}]}
    const preview=build(candidate,this.g.tech)
    const placed=preview.tiles.find(v=>key(v)===key(this.ghost))
    footprint(ctx,g.id==='gen'?b.tree[0]:g,geometry(preview,placed||g),'#baff8466')
   }
   mounted(ctx,b,g,0,true);ctx.restore()
  }
  const metrics=$('metrics');metrics.replaceChildren()
  const tag=(str,warn)=>el('span',str,metrics).className=warn?'warning':''
  tag(n+' × '+n);tag('Load '+b.mass+'/'+b.capacity,b.mass>b.capacity);tag('Speed '+Math.round(b.speed))
  tag('Power '+b.demand+'/'+b.supply,b.demand>b.supply);tag('Battery '+b.battery);tag('Bin '+binSize(this.g))
  if(b.planting)tag('Growth +'+b.planting+'/s')
  if(b.tiles.some(t=>['seed','water'].includes(t.id))&&!b.planting)tag('Needs planter',true)
  for(const net of b.nets)if(net.jets)tag(net.tanks+' tanks → '+net.jets+' jets · '+Math.round(net.ratio*100)+'%',!net.tanks)
  $('notice').textContent=msg||((this.id?parts[this.id].name+' '+['↑','→','↓','←'][this.r]:'Remove')+' · Front faces up. Side connections carry power. Use pipes or direct contact for fuel.')
 }
}
