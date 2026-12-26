import { WORLD, TOTAL_CELLS, fieldConfig, equipment } from './config.js?v=0.4.0';
import { cellsInRadius, centerOf, nearestUncut, densePatch, isolated, borderCells } from './field.js?v=0.4.0';
import { cutCells, claimField } from './state.js?v=0.4.0';

function mover(x,y) { return {x,y,angle:-Math.PI/2,target:-1}; }
function move(actor,target,speed,dt){
  const dx=target.x-actor.x,dy=target.y-actor.y,d=Math.hypot(dx,dy);
  if(d<.1)return false;
  const step=Math.min(d,speed*dt);
  actor.x+=dx/d*step;actor.y+=dy/d*step;actor.angle=Math.atan2(dy,dx);
  return true;
}
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export class Simulation {
  constructor(state, onCut, onComplete, onWork=()=>{}, onMove=()=>{}) {
    this.state=state; this.onCut=onCut; this.onComplete=onComplete; this.onWork=onWork;this.onMove=onMove;
    this.reset();
  }
  reset() {
    this.player=mover(this.state.player.x,this.state.player.y);
    this.helpers=[]; this.drone=null;
    this.sweepCooldown=0;this.sweepFlash=0;this.rakeTimer=0;this.edgeTimer=0;this.edgeIndex=0;
    this.streakCount=0;this.streakTimer=0;
    this.finished=this.state.bonusClaimed;
    this.stage=fieldConfig(this.state.fieldIndex);
    this.dense=Array.from({length:TOTAL_CELLS},(_,i)=>densePatch(this.stage,this.state.seed,i));
  }
  harvest(indices,actor,player=false){
    const fresh=indices.filter(i=>!this.state.cut[i]);
    if(!fresh.length)return;
    const result=cutCells(this.state,fresh);
    if(player&&this.state.levels.streak&&result.count){
      this.streakTimer=2;this.streakCount+=result.count;
      if(this.streakCount>=40){
        const bonus=Math.floor(this.streakCount/40)*30*this.stage.value;
        this.streakCount%=40;this.state.coins+=bonus;result.earnings+=bonus;
      }
    }
    this.onCut(fresh,result,actor);
  }
  cut(actor,radius,dt,instant=false,player=false){
    const indices=cellsInRadius(actor.x,actor.y,radius).filter(i=>!this.state.cut[i]);
    if(!indices.length)return;
    const complete=[], partial=[];
    for(const i of indices){
      if(instant||!this.dense[i]){complete.push(i);continue;}
      const progress=this.state.work[i]+dt/this.stage.denseTime;
      if(progress>=1){complete.push(i);continue;}
      this.state.work[i]=progress;partial.push(i);
    }
    if(partial.length)this.onWork(partial);
    if(complete.length)this.harvest(complete,actor,player);
  }
  step(dt,input){
    if(this.finished)return;
    const gear=equipment(this.state.levels),p=this.player,cut=this.state.cut;
    this.sweepCooldown=Math.max(0,this.sweepCooldown-dt);
    this.sweepFlash=Math.max(0,this.sweepFlash-dt);
    this.streakTimer=Math.max(0,this.streakTimer-dt);
    if(!this.streakTimer)this.streakCount=0;
    const dir=input.direction();
    const target=dir?{x:p.x+dir.x*100,y:p.y+dir.y*100}:input.pointer;
    if(target){
      const bounded={x:clamp(target.x,WORLD.margin,WORLD.width-WORLD.margin),y:clamp(target.y,WORLD.margin,WORLD.height-WORLD.margin)};
      if(move(p,bounded,gear.speed,dt)){this.state.player={x:p.x,y:p.y};this.onMove();}
      this.cut(p,gear.radius,dt,gear.brush,true);
      if(gear.wings){
        const offset=gear.radius+12,dx=Math.sin(p.angle)*offset,dy=-Math.cos(p.angle)*offset;
        for(const sign of [-1,1])this.cut({x:p.x+dx*sign,y:p.y+dy*sign},24,dt,gear.brush,true);
      }
    }
    if(input.sweep&&gear.sweep&&!this.sweepCooldown){
      this.sweepCooldown=12;this.sweepFlash=.6;this.sweepOrigin={x:p.x,y:p.y};this.cut(p,145,dt,true,true);
    }
    if(gear.rake){
      this.rakeTimer-=dt;
      if(this.rakeTimer<=0){this.rakeTimer=.25;const i=cellsInRadius(p.x,p.y,150).find(i=>!cut[i]&&isolated(cut,i));if(i!==undefined)this.harvest([i],centerOf(i),true);}
    }
    while(this.helpers.length<gear.helpers){
      const i=this.helpers.length;this.helpers.push(mover(p.x+(i+1)*25,p.y));
    }
    const reserved=new Set();
    for(const helper of this.helpers){
      if(helper.target<0||cut[helper.target]||reserved.has(helper.target)){
        helper.target=nearestUncut(cut,helper.x,helper.y,reserved);
        if(helper.target<0)helper.target=nearestUncut(cut,helper.x,helper.y);
      }
      if(helper.target<0)continue;
      reserved.add(helper.target);
      move(helper,centerOf(helper.target),gear.helperSpeed,dt);
      this.cut(helper,gear.helperRadius,dt,gear.brush);
    }
    if(gear.edge){
      this.edgeTimer-=dt;
      if(this.edgeTimer<=0){
        this.edgeTimer=.22;
        while(this.edgeIndex<borderCells.length&&cut[borderCells[this.edgeIndex]])this.edgeIndex++;
        if(this.edgeIndex<borderCells.length){const i=borderCells[this.edgeIndex++];this.harvest([i],centerOf(i));}
      }
    }
    if(gear.drone){
      if(!this.drone)this.drone=mover(p.x,p.y);
      const d=this.drone;
      if(d.target<0||cut[d.target]){
        // Prefer isolated missed tufts; fall back to ordinary grass.
        let best=-1,dist=Infinity;
        for(let i=0;i<TOTAL_CELLS;i++)if(!cut[i]&&isolated(cut,i)){const c=centerOf(i),ds=(c.x-d.x)**2+(c.y-d.y)**2;if(ds<dist){best=i;dist=ds;}}
        d.target=best<0?nearestUncut(cut,d.x,d.y,reserved):best;
        if(d.target<0)d.target=nearestUncut(cut,d.x,d.y);
      }
      if(d.target>=0){move(d,centerOf(d.target),460,dt);this.cut(d,40,dt,true);}
    }
    if(claimField(this.state)){this.finished=true;this.onComplete();}
  }
}
