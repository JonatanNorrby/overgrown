import { WORLD, TOTAL_CELLS, fieldConfig, equipment } from './config.js?v=0.2.0';
import { cellsInRadius, centerOf, nearestUncut, densePatch } from './field.js?v=0.2.0';
import { cutCells, claimField } from './state.js?v=0.2.0';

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
  constructor(state, onCut, onComplete, onWork=()=>{}) {
    this.state=state; this.onCut=onCut; this.onComplete=onComplete; this.onWork=onWork;
    this.reset();
  }
  reset() {
    this.player=mover(WORLD.width/2,WORLD.height/2);
    this.helpers=[];
    this.finished=this.state.bonusClaimed;
    this.stage=fieldConfig(this.state.fieldIndex);
    this.dense=Array.from({length:TOTAL_CELLS},(_,i)=>densePatch(this.stage,this.state.seed,i));
  }
  cut(actor,radius,dt,bladePower){
    const indices=cellsInRadius(actor.x,actor.y,radius).filter(i=>!this.state.cut[i]);
    if(!indices.length)return;
    const complete=[], partial=[];
    for(const i of indices){
      if(!this.dense[i]){complete.push(i);continue;}
      // Contact is measured in seconds, not frames. Several passes accumulate.
      const progress=this.state.work[i]+dt*bladePower/this.stage.denseTime;
      if(progress>=1){complete.push(i);continue;}
      this.state.work[i]=progress;partial.push(i);
    }
    if(partial.length)this.onWork(partial);
    if(complete.length){
      const result=cutCells(this.state,complete);
      this.onCut(complete,result,actor);
    }
  }
  step(dt,input){
    if(this.finished)return;
    const gear=equipment(this.state.levels);
    const dir=input.direction();
    const target=dir?{x:this.player.x+dir.x*100,y:this.player.y+dir.y*100}:input.pointer;
    if(target){
      const bounded={x:clamp(target.x,WORLD.margin,WORLD.width-WORLD.margin),y:clamp(target.y,WORLD.margin,WORLD.height-WORLD.margin)};
      move(this.player,bounded,gear.speed,dt);
      this.cut(this.player,gear.radius,dt,gear.bladePower);
    }
    while(this.helpers.length<gear.helpers){
      const i=this.helpers.length;
      this.helpers.push(mover(WORLD.margin+40+i*20,WORLD.margin+35));
    }
    const reserved=new Set();
    for(const helper of this.helpers){
      if(helper.target<0||this.state.cut[helper.target]||reserved.has(helper.target)){
        helper.target=nearestUncut(this.state.cut,helper.x,helper.y,reserved);
        // More buddies than remaining patches can assist on an occupied patch.
        if(helper.target<0)helper.target=nearestUncut(this.state.cut,helper.x,helper.y);
      }
      if(helper.target<0)continue;
      reserved.add(helper.target);
      move(helper,centerOf(helper.target),gear.helperSpeed,dt);
      this.cut(helper,gear.helperRadius,dt,gear.bladePower);
    }
    if(claimField(this.state)){
      this.finished=true;this.onComplete();
    }
  }
}
