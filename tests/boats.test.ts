import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {marina} from '../src/marina'
import {restoreDistrict} from '../src/expansion'
import {Collision,distance,initPhysics,pose} from '../src/motion'
import {createSim,freshState,idleInput} from '../src/sim'
import {boardLaunch,boardShuttle,buoys,dwell,landings,launchAt,launchLeg,
  recoverShore,shoreAction,shoreHint,shoreStep} from '../src/shore'
import {cove} from '../src/cove'
import {town} from '../src/town'
import {swell} from '../src/tide'

function explore(at=0){
  const s=freshState()
  s.phase='explore';s.cargo='delivered'
  s.foot=pose(landings[at].x,landings[at].z)
  s.worldTick=at*launchLeg
  return s
}

test('a sailing closes the gangway before moving, and reload keeps the same ship and receipt',async()=>{
  const scene=new T.Scene(),render=marina(scene)
  const hull=scene.getObjectByName('Island ferry')!
  const deck=scene.getObjectByName('Passenger deck')!
  const ramp=scene.getObjectByName('Boarding ramp')!.parent!
  const lines=scene.getObjectByName('Spring lines')!.parent!
  const wash=scene.getObjectByName('Ferry wash')!
  const dock=scene.getObjectByName('Dock bollards')!
  assert.equal(deck.parent,hull)
  assert.equal(dock.parent,scene)
  for(const left of [301,1]){
    const s=freshState()
    s.worldTick=12123;s.tick=s.deadline-left;s.started=true
    s.foot=pose(1,-202)
    const sim=await createSim(s)
    try{
      let horns=Number(sim.step({...idleInput,interact:true}).includes('departure'))
      assert.equal(s.receipt!.base+s.receipt!.bonus,left>1?125:100)
      const deadline=s.departAt
      assert.equal(deadline,12123+left)
      sim.step({...idleInput,skip:true})
      sim.explore()
      while(s.worldTick<deadline){
        render(s)
        assert.equal(hull.position.x,0)
        assert.equal(Math.abs(ramp.rotation.x),0)
        if(sim.step(idleInput).includes('departure'))horns++
      }
      assert.equal(horns,1)
      s.worldTick=deadline+90;render(s)
      assert.ok(ramp.rotation.x<-.5)
      assert.equal(hull.position.x,0)
      s.worldTick=deadline+11*60;render(s)
      assert.ok(hull.position.x>22&&hull.position.z< -6)
      assert.equal(lines.visible,false)
      assert.equal(wash.visible,true)
      const saved=structuredClone(s),position=hull.position.clone()
      s.worldTick+=60*30;render(s)
      assert.ok(hull.position.x>110&&!wash.visible)
      const restored=await createSim(saved)
      try{
        render(saved)
        assert.deepEqual(hull.position,position)
        assert.ok(!restored.step(idleInput).includes('departure'))
      }finally{restored.dispose()}
    }finally{sim.dispose()}
  }
})

test('launch schedule permits a full round trip, including the boarding and arrival actions',async()=>{
  const s=explore(),van=structuredClone(s.van)
  const sim=await createSim(s)
  try{
    for(let i=0;i<2;i++){
      assert.equal(sim.action(),'Board launch')
      assert.match(sim.hint(),/departs in 8 s/)
      assert.ok(sim.step({...idleInput,interact:true}).includes('save'))
      assert.equal(s.shore.launch,true)
      assert.equal(sim.action(),'')
      assert.ok(sim.hint().includes(landings[1-i].name+' · 33 s'))
      s.worldTick=i*launchLeg+dwell+750
      sim.step({...idleInput,forward:1})
      assert.ok(distance(s.foot,launchAt(s.worldTick))<.001)
      assert.match(sim.hint(),/13 s/)
      s.worldTick=(i+1)*launchLeg-1
      assert.ok(sim.step(idleInput).includes('save'))
      assert.ok(!s.shore.ride)
      assert.equal(distance(s.foot,landings[1-i]),0)
      assert.deepEqual(s.van,van)
      assert.equal(s.cargo,'delivered')
    }
  }finally{sim.dispose()}
})

test('the launch follows a continuous tangent in both directions and clears the quay',()=>{
  for(let tick=0;tick<launchLeg*2;tick++){
    const now=launchAt(tick),next=launchAt(tick+1)
    if(now.stationary)assert.equal(distance(now,next),0)
    else{
      const step=distance(now,next)
      assert.ok(step<.224)
      const forward=(next.x-now.x)*Math.sin(now.heading)-(next.z-now.z)*Math.cos(now.heading)
      assert.ok(forward>step*.999)
      assert.ok(now.z< -197||now.x< -104)
      assert.ok(now.x>=-148&&now.z>=-199)
    }
  }
})

