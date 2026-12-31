import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Cooperation,partner,status,sessions} from '../src/cooperation'
import {career} from '../src/imperiaCareer'
import {visit} from '../src/imperia'
import {condition} from '../src/freeRoam'
import {town} from '../src/neighbourhood'
function pair(){
  const a=visit(),b=visit(),toHost:string[]=[],toGuest:string[]=[]
  career(a).cash=100;career(b).cash=25
  const bind={notice:()=>{},sound:()=>{}}
  const host=new Cooperation({...bind,v:a},true,s=>toGuest.push(s))
  const guest=new Cooperation({...bind,v:b},false,s=>toHost.push(s))
  function flush(){
    for(const s of toHost.splice(0))host.receive(s)
    for(const s of toGuest.splice(0))guest.receive(s)
  }
  return {a,b,host,guest,toHost,toGuest,flush}
}
test('Ordered joint bank serializes competing withdrawals and discards replays',()=>{
  const {a,b,host,guest,toHost,flush}=pair()
  host.transfer(true);flush()
  guest.transfer(false);host.transfer(false)
  const replay=toHost[0]
  flush();host.receive(replay);flush()
  assert.equal(guest.balance,0)
  assert.equal(host.balance,0)
  assert.equal(career(b).cash,25)
  assert.equal(career(a).cash,100)
  guest.transfer(true);flush()
  assert.equal(host.balance,25)
  assert.equal(career(b).cash,0)
  host.close();guest.close()
  assert.equal(career(b).cash,25)
  assert.equal(sessions.has(a),false)
})
test('Concurrent claims on the same till pay once and reopen after six hours',()=>{
  const {a,b,host,guest,flush}=pair()
  guest.reward('till/gelato',70);host.reward('till/gelato',81);flush()
  assert.equal(career(a).cash+career(b).cash,206)
  a.tick+=21600
  guest.reward('till/gelato',66);flush()
  assert.equal(career(b).cash,91)
  guest.reward('till/gelato',66);flush()
  assert.equal(career(b).cash,91)
})
test('Peer data preserves pursuit, combat stance, health and balances without sharing references',()=>{
  const v=visit()
  career(v).patrol={level:4,car:{...v.car},away:0,close:1,trail:[]}
  town(v).cover=100
  condition(v).armour=54
  const data=status(v),remote=partner(data)!
  assert.equal(remote.wanted,4)
  assert.equal(remote.armour,54)
  assert.equal(remote.guard,true)
  remote.patrol!.x++
  assert.notEqual(remote.patrol!.x,career(v).patrol!.car.x)
  data[0]=-1
  assert.equal(partner(data),undefined)
})
test('Remote witness reactions expire on the receiving clock and are not rebroadcast',()=>{
  const {a,b,host,guest,flush,toHost}=pair()
  b.tick=100
  a.encounter={weapon:1,rounds:[0,11,4],reactions:{street0:{x:805,z:2597,heading:1,tick:0,down:true}}}
  host.step(a);flush();guest.step(b)
  assert.equal(b.encounter?.reactions.street0.tick,99)
  assert.equal(toHost.length,0)
})
