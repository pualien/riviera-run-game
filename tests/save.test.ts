import 'fake-indexeddb/auto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Journal} from '../src/save'
import {freshState} from '../src/sim'
import type {State,Route} from '../src/types'

function receipt(s:State,route:Route,ticks:number) {
  s.tick=ticks;s.started=true;s.cargo='delivered';s.phase='results'
  s.receipt={id:s.id,route,ticks,onTime:ticks<s.deadline,bonus:ticks<s.deadline?25:0,base:100,program:false}
}
test('A6, A12 · journal abort, retry, duplicate, stale and damaged saves',async t=>{
  const db=new Journal()
  t.after(()=>db.close())
  assert.equal(await db.restore(),undefined)
  let s=freshState()
  const first=db.capture(s)
  assert.ok(await db.commit(first))
  const stale=db.capture(s)
  receipt(s,'Waterfront',7199)
  const write=db.capture(s)
  await assert.rejects(db.commit(write,true))
  assert.equal(db.profile.balance,0)
  assert.deepEqual(await db.restore(),first.state)
  assert.equal(db.profile.balance,0)
  await db.commit(write)
  assert.equal(db.profile.balance,125)
  assert.equal(await db.commit(stale),false)
  assert.deepEqual(await db.restore(),s)
  assert.ok(await db.commit(db.capture(s)))
  assert.equal(db.profile.balance,125)
  for(const name of ['Market','Other','Mixed'] as Route[]){
    s=freshState(s)
    await db.commit(db.capture(s))
    receipt(s,name,7200)
    await db.commit(db.capture(s))
  }
  assert.equal(db.profile.balance,425)
  assert.deepEqual(db.profile.stamps.sort(),['Market','Waterfront'])
  assert.deepEqual(db.profile.best,{Waterfront:7199,Other:7200,Market:7200,Mixed:7200})
  await new Promise<void>((resolve,reject)=>{
    const req=indexedDB.open('last-ferry')
    req.onsuccess=()=>{
      const tx=req.result.transaction('local','readwrite')
      tx.objectStore('local').put({snapshot:{version:0}},'current')
      tx.oncomplete=()=>{req.result.close();resolve()}
      tx.onabort=()=>reject(tx.error)
    }
  })
  const recovered=await db.restore()
  assert.ok(db.recovered)
  assert.equal(recovered!.phase,'results')
  assert.equal(recovered!.receipt!.route,'Mixed')
  assert.equal(db.profile.balance,425)
  recovered!.phase='explore'
  await db.commit(db.capture(recovered!))
  assert.deepEqual(await db.restore(),recovered)
  assert.equal(db.profile.balance,425)
})
