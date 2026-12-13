import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {town} from '../src/town'
import {cove} from '../src/cove'
import {coastline} from '../src/coast'
import {freshState,idleInput} from '../src/sim'
import {Collision,angle,clamp,distance,drive,initPhysics,pose,walk} from '../src/motion'
import {boardShuttle,buoys,climbLadder,cones,dwell,gates,leg,practice,recoverShore,requestStop,restoreShore,
  shore,shoreAction,shoreHint,shoreStep,stations} from '../src/shore'

function explore(){
  const s=freshState()
  s.phase='explore';s.cargo='delivered'
  return s
}

// Exercise real town, palm and extension collision geometry. Rendering is
// independent, so omit only the canvas pixels when running in Node.
function colliders(){
  const noop=()=>{},gradient=()=>({addColorStop:noop})
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},
    {get:(target,key)=>Reflect.get(target,key)??noop})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>ctx})}})
  try{
    const scene=new T.Scene()
    const {obstacles}=town(scene,new T.MeshStandardMaterial())
    coastline(scene,obstacles)
    const update=cove(scene,obstacles)
    const s=explore()
    for(const stage of [0,1,2]){
      s.dusk=true
      update(s,stage>0,stage)
    }
    return obstacles
  }finally{
    if(original)Object.defineProperty(globalThis,'document',original)
    else Reflect.deleteProperty(globalThis,'document')
  }
}

test('Shuttle stops, eligibility, interrupted ride and requested exit use the active world clock',()=>{
  const s=explore()
  const van=structuredClone(s.van)
  for(const [i,p] of stations.entries()){
    s.worldTick=i*leg+dwell
    s.foot=pose(p.x,p.z)
    assert.equal(boardShuttle(s),false)
    s.worldTick=i*leg
    s.shore.enabled=false
    assert.equal(shoreAction(s),'')
    assert.equal(shoreHint(s),'')
    assert.equal(boardShuttle(s),false)
    s.shore.enabled=true
    s.life.job={id:'blocked',kind:'return',step:1,pay:80}
    assert.equal(boardShuttle(s),false)
    s.life.job=null
    assert.equal(shoreAction(s),'Board shuttle')
    assert.ok(boardShuttle(s))
    s.worldTick+=dwell+300;shoreStep(s,true)
    assert.ok(s.foot.y>11)
    const reloaded=structuredClone(s)
    restoreShore(reloaded)
    assert.equal(reloaded.shore.ride,false)
    assert.equal(distance(reloaded.foot,p),0)
    requestStop(s)
    s.worldTick=(i+1)*leg;shoreStep(s,true)
    assert.equal(s.shore.ride,false)
    assert.equal(distance(s.foot,stations[(i+1)%3]),0)
    assert.deepEqual(s.van,van)
  }
})

