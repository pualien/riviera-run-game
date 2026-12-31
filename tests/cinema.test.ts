import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {shutter} from '../src/cinema'
import {terraceBeat} from '../src/calata'

test('shutter rejects cuts, seeks, switches and pauses',()=>{
  const camera=new PerspectiveCamera(),lens=shutter()
  function frame(t:number,active=true){
    camera.updateMatrixWorld()
    lens.track(camera,t/60,active)
    return lens.amount.value
  }
  assert.equal(frame(0),0)
  assert.ok(frame(1)>0)
  assert.equal(frame(1),0)
  assert.equal(frame(99),0)
  assert.equal(frame(98),0)
  camera.position.x=12
  assert.equal(frame(99),0)
  camera.rotation.y=1
  assert.equal(frame(100),0)
  assert.equal(frame(101,false),0)
  assert.equal(frame(102),0)
  assert.ok(frame(103)>0)
  lens.reset()
  assert.equal(frame(104),0)
})

test('order and reply share a clock with the terrace gestures',()=>{
  for(let i=0;i<4;i++){
    const order=1968-281*i
    assert.deepEqual(terraceBeat(order,i),{reply:0,round:1,offset:0,weight:0})
    assert.equal(terraceBeat(order+32,i).weight,1)
    assert.equal(terraceBeat(order+167,i).weight,0)
    assert.deepEqual(terraceBeat(order+212,i),{reply:1,round:1,offset:0,weight:0})
    assert.equal(terraceBeat(order+255,i).weight,1)
  }
})
