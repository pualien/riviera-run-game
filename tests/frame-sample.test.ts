import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FrameSample} from '../src/frame-sample'

test('M9 · a ten-minute frame sample stops at the limit and includes unclamped stalls',()=>{
  const sample=new FrameSample()
  for(const ms of [-1,0,NaN])sample.add(ms,1,false)
  assert.match(sample.summary(),/Pauses are excluded/)
  for(let i=0;i<59900;i++)sample.add(10,i===28?.74:1,i<30000)
  assert.equal(sample.finished,false)
  sample.add(1000,1,false)
  assert.ok(sample.finished)
  const text=sample.summary()
  assert.match(text,/600 \/ 600 s · 99.8 fps · 10.0 ms p95 · 1000 ms longest frame · 74% minimum scale · 300 s in Porto Alba/)
  sample.add(2000,.61,true)
  assert.equal(sample.summary(),text)
})

test('M9 · p95 counts all frames and rounds only at the reporting precision',()=>{
  const sample=new FrameSample()
  for(let i=0;i<19;i++)sample.add(1000/60,1,false)
  sample.add(50,1,false)
  assert.match(sample.summary(),/16.7 ms p95/)
  sample.add(42,1,false)
  assert.match(sample.summary(),/42.0 ms p95/)
})
