import "fake-indexeddb/auto"
import {stopX,bayDepth,terracePaths,customer,advanceQuay,attention,quayGap,parking,serviceTables,lip,advanceService,shopRoutes,shopper,blocks,cafes,lap,promenade,serviceDistance,servicePose} from '../src/calata'
import {walks,passage,portWalk} from '../src/landmarkStops'
import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Imperia,sights,visit,inside,roofLevel} from '../src/imperia'

const city=new Imperia(JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString()))
const start=visit().car

test('Imperia covers the coast and hills with a separate sea mask',()=>{
  assert.equal(city.data.dem.length,673**2)
  assert.ok(city.data.buildings.length>17000)
  assert.ok(city.places.length>600)
  assert.ok(inside(city.sea,800,4000))
  assert.ok(!inside(city.sea,0,-5000))
  assert.ok(!city.blocked(start.x,start.z))
  assert.ok(city.blocked(460,2725))
})
test('Landmarks and localities have routes and clear landing spots',()=>{
  const stops=[...sights,...city.data.places.map(([name,x,z])=>({name,x,z}))]
  for(const stop of stops){
    const road=city.street(stop,true)
    assert.ok(Number.isFinite(road.d)&&!city.blocked(road.x,road.z),stop.name)
    assert.ok(inside(city.data.boundary,road.x,road.z),stop.name)
    assert.ok(!inside(city.sea,road.x,road.z),stop.name)
    assert.ok(city.route(start,road).length,stop.name)
  }
})

test('Harbor levels, promenade and Piazza Dante match the playable geometry',()=>{
  for(const [x,z] of [[2640,1397],[2640,1378],[805,2570]]){
    assert.ok(Math.abs(city.height(x,z)-1.2)<.01)
  }
  assert.ok(city.height(-2084,-2014)>35)
  const quay=city.street(sights[1],true)
  assert.match(city.street(quay).name,/Cuneo/)
  assert.ok(city.clearRoad(quay.x,quay.z,quay.heading))
  assert.ok(city.blocked(2371,1148))
})


test('Calata Cuneo preserves a full loop and clear pedestrian paths',()=>{
  assert.ok(blocks.at(-1)![2]-blocks[0][0]>=300)
  for(const c of cafes)assert.ok(city.blocked(c.x,c.z))
  for(let s=0;s<lap;s+=.5){
    const p=servicePose(s)
    assert.ok(city.clearRoad(p.x,p.z,p.heading))
    assert.ok(Math.abs(city.height(p.x,p.z)-1.2)<.01)
  }
  for(let i=0;i<14;i++)for(let t=0;t<600;t+=2){
    const {x,z}=promenade(i,t)
    assert.ok(inside(city.data.boundary,x,z)&&!city.blocked(x,z))
  }
})

test('Parked vehicles have solid footprints off the road and leave the terrace aisle clear',()=>{
  for(const a of parking){
    assert.ok(city.blocked(a.x,a.z))
    for(const side of [-1,1])for(const end of [-1,1]){
      const x=a.x+side*a.c*a.halfWidth+end*a.s*a.halfLength
      const z=a.z+side*a.s*a.halfWidth-end*a.c*a.halfLength
      assert.ok(lip(x)-z>18.4)
    }
    for(let dx=-2.6;dx<2.6;dx+=.1){
      const x=a.x+dx,z=lip(x)-21.12
      assert.ok(!city.blocked(x,z))
      for(const table of serviceTables)assert.ok(Math.hypot(table.x-x,table.z+1.04-z)>.55)
    }
  }
})

test('Window shoppers pause and turn without crossing café furniture or entering the street',()=>{
  for(let i=0;i<shopRoutes.length;i++){
    let paused=false,previous=shopper(i,0)
    for(let n=1;n<=1200;n++){
      const b=shopper(i,n/10)
      assert.ok(Math.hypot(b.x-previous.x,b.z-previous.z)<.14)
      assert.ok(Math.abs(b.heading-previous.heading)<.19)
      if(!b.speed){paused=true;assert.equal(Math.abs(b.heading),0)}
      for(const dz of [-.3,0,.3]){
        assert.ok(!city.blocked(b.x,b.z+dz),i+' at '+b.x+', '+b.z)
      }
      previous=b
    }
    assert.ok(paused)
  }
})

