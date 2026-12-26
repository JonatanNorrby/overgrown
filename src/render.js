import { WORLD, COLS, ROWS, TOTAL_CELLS, fieldConfig, equipment } from './config.js?v=0.2.0';
import { centerOf, seeded, densePatch, cellRandom } from './field.js?v=0.2.0';

const {width:W,height:H,margin:M,cell:S}=WORLD;
const makeLayer=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c;};
function ellipse(ctx,x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
function round(ctx,x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function line(ctx,x1,y1,x2,y2,c,w=1){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}

export class Renderer {
  constructor(canvas,state){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.state=state;
    this.ground=makeLayer();this.grass=makeLayer();this.particles=[];this.labels=[];
    this.rebuild();
  }
  rebuild(){
    this.particles=[];this.labels=[];
    this.drawGround();this.drawGrass();
  }
  drawGround(){
    const ctx=this.ground.getContext('2d'), rand=seeded(this.state.seed+20);
    const palette=fieldConfig(this.state.fieldIndex).palette;
    ctx.fillStyle='#758450';ctx.fillRect(0,0,W,H);
    // Warm gravel edging and a freshly mown, subtly striped lawn.
    ctx.fillStyle='#acaa7f';ctx.fillRect(M-7,M-7,COLS*S+14,ROWS*S+14);
    ctx.fillStyle='#665f41';ctx.fillRect(M-2,M-2,COLS*S+4,ROWS*S+4);
    ctx.save();ctx.beginPath();ctx.rect(M,M,COLS*S,ROWS*S);ctx.clip();
    ctx.fillStyle=palette[3];ctx.fillRect(M,M,COLS*S,ROWS*S);
    for(let i=0;i<16;i++){
      ctx.fillStyle=i%2?'#ffffff0d':'#395c2710';
      ctx.fillRect(M+i*58,M,58,ROWS*S);
    }
    for(let i=0;i<6200;i++){
      const x=M+rand()*COLS*S,y=M+rand()*ROWS*S;
      line(ctx,x,y,x+1+rand()*3,y-1-rand()*3,rand()>.5?'#e7e9ab30':'#38642824',.8+rand());
    }
    ctx.restore();
    // Pebbles and little flowering plants along the border.
    for(let i=0;i<300;i++){
      const side=i%4, x=side<2?rand()*W:(side===2?rand()*22:W-rand()*22),y=side<2?(side===0?rand()*22:H-rand()*22):rand()*H;
      ellipse(ctx,x+1,y+2,2+rand()*3,1+rand()*2,'#35442b42');
      ellipse(ctx,x,y,1+rand()*3,1+rand()*2,rand()>.45?'#b4b094':'#8c9176');
    }
    for(let i=0;i<80;i++){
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
  }
  drawGrass(){
    const ctx=this.grass.getContext('2d');
    this.stage=fieldConfig(this.state.fieldIndex);
    this.dense=Array.from({length:TOTAL_CELLS},(_,i)=>densePatch(this.stage,this.state.seed,i));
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
    ctx.restore();
  }
  wear(indices){
    for(const i of indices){
      const trim=Math.min(2,Math.floor(this.state.work[i]*3));
      if(!this.state.cut[i] && trim!==this.trim[i])this.paintGrassCell(i);
    }
  }
  cut(indices,result,actor){
    const grass=this.grass.getContext('2d');
    for(const i of indices){
      const p=centerOf(i);grass.clearRect(p.x-S/2,p.y-S/2,S,S);
      if(!this.state.settings.effects || this.particles.length>=350)continue;
      for(let j=0;j<3;j++){
        const angle=Math.random()*Math.PI*2,speed=30+Math.random()*90;
        this.particles.push({x:p.x,y:p.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:.45+Math.random()*.4,size:2+Math.random()*3,angle,spin:Math.random()*9-4,color:['#e4efac','#758f3f','#b4d774','#456e32'][Math.floor(Math.random()*4)]});
      }
    }
    if(this.state.settings.effects && this.labels.length<18 && result.earnings>0){
      const previous=this.labels.at(-1);
      if(previous&&previous.life>.65&&Math.hypot(previous.x-actor.x,previous.y-actor.y)<52){previous.value+=result.earnings;previous.lucky=previous.lucky||result.lucky>0;}
      else this.labels.push({x:actor.x,y:actor.y-18,value:result.earnings,life:1,lucky:result.lucky>0});
    }
  }
  drawMower(actor,radius,helper=false){
    const ctx=this.ctx,x=actor.x,y=actor.y;
    ctx.save();ctx.translate(x,y);
    ctx.strokeStyle=helper?'#e9eb9b40':'#f4fbd19d';ctx.lineWidth=1.5;ctx.setLineDash([3,5]);
    ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    ctx.rotate(actor.angle+Math.PI/2);
    const size=helper?.72:1;ctx.scale(size,size);
    ellipse(ctx,2,5,21,24,'#1c362650');
    // Wheels, cutting deck, chassis, central engine and handle.
    for(const [wx,wy] of [[-16,-11],[16,-11],[-16,11],[16,11]]){
      round(ctx,wx-4,wy-6,8,12,2,'#26392b');line(ctx,wx-2,wy-3,wx+2,wy-3,'#526152',1.1);line(ctx,wx-2,wy+1,wx+2,wy+1,'#526152',1.1);
    }
    round(ctx,-15,-19,30,38,7,'#263c31');
    round(ctx,-13,-18,26,34,6,helper?'#d9b966':'#e6b958');
    round(ctx,-11,-16,22,6,3,'#f3d683');
    round(ctx,-8,-7,16,19,4,'#44483b');
    round(ctx,-6,-5,12,14,3,'#7c8470');
    for(let i=0;i<3;i++)line(ctx,-4,i*3-2,4,i*3-2,'#394d3e',1);
    ellipse(ctx,5,10,3,3,'#dfd9b7');
    if(!helper){
      line(ctx,-10,12,-9,25,'#222e26',2.5);
      line(ctx,10,12,9,25,'#222e26',2.5);
      line(ctx,-9,25,9,25,'#e3e5b3',3);
    }else{
      ellipse(ctx,0,-12,2.5,2.5,'#e8ff91');
    }
    ctx.restore();
  }
  frame(sim,dt){
    const ctx=this.ctx;
    ctx.drawImage(this.ground,0,0);ctx.drawImage(this.grass,0,0);
    const gear=equipment(this.state.levels);
    if(!sim.finished){
      for(const helper of sim.helpers)this.drawMower(helper,gear.helperRadius,true);
      this.drawMower(sim.player,gear.radius);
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
  }
}
