import {equipment} from './irrigation.js?v=0.14.0'
import {landingTime,shot} from './geometry.js?v=0.14.0'
import {bounds} from './lawn.js?v=0.14.0'
import { machineArt,effect,sprite } from './art.js?v=0.14.0';
import { DEPOT, WORLD, COLS, ROWS, TOTAL_CELLS, terrain,tiers,lawnStyle } from './config.js?v=0.14.0';
import { centerOf, seeded, densePatch, cellRandom, goldenClover } from './field.js?v=0.14.0';

const {width:W,height:H,margin:M,cell:S}=WORLD;
const makeLayer=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c;};
function ellipse(ctx,x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
function round(ctx,x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function line(ctx,x1,y1,x2,y2,c,w=1){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}

const dropColors=['#cbf768','#ffd05c','#ff8584']
const dropColor=i=>dropColors[tiers.indexOf(terrain(i))]
// Transparent 16 px sprites leave a one-pixel margin for pickup.
const sheaf=[
 '.........bb..b..',
 '.......bbyb.by..',
 '......bybybbyyb.',
 '.....bywybywyb..',
 '....bybyybyyb.b.',
 '....bywybybbyyb.',
 '...bbyybbyyybb..',
 '..bybbrrrwyb....',
 '...bybrrrbb.....',
 '..byyybrrbyb....',
 '.bywybybb.b.....',
 '..bybywyb.......',
 '.bybybyb........',
 '.b.bybyb........',
 '...b.b..........',
 '................'
]
const thorns=[
 '................',
 '....b......b....',
 '...brb..b.brb...',
 'b..bpb.bbbpb..b.',
 'brb.brbbrpb.brb.',
 '.bprbbrrbbbrpb..',
 '..bbrprbbrpbb.b.',
 '...brbbrrbbrrrb.',
 '.bbrpbrbbrprbb..',
 'brrbbrrpbrbb....',
 '.b..brbbrrbrbb..',
 '...brpb.brbbprb.',
 '..brbb..bpb..bb.',
 '..bb.....brb....',
 '..........b.....',
 '................'
]
const straw={b:'#63391c',y:'#ffbf38',w:'#fff4a8',r:'#ae5226'}
const thorn={b:'#441f33',r:'#e34b59',p:'#ffac91'}
function bundle(ctx,reeds,flip,gold){
 const rows=reeds?sheaf:thorns,palette=reeds?straw:thorn
 ctx.scale(flip?-1:1,1)
 for(let y=0;y<rows.length;y++)for(let x=0;x<rows[y].length;x++){
  const color=palette[rows[y][x]]
  if(color){ctx.fillStyle=color;ctx.fillRect(x-8,y-8,1,1)}
 }
 if(gold){
  ctx.fillStyle='#ffdc41';ctx.fillRect(1,-6,7,3);ctx.fillRect(3,-8,3,7)
  ctx.fillStyle='#fff9ce';ctx.fillRect(4,-7,1,5);ctx.fillRect(2,-5,5,1)
 }
}

export class Renderer {
  constructor(canvas,state,minimap){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.state=state;
    this.minimap=minimap;this.mapLayer=document.createElement('canvas');this.mapLayer.width=COLS;this.mapLayer.height=ROWS;
    this.ground=makeLayer();this.grass=makeLayer();this.particles=[];this.labels=[];
    this.rebuild();
  }
  rebuild(){
    this.particles=[];this.labels=[];
    this.box=bounds(this.state.land);this.drawGround();this.drawGrass();
    this.falling=new Set()
    for(let i=0;i<TOTAL_CELLS;i++){
      this.mark(i)
      if(this.state.loose[i])this.pile(this.grass.getContext('2d'),i)
    }
  }
  drawGround(){
    const ctx=this.ground.getContext('2d'), rand=seeded(this.state.seed+20);
    const palette=lawnStyle.palette;
    ctx.fillStyle='#758450';ctx.fillRect(0,0,W,H);
    // Warm gravel edging and a freshly mown, subtly striped lawn.
    ctx.fillStyle='#acaa7f';ctx.fillRect(M-7,M-7,COLS*S+14,ROWS*S+14);
    ctx.fillStyle='#665f41';ctx.fillRect(M-2,M-2,COLS*S+4,ROWS*S+4);
    ctx.save();ctx.beginPath();ctx.rect(M,M,COLS*S,ROWS*S);ctx.clip();
    ctx.fillStyle=palette[3];ctx.fillRect(M,M,COLS*S,ROWS*S);
    for(let i=0;i<Math.ceil(COLS*S/58);i++){
      ctx.fillStyle=i%2?'#ffffff0d':'#395c2710';
      ctx.fillRect(M+i*58,M,58,ROWS*S);
    }
    for(let i=0;i<36000;i++){
      const x=M+rand()*COLS*S,y=M+rand()*ROWS*S;
      line(ctx,x,y,x+1+rand()*3,y-1-rand()*3,rand()>.5?'#e7e9ab30':'#38642824',.8+rand());
    }
    ctx.restore();
    // Pebbles and little flowering plants along the border.
    for(let i=0;i<900;i++){
      const side=i%4, x=side<2?rand()*W:(side===2?rand()*22:W-rand()*22),y=side<2?(side===0?rand()*22:H-rand()*22):rand()*H;
      ellipse(ctx,x+1,y+2,2+rand()*3,1+rand()*2,'#35442b42');
      ellipse(ctx,x,y,1+rand()*3,1+rand()*2,rand()>.45?'#b4b094':'#8c9176');
    }
    for(let i=0;i<220;i++){
      const top=i%2===0,x=rand()*W,y=top?4+rand()*13:H-4-rand()*13;
      ellipse(ctx,x,y,4+rand()*5,3+rand()*4,'#405e30');
      ellipse(ctx,x-1,y-2,3+rand()*3,2+rand()*3,'#628b46');
      if(rand()>.82){ellipse(ctx,x,y-1,2.1,2.1,'#e6d9a2');ellipse(ctx,x,y-1,.8,.8,'#e3ab46');}
    }
    // Corner stones anchor the field visually.
    for(const [x,y] of [[15,16],[W-15,16],[15,H-16],[W-15,H-16]]){
      ellipse(ctx,x+2,y+4,11,8,'#35412d66');
      ellipse(ctx,x,y,11,7,'#8e977e');
      ellipse(ctx,x-2,y-2,7,3,'#bcc2a5');
    }
    const shade=ctx.createRadialGradient(W*.5,H*.4,H*.3,W*.5,H*.5,W*.65);
    shade.addColorStop(0,'#00000000');shade.addColorStop(1,'#12231635');
    ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
    // Cache the woodland outside the purchase boundary.
    const {left,right,top,bottom}=this.box
    ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.rect(left,top,right-left,bottom-top);ctx.clip('evenodd')
    ctx.fillStyle='#254533';ctx.fillRect(0,0,W,H)
    for(let y=-20;y<H+40;y+=32)for(let x=0;x<W+45;x+=40){
      const a=x+rand()*30,b=y+rand()*22
      if(a>left+40&&a<right-40&&b>top+40&&b<bottom-40)continue
      const green=rand()>.5
      ellipse(ctx,a,b+9,28,21,'#142d24')
      ellipse(ctx,a,b,26,21,green?'#244c39':'#28553d')
      ellipse(ctx,a-6,b-7,18,12,green?'#335f42':'#3b6442')
      ellipse(ctx,a-11,b-11,7,4,'#527348')
    }
    for(const y of [top-11,bottom+11]){
      line(ctx,left-12,y,right+12,y,'#412f21',12)
      line(ctx,left-12,y-2,right+12,y-2,'#b48450',7)
      for(let x=left-10;x<=right+10;x+=45)post(x,y)
    }
    for(const x of [left-11,right+11]){
      line(ctx,x,top-12,x,bottom+12,'#412f21',12)
      line(ctx,x-2,top-12,x-2,bottom+12,'#b48450',7)
      for(let y=top-10;y<=bottom+10;y+=45)post(x,y)
    }
    function post(x,y){
      ctx.fillStyle='#4c3224';ctx.fillRect(x-8,y-10,16,21)
      ctx.fillStyle='#996039';ctx.fillRect(x-6,y-8,12,17)
      ctx.fillStyle='#e7b777';ctx.fillRect(x-6,y-8,12,7)
    }
    ctx.restore()
  }
  grow(ids){
    for(const i of ids){
      this.paintGrassCell(i);this.mark(i)
      if(!this.state.settings.effects||this.particles.length>340)continue
      const p=centerOf(i)
      for(let j=-1;j<2;j++)this.particles.push({...p,vx:j*22,vy:-52,life:.48,size:5,angle:0,spin:3,color:'#daff80'})
    }
  }
  drawGrass(){
    const ctx=this.grass.getContext('2d');
    this.stage=lawnStyle;
    this.dense=Array.from({length:TOTAL_CELLS},(_,i)=>densePatch(terrain(i),this.state.seed,i));
    this.trim=new Uint8Array(TOTAL_CELLS);
    ctx.clearRect(0,0,W,H);
    for(let i=0;i<TOTAL_CELLS;i++)this.paintGrassCell(i);
  }
  paintGrassCell(i){
    const ctx=this.grass.getContext('2d'),p=centerOf(i),x=p.x-S/2,y=p.y-S/2;
    ctx.clearRect(x,y,S,S);
    if(this.state.cut[i])return;
    const rand=seeded(Math.floor(cellRandom(this.state.seed,i,4)*0x7fffffff));
    const zone=terrain(i),bramble=zone===tiers[2],thick=zone.seconds>0,heavy=this.dense[i],trim=Math.min(2,Math.floor(this.state.work[i]*3));
    this.trim[i]=trim;
    const palette=this.stage.palette;
    const patch=(Math.sin(x*.024+Math.cos(y*.02)*2)+Math.cos(y*.032+x*.012))*0.5;
    ctx.save();ctx.beginPath();ctx.rect(x,y,S,S);ctx.clip();
    const base=bramble?['#3a273a','#644151','#936363']:['#4d5426','#757735','#aca453']
    const colors=bramble?['#482d42','#71344a','#9d4c50','#c86755','#e69367']:['#535c25','#798436','#ada046','#d6b652','#f2d383']
    ctx.fillStyle=thick?base[trim]:palette[patch>.2?1:0];
    ctx.fillRect(x,y,S,S);
    const blades=thick?(heavy?33:22)-trim*7:20;
    for(let j=0;j<blades;j++){
      const bx=x+rand()*S,by=y+rand()*S;
      const bl=(thick?8+rand()*12:5+rand()*9)*(1-trim*.28),lean=(rand()-.5)*(thick?10:8);
      ctx.fillStyle=(thick?colors:['#315b35',palette[0],palette[1],palette[2],'#a2bf69'])[Math.floor(rand()*5)];
      ctx.beginPath();ctx.moveTo(bx-1.6,by+2);ctx.quadraticCurveTo(bx-2,by-bl*.55,bx+lean,by-bl);ctx.quadraticCurveTo(bx+1,by-bl*.35,bx+1.4,by+2);ctx.fill();
    }
    if(bramble&&trim<2){
      for(let j=0;j<(heavy?3:1);j++){
        const a=p.x+rand()*12-6,b=p.y+rand()*10-5
        line(ctx,a-6,b+4,a+5,b-4,'#45243b',2.4)
        line(ctx,a,b,a-2,b-4,'#ffd3a0',1.6)
        line(ctx,a+3,b-2,a+6,b+1,'#e99872',1.4)
      }
    }else if(thick && trim<2 && (heavy||rand()<.48)){
      // Ochre seed heads make the dense patches readable even at small sizes.
      const fx=p.x+(rand()-.5)*8,fy=p.y+(rand()-.5)*8;
      line(ctx,fx,fy+4,fx+1,fy-5,'#ada66d',1.2);
      ellipse(ctx,fx+1,fy-5,1.6,3.8,heavy?'#fff3b7':'#deb653');
    }else if(!thick && rand()<.115){
      const fx=p.x+(rand()-.5)*8,fy=p.y+(rand()-.5)*8;
      line(ctx,fx,fy+3,fx+1,fy-3,'#aac182',1.3);
      const color=rand()>.5?'#fff0c1':'#eed19b';
      for(let a=0;a<5;a++){const ang=a*Math.PI*2/5;ellipse(ctx,fx+Math.cos(ang)*2,fy-2+Math.sin(ang)*2,1.8,1.8,color);}
      ellipse(ctx,fx,fy-2,1.2,1.2,'#bc9145');
    }
    if(goldenClover(this.state.seed,i)){
      // Special collectible, readable above either grass type.
      ellipse(ctx,p.x,p.y,5,5,'#473c2270');
      for(let a=0;a<4;a++){const ang=a*Math.PI/2;ellipse(ctx,p.x+Math.cos(ang)*2.5,p.y+Math.sin(ang)*2.5,2.1,2.1,'#ffde76');}
      ellipse(ctx,p.x,p.y,1.3,1.3,'#fff2bb');
    }
    ctx.restore();
  }
  wear(indices){
    for(const i of indices){
      const trim=Math.min(2,Math.floor(this.state.work[i]*3));
      if(!this.state.cut[i] && trim!==this.trim[i])this.paintGrassCell(i);
    }
  }
  cut(indices,result,actor){
    const grass=this.grass.getContext('2d')
    for(const i of indices){
      const p=centerOf(i);grass.clearRect(p.x-S/2,p.y-S/2,S,S);this.mark(i);this.falling.add(i);
      if(!this.state.settings.effects || this.particles.length>=350)continue;
      for(let j=0;j<3;j++){
        const angle=Math.random()*Math.PI*2,speed=30+Math.random()*90;
        this.particles.push({x:p.x,y:p.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:.45+Math.random()*.4,size:2+Math.random()*3,angle,spin:Math.random()*9-4,color:['#e4efac','#758f3f','#b4d774','#456e32'][Math.floor(Math.random()*4)]});
      }
    }
  }
  mark(i){
    const map=this.mapLayer.getContext('2d')
    map.fillStyle=!this.state.cut[i]?['#426730','#ac923f','#97485b'][tiers.indexOf(terrain(i))]:this.state.loose[i]?dropColor(i):'#b9cc83'
    map.fillRect(i%COLS,Math.floor(i/COLS),1,1)
  }
  pile(ctx,i,h=0){
    // Paint short, overlapping cut stems inside the cell so pickup clears every pixel.
    const {x,y}=centerOf(i),rand=seeded(1+Math.floor(cellRandom(this.state.seed,i,19)*2147483647))
    const gold=goldenClover(this.state.seed,i)
    const shades=gold?['#8e5a1f','#edaa32','#ffda53','#fff3ac']:['#235331','#448328','#87c737','#d5f86c']
    ctx.save();ctx.translate(x,y)
    ctx.beginPath();ctx.rect(-9,-9-h,18,18+h);ctx.clip()
    ellipse(ctx,0,3,7,3.5,'#233d2466')
    ctx.translate(0,-h)
    const zone=terrain(i)
    if(zone!==tiers[0]){
      bundle(ctx,zone===tiers[1],rand()<.5,gold)
      ctx.restore()
      return
    }
    ctx.rotate((rand()-.5)*1.25)
    ellipse(ctx,0,1,7,3.6,'#233b25')
    for(let k=0;k<13;k++){
      const dx=rand()*6-3,dy=3-k*.49,span=3+rand()*3
      const slope=rand()*4-2
      line(ctx,dx-span,dy+slope,dx+span,dy-slope,shades[Math.floor(k/4)],1.9)
      if(k%3===0)line(ctx,dx,dy,dx+span,dy-3,shades[3],1.2)
    }
    ctx.restore()
  }
  harvest(ids,paid){
    const grass=this.grass.getContext('2d')
    for(const i of ids){
      this.mark(i);this.falling.delete(i)
      const p=centerOf(i);grass.clearRect(p.x-S/2,p.y-S/2,S,S)
    }
    if(paid){
      const last=this.labels.at(-1)
      if(last&&last.life>.8)last.value+=paid
      else this.labels.push({x:DEPOT.x,y:DEPOT.y+100,value:paid,life:1.55,lucky:true})
    }
  }
  depot(ctx){
    const {x,y,rx,ry}=DEPOT
    ctx.save();ctx.translate(x,y)
    const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
    const dark='#392d24',oak='#b76c38',gold='#ffd46b'
    round(ctx,-rx,-ry,2*rx,2*ry,9,'#64492d88')
    round(ctx,-53,-36,106,77,6,'#ac8c55')
    for(let j=0;j<6;j++)rect(-46+j*17,20,10,15,'#edc576')
    rect(-42,-29,84,54,dark)
    for(let j=0;j<5;j++)rect(-39,-26+j*10,78,8,j%2?oak:'#cd8546')
    rect(-15,-11,30,36,dark);rect(-10,-6,20,30,'#221f1b')
    for(const x of [-35,19]){
      rect(x,-10,16,19,dark);rect(x+2,-8,12,13,gold)
      rect(x+7,-8,2,14,oak);rect(x,0,16,2,oak)
    }
    rect(24,-46,13,28,dark);rect(21,-47,19,6,'#897361')
    for(let i=0;i<5;i++){
      const w=30+i*18
      rect(-w/2,-48+i*6,w,10,dark)
      rect(-w/2+3,-47+i*6,w-6,5,['#ffab63','#ed7846','#cc5332','#b5412c','#933329'][i])
    }
    rect(-16,-28,32,17,dark);rect(-14,-26,28,13,'#324d32')
    ctx.fillStyle=gold;ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText('SELL',0,-15)
    ctx.restore()
  }
  courier(ctx,d,time){
    const y=d.y-25+Math.sin(time*5+d.x*.02)*1.6
    ellipse(ctx,d.x,d.y+3,12,5,'#132b2766')
    if(d.count){
      const x=d.x
      for(const side of [-1,1])line(ctx,x+side*4,y+3,x+side*8,y+15,'#253538',2)
      round(ctx,x-10,y+13,20,12,3,'#222f28')
      round(ctx,x-8,y+15,16,8,1,'#cd813d')
      for(let j=-1;j<=1;j++)line(ctx,x+j*5,y+16,x+j*5+2,y+10,'#b3ea62',3)
      line(ctx,x-9,y+17,x+9,y+17,'#ffe196',2)
    }
    sprite(ctx,'drone',d.x,y,31,0,time)
  }
  feedback(ctx,a,time){
    if(a.b.m.load){
      const fill=Math.min(1,a.b.m.load.length/a.limit)
      round(ctx,a.x-15,a.y+18,30,6,3,'#172821')
      ctx.fillStyle=fill===1?'#ffc65a':'#b8e889'
      ctx.fillRect(a.x-13,a.y+20,26*fill,2)
    }
    const b=a.b
    if(b.heat<1&&!b.hot)return
    const x=a.x-20,y=a.y-34
    round(ctx,x-2,y-2,44,9,3,'#22271e')
    ctx.fillStyle=b.hot||b.heat>=75?'#ff5337':'#ffc658';ctx.fillRect(x,y,b.heat*.4,5)
    if(!b.hot)return
    if(this.state.settings.effects)for(let k=0;k<6;k++){
      const u=(time*1.6+k/6)%1
      ctx.globalAlpha=1-u
      ellipse(ctx,a.x+Math.sin(k*5+u*4)*10,a.y-7-u*44,4+6*u,5+6*u,'#ddd8c8')
    }
    ctx.globalAlpha=1
  }
  fieldEquipment(ctx,field,time){
    const draw=(kind,i,ghost=false)=>{
      const {x,y}=centerOf(i),spec=equipment[kind],r=spec.radius*S
      const color=ghost&&!field.valid()?'#ff8b79':spec.color
      ctx.save();ctx.translate(x,y)
      if(ghost||field?.site?.i===i){
        ctx.fillStyle=color+'3a';ctx.strokeStyle=color;ctx.lineWidth=2
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.stroke()
        if(ghost)ctx.globalAlpha=.8
      }
      const seed=kind==='seed',jets=kind==='rotor'?4:2
      ellipse(ctx,0,4,13,6,'#14372577')
      round(ctx,-10,-6,20,14,4,'#17322d')
      round(ctx,-8,-6,16,11,3,seed?'#a56231':'#396b78')
      round(ctx,-7,-6,14,3,1,color)
      if(seed){
        round(ctx,-8,-12,16,9,2,'#432f20')
        for(let k=0;k<6;k++){ctx.fillStyle=k%2?color:'#fff4bb';ctx.fillRect(-6+k%3*4,-11+Math.floor(k/3)*3,3,2)}
      }else{
        line(ctx,0,-3,0,-13,'#172d33',6)
        line(ctx,0,-3,0,-13,'#9ccac6',3)
        ctx.save();ctx.translate(0,-12);ctx.rotate(time*2)
        for(let k=0;k<jets;k++){
          line(ctx,0,0,10,0,'#1b3934',6);line(ctx,0,0,10,0,color,3)
          ctx.rotate(Math.PI*2/jets)
        }
        ctx.restore()
        ellipse(ctx,0,-12,3,3,'#ecfbf8')
      }
      if(!ghost&&this.state.settings.effects){
        for(let j=0;j<jets*6;j++){
          const f=(time*1.35+j/12)%1,angle=time*2+Math.PI*2*j/jets-f*1.6
          const d=f*r
          ctx.globalAlpha=(1-f)*.88
          ctx.fillStyle=j%3?color:'#fffde6'
          ctx.fillRect(Math.cos(angle)*d,Math.sin(angle)*d-10-14*Math.sin(f*Math.PI),3,3)
        }
      }
      ctx.restore()
    }
    for(const t of this.state.sites)draw(t.kind,t.i)
    if(field?.kind&&field.hover>=0&&field.hover<TOTAL_CELLS)draw(field.kind,field.hover,true)
  }
  frame(sim,dt,camera,field){
    const ctx=this.ctx,{x,y,width,height}=camera;
    ctx.setTransform(this.canvas.width/width,0,0,this.canvas.height/height,-x*this.canvas.width/width,-y*this.canvas.height/height);
    ctx.fillStyle='#213c2d';ctx.fillRect(x,y,width,height)
    ctx.drawImage(this.ground,x,y,width,height,x,y,width,height);
    for(const i of this.falling)if(!sim.landing.has(i)){
      this.pile(this.grass.getContext('2d'),i);this.falling.delete(i)
    }
    ctx.drawImage(this.grass,x,y,width,height,x,y,width,height);
    this.depot(ctx)
    this.fieldEquipment(ctx,field,sim.time)
    for(const [i,t] of sim.landing)this.pile(ctx,i,this.state.settings.effects?Math.sin(Math.PI*(t-sim.time)/landingTime)*14:0)
    {
      for(const e of sim.effects)effect(ctx,e)
      for(const s of sim.shots)sprite(ctx,'blade',s.x,s.y,shot.width,Math.atan2(s.uy,s.ux),sim.time)
      for(const a of sim.actors){machineArt(ctx,a.b,sim.time);this.feedback(ctx,a,sim.time)}
      for(const d of this.state.garage.air.ships)if(d.returning||d.count||d.target>=0)this.courier(ctx,d,sim.time)
    }
    for(const p of this.particles){
      p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.exp(-dt*3);p.vy+=65*dt;p.angle+=p.spin*dt;
      ctx.save();ctx.globalAlpha=Math.min(1,Math.max(0,p.life*2));ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-1,p.size,2.5);ctx.restore();
    }
    this.particles=this.particles.filter(p=>p.life>0);
    for(const p of this.labels){
      p.life-=dt;p.y-=25*dt;
      ctx.save();ctx.globalAlpha=Math.min(1,Math.max(0,p.life*2.7));ctx.font='bold 17px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#253c28';const label=(p.lucky?'✦ ':'')+'+'+p.value;ctx.strokeText(label,p.x,p.y);ctx.fillStyle=p.lucky?'#fff3a8':'#f9e3a1';ctx.fillText(label,p.x,p.y);ctx.restore();
    }
    this.labels=this.labels.filter(p=>p.life>0);
    this.drawMinimap(sim,camera);
  }
  drawMinimap(sim,camera){
    if(!this.minimap)return;
    const c=this.minimap,ctx=c.getContext('2d'),w=c.width,h=c.height;
    const sx=w/W,sy=h/H;
    ctx.imageSmoothingEnabled=false;ctx.fillStyle='#223d29';ctx.fillRect(0,0,w,h);
    ctx.drawImage(this.mapLayer,M*sx,M*sy,COLS*S*sx,ROWS*S*sy);
    const {left,right,top,bottom}=this.box
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(left*sx,top*sy,(right-left)*sx,(bottom-top)*sy)
    ctx.fillStyle='#10271ff2';ctx.fill('evenodd')
    ctx.strokeStyle='#e1b273';ctx.strokeRect(left*sx,top*sy,(right-left)*sx,(bottom-top)*sy)
    ctx.fillStyle='#fff2b314';ctx.fillRect(camera.x*sx,camera.y*sy,camera.width*sx,camera.height*sy);
    ctx.strokeStyle='#fff5cd';ctx.lineWidth=1.5;ctx.strokeRect(camera.x*sx+.5,camera.y*sy+.5,Math.min(w-1,camera.width*sx),Math.min(h-1,camera.height*sy));
    round(ctx,DEPOT.x*sx-6,DEPOT.y*sy-5,12,10,2,'#183228')
    round(ctx,DEPOT.x*sx-4,DEPOT.y*sy-3,8,6,1,'#ffde61')
    if(this.state.looseCount<=80&&this.state.looseCount){
      for(let i=0;i<TOTAL_CELLS;i++)if(this.state.loose[i]){
        const p=centerOf(i);ellipse(ctx,p.x*sx,p.y*sy,2,2,dropColor(i))
      }
    }
    for(const d of this.state.garage.air.ships)if(d.returning||d.count||d.target>=0)ellipse(ctx,d.x*sx,d.y*sy,2.5,2.5,'#7cffff')
    for(const site of this.state.sites){
      const p=centerOf(site.i)
      ellipse(ctx,p.x*sx,p.y*sy,2,2,equipment[site.kind].color)
    }
    for(const helper of sim.helpers)ellipse(ctx,helper.x*sx,helper.y*sy,2,2,'#f3c76e');

    ellipse(ctx,sim.player.x*sx,sim.player.y*sy,3,3,'#fff7dd');
  }
}
