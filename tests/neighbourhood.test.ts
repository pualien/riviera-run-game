import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {imperia,installDistrict,visit,move,travel,visitAction} from '../src/imperia'
import {streetTick,town,townAction,fuel,stops} from '../src/neighbourhood'
import {career,impact,service} from '../src/imperiaCareer'
import {condition} from '../src/freeRoam'
import {readGuest} from '../src/coastLink'
import {encounter} from '../src/encounters'
import {rollProps,handleCone,conePrompt} from '../src/streetProps'
import {order} from '../src/quayMenu'
const read=(file:string)=>JSON.parse(gunzipSync(readFileSync('public/'+file+'.bin')).toString())
installDistrict(read('imperia'),read('materials/street-map'))
const idle={forward:0,brake:0,steer:0,hard:false,yaw:0,interact:false,skip:false,run:false}

test('Transfers conserve cash and a rented flat pays each day only once',()=>{
  const v=visit(),t=town(v),c=career(v)
  c.cash=300
  townAction(v,'deposit');assert.equal(t.bank,50)
  townAction(v,'withdraw');assert.equal(t.bank,0)
  townAction(v,'property');townAction(v,'property')
  assert.equal(c.cash,100)
  v.tick+=172800;streetTick(v);streetTick(v)
  assert.equal(t.bank,90)
  assert.equal(JSON.parse(JSON.stringify(v)).town.bank,90)
})
test('Emergency response clears a crash, service restores damaged tyre',()=>{
  const v=visit(),c=career(v)
  v.car.speed=29
  impact(v);streetTick(v)
  assert.equal(v.town?.puncture,'lampo')
  assert.ok(v.town?.responders.some(a=>a.kind==='medic'))
  c.room={x:0,z:0};c.cash=100
  assert.ok(service(v))
  assert.equal(v.town?.puncture,undefined)
  v.tick=3900;streetTick(v)
  assert.equal(v.town?.sites.length,0)
  assert.equal(v.town?.responders.length,0)
})
test('Fuel drains with distance, free pump works stopped at the garage',()=>{
  const v=visit();v.car.speed=12
  for(let i=0;i<60;i++){v.tick++;streetTick(v)}
  assert.ok(fuel(v)<100)
  v.car.speed=0;townAction(v,'fuel')
  assert.equal(fuel(v),100)
})
test('Coastal bus travels the street graph and preserves the parked car',()=>{
  const v=visit(),car={...v.car}
  v.driving=false;v.foot.z+=2
  townAction(v,'bus-1')
  assert.ok(v.town?.transit)
  for(let i=0;i<30000&&v.town.transit;i++)move(v,idle,false)
  assert.equal(v.town.transit,undefined)
  assert.equal(v.foot.x,stops[1].x)
  assert.deepEqual(v.car,car)
})
test('Map travel, market, pickup and picnic restore health once',()=>{
  const v=visit(),c=career(v)
  travel(v,imperia.places.find(a=>a.name==='Emporio ligure')!)
  assert.equal(visitAction(v),'Enter Emporio ligure')
  move(v,idle,true)
  c.cash=15;c.room!.z=0
  assert.ok(order(v,'supplies'))
  move(v,idle,true)
  assert.equal(v.town?.meals,3)
  delete c.room;condition(v).health=50
  townAction(v,'picnic')
  assert.equal(v.town?.meals,2)
  assert.equal(condition(v).health,72)
})
test('Diving consumes air and forces a return to the surface',()=>{
  const v=visit()
  v.driving=false;v.swimming=true;Object.assign(v.foot,{x:835,z:2671})
  for(let i=0;i<180;i++)move(v,{...idle,lift:-1},false)
  assert.equal(v.town?.depth,6)
  town(v).air=2
  for(let i=0;i<82;i++)move(v,idle,false)
  assert.equal(v.town?.depth,0)
})
test('Fishing timing window and cone pickup are interactive',()=>{
  const v=visit();v.driving=false
  townAction(v,'fish');v.tick=160
  assert.match(townAction(v,'fish'),/Sea bass/)
  assert.equal(career(v).cash,12)
  Object.assign(v.foot,{x:808,z:2600})
  rollProps(v);assert.equal(conePrompt(v),'Pick up cone')
  handleCone(v);rollProps(v);handleCone(v);rollProps(v)
  assert.ok(town(v).cones![0].y>.62)
})
test('Car sidearm consumes ammunition and alerts police',()=>{
  const v=visit()
  encounter(v,0,'weapon');encounter(v,0,'fire')
  assert.equal(v.encounter?.rounds[1],11)
  assert.equal(v.career?.patrol?.level,2)
})
test('Peer messages accept finite game poses only',()=>{
  assert.equal(readGuest('[805,2597,0,1,0,"lampo",0]')?.ride,'lampo')
  for(const raw of ['{}','null','[1,2,3,4,0,"fake",0]','[1,2,3,1e500,0,"",0]','[1,2,3,4,5,"",{}]'])assert.equal(readGuest(raw),undefined)
})
test('The previous ride remains retrievable after a theft and save',()=>{
  const v=visit()
  v.driving=false;v.foot.x+=9;v.foot.z+=1.65
  v.motorists=[{...v.car,x:v.car.x+9,speed:.1,slot:1,travel:0,lane:1,d:0}]
  encounter(v,0,'take')
  assert.equal(v.vehicle,'estate')
  const copy=structuredClone(v)
  copy.driving=false;copy.foot.x-=9
  assert.match(encounter(copy,0,'take'),/recovered/)
  assert.equal(copy.vehicle,undefined)
  assert.equal(copy.town?.parked?.id,'estate')
})
test('Open world bank and phone services stay unavailable during a pursuit',()=>{
  const v=visit(),c=career(v)
  c.cash=300
  encounter(v,0,'weapon');encounter(v,0,'fire')
  assert.match(townAction(v,'property'),/Unavailable/)
  assert.equal(c.cash,300)
  assert.equal(town(v).letAt,undefined)
})
