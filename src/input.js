const keys = new Map([['w',[0,-1]],['arrowup',[0,-1]],['s',[0,1]],['arrowdown',[0,1]],['a',[-1,0]],['arrowleft',[-1,0]],['d',[1,0]],['arrowright',[1,0]]]);

export class Input {
  constructor(canvas, canPlay,atFence=()=>false,mouseSteering=()=>false) {
    this.pointer=null; this.held=new Set(); this.canvas=canvas; this.flame=false;
    const update=e=>{
      if(!canPlay()||this.held.size)return;
      if(e.pointerType!=='touch'&&!mouseSteering())return;
      // Let the pointer reach the purchase button without steering away.
      if(e.type==='pointermove'&&!e.buttons&&atFence()){this.pointer=null;return}
      const r=canvas.getBoundingClientRect();
      if(r.width>0&&r.height>0)this.pointer={x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};
    };
    canvas.addEventListener('pointermove',update);
    canvas.addEventListener('pointerdown',e=>{canvas.focus({preventScroll:true});update(e);if(e.pointerType!=='mouse') canvas.setPointerCapture(e.pointerId)});
    canvas.addEventListener('pointerleave',()=>this.pointer=null);
    canvas.addEventListener('pointercancel',()=>this.pointer=null);
    canvas.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse') this.pointer=null});
    window.addEventListener('keydown',e=>{
      const key=e.key.toLowerCase();
      if(!canPlay()||e.target.matches('input,textarea,button,select'))return;
      if(key==='q'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();if(!e.repeat)this.flame=true;return;}
      if(!keys.has(key))return;
      e.preventDefault();this.pointer=null;this.held.add(key);
    });
    window.addEventListener('keyup',e=>this.held.delete(e.key.toLowerCase()));
    window.addEventListener('blur',()=>this.clear());
  }
  clear(){this.pointer=null;this.held.clear();this.flame=false;}
  consumeAbilities(){const active={flame:this.flame};this.flame=false;return active;}
  direction(){
    let x=0,y=0;
    for(const key of this.held){const d=keys.get(key);x+=d[0];y+=d[1];}
    const len=Math.hypot(x,y);
    return len?{x:x/len,y:y/len}:null;
  }
}
