import test from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import {freshState} from '../src/sim'
import {cityAction,freshCity,interactCity,routeGoal} from '../src/alba'
import {challenges,claim} from '../src/coastGuide'
import {pendingLetter,letters,speak,mailPrompt} from '../src/letters'
import {landmarks,route,harborGoal} from '../src/navigation'
import {Journal} from '../src/save'
import {broadcast} from '../src/music'

test('Roads connect the fork, the Cove and the island grid',()=>{
  const harbor=route(landmarks.workshop,landmarks.board,false)
  assert.ok(harbor.some(n=>n.z===110))
  assert.ok(harbor.some(n=>n.x< -40&&n.z>0&&n.z<10))
  assert.ok(route(landmarks.ferry,landmarks.workshop,false).some(n=>n.z===-135))
  const island=route({x:-72,z:72},{x:72,z:-72},true)
  assert.ok(island.length>130)
  assert.ok(island.every(n=>n.x%72===0||n.z%72===0))
  assert.ok(route({x:72,z:0},{x:38,z:-33},true).some(n=>n.x===0&&n.z===-33))
  const s=freshState()
  s.pin='ferry'
  assert.equal(harborGoal(s),landmarks.ferry)
  s.life.job={kind:'return',id:'1',step:1,pay:50}
  assert.notEqual(harborGoal(s),landmarks.ferry)
})
test('Paired challenges carry over to replay and reject duplicate claims',()=>{
  const s=freshState()
  assert.equal(claim(s,'courier'),false)
  s.life.entries.push({id:'reel',kind:'reel',amount:0},{id:'alba/fare/test',kind:'alba',amount:45})
  assert.equal(challenges(s).length,4)
  assert.equal(claim(s,'courier'),true)
  assert.equal(claim(freshState(s),'courier'),false)
  assert.equal(s.life.entries.at(-1)?.amount,60)
})
test('Letter follows a moving resident, survives reload and pays only once',async t=>{
  const db=new Journal(78)
  t.after(()=>db.close())
  for(const [i,a] of letters.entries()){
    const s=await db.restore()??freshState()
    s.city??=freshCity()
    s.city.active=false
    s.phase='explore'
    Object.assign(s.foot,{x:a.x,z:a.z})
    assert.match(mailPrompt(s),/Take letter/)
    speak(s);speak(s)
    assert.equal(pendingLetter(s),i)
    s.city.active=true
    assert.ok(await db.commit(db.capture(s)))
    const saved=(await db.restore())!,c=saved.city!
    const person=c.street.people[a.walker]
    person.x+=1
    assert.equal(routeGoal(c)?.x,person.x)
    Object.assign(c.foot,{x:person.x,z:person.z})
    assert.equal(cityAction(c),'Give letter to '+a.to)
    assert.match(interactCity(saved),/35 credits/)
    interactCity(saved)
    assert.equal(pendingLetter(saved),-1)
    assert.ok(await db.commit(db.capture(saved)))
    assert.equal(db.profile.balance,35*(i+1))
  }
})
test('Both original stations produce distinct, bounded stereo audio',()=>{
  const [a,b]=broadcast(1,22050),[c]=broadcast(2,22050)
  assert.notEqual(a.length,c.length)
  for(const channel of [a,b,c]){
    assert.ok(channel.every(n=>Math.abs(n)<1))
    assert.ok(channel.some(n=>Math.abs(n)>.1))
  }
  assert.ok(a.some((v,i)=>v!==b[i]))
})
