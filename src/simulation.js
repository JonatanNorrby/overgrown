import { WORLD, equipment } from './config.js';
import { cellsInRadius, centerOf, nearestUncut } from './field.js';
import { cutCells, claimField } from './state.js';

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
  constructor(state, onCut, onComplete) {
    this.state=state; this.onCut=onCut; this.onComplete=onComplete;
    this.reset();
  }
  reset() {
    this.player=mover(WORLD.width/2,WORLD.height/2);
    this.helpers=[];
    this.finished=this.state.bonusClaimed;
    this.helperClock=0;
  }
  cut(actor,radius){
    const indices=cellsInRadius(actor.x,actor.y,radius).filter(i=>!this.state.cut[i]);
    if(!indices.length)return;
    const result=cutCells(this.state,indices);
    this.onCut(indices,result,actor);
  }
  step(dt,input){
    if(this.finished)return;
    const gear=equipment(this.state.levels);
    const dir=input.direction();
    const target=dir?{x:this.player.x+dir.x*100,y:this.player.y+dir.y*100}:input.pointer;
    if(target){
      const bounded={x:clamp(target.x,WORLD.margin,WORLD.width-WORLD.margin),y:clamp(target.y,WORLD.margin,WORLD.height-WORLD.margin)};
      move(this.player,bounded,gear.speed,dt);
      this.cut(this.player,gear.radius);
    }
    while(this.helpers.length<gear.helpers){
      const i=this.helpers.length;
      this.helpers.push(mover(WORLD.margin+40+i*20,WORLD.margin+35));
    }
    const reserved=new Set();
    for(const helper of this.helpers){
      if(helper.target<0||this.state.cut[helper.target]||reserved.has(helper.target)){
        helper.target=nearestUncut(this.state.cut,helper.x,helper.y,reserved);
      }
      if(helper.target<0)continue;
      reserved.add(helper.target);
      move(helper,centerOf(helper.target),125+gear.speed*.14,dt);
      this.cut(helper,Math.max(20,gear.radius*.66));
    }
    if(claimField(this.state)){
      this.finished=true;this.onComplete();
    }
  }
}
