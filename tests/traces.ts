import assert from 'node:assert/strict'
import { freshState, idleInput } from '../src/sim'
import type { Simulation, Input } from '../src/sim'
import { angle, clamp, distance, local, pose } from '../src/motion'
import { nearest, roads } from '../src/roads'

type Mode = 'keys'|'touch'
type Exercise = 'stop'|'hairpin'|'curb'|'overturned'
export type Sample = { input:Input; recover?:boolean }

export function setup(exercise:Exercise) {
  const s = freshState()
  s.actors = [] // controlled comparison, no passing traffic
  s.seated = true
  s.cargo = 'van'
  s.started = true
  const p = roads.market[50]
  switch(exercise) {
    case 'stop': Object.assign(s.van,pose(1.6,167,0,40/3.6)); break
    case 'hairpin': Object.assign(s.van,pose(p.x,p.z,p.heading,20/3.6)); break
    case 'curb': {
      const h = 0.4
      const x = 6 - Math.cos(h)*0.81 - Math.sin(h)*1.35
      Object.assign(s.van,pose(x,165,h),{atCurb:true})
      assert.ok(Math.abs(local(s.van,.81,1.35).x-6)<1e-6)
      break
    }
    case 'overturned':
      Object.assign(s.van,pose(5,152,1),{roll:Math.PI})
      s.anchor = pose(1.2,158)
      break
  }
  return s
}

// Synthetic samples at the same normalized boundary as Controls.sample(). Digital
// deflections are whole-key pulses. Pad deflections use the physical dead zone
// and progressive response. Render-grouped replays consume the recorded inputs.
function steer(mode:Mode, demand:number) {
  if (mode === 'keys') return Math.abs(demand) > 0.10 ? Math.sign(demand) : 0
  // Match a whole CSS pixel on the 112 px landscape pad. Fractional inputs
  // that Chrome coalesces into one pointermove make an open-loop turn drift.
  const displacement = Math.round(clamp(demand*1.35,-.96,.96)*56)/56
  const amount = Math.max(0,(Math.abs(displacement)-0.1)/0.9)
  return Math.sign(displacement) * amount * (0.4 + 0.6 * amount)
}

export function record(sim:Simulation,exercise:Exercise,mode:Mode) {
  const samples: Sample[] = []
  function apply(input:Partial<Input>={},recover=false) {
    const sample = {input:{...idleInput,...input},recover}
    samples.push(sample)
    if (recover) assert.ok(sim.recover())
    sim.step(sample.input)
  }
  const v = sim.state.van
  if (exercise === 'stop') {
    while (v.speed >= 0.1 && samples.length<300) apply({brake:1})
    for (let n=0;n<60;n++) apply({brake:1})
    assert.equal(v.speed,0)
    assert.equal(v.gear,'D')
    assert.ok(v.travel > 9 && v.travel < 10)
  } else if (exercise === 'hairpin') {
    let control = {forward:0, steer:0}
    while (samples.length<1800) {
      const n = nearest(v.x,v.z)
      if (n.s>205) break
      if (samples.length%6===0) {
        const p = roads.market.find(p=>p.s>=n.s+5)!
        const demand = angle(Math.atan2(p.x-v.x,v.z-p.z)-v.heading)
        control = {forward:Number(v.speed<20/3.6), steer:steer(mode,demand*2.7-v.steer*0.68)}
      }
      apply(control)
    }
    assert.ok(nearest(v.x,v.z).s>205,'cleared return bend')
    assert.equal(v.curbHits,0)
  } else if (exercise === 'curb') {
    for(let i=0;i<92;i++) apply({brake:1})
    assert.equal(v.gear,'R')
    assert.ok(v.x<4)
    for(let i=0;i<60;i++) apply({forward:1})
    assert.equal(v.speed,0)
    assert.equal(v.gear,'R')
    apply()
    apply()
    let control=0
    for(let i=0;i<190;i++) {
      if (i%6===0) control = steer(mode,angle(Math.atan2(1.7-v.x,6)-v.heading)*2.5-v.steer*0.6)
      apply({forward:1,steer:control})
    }
    assert.equal(v.gear,'D')
    assert.ok(Math.abs(v.x-1.7)<1 && Math.abs(v.heading)<.25,'back in lane')
    assert.equal(v.curbHits,0)
  } else {
    apply({},true)
    assert.ok(distance(v,sim.state.anchor)<0.001)
    assert.equal(v.roll,0)
  }
  return samples
}

