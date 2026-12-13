import 'fake-indexeddb/auto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Journal} from '../src/save'
import {createSim,freshState,idleInput} from '../src/sim'
import {accept,buy,deliver,free,has,helped,marketOpen,quote,recordReel,stock,tickWeather,localOffer} from '../src/life'

function complete(s:ReturnType<typeof freshState>,late=false){
  s.receipt={id:s.id,route:'Market',ticks:late?8200:4400,onTime:!late,base:100,bonus:late?0:25,program:s.life.decision==='accepted'}
  s.phase='explore';s.tick=s.receipt.ticks;s.cargo='delivered'
  recordReel(s)
}
test('B1, B3, B6 · atomic purchases, return stock, repeat quotes, independent local profiles',async t=>{
  const a=new Journal(1),b=new Journal(2)
  t.after(()=>{a.close();b.close()})
  let s=freshState()
  s.life.decision='accepted'
  complete(s)
  assert.equal(stock(s.life),1)
  await a.commit(a.capture(s))
  assert.equal(a.profile.balance,125)
  assert.equal(helped(s.life),1)
  for(const [i,n] of [80,60,40].entries()){
    if(i){s=freshState(s);if(i===1)s.life.decision='declined';complete(s,true)}
    assert.equal(quote(s.life),n)
    assert.ok(accept(s,'return'))
    assert.ok(!accept(s,'return'))
    assert.ok(!free(s))
    assert.ok(deliver(s))
    assert.ok(!deliver(s))
    assert.ok(!accept(s,'return'))
    if(i===0){
      await a.commit(a.capture(s))
      assert.equal(a.profile.balance,205)
      assert.equal(stock(s.life),3)
      assert.ok(buy(s.life,'paint',a.profile.balance))
      assert.ok(!buy(s.life,'paint',205))
      await assert.rejects(a.commit(a.capture(s),true))
      assert.equal(a.profile.balance,205)
      await a.commit(a.capture(s))
      await a.commit(a.capture(s))
      s=(await a.restore())!
      assert.equal(a.profile.balance,55)
      assert.ok(has(s.life,'paint'))
    }
  }
  assert.equal(helped(s.life),1)
  assert.equal(await b.restore(),undefined)
  await b.commit(b.capture(freshState()))
  assert.equal(b.profile.balance,0)
  assert.equal(a.profile.balance,55)
})
test('B2 · seeded shower restores exactly and drains',()=>{
  const a=freshState()
  const run=(s:typeof a,to:number)=>{while(s.worldTick<to){s.worldTick++;tickWeather(s)}}
  run(a,123*60)
  assert.equal(a.life.climate.rain,1)
  assert.equal(a.life.climate.pool,true)
  const b=structuredClone(a)
  run(a,18000);run(b,18000)
  assert.deepEqual(a.life.climate,b.life.climate)
  assert.ok(a.life.climate.surface<.001&&!a.life.climate.pool)
  assert.ok(a.dusk)
})
test('B4–B7 · stages, late favor, after-hours drop box and rest advance',async t=>{
  const sim=await createSim()
  t.after(()=>sim.dispose())
  const s=sim.state
  s.life.decision='accepted'
  Object.assign(s.foot,{x:1,z:-201.9})
  s.started=true;s.tick=7200
  sim.step({...idleInput,interact:true})
  for(let i=0;i<80;i++)sim.step(idleInput)
  sim.explore()
  assert.equal(s.receipt?.program,true)
  assert.ok(!buy(s.life,'letters',300))
  assert.ok(buy(s.life,'frame',100))
  assert.ok(!buy(s.life,'letters',199))
  assert.ok(buy(s.life,'letters',200))
  assert.ok(!buy(s.life,'letters',200))
  s.worldTick=16000
  assert.ok(!marketOpen(s))
  assert.ok(accept(s,'return'))
  assert.ok(!sim.rest())
  Object.assign(s.foot,{x:-7.68,z:198})
  assert.equal(localOffer(s),'Deliver crate')
  deliver(s)
  const tick=s.tick
  assert.ok(sim.rest())
  assert.equal(s.tick,tick)
  assert.equal(s.worldTick,18000)
  assert.equal(s.dusk,true)
})
