import {bounds} from './lawn.js?v=0.8.0'
import { machineArt,effect,sprite } from './art.js?v=0.8.0';
import { DEPOT, WORLD, COLS, ROWS, TOTAL_CELLS, terrain,lawnStyle } from './config.js?v=0.8.0';
import { centerOf, seeded, densePatch, cellRandom, goldenClover } from './field.js?v=0.8.0';

const {width:W,height:H,margin:M,cell:S}=WORLD;
const makeLayer=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c;};
function ellipse(ctx,x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
function round(ctx,x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function line(ctx,x1,y1,x2,y2,c,w=1){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}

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
    const map=this.mapLayer.getContext('2d');map.fillStyle='#426730';map.fillRect(0,0,COLS,ROWS);map.fillStyle='#b9cc83';
    this.falling=new Set()
    for(let i=0;i<TOTAL_CELLS;i++)if(this.state.cut[i]){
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
    const map=this.mapLayer.getContext('2d')
    map.fillStyle='#426730'
    for(const i of ids){
      this.paintGrassCell(i);map.fillRect(i%COLS,Math.floor(i/COLS),1,1)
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
    const thick=this.dense[i],trim=Math.min(2,Math.floor(this.state.work[i]*3));
    this.trim[i]=trim;
    const palette=this.stage.palette;
    const patch=(Math.sin(x*.024+Math.cos(y*.02)*2)+Math.cos(y*.032+x*.012))*0.5;
    ctx.save();ctx.beginPath();ctx.rect(x,y,S,S);ctx.clip();
    ctx.fillStyle=thick?['#394c2b','#58633b','#758b48'][trim]:palette[patch>.2?1:0];
    ctx.fillRect(x,y,S,S);
    const blades=thick?28-trim*7:20;
    for(let j=0;j<blades;j++){
      const bx=x+rand()*S,by=y+rand()*S;
      const bl=(thick?8+rand()*12:5+rand()*9)*(1-trim*.28),lean=(rand()-.5)*(thick?10:8);
      ctx.fillStyle=(thick?['#40512d','#5f7133','#8b9b48','#b4a05b','#d5ba72']:['#315b35',palette[0],palette[1],palette[2],'#a2bf69'])[Math.floor(rand()*5)];
      ctx.beginPath();ctx.moveTo(bx-1.6,by+2);ctx.quadraticCurveTo(bx-2,by-bl*.55,bx+lean,by-bl);ctx.quadraticCurveTo(bx+1,by-bl*.35,bx+1.4,by+2);ctx.fill();
    }
    if(thick && trim<2 && rand()<.62){
      // Ochre seed heads make the dense patches readable even at small sizes.
      const fx=p.x+(rand()-.5)*8,fy=p.y+(rand()-.5)*8;
      line(ctx,fx,fy+4,fx+1,fy-5,'#ada66d',1.2);
      ellipse(ctx,fx+1,fy-5,1.3,2.4,'#e1c888');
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
    const grass=this.grass.getContext('2d'),map=this.mapLayer.getContext('2d');map.fillStyle='#b9cc83';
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
    map.fillStyle=this.state.loose[i]?'#ffad38':'#b9cc83'
    map.fillRect(i%COLS,Math.floor(i/COLS),1,1)
  }
  pile(ctx,i,h=0){
    const p=centerOf(i),x=p.x+(i%5)-2,y=p.y+(i%3)-1
    ctx.fillStyle='#32401d66';ctx.fillRect(x-6,y+2,13,4)
    ctx.fillStyle='#494920';ctx.fillRect(x-6,y-h,12,4);ctx.fillRect(x-4,y-h-3,8,4)
    ctx.fillStyle=goldenClover(this.state.seed,i)?'#ffcd37':'#e5ad46'
    ctx.fillRect(x-5,y-h,10,2);ctx.fillRect(x-3,y-h-3,5,3)
    ctx.fillStyle='#fff3a0';ctx.fillRect(x-2,y-h-4,3,2);ctx.fillRect(x+2,y-h-1,2,2)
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
  feedback(ctx,a,time){
    const b=a.b
    if(b.heat<1&&!b.hot)return
    const x=a.x-20,y=a.y-34
    round(ctx,x-2,y-2,44,9,3,'#22271e')
    ctx.fillStyle=b.hot||b.heat>=75?'#ff5337':'#ffc658';ctx.fillRect(x,y,b.heat*.4,5)
    if(!b.hot)return
    ctx.strokeStyle='#ff5533';ctx.lineWidth=3;ctx.beginPath()
    ctx.arc(a.x,a.y,26,0,Math.PI*2);ctx.stroke()
    if(this.state.settings.effects)for(let k=0;k<6;k++){
      const u=(time*1.6+k/6)%1
      ctx.globalAlpha=1-u
      ellipse(ctx,a.x+Math.sin(k*5+u*4)*10,a.y-7-u*44,4+6*u,5+6*u,'#ddd8c8')
    }
    ctx.globalAlpha=1
  }
  frame(sim,dt,camera){
    const ctx=this.ctx,{x,y,width,height}=camera;
    ctx.setTransform(this.canvas.width/width,0,0,this.canvas.height/height,-x*this.canvas.width/width,-y*this.canvas.height/height);
    ctx.drawImage(this.ground,x,y,width,height,x,y,width,height);
    for(const i of this.falling)if(!sim.landing.has(i)){
      this.pile(this.grass.getContext('2d'),i);this.falling.delete(i)
    }
    ctx.drawImage(this.grass,x,y,width,height,x,y,width,height);
    this.depot(ctx)
    for(const [i,t] of sim.landing)this.pile(ctx,i,this.state.settings.effects?Math.sin(Math.PI*(t-sim.time)/.23)*14:0)
    {
      for(const e of sim.effects)effect(ctx,e)
      for(const s of sim.shots)sprite(ctx,'blade',s.x,s.y,27,0,sim.time)
      for(const a of sim.actors){machineArt(ctx,a.b,sim.time);this.feedback(ctx,a,sim.time)}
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
        const p=centerOf(i);ellipse(ctx,p.x*sx,p.y*sy,2,2,'#fb8029')
      }
    }
    for(const helper of sim.helpers)ellipse(ctx,helper.x*sx,helper.y*sy,2,2,'#f3c76e');

    ellipse(ctx,sim.player.x*sx,sim.player.y*sy,3,3,'#fff7dd');
  }
}
