import { WORLD, COLS, TOTAL_CELLS, ABILITIES, fieldConfig, equipment } from './config.js?v=0.5.0';
import { cellsInRadius, cellsInCone, centerOf, nearestUncut, densePatch, isolated, borderCells } from './field.js?v=0.5.0';
import { cutCells, claimField } from './state.js?v=0.5.0';

function mover(x,y) { return {x,y,angle:-Math.PI/2,target:-1,pulse:0,flash:0}; }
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
    this.helpers=[];this.drone=null;this.edgeBot=null;
    this.sweepFlash=0;this.flameTime=0;this.embers=new Map();
    this.rakeTimer=0;this.edgeTimer=0;this.edgeIndex=0;
    this.overdriveCount=0;this.overdriveTime=0;
    this.finished=this.state.bonusClaimed;
    this.stage=fieldConfig(this.state.fieldIndex);
    this.dense=Array.from({length:TOTAL_CELLS},(_,i)=>densePatch(this.stage,this.state.seed,i));
  }
  get sweepCooldown(){return this.state.timers.sweep;}
  get flameCooldown(){return this.state.timers.flame;}
  playerRadius(gear){return gear.radius+(this.overdriveTime>0?ABILITIES.overdrive.radius:0);}
  harvest(indices,actor,player=false){
    const fresh=indices.filter(i=>!this.state.cut[i]);
    if(!fresh.length)return;
    const result=cutCells(this.state,fresh);
    if(player&&this.state.levels.overdrive&&result.count){
      this.overdriveCount+=result.count;
      if(this.overdriveCount>=ABILITIES.overdrive.patches){
        this.overdriveCount%=ABILITIES.overdrive.patches;
        this.overdriveTime=ABILITIES.overdrive.duration;
      }
    }
    this.onCut(fresh,result,actor);
  }
  contact(indices,actor,dt,power=1,player=false){
    const complete=[],partial=[];
    for(const i of indices){
      if(this.state.cut[i])continue;
      if(!this.dense[i]){complete.push(i);continue;}
      const progress=this.state.work[i]+dt*power/this.stage.denseTime;
      if(progress>=1){complete.push(i);continue;}
      this.state.work[i]=progress;partial.push(i);
    }
    if(partial.length)this.onWork(partial);
    if(complete.length)this.harvest(complete,actor,player);
    return partial;
  }
  cut(actor,radius,dt,power=1,player=false){
    return this.contact(cellsInRadius(actor.x,actor.y,radius),actor,dt,power,player);
  }
  tickAbilities(dt,input,gear){
    const p=this.player,timers=this.state.timers,A=ABILITIES;
    for(const id of ['flame','sweep'])if(timers[id]>0){timers[id]=Math.max(0,timers[id]-dt);this.onMove();}
    this.sweepFlash=Math.max(0,this.sweepFlash-dt);
    this.overdriveTime=Math.max(0,this.overdriveTime-dt);
    if(input.sweep&&gear.sweep&&!timers.sweep){
      timers.sweep=A.sweep.cooldown;this.onMove();this.sweepFlash=.6;this.sweepOrigin={x:p.x,y:p.y};
      this.cut(p,A.sweep.radius,A.sweep.contact,gear.playerPower,true);
    }
    if(input.flame&&gear.flame&&!timers.flame){
      timers.flame=A.flame.cooldown;this.onMove();this.flameTime=A.flame.duration;
    }
    if(this.flameTime>0){
      const seconds=Math.min(dt,this.flameTime);this.flameTime=Math.max(0,this.flameTime-dt);
      const indices=cellsInCone(p.x,p.y,p.angle,A.flame.range,A.flame.angle);
      const partial=this.contact(indices,p,seconds,A.flame.power,true);
      if(gear.embers)for(const i of partial)this.embers.set(i,1.8);
    }
    for(const [i,time] of this.embers){
      if(this.state.cut[i]||time<=0){this.embers.delete(i);continue;}
      // Lingering ember deals modest contact damage only to scorched cells.
      this.contact([i],centerOf(i),Math.min(time,dt),.25,true);
      this.embers.set(i,time-dt);
    }
  }
  helperTarget(helper,index,gear,reserved){
    const cut=this.state.cut;
    let target=-1;
    if(gear.salvage&&this.state.cutCount>TOTAL_CELLS*.9)target=nearestUncut(cut,helper.x,helper.y,reserved,i=>isolated(cut,i));
    if(target<0&&gear.routing){
      // Divide the width into equal sectors. Fall back to the entire field.
      const sector=i=>Math.min(gear.helpers-1,Math.floor((i%COLS)*gear.helpers/COLS))===index;
      target=nearestUncut(cut,helper.x,helper.y,reserved,sector);
    }
    if(target<0)target=nearestUncut(cut,helper.x,helper.y,reserved);
    if(target<0)target=nearestUncut(cut,helper.x,helper.y);
    return target;
  }
  tickCrew(dt,gear){
    const p=this.player,cut=this.state.cut;
    while(this.helpers.length<gear.helpers){
      const i=this.helpers.length,h=mover(clamp(p.x+(i+1)*25,WORLD.margin,WORLD.width-WORLD.margin),p.y);
      h.pulse=ABILITIES.pulse.cooldown+i*2;this.helpers.push(h);
      // Reassign patrols if the size of the crew changes.
      for(const helper of this.helpers)helper.target=-1;
    }
    const reserved=new Set();
    for(const [index,helper] of this.helpers.entries()){
      helper.flash=Math.max(0,helper.flash-dt);
      if(helper.target<0||cut[helper.target]||reserved.has(helper.target))helper.target=this.helperTarget(helper,index,gear,reserved);
      if(helper.target<0)continue;
      reserved.add(helper.target);
      move(helper,centerOf(helper.target),gear.helperSpeed,dt);
      this.cut(helper,gear.helperRadius,dt,gear.helperPower);
      if(gear.relay){
        helper.pulse-=dt;
        if(helper.pulse<=0){helper.pulse=ABILITIES.pulse.cooldown;helper.flash=.6;this.cut(helper,ABILITIES.pulse.radius,ABILITIES.pulse.contact,gear.helperPower);}
      }
    }
    if(gear.edge){
      if(!this.edgeBot){const start=centerOf(borderCells[0]);this.edgeBot=mover(start.x,start.y);}
      while(this.edgeIndex<borderCells.length&&cut[borderCells[this.edgeIndex]])this.edgeIndex++;
      if(this.edgeIndex<borderCells.length){
        const i=borderCells[this.edgeIndex],target=centerOf(i);
        move(this.edgeBot,target,135,dt);
        if(Math.hypot(this.edgeBot.x-target.x,this.edgeBot.y-target.y)<1){
          this.edgeTimer+=dt;
          if(this.edgeTimer>=.65){this.edgeTimer=0;this.harvest([i],this.edgeBot);this.edgeIndex++;}
        }
      }
    }
    if(gear.drone){
      if(!this.drone)this.drone=mover(p.x,p.y);
      const d=this.drone;
      if(d.target<0||cut[d.target]){
        let target=-1;
        if(gear.salvage)target=nearestUncut(cut,d.x,d.y,reserved,i=>this.state.work[i]>0);
        if(target<0)target=nearestUncut(cut,d.x,d.y,reserved,i=>isolated(cut,i));
        if(target<0)target=nearestUncut(cut,d.x,d.y,reserved);
        if(target<0)target=nearestUncut(cut,d.x,d.y);
        d.target=target;
      }
      if(d.target>=0){move(d,centerOf(d.target),gear.droneSpeed,dt);this.cut(d,gear.droneRadius,dt,gear.helperPower);}
    }
  }
  step(dt,input){
    if(this.finished)return;
    const gear=equipment(this.state.levels),p=this.player,cut=this.state.cut;
    const dir=input.direction();
    const target=dir?{x:p.x+dir.x*100,y:p.y+dir.y*100}:input.pointer;
    if(target){
      const bounded={x:clamp(target.x,WORLD.margin,WORLD.width-WORLD.margin),y:clamp(target.y,WORLD.margin,WORLD.height-WORLD.margin)};
      if(move(p,bounded,gear.speed,dt)){this.state.player={x:p.x,y:p.y};this.onMove();}
      const radius=this.playerRadius(gear);
      this.cut(p,radius,dt,gear.playerPower,true);
      if(gear.wings){
        const offset=radius+ABILITIES.wings.offset,dx=Math.sin(p.angle)*offset,dy=-Math.cos(p.angle)*offset;
        for(const sign of [-1,1])this.cut({x:p.x+dx*sign,y:p.y+dy*sign},ABILITIES.wings.radius,dt,gear.playerPower,true);
      }
    }
    this.tickAbilities(dt,input,gear);
    if(gear.rake){
      this.rakeTimer-=dt;
      if(this.rakeTimer<=0){this.rakeTimer=ABILITIES.rake.interval;const i=cellsInRadius(p.x,p.y,ABILITIES.rake.range).find(i=>!cut[i]&&isolated(cut,i));if(i!==undefined)this.harvest([i],centerOf(i),true);}
    }
    this.tickCrew(dt,gear);
    if(claimField(this.state)){this.finished=true;this.onComplete();}
  }
}
