import {test} from 'node:test'
import assert from 'node:assert/strict'
import {apronHeight,moistureClock} from '../src/surfaceWeather'

test('Drying follows simulation time, preserving pauses and clearing on a rewind',()=>{
  const level=moistureClock()
  assert.equal(level(50,false),0)
  assert.equal(level(60,true),1)
  assert.equal(level(1140,false),.5)
  assert.equal(level(1140,false),.5)
  assert.equal(level(1200,true),1)
  assert.equal(level(3360,false),0)
  assert.equal(level(3400,true),1)
  assert.equal(level(0,false),0)
})
test('Each channel drains toward the grate and clears the underlying terrain',()=>{
  for(const sign of [-1,1]){
    const gutter=12.4+5.67*sign
    for(let x=12;x<305;x+=18){
      const drain=apronHeight(x,gutter)
      assert.ok(drain>1.2 && drain<apronHeight(x+9,gutter))
      assert.ok(apronHeight(x,gutter+sign*.34)>drain)
      assert.ok(apronHeight(x,12.4)>apronHeight(x,gutter-sign*.34))
    }
  }
})
