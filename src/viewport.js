import { WORLD } from './config.js?v=0.3.0';

// Fit the whole existing game world into the available viewport. In portrait,
// turn the view 90 degrees rather than stretching or cropping mowable grass.
export function fitField(width,height){
  const rotated=height>width;
  const scale=Math.min(width/(rotated?WORLD.height:WORLD.width),height/(rotated?WORLD.width:WORLD.height));
  return {rotated,canvasWidth:WORLD.width*scale,canvasHeight:WORLD.height*scale,
    width:(rotated?WORLD.height:WORLD.width)*scale,height:(rotated?WORLD.width:WORLD.height)*scale};
}

export function pointerToWorld(clientX,clientY,rect,rotated=false){
  if(rect.width<=0||rect.height<=0)return null;
  const x=(clientX-rect.left)/rect.width,y=(clientY-rect.top)/rect.height;
  return rotated?{x:y*WORLD.width,y:(1-x)*WORLD.height}:{x:x*WORLD.width,y:y*WORLD.height};
}

export function directionToWorld(x,y,rotated=false){
  return rotated?{x:y,y:-x}:{x,y};
}

export function mountViewport(stage,wrap,canvas,onResize=()=>{}){
  const fit=()=>{
    const r=stage.getBoundingClientRect();
    if(r.width<=0||r.height<=0)return;
    const field=fitField(r.width,r.height);
    wrap.style.width=field.width+'px';
    wrap.style.height=field.height+'px';
    canvas.style.width=field.canvasWidth+'px';
    canvas.style.height=field.canvasHeight+'px';
    canvas.dataset.rotated=String(field.rotated);
    onResize();
  };
  fit();
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(fit);observer.observe(stage);
    return ()=>observer.disconnect();
  }
  window.addEventListener('resize',fit);
  return ()=>window.removeEventListener('resize',fit);
}
