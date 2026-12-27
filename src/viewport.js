import { WORLD } from './config.js?v=0.13.0';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

// Keep world units at a consistent viewing scale, independently of field size.
// Tall screens show more vertically instead of rotating the field.
export function viewSize(width,height){
  const scale=Math.max(Math.min(width,height)/600,width/WORLD.width,height/WORLD.height);
  return {width:width/scale,height:height/scale,scale};
}
export function cameraFor(player,width,height){
  const view=viewSize(width,height);
  return {...view,x:clamp(player.x-view.width/2,0,Math.max(0,WORLD.width-view.width)),y:clamp(player.y-view.height/2,0,Math.max(0,WORLD.height-view.height))};
}
export function pointerToWorld(pointer,camera){
  return pointer?{x:camera.x+pointer.x*camera.width,y:camera.y+pointer.y*camera.height}:null;
}
export function mountViewport(stage,wrap,canvas,onResize=()=>{}){
  const fit=()=>{
    const r=stage.getBoundingClientRect();
    if(r.width<=0||r.height<=0)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);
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
