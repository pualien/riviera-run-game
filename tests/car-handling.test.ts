import test from 'node:test'
import assert from 'node:assert/strict'
import {driveCar} from '../src/carHandling'
import {visit} from '../src/imperia'
import {lip} from '../src/calata'
import {covers,coverContact} from '../src/surfaceWeather'

const idle={forward:0,brake:0,steer:0,hard:false,yaw:0,interact:false,skip:false,run:false}
const flat=()=>1.2

function stop(wet:boolean|number,grade=0,steer=0){
  const v=visit()
  Object.assign(v.car,{x:2640,z:1378,heading:0,speed:50/3.6})
  v.braking=true
  let distance=0
  for(let n=0;n<240&&v.car.speed>0;n++){
    driveCar(v,{...idle,brake:1,steer},undefined,0,wet,(_,z)=>-grade*z)
    distance+=v.car.speed/60
    v.car.z-=v.car.speed/60
  }
  assert.equal(v.car.speed,0)
  return distance
}

test('Lampo stops from 50 km/h on level asphalt, with longer stops in rain, downhill or turning',t=>{
  const dry=stop(false),wet=stop(true)
  t.diagnostic('Flat braking distance in metres, dry '+dry.toFixed(2)+', wet '+wet.toFixed(2))
  assert.ok(dry<stop(.25)&&stop(.25)<stop(.75)&&stop(.75)<wet)
  assert.ok(dry>8.5&&dry<9.5)
  assert.ok(wet>dry*1.3&&wet<dry*1.4)
  assert.ok(stop(false,-.1)>dry&&stop(false,.1)<dry)
  assert.ok(stop(false,0,1)>dry)
})

test('Power falls with speed and hill starts preserve the direction of travel',()=>{
  function accelerate(speed:number,grade:number,reverse=false){
    const v=visit()
    Object.assign(v.car,{heading:0,speed})
    driveCar(v,idle,undefined,reverse?-7:30,false,(_,z)=>-grade*z)
    return v.car.speed-speed
  }
  assert.ok(accelerate(5,0)>accelerate(25,0))
  assert.ok(accelerate(0,.1)<accelerate(0,0))
  assert.ok(accelerate(0,.1,true)<accelerate(0,0,true))
  assert.ok(accelerate(0,100)>0)
})

test('Wet iron reduces braking only under a tyre, with smooth contact at the rim',()=>{
  const [u,d]=covers[0],x=u+2465
  assert.equal(coverContact(u,d),1)
  assert.ok(coverContact(u+.38,d)>0&&coverContact(u+.38,d)<1)
  assert.equal(coverContact(u+.6,d),0)
  function brake(offset:number,wet:boolean){
    const v=visit()
    Object.assign(v.car,{x:x-.788+offset,z:lip(x)-d+1.29,heading:0,speed:9})
    v.braking=true
    driveCar(v,idle,undefined,0,wet,flat)
    return v.car.speed
  }
  assert.ok(brake(0,true)>brake(3,true))
  assert.equal(brake(0,false),brake(3,false))
})

test('On a wet bend the Lampo loses steering response before the dry car',()=>{
  function turn(wet:boolean){
    const v=visit()
    Object.assign(v.car,{heading:0,speed:14})
    for(let n=0;n<30;n++)driveCar(v,{...idle,steer:1},undefined,14,wet,flat)
    return v.car.heading
  }
  assert.ok(turn(true)>0&&turn(true)<turn(false))
})

test('A damaged front corner pulls the car sideways until the alignment is repaired',()=>{
  const v=visit()
  v.car.speed=12
  v.career={cash:0,done:0,owned:[],damage:{lampo:44},speeding:0,crush:{lampo:[1,0,0,0]}}
  const original=v.car.heading
  driveCar(v,idle,undefined,0,false,flat)
  assert.ok(v.car.heading>original)
  delete v.career.crush
  const repaired=v.car.heading
  driveCar(v,idle,undefined,0,false,flat)
  assert.equal(v.car.heading,repaired)
})
