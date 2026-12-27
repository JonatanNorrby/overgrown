import test from 'node:test'
import assert from 'node:assert/strict'
import {cellAt,overview} from '../src/input.js'
import {centerOf} from '../src/field.js'
import {bounds} from '../src/lawn.js'
import {pointerToWorld} from '../src/viewport.js'
test('overview fits asymmetric land in portrait and landscape, clicks map to tiles',()=>{
 const b=bounds([1,0,2,2])
 for(const [w,h] of [[420,800],[1600,900]]){
  const v=overview(b,w,h)
  assert.ok(v.width>b.right-b.left&&v.height>b.bottom-b.top)
  const cam={...v,x:v.x-v.width/2,y:v.y-v.height/2}
  const p=centerOf(4551)
  assert.equal(cellAt(pointerToWorld({x:(p.x-cam.x)/v.width,y:(p.y-cam.y)/v.height},cam)),4551)
 }
})