test('a missed launch, cargo and offline landing leave a return without moving a parked van',()=>{
  for(let i=0;i<2;i++){
    const s=explore(i)
    Object.assign(s.van,pose(3,-189))
    const van=structuredClone(s.van)
    s.worldTick+=dwell
    assert.ok(!boardLaunch(s));assert.match(shoreHint(s),/arrives in 58 s/)
    s.worldTick=launchLeg*(i+2)
    s.life.job={kind:'return',step:1,id:'active',pay:80}
    assert.ok(!boardLaunch(s))
    s.life.job=null;s.cargo='hand'
    assert.ok(!boardLaunch(s));assert.equal(s.cargo,'hand')
    s.cargo='delivered'
    assert.ok(boardLaunch(s))
    s.worldTick+=1300;shoreStep(s,true)
    for(const enabled of [true,false]){
      const save=structuredClone(s)
      restoreDistrict(save,enabled)
      assert.equal(distance(save.foot,landings[enabled?i:0]),0)
      assert.ok(!save.shore.ride)
      assert.deepEqual(save.van,van)
      assert.equal(save.cargo,'delivered')
      if(!enabled)assert.equal(shoreHint(save),'')
    }
    assert.ok(recoverShore(s))
    assert.equal(distance(s.foot,landings[i]),0)
    restoreDistrict(s,false)
    assert.equal(distance(s.foot,landings[0]),0)
    assert.ok(!boardLaunch(s))
    assert.deepEqual(s.van,van)
  }
})

test('both berths are walkable, the dock cues are distinct and the water follows the world clock',async()=>{
  await initPhysics()
  const noop=()=>{},gradient=()=>({addColorStop:noop})
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},
    {get:(target,key)=>Reflect.get(target,key)??noop})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>ctx})}})
  try{
    const scene=new T.Scene(),{obstacles}=town(scene,new T.MeshStandardMaterial())
    const render=cove(scene,obstacles),s=explore()
    obstacles.push({x:-11,y:.24,z:-197,w:.6,h:.51,d:.49},{x:-8,y:.54,z:-191,w:.8,h:1,d:1.5})
    const collision=new Collision(s,obstacles)
    try{
      for(const q of landings)assert.ok(collision.canStand(pose(q.x,q.z)),q.name)
      for(let z=-193;z> -196.4;z-=.12)assert.ok(collision.canStand(pose(-9.8,z)))
      s.foot=pose(-9.8,-194.7)
      assert.equal(shoreAction(s),'Board launch')
      assert.ok(!boardShuttle(s))
      s.foot=pose(-9.8,-193)
      assert.equal(shoreAction(s),'Board shuttle')
      const van=structuredClone(s.van)
      for(const [i,q] of landings.entries()){
        s.worldTick=i*launchLeg;s.foot=pose(q.x,q.z)
        assert.ok(boardLaunch(s))
        Object.assign(s.van,pose(i?-140.4:-9.14,q.z))
        assert.ok(recoverShore(s))
        assert.ok(collision.canStand(s.foot),q.name+' beside a parked van')
        assert.equal(shoreAction(s),'Board launch')
      }
      s.van=van
      s.worldTick=launchLeg+1200
      render(s,true,1)
      const wash=scene.getObjectByName('Launch wash')!
      assert.ok(wash.visible)
      assert.equal(distance(scene.getObjectByName('Cove launch')!.position,launchAt(s.worldTick)),0)
      for(let i=0;i<2;i++){
        const {x,z}=buoys[i],p=scene.getObjectByName('Swim buoy '+(i+1))!.position
        assert.equal(p.y,-1.24+swell(x,z,s.worldTick/60))
      }
      s.foot=pose(-119,53)
      for(let i=0;i<40;i++){
        s.foot.speed=1.35;s.foot.z+=.13;s.worldTick+=6;shoreStep(s,true)
      }
      render(s,true,1)
      assert.equal(s.shore.trail!.length,26)
      const trail=scene.getObjectByName('Swim trail')!
      assert.ok(trail.visible)
      s.foot.speed=0
      for(let i=0;i<26;i++){s.worldTick+=6;shoreStep(s,true)}
      render(s,true,1)
      assert.ok(!trail.visible)
      recoverShore(s)
      assert.equal(s.shore.trail,undefined)
    }finally{collision.dispose()}
  }finally{
    if(original)Object.defineProperty(globalThis,'document',original)
    else Reflect.deleteProperty(globalThis,'document')
  }
})
