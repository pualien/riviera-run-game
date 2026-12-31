import test from 'node:test'
import assert from 'node:assert/strict'
import {coastalWeather,sheltered} from '../src/coastalRain'
import {danteDoors} from '../src/dante'
import {cityTraffic} from '../src/cityTraffic'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {installDistrict,imperia,move,visit,startOneglia} from '../src/imperia'
const read=(file:string)=>JSON.parse(gunzipSync(readFileSync('public/'+file+'.bin')).toString())
installDistrict(read('imperia'),read('materials/street-map'))
import {angle,clamp} from '../src/motion'
import {damage} from '../src/imperiaCareer'

test('Oneglia arcade entrances are sheltered and accessible',()=>{
  for(const p of Object.values(danteDoors)){
    assert.equal(imperia.blocked(p.x,p.z),false)
    assert.ok(sheltered(p.x,p.z))
  }
  const clock=188*60
  const square=coastalWeather(clock,true,false,false,danteDoors.coffee)
  const quay=coastalWeather(clock,true,false,false,{x:2610,z:1380})
  assert.ok(quay.rain>square.rain&&quay.film>square.film)
})

test('Belgrano shuttle stops, waits five seconds and pulls away',()=>{
  const network=cityTraffic(imperia),v=visit()
  Object.assign(v.car,{x:2370,z:1182})
  for(let i=0;i<540;i++){v.tick++;network.advance(v,v.car)}
  const bus=v.motorists!.find(c=>c.transit==='bus')!
  assert.ok(Math.abs(bus.z-1249)<.1&&bus.speed===0)
  assert.ok(bus.depart!>v.tick)
  while(v.tick<bus.depart!-1){v.tick++;network.advance(v,v.car)}
  assert.equal(bus.speed,0)
  for(let i=0;i<120;i++){v.tick++;network.advance(v,v.car)}
  assert.ok(bus.z>1251&&bus.speed>2)
})

test('Continuous wet drive from Dante to Calata with ordinary steering and live traffic',()=>{
  const passed=new Set<string>()
  // Follow the right side into Via del Cantiere to leave the opposing lane clear.
  const points=[[2359,1161],[2364,1164.5],[2371,1166],[2377,1169],[2381.6,1180.3],[2384.3,1202],[2392.2,1231.7],[2403.7,1275.1],[2418.4,1326.8],[2421,1333.7],[2434.6,1346.7],[2438,1348],[2431.5,1356],[2418.85,1372.35],[2420.8,1390.2],[2463,1391.5],[2584.7,1383.2],[2622,1380.6]]
  const v=visit()
  startOneglia(v)
  let i=0
  for(let t=0;t<9000&&v.goal;t++){
   const p=v.car
   if(Math.hypot(p.x-points[i][0],p.z-points[i][1])<5&&i<points.length-1)i++
   const [x,z]=points[i],delta=angle(Math.atan2(x-p.x,p.z-z)-p.heading)
   const pause=v.motorists?.some(b=>{
     const dx=b.x-p.x,dz=b.z-p.z,lead=dx*Math.sin(p.heading)-dz*Math.cos(p.heading)
     return lead>0&&lead<8&&Math.abs(dx*Math.cos(p.heading)+dz*Math.sin(p.heading))<2.1
   })
   passed.add(v.goal.name)
   move(v,{steer:clamp(delta*2,-1,1),forward:+(p.speed<4.2),brake:0,yaw:0,run:false,hard:!!pause,skip:false,interact:false},false,.6)
  }
  assert.equal(passed.size,5)
  assert.equal(v.goal,undefined)
  assert.equal(damage(v),0)
  assert.ok(v.car.x>2612&&v.travel>400)
})

import {sprungLoad} from '../src/sprungLoad'

test('Wheel contact response is damped and clears on a switch',()=>{
  const front=new Float32Array([.04,.04,-.04,-.04]),flat=new Float32Array(4)
  const a=sprungLoad(),b=sprungLoad()
  for(let i=0;i<60;i++)a.step(front,1/60)
  for(let i=0;i<30;i++)b.step(front,1/30)
  assert.ok(Math.abs(a.pitch-.16/5.24)<.001&&Math.abs(a.pitch-b.pitch)<.0001)
  assert.equal(a.roll,0)
  for(let i=0;i<60;i++)a.step(flat,1/60)
  assert.ok(Math.abs(a.pitch)<.0001)
  b.reset()
  assert.equal(b.pitch,0)
})
