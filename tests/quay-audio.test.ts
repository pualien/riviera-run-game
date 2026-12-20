import test from 'node:test'
import assert from 'node:assert/strict'
import {harbourMix,lapping,machinery,quayCue} from '../src/quayAudio'
import {sortingBench} from '../src/calata'
import {Sound} from '../src/audio'
import {freshImperiaState,visit} from '../src/imperia'

test('Catch sounds fire once per contact at different render cadences, never on a seek',()=>{
  for(const step of [1,2,7,23]){
    const events=[]
    for(let i=step;i<=1920;i+=step){
      const cue=quayCue(i,i-step)
      if(cue)events.push(cue)
    }
    assert.deepEqual(events,['latch','setDown','order','reply','lid','latch','deck'])
  }
  for(const last of [600,601,20])assert.equal(quayCue(600,last),undefined)
})

test('Winch follows the lift, goes quiet at the bench and turns with the camera',()=>{
  const here=harbourMix(sortingBench,0,2.5),turned=harbourMix(sortingBench,Math.PI,2.5)
  assert.ok(here.winch.gain>0&&here.diesel.gain>0&&here.water.gain>0)
  assert.ok(here.winch.pan<0&&Math.abs(here.winch.pan+turned.winch.pan)<1e-6)
  assert.equal(turned.diesel.gain,here.diesel.gain)
  assert.ok(harbourMix(sortingBench,0,2.5,true).diesel.gain<here.diesel.gain)
  assert.equal(harbourMix(sortingBench,0,2.5,false,true).winch.gain,0)
  for(const t of [0,10,14,18,31])assert.equal(harbourMix(sortingBench,0,t).winch.gain,0)
  for(const source of Object.values(harbourMix({x:0,z:0},0,3)))assert.equal(source.gain,0)
})

test('Mechanical loops have distinct, finite, unclipped samples and a smooth seam',()=>{
  const diesel=machinery('diesel'),winch=machinery('winch')
  assert.notDeepEqual(diesel,winch)
  for(const data of [diesel,winch,lapping()]){
    assert.ok(data.every(v=>Math.abs(v)<1))
    assert.ok(data.some(v=>Math.abs(v)>.2))
    assert.ok(Math.abs(data[0]-data.at(-1)!)<.15)
    assert.ok(Math.abs(data.reduce((a,b)=>a+b,0)/data.length)<.01)
  }
})

test('The fish counter conversation supports captions without audio or Italian voices',()=>{
  const state=freshImperiaState(),v=state.imperia=visit(),sound=new Sound()
  v.driving=false
  Object.assign(v.foot,sortingBench)
  const lines:string[]=[]
  for(const tick of [692,693,694,899,900,901]){
    v.tick=tick
    sound.update(state,0,0,false,text=>{lines.push(text);return true})
  }
  assert.deepEqual(lines,['Sono di oggi le acciughe?','Appena sbarcate!'])
})