test('Market, yard and cove connect through Rapier. Both buoys, ladder, recovery and cargo limits work',async()=>{
  await initPhysics()
  const s=explore()
  s.actors=[]
  const collision=new Collision(s,colliders())
  function go(x:number,z:number){
    const p=s.foot
    for(let i=0;i<3200;i++){
      if(distance(p,{x,z})<.12){p.speed=0;return}
      walk(p,{...idleInput,run:true,forward:1,yaw:Math.atan2(x-p.x,p.z-z)},collision)
      s.worldTick++;shoreStep(s,true)
    }
    assert.fail('blocked at '+JSON.stringify(p)+' towards '+x+', '+z)
  }
  try{
    s.foot=pose(-43,4,-Math.PI/2)
    s.phase='outbound'
    assert.ok(!collision.canStand(pose(-62,4)))
    s.phase='explore'
    s.shore.enabled=false
    assert.ok(!collision.canStand(pose(-62,4)))
    assert.ok(!collision.canDrive(pose(-94,-25)))
    s.shore.enabled=true
    go(-54,4);go(-94,4)
    assert.equal(s.foot.y,0)
    go(-102,-19)
    assert.ok(distance(s.foot,shore.board)<.2)
    for(const q of Object.values(shore))assert.ok(collision.canStand(pose(q.x,q.z)),JSON.stringify(q))
    go(-114,-14);go(-114,22);go(-118,23)
    assert.ok(distance(s.foot,shore.kiosk)<.2)
    go(-113,21);go(-113,37)
    s.life.job={id:'crate',kind:'return',step:1,pay:80}
    assert.equal(collision.canStand(pose(-113,46)),false)
    s.life.job=null
    go(-113,49)
    assert.equal(s.shore.swimming,true);assert.ok(s.shore.swim>.98)
    assert.ok(recoverShore(s))
    assert.ok(s.foot.y> -1.24);assert.equal(s.shore.swimBest,0)
    for(const b of buoys)go(b.x,b.z)
    assert.equal(s.shore.lap,2)
    go(-92,49)
    assert.equal(shoreAction(s),'Climb ladder')
    assert.match(climbLadder(s),/patch/)
    assert.equal(s.shore.swim,0)
    assert.ok(s.shore.swimBest>0)
    assert.equal(freshState(s).shore.swimBest,s.shore.swimBest)
    s.seated=true
    for(let x=-43;x>=-105;x-=.24)assert.ok(collision.canDrive(pose(x,4,-Math.PI/2)),'yard interrupted at '+x)
    assert.ok(collision.canDrive(pose(shore.bay.x,shore.bay.z,Math.PI)))
    assert.equal(collision.canDrive(pose(-110,-28)),false)
    s.life.entries.push({id:'buy/boathouse',amount:-300,kind:'purchase',item:'boathouse'})
    assert.equal(collision.canDrive(pose(-110,-28)),true)
  }finally{collision.dispose()}
})

test('Course records only clean finishes, independently for each vehicle',()=>{
  const s=explore()
  assert.equal(practice(s),false)
  s.life.entries.push({id:'buy/boathouse',amount:-300,kind:'purchase',item:'boathouse'})
  for(const vehicle of ['van','trike'] as const){
    const key=vehicle==='van'?'vanBest':'trikeBest'
    s.life.vehicle=vehicle
    for(const dirty of [true,false]){
      assert.ok(practice(s));s.van.speed=2
      if(dirty){Object.assign(s.van,cones[0]);shoreStep(s,true)}
      for(const p of gates){s.worldTick+=60;Object.assign(s.van,p);shoreStep(s,true)}
      assert.equal(s.shore.course,-1)
      assert.equal(s.shore[key],dirty?0:240)
    }
  }
  assert.equal(freshState(s).shore.trikeBest,240)
  assert.equal(freshState(s).shore.vanBest,240)
})

test('Both vehicles can steer a continuous clean lap around the cone course',async()=>{
  await initPhysics()
  const s=explore()
  s.life.entries.push({id:'buy/boathouse',amount:-300,kind:'purchase',item:'boathouse'})
  const collision=new Collision(s,colliders())
  try{
    for(const vehicle of ['van','trike'] as const){
      s.life.vehicle=vehicle
      assert.ok(practice(s))
      const v=s.van
      const route=[gates[0],{x:-94,z:1},gates[1],gates[2],{x:-130,z:5},gates[3],gates[4]]
      for(const q of route){
        for(let i=0;i<720&&distance(v,q)>2.58;i++){
          const error=angle(Math.atan2(q.x-v.x,v.z-q.z)-v.heading)
          const steer=clamp(error*1.52,-1,1)
          drive(v,{...idleInput,steer,forward:v.speed<4.2?1:0},collision,false,false)
          s.worldTick++;shoreStep(s,true)
        }
        assert.ok(distance(v,q)<2.62,JSON.stringify({vehicle,q,v}))
      }
      assert.equal(s.shore.course,-1)
      assert.equal(s.shore.clean,true)
      assert.ok(s.shore[vehicle==='van'?'vanBest':'trikeBest']>0)
    }
  }finally{collision.dispose()}
})
