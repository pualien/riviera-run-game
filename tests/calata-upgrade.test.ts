import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drivetrain} from '../src/drivetrain'
import {driveCar} from '../src/carHandling'
import {visit} from '../src/imperia'
import {lip,crossingX,quayCruise,parking,advanceService,sortingBench} from '../src/calata'
import {shopVisit} from '../src/quayLife'
import {kerbRise,covers} from '../src/surfaceWeather'

test('Kerbs ramp down at the zebra and every parking bay',()=>{
  for(const d of [6.25,18.55]){
    assert.ok(kerbRise(75,d)>.07)
    assert.equal(kerbRise(crossingX-2465,d),0)
  }
  for(const p of parking)assert.equal(kerbRise(p.x-2465,18.55),0)
})

test('Coupling dips through a shift while rpm stays continuous',()=>{
  assert.equal(drivetrain(-4).gear,-1)
  assert.ok(drivetrain(8).rpm>drivetrain(10).rpm)
  assert.ok(drivetrain(9).drive<drivetrain(8).drive)
  for(let n=1;n<4500;n++)assert.ok(Math.abs(drivetrain(n/100).rpm-drivetrain((n-1)/100).rpm)<15)
})

test('Only the wheel on the wet cover loses braking effort',()=>{
  const [u,d]=covers[0],x=u+2465
  for(const side of [-1,1]){
    const v=visit()
    Object.assign(v.car,{x:x-side*.788,z:lip(x)-d+1.29,heading:0,speed:10})
    v.braking=true
    driveCar(v,{forward:0,brake:1,steer:0,hard:false,yaw:0,interact:false,skip:false,run:false},undefined,0,true,()=>0)
    assert.equal(Math.sign(v.car.heading),-side)
    assert.equal(v.metalHit?.side,side)
  }
})

test('The bakery sack travels one way and drivers slow in rain',()=>{
  assert.equal(shopVisit(12).parcel,1)
  assert.equal(shopVisit(40).parcel,0)
  for(const t of [1,29])assert.ok(shopVisit(t).depth<0)
  for(const bike of [false,true])assert.ok(quayCruise(bike,0,1)<quayCruise(bike,0,0))
})

test('The service truck pauses at the sorting bench and departs after four seconds',()=>{
  const v=visit()
  for(let i=0;i<900&&!v.unloading;i++)advanceService(v)
  assert.equal(v.unloading,240)
  assert.equal(v.delivery,sortingBench.x-2484)
  assert.equal(v.deliverySpeed,0)
  const saved=structuredClone(v)
  for(let i=0;i<240;i++)advanceService(saved)
  assert.equal(saved.delivery,v.delivery)
  advanceService(saved)
  assert.ok(saved.delivery!>v.delivery!)
})
