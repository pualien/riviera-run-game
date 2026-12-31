import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {installDistrict,imperia,move,visit,travel,sights} from '../src/imperia'
import {foceWorld,foceFrame,foceHeight,landingY} from '../src/landmarkStops'
const read=(name:string)=>JSON.parse(gunzipSync(readFileSync('public/'+name+'.bin')).toString())
installDistrict(read('imperia'),read('materials/street-map'))
const up=-Math.atan2(3.6,6.6)
test('Largo Varese has an upper walkway and a separate street under the arch',()=>{
  const v=visit()
  travel(v,sights.find(s=>s.name==='Borgo Foce · Scala')!)
  assert.ok(!v.driving)
  const p=v.foot
  assert.ok(Math.abs(foceFrame(p.x,p.z).u-.52)<.02)
  const walk=(yaw:number,n:number)=>{
    p.heading=yaw
    for(let i=0;i<n;i++)move(v,{forward:1,brake:0,steer:0,hard:false,yaw,interact:false,skip:false,run:true},false)
    return foceFrame(p.x,p.z)
  }
  assert.ok(walk(up,490).d<-.5)
  assert.ok(p.foceDeck)
  assert.ok(walk(up-Math.PI/2,168).u>3)
  assert.ok(walk(up+Math.PI,10).d<0)
  assert.equal(foceHeight(1.3,foceFrame(p.x,p.z).d),landingY)
  assert.ok(walk(up+Math.PI/2,213).u<.65)
  assert.ok(walk(up+Math.PI,462).d>5.5)
  assert.ok(!p.foceDeck)
  Object.assign(p,foceWorld(3,2))
  assert.ok(walk(up,28).d<0)
  assert.ok(!p.foceDeck)
  const mid=foceWorld(.5,2)
  assert.ok(imperia.blocked(mid.x,mid.z))
})
