import test from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import {freshState} from '../src/sim'
import {landmarks,route,harborGoal} from '../src/navigation'
import {Journal} from '../src/save'
import {broadcast} from '../src/music'

test('Roads connect the fork, the Cove and the harbor',()=>{
  const harbor=route(landmarks.workshop,landmarks.board,false)
  assert.ok(harbor.some(n=>n.z===110))
  assert.ok(harbor.some(n=>n.x< -40&&n.z>0&&n.z<10))
  assert.ok(route(landmarks.ferry,landmarks.workshop,false).some(n=>n.z===-135))
  const s=freshState()
  s.pin='ferry'
  assert.equal(harborGoal(s),landmarks.ferry)
  s.life.job={kind:'return',id:'1',step:1,pay:50}
  assert.notEqual(harborGoal(s),landmarks.ferry)
})
test('Both original stations produce distinct, bounded stereo audio',()=>{
  const [a,b]=broadcast(1,22050),[c]=broadcast(2,22050)
  assert.notEqual(a.length,c.length)
  for(const channel of [a,b,c]){
    assert.ok(channel.every(n=>Math.abs(n)<1))
    assert.ok(channel.some(n=>Math.abs(n)>.1))
  }
  assert.ok(a.some((v,i)=>v!==b[i]))
})
