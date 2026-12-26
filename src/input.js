import { WORLD } from './config.js?v=0.2.0';
const keys = new Map([['w',[0,-1]],['arrowup',[0,-1]],['s',[0,1]],['arrowdown',[0,1]],['a',[-1,0]],['arrowleft',[-1,0]],['d',[1,0]],['arrowright',[1,0]]]);

export class Input {
  constructor(canvas, canPlay) {
    this.pointer=null; this.held=new Set(); this.canvas=canvas;
    const update=e=>{
      if(!canPlay()) return;
      const r=canvas.getBoundingClientRect();
      this.pointer={x:(e.clientX-r.left)*WORLD.width/r.width,y:(e.clientY-r.top)*WORLD.height/r.height};
    };
    canvas.addEventListener('pointermove',update);
    canvas.addEventListener('pointerdown',e=>{canvas.focus({preventScroll:true});update(e);if(e.pointerType!=='mouse') canvas.setPointerCapture(e.pointerId)});
    canvas.addEventListener('pointerleave',()=>this.pointer=null);
    canvas.addEventListener('pointercancel',()=>this.pointer=null);
    canvas.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse') this.pointer=null});
    window.addEventListener('keydown',e=>{
      const key=e.key.toLowerCase();
      if(!keys.has(key)||!canPlay()||e.target.matches('input,textarea,button,select'))return;
      e.preventDefault();this.pointer=null;this.held.add(key);
    });
    window.addEventListener('keyup',e=>this.held.delete(e.key.toLowerCase()));
    window.addEventListener('blur',()=>this.clear());
  }
  clear(){this.pointer=null;this.held.clear();}
  direction(){
    let x=0,y=0;
    for(const key of this.held){const d=keys.get(key);x+=d[0];y+=d[1];}
    const len=Math.hypot(x,y);
    return len?{x:x/len,y:y/len}:null;
  }
}
