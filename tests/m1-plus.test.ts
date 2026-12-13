import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {marina} from '../src/marina'
import {paving} from '../src/surfaces'

test('moored craft move with world time, stay at their berths and resume exactly',()=>{
  const scene=new T.Scene()
  const tide=marina(scene)
  const boats=scene.children.filter(o=>['Workshop berth','Outer mooring','Office berth','Offshore yacht'].includes(o.name))
  assert.equal(boats.length,24)
  const deck=scene.getObjectByName('Passenger deck')!
  const pose=(o:T.Object3D)=>[...o.position.toArray(),...o.quaternion.toArray()]
  const docked=pose(deck)
  const anchors=boats.map(o=>o.position.clone())
  tide(2)
  const paused=boats.map(pose)
  for(let tick=0;tick<600;tick++){
    tide(tick/60)
    boats.forEach(({position:p},i)=>{
      assert.equal(p.x,anchors[i].x)
      assert.equal(p.z,anchors[i].z)
      assert.ok(Math.abs(p.y-anchors[i].y)<=.053001)
    })
  }
  assert.ok(boats.every((o,i)=>Math.abs(o.position.y-paused[i][1])>1e-6))
  assert.deepEqual(pose(deck),docked)
  tide(2)
  assert.deepEqual(boats.map(pose),paused)
})

test('quay lamps light local paving and leave unlit stretches',()=>{
  const {geometry}=paving(new T.MeshStandardMaterial())
  const light=geometry.getAttribute('illumination')
  assert.equal(light.count,geometry.getAttribute('position').count)
  assert.ok(light.array.every(n=>Number.isFinite(n)&&n>=0))
  assert.ok(light.array.some(n=>n>.9))
  assert.ok(light.array.some(n=>n===0))
})
