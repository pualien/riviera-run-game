import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSim,freshState,idleInput} from '../src/sim'
import {rideOffer,passengerGoal} from '../src/rides'

test('pickups need a stationary vehicle, survive reload and finish only at the opposite stop',async t=>{
  const s=freshState()
  let game=await createSim(s)
  t.after(()=>game.dispose())
  s.seated=true;s.cargo='van'
  Object.assign(s.van,{z:174,x:2,speed:5})
  assert.equal(rideOffer(s),'')
  s.van.speed=0
  assert.match(game.action(),/Pick up Emi/)
  game.step({...idleInput,interact:true})
  const z=s.van.z
  for(let i=0;i<60;i++)game.step({...idleInput,forward:1})
  assert.equal(s.van.z,z)
  game.dispose()
  game=await createSim(structuredClone(s))
  for(let i=0;i<300;i++)game.step(idleInput)
  assert.equal(game.state.ride?.stage,'aboard')
  assert.match(passengerGoal(game.state),/Ferry/)
  assert.equal(rideOffer(game.state),'')
  game.state.van.z=-177
  assert.match(game.action(),/Drop off Emi/)
  game.step({...idleInput,interact:true})
  for(let i=0;i<300;i++)game.step(idleInput)
  assert.equal(game.state.ride?.stage,'done')
  assert.equal(game.state.cargo,'van')
  assert.equal(rideOffer(game.state),'')
})
