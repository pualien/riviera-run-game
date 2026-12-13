import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, idleInput } from '../src/sim'
import type { State } from '../src/sim'

import { setup, record, type Sample } from './traces'
import { pose } from '../src/motion'

async function replay(from: State, samples:Sample[], fps:30 | 60) {
  const sim = await createSim(structuredClone(from))
  try {
    let tick=0
    while (tick < samples.length) {
      for (let j=0;j<60/fps && tick<samples.length;j++) {
        const {input,recover} = samples[tick++]
        if (recover) assert.ok(sim.recover())
        sim.step(input)
      }
    }
    assert.equal(sim.state.cargo,'van')
    assert.equal(sim.state.seated,true)
    return sim.state
  } finally { sim.dispose() }
}

for (const mode of ['keys','touch'] as const) {
  for (const exercise of ['stop','hairpin','curb','overturned'] as const) {
    test('A13 · '+exercise+' / '+mode+' / 3 traces at 30 and 60 render groups', async()=>{
      for (let repeat=0;repeat<3;repeat++) {
        const start = setup(exercise)
        const sim = await createSim(structuredClone(start))
        try {
          const samples = record(sim,exercise,mode)
          const a = await replay(start,samples,30), b = await replay(start,samples,60)
          assert.deepEqual(a,b)
          assert.deepEqual(sim.state,b)
          let turn=0, changes=0
          for (const {input} of samples) {
            if (Math.abs(input.steer) <= .1) continue
            const current=Math.sign(input.steer)
            if (turn && current !== turn) changes++
            turn=current
          }
          if (repeat===0) console.info('A13',mode,exercise,samples.length,'ticks',a.van.travel.toFixed(4),
            'm, gear',a.van.gear,changes,'steering changes,',a.van.curbHits,'strikes')
        } finally { sim.dispose() }
      }
    })
  }
}

test('A13 · hard brake cannot select reverse, recovery on foot leaves courier alone', async t=>{
  const s=setup('stop')
  const sim=await createSim(s)
  t.after(()=>sim.dispose())
  for(let i=0;i<160;i++)sim.step({...idleInput,hard:true,brake:1})
  assert.equal(s.van.speed,0)
  assert.equal(s.van.gear,'D')
  s.seated=false
  s.cargo='hand'
  s.foot=pose(1.6,166)
  const before=structuredClone(s.foot)
  assert.ok(sim.recover())
  assert.deepEqual(s.foot,before)
  assert.equal(s.cargo,'hand')
})