test('Quay pickup yields to the parked car and resumes after it leaves',()=>{
  const v=visit()
  Object.assign(v.car,servicePose(141))
  for(let i=0;i<640;i++)advanceService(v)
  assert.equal(v.deliverySpeed,0)
  assert.ok(serviceDistance(v.car,v.delivery!)>3)
  const stopped=v.delivery!
  Object.assign(v.car,start)
  for(let i=0;i<120;i++)advanceService(v)
  assert.ok(v.delivery!>stopped+2)
})

test('Beach layouts stay within the coast and keep the mapped road clear',()=>{
  const {rows,items}=city.beach
  assert.ok(rows.length>=20&&items.length>=100)
  for(const [x,z] of [...rows,...items.map(p=>[p.x,p.z])]){
    assert.ok(inside(city.data.boundary,x,z))
    assert.ok(city.blocked(x,z))
    assert.ok(city.street({x,z}).d>3.9)
  }
  for(const s of sights){
    const landing=city.street(s,true)
    assert.ok(city.clearRoad(landing.x,landing.z,landing.heading),s.name)
  }
})

test('Legacy profiles retain Imperia position, route and account history after district removal',async t=>{
  const {Journal}=await import('../src/save')
  const {freshState}=await import('../src/sim')
  const db=new Journal(3)
  t.after(()=>db.close())
  await db.restore()
  const state=freshState()
  Object.assign(state,{city:{active:true},imperia:{...visit(),active:false,returnCity:true,goal:sights[3]}})
  state.imperia!.car.x=910
  state.life.entries.push({id:'legacy-fare',kind:'alba',amount:45})
  assert.ok(await db.commit(db.capture(state)))
  const saved=(await db.restore())!
  assert.ok(!('city' in saved))
  assert.ok(!('returnCity' in saved.imperia!))
  assert.equal(saved.imperia!.car.x,910)
  assert.deepEqual(saved.imperia!.goal,sights[3])
  assert.equal(db.profile.balance,45)
})


test('Landmark walking arrivals leave room for the character and the camera',()=>{
  for(const [name,[x,z,heading]] of Object.entries(walks)){
    const pin=city.places.find(p=>p.name===name)
    assert.ok(pin,name)
    const car=city.street(pin,true)
    assert.ok(Math.hypot(car.x-x,car.z-z)>3,name)
    assert.ok(inside(city.data.boundary,x,z),name)
    for(let d=0;d<=4;d+=.2)
      assert.ok(!city.blocked(x-d*Math.sin(heading),z+d*Math.cos(heading)),name+' at '+d)
  }
})

test('Piazza Chiesa Vecchia overlooks the rooftops between its two trees',()=>{
  const [x,z,heading]=walks['Piazza Chiesa Vecchia']
  assert.equal(city.street({x,z},false,true).name,'Piazza Chiesa Vecchia')
  const terrace=city.height(x,z)
  for(const [a,b] of [[472,2870],[486.6,2877.3],[491.9,2869.1]])
    assert.ok(Math.abs(city.height(a,b)-terrace)<.3)
  const heights=JSON.parse(gunzipSync(readFileSync('public/materials/street-map.bin')).toString()).heights
  const sightline=Array.from({length:80},(_,d)=>({x:x+d*Math.sin(heading),z:z-d*Math.cos(heading)}))
  let houses=0
  city.data.buildings.forEach(([h,,path],i)=>{
    if(!sightline.some(p=>inside(path,p.x,p.z)))return
    const corners=path.flatMap((a,k)=>k%2?[]:[city.height(a,path[k+1])])
    const roof=roofLevel(path,Math.max(...corners),heights[i]??h)
    assert.ok(roof<terrace-2&&roof>Math.min(...corners),'house '+i)
    houses++
  })
  assert.ok(houses>0)
})

