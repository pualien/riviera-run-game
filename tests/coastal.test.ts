import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {coastalWeather,coastalRain,showerStrength,sheltered} from '../src/coastalRain'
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

test('Automatic cloud cover precedes rainfall, roads drain after the shower and resume on reload',()=>{
  const at=(seconds:number)=>coastalWeather(seconds*60,true,false,false)
  assert.ok(at(175).cloud>.3&&at(175).rain===0)
  assert.ok(at(185).rain>0&&at(185).film<.15)
  assert.ok(at(220).film===1&&at(220).rain>.4)
  assert.equal(at(270).rain,0)
  assert.equal(at(315).film,.5)
  assert.deepEqual(at(360),at(0))
  assert.deepEqual(at(315+450),at(315))
  for(let tick=1;tick<=27000;tick++){
    const a=coastalWeather(tick,true,false,false),b=coastalWeather(tick-1,true,false,false)
    for(const k of ['rain','film','cloud'] as const){
      assert.ok(a[k]>=0&&a[k]<=1)
      assert.ok(Math.abs(a[k]-b[k])<.005)
    }
  }
})

test('Manual showers, wet streets and dry weather remain independent of the clock',()=>{
  const manual=(rain:boolean,wet:boolean)=>coastalWeather(13200,false,rain,wet)
  assert.deepEqual(manual(false,false),{rain:0,film:0,cloud:0})
  assert.deepEqual(manual(false,true),{rain:0,film:1,cloud:.28})
  assert.equal(manual(true,false).rain,showerStrength(220))
  assert.equal(manual(true,false).film,1)
})
