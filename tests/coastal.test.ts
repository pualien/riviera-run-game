import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {coastalRain,showerStrength,sheltered} from '../src/coastalRain'
import {nearestCoast,spatial} from '../src/audio'

test('Rain follows the visit clock and recognises the arcade roofs',()=>{
  assert.equal(sheltered(332,2980.65),true)
  assert.equal(sheltered(332,2987),false)
  assert.equal(sheltered(2470,1379.5),true)
  assert.equal(sheltered(2470,1385),false)
  const scene=new T.Scene(),rain=coastalRain(scene)
  const lines=scene.getObjectByName('Coastal rain') as T.LineSegments
  for(let t=0;t<600;t++){
    const amount=showerStrength(t)
    assert.ok(amount>0&&amount<=1)
  }
  rain.update(5,1,false,true,false)
  const low=lines.geometry.drawRange.count
  rain.update(5,1,false,false,true)
  assert.ok(lines.geometry.drawRange.count>low)
  rain.update(5,0,true,false,true)
  assert.equal(lines.visible,false)
  rain.dispose()
  assert.equal(scene.children.length,0)
})

test('Surf pans towards the nearest shore segment and ignores ocean closure edges',()=>{
  const sea=[-9000,3,0,3,10,3,9000,3,9000,9000,-9000,9000]
  const p={x:4,z:0},shore=nearestCoast(sea,p)
  assert.deepEqual(shore,{x:4,z:3,d:3})
  assert.equal(spatial(p,Math.PI/2,shore).pan,1)
  assert.equal(spatial(p,-Math.PI/2,shore).pan,-1)
  assert.equal(nearestCoast(sea,{x:120,z:3}).d,110)
})
