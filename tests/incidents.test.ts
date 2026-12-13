import test from 'node:test'
import assert from 'node:assert/strict'
import {createSim,freshState,idleInput} from '../src/sim'
import {intersects,isBike} from '../src/incidents'
import {pose,distance} from '../src/motion'
import {stops} from '../src/rides'

const accelerate={...idleInput,forward:1}

test('Two moving scooters and two compacts extend the five original actor slots', async t=>{
  const sim=await createSim()
  t.after(()=>sim.dispose())
  const {actors}=sim.state
  assert.deepEqual(actors.slice(0,5).map(a=>a.kind),['car','car','walker','walker','crew'])
  assert.equal(actors.filter(a=>a.kind==='car').length,6)
  assert.equal(actors.filter(isBike).length,2)
  const start=structuredClone(actors)
  for(let i=0;i<240;i++)sim.step(idleInput)
  for(const [i,a] of actors.entries())if(i>=5)assert.ok(distance(start[i],a)>4)
  // Narrow bike clearance, including a perpendicular pose.
  const bike=actors.find(isBike)!
  const car=actors[0]
  Object.assign(car,pose(1.55,0))
  Object.assign(bike,pose(1.55,0))
  assert.ok(intersects(pose(0,0),.97,2.25,car))
  assert.ok(!intersects(pose(0,0),.97,2.25,bike))
  bike.heading=Math.PI/2
  assert.ok(intersects(pose(0,0),.97,2.25,bike))
})

test('A halted lead vehicle absorbs one impact. Holding throttle cannot duplicate it or lose cargo', async t=>{
  const s=freshState()
  s.seated=true;s.cargo='van'
  const lead=s.actors[0]
  lead.dwell=200
  Object.assign(s.van,pose(lead.x,lead.z+4.4,0,9))
  const sim=await createSim(s)
  t.after(()=>sim.dispose())
  assert.ok(sim.step(accelerate).includes('impact'))
  assert.equal(s.incident?.kind,'traffic')
  assert.equal(s.incident?.actor,lead.id)
  assert.equal(s.van.speed,0)
  assert.ok(!intersects(s.van,.97,2.25,lead))
  const saved=structuredClone(s)
  const replay=await createSim(saved)
  t.after(()=>replay.dispose())
  for(let i=0;i<90;i++){
    assert.ok(!sim.step(accelerate).includes('impact'))
    replay.step(accelerate)
  }
  assert.deepEqual(saved,s)
  assert.equal(s.cargo,'van')
  assert.equal(s.van.gear,'D')
})

test('A barrier contact jolts the suspension, then permits reversing clear', async t=>{
  const s=freshState()
  s.seated=true;s.cargo='van'
  Object.assign(s.van,pose(0,190,0,12))
  const sim=await createSim(s,[{x:0,z:187.4,y:1,w:4,d:.5,h:2}])
  t.after(()=>sim.dispose())
  assert.ok(sim.step(accelerate).includes('impact'))
  assert.equal(s.incident?.kind,'barrier')
  assert.ok(s.incident!.damage>0)
  assert.ok(s.van.heaveRate<0)
  assert.equal(s.van.speed,0)
  for(let i=0;i<40;i++)sim.step({...idleInput,brake:1})
  assert.equal(s.van.gear,'R')
  assert.ok(s.van.z>190.4)
})

test('Pedestrian and waiting passenger contact stops the van without damage, even on legacy saves', async t=>{
  for(const atStop of [false,true]){
    const s=freshState()
    s.seated=true;s.cargo='van'
    s.actors.length=5
    const p=atStop?stops[0]:{x:1.55,z:193}
    if(!atStop)Object.assign(s.actors[2],pose(p.x,p.z),{dwell:80})
    Object.assign(s.van,pose(atStop?p.x-1.25:p.x,p.z+2.64,0,10))
    const sim=await createSim(s)
    t.after(()=>sim.dispose())
    assert.ok(!sim.step(accelerate).includes('impact'))
    assert.equal(s.van.speed,0)
    assert.equal(s.incident,undefined)
    assert.equal(s.actors.length,5)
  }
})
