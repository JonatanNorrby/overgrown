import { machineArt,effect,sprite } from './art.js?v=0.7.0';
import { DEPOT, WORLD, COLS, ROWS, TOTAL_CELLS, fieldConfig } from './config.js?v=0.7.0';
import { centerOf, seeded, densePatch, cellRandom, goldenClover } from './field.js?v=0.7.0';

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
    this.drawGround();this.drawGrass();
    const map=this.mapLayer.getContext('2d');map.fillStyle='#426730';map.fillRect(0,0,COLS,ROWS);map.fillStyle='#b9cc83';
    this.falling=new Set()
    for(let i=0;i<TOTAL_CELLS;i++)if(this.state.cut[i]){
      this.mark(i)
      if(this.state.loose[i])this.pile(this.grass.getContext('2d'),i)
    }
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
    round(ctx,-rx,-ry,2*rx,2*ry,9,'#17332855')
    ctx.strokeStyle='#ffda65';ctx.lineWidth=4;ctx.setLineDash([12,6]);ctx.strokeRect(-rx,-ry,2*rx,2*ry)
    round(ctx,-82,-ry-27,164,26,5,'#19372b')
    ctx.fillStyle='#ffe483';ctx.textAlign='center';ctx.font='bold 15px system-ui';ctx.fillText('▼  DROP-OFF  ▼',0,-ry-9)
    for(const side of [-1,1])for(let i=-1;i<=1;i++)sprite(ctx,'press',side*(rx+17),i*27,28)
    ctx.restore()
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
    if(!sim.finished){
      for(const e of sim.effects)effect(ctx,e)
      for(const s of sim.shots)sprite(ctx,'blade',s.x,s.y,27,0,sim.time)
      for(const a of sim.actors)machineArt(ctx,a.b,sim.time)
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
    ctx.fillStyle='#fff2b314';ctx.fillRect(camera.x*sx,camera.y*sy,camera.width*sx,camera.height*sy);
    ctx.strokeStyle='#fff5cd';ctx.lineWidth=1.5;ctx.strokeRect(camera.x*sx+.5,camera.y*sy+.5,Math.min(w-1,camera.width*sx),Math.min(h-1,camera.height*sy));
    round(ctx,DEPOT.x*sx-10,1,20,10,2,'#183228')
    round(ctx,DEPOT.x*sx-8,3,16,6,1,'#ffde61')
    if(this.state.looseCount<=80&&this.state.looseCount){
      for(let i=0;i<TOTAL_CELLS;i++)if(this.state.loose[i]){
        const p=centerOf(i);ellipse(ctx,p.x*sx,p.y*sy,2,2,'#fb8029')
      }
    }
    for(const helper of sim.helpers)ellipse(ctx,helper.x*sx,helper.y*sy,2,2,'#f3c76e');

    ellipse(ctx,sim.player.x*sx,sim.player.y*sy,3,3,'#fff7dd');
  }
}
