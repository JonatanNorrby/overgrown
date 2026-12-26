import test from 'node:test'
import assert from 'node:assert/strict'
import {Input} from '../src/input.js'
import {newState,hydrateState} from '../src/state.js'
import {parseSave,exportSave} from '../src/save.js'

test('mouse steering defaults off for new and existing saves and persists when enabled',()=>{
 const state=newState()
 assert.equal(state.settings.mouseSteering,false)
 delete state.settings.mouseSteering
 assert.equal(hydrateState(state).settings.mouseSteering,false)
 state.settings.mouseSteering=true
 assert.equal(parseSave(exportSave(state)).settings.mouseSteering,true)
})
test('keyboard takes priority and only enabled mouse events steer',t=>{
 globalThis.window=new EventTarget()
 t.after(()=>delete globalThis.window)
 const canvas=Object.assign(new EventTarget(),{
  focus(){},setPointerCapture(){},matches:()=>false,
  getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})
 })
 window.matches=()=>false
 let mouse=false
 const input=new Input(canvas,()=>true,()=>false,()=>mouse)
 const point=(type,pointerType='mouse')=>canvas.dispatchEvent(Object.assign(new Event(type),{pointerType,clientX:20,clientY:50}))
 const key=(type,key)=>window.dispatchEvent(Object.assign(new Event(type),{key}))
 point('pointermove');point('pointerdown')
 assert.equal(input.pointer,null)
 mouse=true
 point('pointermove')
 assert.deepEqual(input.pointer,{x:.2,y:.5})
 for(const k of ['w','ArrowUp']){
  key('keydown',k);point('pointermove')
  assert.equal(input.pointer,null)
  assert.deepEqual(input.direction(),{x:0,y:-1})
  key('keyup',k)
 }
 mouse=false
 input.clear();point('pointermove')
 assert.equal(input.pointer,null)
 point('pointerdown','touch')
 assert.deepEqual(input.pointer,{x:.2,y:.5})
 point('pointerup','touch')
 assert.equal(input.pointer,null)
})