test('Santa Chiara gallery and San Giovanni to Calata Cuneo have continuous walking clearance',()=>{
  for(const path of [passage,portWalk]){
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i]
      for(let k=0;k<=100;k++){
        const a=x+(u-x)*k/100,b=z+(v-z)*k/100
        assert.ok(!city.blocked(a,b),a+', '+b)
        if(path===passage)assert.equal(city.height(a,b),49)
      }
    }
  }
  assert.ok(city.blocked(340,2981))
})

import {arcades,danteWall,pierAt} from '../src/dante'

test('Piazza Dante arcades each replace one real wall in either winding',()=>{
  const walls=city.data.buildings.flatMap(([,,path])=>{
    const matches=[]
    for(let i=0;i<path.length-2;i+=2){
      const a=danteWall(path[i],path[i+1],path[i+2],path[i+3])
      if(a)matches.push(a)
    }
    return matches
  })
  assert.equal(walls.length,3)
  for(const a of arcades){
    assert.equal(walls.filter(w=>w===a).length,1)
    assert.equal(danteWall(a.u,a.v,a.x,a.z),a)
    assert.equal(a.names.length,a.bays-1)
  }
})

test('All piers block movement and leave the surveyed 7 + 9 + 9 bays open',()=>{
  assert.deepEqual(arcades.map(a=>a.bays),[7,9,9])
  for(const a of arcades){
    for(let i=0;i<=a.bays;i++){
      const x=a.x+i*a.span*a.dx-2.1*a.dz,z=a.z+i*a.span*a.dz+2.1*a.dx
      assert.ok(city.blocked(x,z))
      assert.ok(pierAt(x,z))
      if(i<a.bays)assert.ok(!city.blocked(x+a.dx*a.span/2,z+a.dz*a.span/2))
    }
  }
})

import {Vector2} from 'three'
import {houses as parasio,parasioWall} from '../src/parasio'

test('Parasio replaces twelve distinct street edges, with all openings facing out',()=>{
  const walls=[]
  for(const [,,path] of city.data.buildings)for(let k=0;k<path.length-2;k+=2){
    const a=new Vector2(path[k],path[k+1]),b=new Vector2(path[k+2],path[k+3])
    const match=parasioWall(a,b)
    if(match){
      assert.equal(parasioWall(b,a),match)
      walls.push(match)
    }
  }
  assert.equal(walls.length,12)
  assert.deepEqual(new Set(walls),new Set(parasio))
  for(const {x,z,u,v,width,count} of walls){
    const dx=(u-x)/width,dz=(v-z)/width
    assert.ok(width/count>2.65)
    for(let i=0;i<count;i++){
      const along=width*(i+.5)/count,a=x+dx*along,b=z+dz*along
      assert.ok(city.blocked(a+dz*.4,b-dx*.4))
      assert.ok(!city.blocked(a-dz*.4,b+dx*.4))
    }
  }
})

test('Quay cars and scooters circulate without overtaking the pickup or overlapping through bends',()=>{
  const v=visit()
  let wrapped=0
  for(let n=0;n<15000;n++){
    const before=v.quayTraffic?.[0].travel??0
    advanceQuay(v)
    const cars=v.quayTraffic!
    if(cars[0].travel<before)wrapped++
    if(n%12)continue
    for(const a of cars){
      assert.ok(serviceDistance(a,v.delivery!)>2)
      assert.ok(city.clearRoad(a.x,a.z,a.heading))
      for(const b of cars)if(a!==b)assert.ok(quayGap(b,a)>2)
    }
  }
  assert.ok(wrapped)
  assert.equal(v.quayTraffic!.filter(a=>a.bike).length,2)
})

test('Quay traffic brakes and resumes after a person or parked car clears the lane',()=>{
  for(const foot of [false,true]){
    const v=visit()
    advanceQuay(v)
    v.driving=!foot
    const a=v.quayTraffic![0]
    Object.assign(foot?v.foot:v.car,servicePose(a.travel+15))
    for(let i=0;i<500;i++)advanceQuay(v)
    assert.equal(a.speed,0)
    assert.ok(a.braking&&quayGap(foot?v.foot:v.car,a)>.6)
    Object.assign(foot?v.foot:v.car,start)
    for(let i=0;i<90;i++)advanceQuay(v)
    assert.ok(a.speed>1)
  }
})

