import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {installDistrict,imperia,move,visit} from '../src/imperia'
import {career} from '../src/imperiaCareer'
import {distance} from '../src/motion'

const read=(name:string)=>JSON.parse(gunzipSync(readFileSync('public/'+name+'.bin')).toString())
installDistrict(read('imperia'),read('materials/street-map'))
const idle={forward:0,brake:0,steer:0,hard:false,yaw:0,interact:false,skip:false,run:false}
import {parking} from '../src/calata'
import {encounter,offerCrime} from '../src/encounters'

for(const x of [2610,2615,2674])test('Take parked vehicle and drive out of bay '+x,()=>{
  const v=visit(),a=parking.find(a=>a.x===x)!
  v.driving=false
  v.foot={x:a.x,z:a.z+1.8,speed:0,heading:0}
  assert.match(offerCrime(v,0),/Steal/)
  encounter(v,0,'take')
  assert.equal(v.driving,true)
  assert.equal(v.vehicle,a.kind==='scooter'?'scooter':a.kind==='coupe'?'rosso':'estate')
  assert.equal(imperia.blocked(a.x,a.z,v.encounter?.vacant),false)
  assert.ok(v.career?.patrol)
  const before={...v.car}
  for(let i=0;i<24;i++)move(v,{...idle,forward:1},false)
  assert.ok(distance(v.car,before)>.2)
})
test('Steal only slow traffic and remove exactly the acquired driver',()=>{
  const v=visit()
  v.driving=false;v.foot.z+=1.7
  v.motorists=[{...v.car,speed:6,travel:0,d:0,lane:1,slot:0}]
  assert.equal(offerCrime(v,0),'')
  v.motorists[0].speed=.5
  encounter(v,0,'take')
  assert.equal(v.motorists.length,0)
  assert.equal(v.driving,true)
  assert.deepEqual(career(v).owned,[])
})
test('Scattergun respects cadence and completes automatic reload',()=>{
  const v=visit()
  v.driving=false
  encounter(v,0,'weapon');encounter(v,0,'weapon')
  for(let i=0;i<4;i++){
    v.tick+=45
    encounter(v,0,'fire')
    encounter(v,0,'fire')
    assert.equal(v.encounter?.rounds[2],3-i)
  }
  v.tick+=96
  encounter(v,0)
  assert.equal(v.encounter?.rounds[2],4)
})

import {condition,equip,exertion,hazards,injure,refreshment} from '../src/freeRoam'
import {pursuit} from '../src/imperiaCareer'
test('Food, armour and recovery survive the free roam save format',()=>{
  const v=visit(),c=career(v)
  v.vehicle='estate'
  c.cash=100
  assert.ok(equip(v,'Laguna'))
  assert.ok(equip(v,'vest'))
  assert.equal(c.cash,35)
  injure(v,70,true)
  const copy=JSON.parse(JSON.stringify(v))
  assert.equal(condition(copy).health,90)
  assert.equal(condition(copy).armour,0)
  assert.equal(condition(copy).paints?.estate,0x127875)
  refreshment(copy,'pasta')
  assert.equal(condition(copy).health,100)
  injure(copy,100)
  assert.match(hazards(copy),/Recovered/)
  assert.equal(condition(copy).health,100)
  assert.equal(career(copy).cash,0)
})
test('Sprint fatigue clears only after a recovery interval',()=>{
  const v=visit()
  v.driving=false;v.foot.speed=6
  for(let i=0;i<700;i++)exertion(v,true)
  assert.ok(condition(v).tired)
  for(let i=0;i<400;i++)exertion(v,false)
  assert.equal(condition(v).tired,false)
})
test('Escalating alert, return fire and surrender respect player movement',()=>{
  const v=visit(),c=career(v)
  v.driving=false;v.car.x+=20
  encounter(v,0,'weapon')
  for(let i=0;i<3;i++){v.tick+=30;encounter(v,0,'fire')}
  const a=c.patrol!
  assert.equal(a.level,5)
  a.close=0;a.car={...v.foot,x:v.foot.x+5};v.foot.speed=3
  hazards(v)
  assert.equal(condition(v).health,80)
  for(let i=0;i<160;i++)pursuit(v)
  assert.ok(c.patrol)
  v.foot.speed=0
  for(let i=0;i<151;i++)pursuit(v)
  assert.equal(c.patrol,undefined)
  assert.equal(v.encounter?.weapon,0)
})

import {resale,robTill,sellRide} from '../src/freeRoam'
test('Register has a per-shop cooldown across saves and alerts police',()=>{
  const v=visit(),c=career(v)
  v.driving=false
  c.room={shop:'bakery',x:0,z:0}
  assert.match(robTill(v),/Register ·/)
  assert.equal(c.patrol?.level,3)
  delete c.patrol
  c.room={shop:'bakery',x:0,z:0}
  const copy=JSON.parse(JSON.stringify(v))
  assert.equal(robTill(copy),'Register empty')
  assert.equal(career(copy).cash,c.cash)
})
test('Sell a stolen ride once, on foot near a garage after escaping',()=>{
  const v=visit()
  v.driving=false;v.foot.z+=1.7
  v.motorists=[{...v.car,speed:1,travel:0,d:0,lane:1,slot:1}]
  encounter(v,0,'take')
  v.driving=false
  assert.equal(resale(v),0)
  delete career(v).patrol
  assert.match(sellRide(v),/Sold/)
  assert.equal(sellRide(v),'')
  assert.equal(career(v).cash,135)
  assert.equal(v.vehicle,undefined)
})
