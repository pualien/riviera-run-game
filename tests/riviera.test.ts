import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {extendRiviera,installDistrict,imperia,inside,travel,visit} from '../src/imperia'
const read=(name:string)=>JSON.parse(gunzipSync(readFileSync('public/'+name+'.bin')).toString())
const data=read('imperia'),map=read('materials/street-map'),extra=read('riviera')
extendRiviera(data,map,extra)
installDistrict(data,map)
test('Coastal destinations are on land, have usable roads and connect to Imperia',()=>{
  const v=visit(),origin=v.car
  for(const [name,x,z] of extra.places){
    travel(v,{name,x,z})
    const p=v.car
    assert.ok(Math.hypot(x-p.x,z-p.z)<250,name)
    assert.ok(inside(data.boundary,p.x,p.z)&&!inside(imperia.sea,p.x,p.z),name)
    assert.ok(imperia.clearRoad(p.x,p.z,p.heading),name)
    const path=imperia.route(origin,p)
    assert.ok(path.length>10,name)
  }
})

import {residentShift,pavementRoutes} from '../src/coastResidents'
import {readGuest,readStreet} from '../src/coastLink'
import {town,streetTick} from '../src/neighbourhood'
import {career,service} from '../src/imperiaCareer'
test('Coastal residents follow shifts and return to the same pavement',()=>{
  const v=visit()
  const region=pavementRoutes()
  const site={x:-18875,z:9218}
  const walk=region(v,site)
  assert.ok(walk.length)
  assert.deepEqual(pavementRoutes()(v,site),walk)
  assert.ok(residentShift(1,0)!.pace>residentShift(1,4*3600)!.pace)
  assert.equal(residentShift(1,14*3600),undefined)
  assert.ok(residentShift(5,14*3600))
})
test('Steam follows engine load and servicing restores cooling',()=>{
  const v=visit(),c=career(v),t=town(v)
  v.car.speed=20
  c.crush={lampo:[1,0,0,0]}
  for(v.tick=1;v.tick<700;v.tick++)streetTick(v)
  const hot=t.heat!.lampo
  assert.ok(hot>60)
  v.car.speed=0
  streetTick(v)
  assert.ok(t.heat!.lampo<hot)
  c.room={x:0,z:0}
  assert.ok(service(v))
  assert.equal(t.heat!.lampo,undefined)
})
test('Peer snapshots reject duplicate slots, non-finite motion and distant cars',()=>{
  const guest=readGuest('[-18875,9218,0,1,0,"lampo",0]')!
  const car=[2,-18875,9218,0,5,21,.2,0,0]
  assert.equal(readStreet([car],guest)?.[0].speed,5)
  assert.equal(readStreet([car,car],guest),undefined)
  assert.equal(readStreet([[1,0,0,0,2,1,0,0,0]],guest),undefined)
  assert.equal(readStreet([[1,-18875,9218,0,NaN,1,0,0,0]],guest),undefined)
})

test('Bridge and tunnel deck samples follow aligned centre lines and retain clearance',()=>{
  const network=imperia.crossings!
  assert.ok(network.spans.filter(q=>q.tunnel).length>=130)
  assert.ok(network.spans.filter(q=>!q.tunnel).length>=140)
  for(const name of ['Galleria Francia','Via Francesca Maria Giancardi','Galleria Poggi']){
    const span=network.spans.find(q=>q.name===name)!
    const p=span.points[Math.floor(span.points.length/2)]
    const centre=network.sample(p.x,p.z)!
    assert.equal(centre.span.name,name)
    assert.ok(Math.abs(centre.y-p.y)<.01)
    assert.ok(!imperia.blocked(p.x,p.z))
    const offset=span.width/2+.32
    assert.ok(imperia.blocked(p.x+p.nx*offset,p.z+p.nz*offset))
    assert.ok(span.points.every((a,i)=>Number.isFinite(a.y)&&(!i||a.d-span.points[i-1].d<6.01)))
  }
})