test('A nearby horn turns pedestrians briefly, with no reaction at a distance',()=>{
  const v=visit(),p={x:2620,z:1380}
  Object.assign(v.car,{x:2630,z:1380})
  v.horn={...v.car,tick:0};v.tick=25
  assert.ok(attention(v,p,0).turn>.4)
  assert.equal(attention(v,{x:2580,z:1380},0).weight,0)
  v.tick=140
  assert.equal(attention(v,p,0).weight,0)
})

test('Customers reach the tables and return along the open terrace aisle',()=>{
  for(let i=0;i<terracePaths.length;i++){
    let greeted=false
    for(let n=0;n<500;n++){
      const p=customer(i,n/10)
      if(p.greeting){greeted=true;assert.equal(p.speed,0)}
      for(const dz of [-.25,.25])assert.ok(!city.blocked(p.x,p.z+dz),JSON.stringify(p))
      for(const a of serviceTables)assert.ok(Math.abs(a.x-p.x)>.6||Math.abs(a.z+1.4-p.z)>1,JSON.stringify(p))
    }
    assert.ok(greeted)
  }
})

test('Scooter waits in the free bay, yields before merging and returns to the lane',()=>{
  const v=visit()
  advanceQuay(v)
  const bike=v.quayTraffic![3]
  for(let n=0;n<600&&!bike.wait;n++)advanceQuay(v)
  assert.equal(bike.wait,300)
  assert.ok(Math.abs(bike.x-stopX)<.01)
  assert.ok(Math.abs(lip(bike.x)-bike.z-bayDepth)<.01)
  Object.assign(v.car,servicePose(bike.travel+6))
  for(let n=0;n<600;n++)advanceQuay(v)
  assert.equal(bike.speed,0)
  assert.ok(quayGap(v.car,bike)>1)
  Object.assign(v.car,start)
  for(let n=0;n<300;n++)advanceQuay(v)
  assert.ok(bike.x<stopX-8&&bike.speed>0)
})

test('Via Moriani preserves both approaches and a continuous two-way pedestrian lane',()=>{
  const walk=city.promenade
  assert.ok(Math.abs(walk.length-497)<.1)
  assert.equal(walk.rise(0),0)
  assert.equal(walk.rise(walk.length),0)
  assert.ok(walk.lift(315,3088.5)>2)
  for(const {a,b,at} of walk.spans){
    const steps=Math.ceil((b.s-a.s)*4)
    for(let i=0;i<=steps;i++)for(const d of [-.5,0,.5]){
      const {x,z,s}=at(i/steps,d)
      assert.ok(inside(city.data.boundary,x,z)&&!city.blocked(x,z),String(s))
      assert.ok(Math.abs(walk.lift(x,z)-walk.rise(s))<.06,String(s))
    }
    const rail=at(.5,1.43),wall=at(.5,-1.69)
    assert.ok(walk.blocked(rail.x,rail.z)&&walk.blocked(wall.x,wall.z),String(a.s))
  }
  for(const s of walk.benches){
    const {a,b,at}=walk.spans.find(({a,b})=>s>=a.s&&s<=b.s)!
    const seat=at((s-a.s)/(b.s-a.s),-1.09)
    assert.ok(walk.blocked(seat.x,seat.z))
  }
})

test('New district trees are on land outside buildings and carriageways',async()=>{
  const {districtTrees}=await import('../src/onegliaRoute')
  for(const [x,z] of districtTrees){
    assert.ok(inside(city.data.boundary,x,z)&&city.blocked(x,z))
    assert.ok(!city.data.buildings.some(b=>inside(b[2],x,z)))
    const road=city.street({x,z})
    assert.ok(road.d>road.width/2+1)
  }
})
