import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {freshStreet,hitStreet,streetView,tickStreet} from '../src/streetScene'

const pier={x:1.38,z:86,heading:0,speed:0}

test('Each lane stays open over a lap and clears the parked vehicles',()=>{
  const s=freshStreet()
  const parking=[[3,86],[-4.8,51],[-4.8,-35],[4.8,37],[-5,-58],[5,59]]
  const parked=parking.map(([x,z])=>({x,z,speed:0,heading:0}))
  const sites=[[0,86],[-8,51],[-8,23],[8,37],[8,59],[-8,-35],[-8,-58],[8,-33]]
  for(const p of s.props)for(const [x,z] of sites)assert.ok(Math.hypot(p.x-x,p.z-z)>5)
  // Give the opening shot clear sightlines down both sides of the boulevard.
  for(const a of s.cars)for(const [x,z] of parking)assert.ok(Math.hypot(a.x-x,a.z-z)>10)
  for(let tick=0;tick<6000;tick++){
    tickStreet(s,tick,pier,false,false,parked)
    for(const a of s.cars){
      assert.ok(a.speed>0&&Number.isFinite(a.heading))
      for(const [x,z] of parking)assert.ok(Math.hypot(a.x-x,a.z-z)>2.35)
    }
  }
  assert.ok(s.cars.every(a=>a.travel>580))
})

test('Both foot traffic directions clear the boxing mat and the camera behind it',()=>{
  const s=freshStreet()
  const passed=new Set<number>()
  for(let tick=0;tick<15000;tick++){
    tickStreet(s,tick,pier,false,false)
    for(const a of s.people){
      if(Math.hypot(a.x+7.94,a.z-5)>8)continue
      passed.add(a.direction)
      assert.ok(Math.hypot(a.x+7.94,a.z-5)>4)
      assert.ok(Math.hypot(a.x+6.37,a.z-8.64)>2)
    }
  }
  assert.equal(passed.size,2)
})

test('Leaving a car in a lane stops traffic until the obstruction is cleared',()=>{
  const s=freshStreet(),a=s.cars[1]
  const parked={...pier,x:a.x,z:a.z+14}
  for(let t=0;t<270;t++)tickStreet(s,t,pier,false,false,[parked])
  assert.equal(a.speed,0)
  assert.ok(a.z<parked.z-4.4)
  for(let t=270;t<480;t++)tickStreet(s,t,pier,false,false)
  assert.ok(a.z>parked.z)
})

test('A driver yields to the courier, reacts once to contact, then pulls away',()=>{
  const s=freshStreet(),a=s.cars[1]
  const foot={...pier,x:a.x,z:a.z+15}
  for(let t=0;t<240;t++)tickStreet(s,t,foot,false,false)
  assert.ok(a.speed<.1&&a.z<foot.z-2.3)
  assert.equal(hitStreet(s,a.x,a.z,1,7,240),'traffic')
  const dent=a.damage
  assert.ok(dent>0)
  assert.equal(hitStreet(s,a.x,a.z,1,7,241),'traffic')
  assert.equal(a.damage,dent)
  for(let t=241;t<360;t++)tickStreet(s,t,pier,false,false)
  assert.ok(a.speed>1)
})

test('People move aside, respond locally to an alarm and return to walking',()=>{
  const s=freshStreet(),a=s.people[2]
  const foot={...pier,x:a.x,z:a.z+.52}
  assert.equal(hitStreet(s,foot.x,foot.z,.4,2,0),'person')
  for(let t=0;t<60;t++)tickStreet(s,t,foot,false,false)
  assert.ok(a.panic>0&&a.z<foot.z-3)
  tickStreet(s,60,foot,false,true)
  assert.ok(s.people.some(p=>!p.panic))
  for(let t=61;t<300;t++)tickStreet(s,t,pier,false,false)
  assert.ok(s.people.every(p=>!p.panic&&p.speed<2))
})

test('Each prop breaks once and its fragments settle and restore deterministically',()=>{
  const s=freshStreet(),scene=new T.Scene(),render=streetView(scene)
  const snapshot=()=>scene.children.map(m=>Array.from((m as T.InstancedMesh).instanceMatrix.array))
  render(s,0)
  const before=snapshot()
  for(const p of s.props){
    assert.equal(hitStreet(s,p.x,p.z,.12,12,10),'prop')
    assert.equal(hitStreet(s,p.x,p.z,.12,12,11),'')
  }
  assert.equal(s.broken,s.props.length)
  render(s,40)
  const during=snapshot()
  assert.notDeepEqual(during,before)
  const saved=JSON.parse(JSON.stringify(s))
  render(saved,40)
  assert.deepEqual(snapshot(),during)
  render(saved,160)
  const after=snapshot()
  assert.notDeepEqual(after,during)
  assert.ok(after.flat().every(Number.isFinite))
  render(saved,600)
  assert.deepEqual(snapshot(),after)
  render(freshStreet(),0)
  assert.deepEqual(snapshot(),before)
})
