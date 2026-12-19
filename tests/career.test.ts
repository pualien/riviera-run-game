import {album,chapter,collect,frames,startChapter,properties,buyProperty,advanceTrial,startTrial,courses} from '../src/sunday'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {installDistrict,imperia,move,visit,switchVehicle,visitAction,trafficLights} from '../src/imperia'
import {accept,career,conditions,damage,handoff,impact,offer,pursuit,service} from '../src/imperiaCareer'
import {fleet} from '../src/fleet'
import {angle,clamp,distance} from '../src/motion'

const read=(name:string)=>JSON.parse(gunzipSync(readFileSync('public/'+name+'.bin')).toString())
installDistrict(read('imperia'),read('materials/street-map'))
const idle={forward:0,brake:0,steer:0,hard:false,yaw:0,interact:false,skip:false,run:false}

test('Drive the marina delivery on the road network with traffic and earn once',()=>{
  const v=visit(),c=career(v)
  accept(v,offer(v,'delivery'))
  assert.equal(visitAction(v),'Collect parcel')
  move(v,idle,true)
  const path=imperia.route(v.car,v.goal!)
  let n=2
  for(let i=0;i<6500;i++){
    while(n<path.length-1&&distance(v.car,path[n])<9)n++
    const q=path[n],p=v.car
    const turn=angle(Math.atan2(q.x-p.x,p.z-q.z)-p.heading)
    const stop=distance(p,v.goal!)<11
    const target=Math.abs(turn)>.5?4:6
    move(v,{...idle,steer:clamp(turn*1.6,-1,1),forward:+(p.speed<target&&!stop),hard:stop},false)
    if(stop&&p.speed===0)break
  }
  assert.equal(visitAction(v),'Hand over parcel',JSON.stringify({n,m:v.motorists?.filter(a=>distance(v.car,a)<10),car:v.car,goal:v.goal}))
  assert.match(move(v,idle,true),/220/)
  assert.equal(handoff(v),'')
  assert.equal(c.cash,220)
  assert.equal(c.done,1)
  assert.equal(offer(v,'taxi').kind,'taxi')
})

test('Vehicle ownership pays a bonus and the garage charges once per purchase',()=>{
  const v=visit(),c=career(v)
  c.cash=300;c.done=1;c.room={x:0,z:-1}
  assert.ok(service(v,fleet[0]))
  assert.ok(!service(v,fleet[0]))
  assert.equal(c.cash,100)
  switchVehicle(v,fleet[0])
  const job=offer(v,'taxi')
  accept(v,job)
  Object.assign(v.car,job.pickup,{speed:2})
  assert.equal(handoff(v),'')
  v.car.speed=0;handoff(v);Object.assign(v.car,job.end)
  assert.match(handoff(v),/220/)
  v.car.speed=20;impact(v);assert.ok(v.car.speed<0&&damage(v)>0)
  assert.equal(service(v),false)
  c.room={x:0,z:-1};assert.ok(service(v));assert.equal(damage(v),0)
  assert.ok(c.cash<320)
})

test('Pursuit resolves by pulling over or gaining enough distance',()=>{
  for(const escape of [true,false]){
    const v=visit(),c=career(v)
    c.cash=120;v.car.speed=30
    for(let i=0;i<180;i++)pursuit(v)
    assert.ok(c.patrol)
    v.car.speed=escape?30:0
    for(let i=0;i<1200&&c.patrol;i++){v.car.x+=v.car.speed/60;pursuit(v)}
    assert.ok(!c.patrol);assert.equal(c.cash,escape?120:70)
  }
})

test('Walk into the sea, swim and climb back onto the shore',()=>{
  const v=visit();v.driving=false;Object.assign(v.foot,{x:835,z:2654})
  for(let i=0;i<45;i++)move(v,{...idle,forward:1,yaw:Math.PI},false)
  assert.ok(v.swimming)
  v.foot.heading=0
  move(v,{...idle,hard:true},false)
  assert.ok(v.climb)
  for(let i=0;i<48;i++)move(v,idle,false)
  assert.ok(!v.swimming&&!v.climb)
})

test('Weather, light and traffic signals change with simulation time',()=>{
  assert.equal(conditions(0).time,'09:00')
  assert.ok(conditions(10800).showers)
  assert.equal(conditions(43200).night,1)
  assert.equal(conditions(86400).night,0)
  const a=trafficLights({x:2782,z:612},0)
  assert.ok(a.length)
  const green=a.find(q=>!q.red)!
  const light=(tick:number)=>trafficLights(green,tick).find(q=>q.id===green.id)!
  assert.ok(!green.amber&&light(380).amber&&!light(380).red)
  assert.ok(!light(460).amber&&light(460).red)
  assert.notEqual(a[0].red,trafficLights(a[0],480).find(q=>q.id===a[0].id)!.red)
})

test('Sand descends to open water and a low-speed boat can dock at either port',()=>{
  assert.ok(imperia.beachFloor({x:835,z:2655.5})>.6)
  assert.ok(imperia.beachFloor({x:835,z:2667})<-1)
  for(const [x,z] of [[835,2676],[2640,1407]]){
    const v=visit()
    switchVehicle(v,fleet.find(f=>f.id==='speed'))
    Object.assign(v.car,{x,z,speed:2})
    assert.equal(visitAction(v),'Back to road')
    v.car.speed=0
    assert.match(move(v,idle,true),/Docked/)
    assert.equal(v.vehicle,undefined)
    assert.ok(distance(v.car,{x,z})<90)
  }
})

test('Wet roads need more braking distance and aircraft can descend and lift off',()=>{
  const dry=visit(),wet=visit()
  for(const v of [dry,wet]){
    v.car.speed=10
    for(let n=0;n<12;n++)move(v,{...idle,hard:true},false,v===wet)
  }
  assert.ok(wet.car.speed>dry.car.speed)
  const v=visit()
  switchVehicle(v,fleet.find(f=>f.id==='utility'))
  for(let n=0;n<340;n++)move(v,{...idle,lift:-1},false)
  assert.equal(v.altitude,0)
  for(let n=0;n<100;n++)move(v,{...idle,lift:1},false)
  assert.ok(v.altitude!>12)
})


test('Existing profiles unlock the second chapter, both endings persist and trust affects pay',()=>{
  for(const ending of ['theatre','quay'] as const){
    const v=visit(),c=career(v)
    c.done=1;c.cash=220
    assert.equal(chapter(v),2)
    assert.equal(startChapter(v,ending),false)
    const complete=()=>{
      Object.assign(v.car,c.job!.pickup);handoff(v)
      Object.assign(v.car,c.job!.end);handoff(v)
    }
    assert.ok(startChapter(v,'ride'));complete()
    assert.equal(chapter(v),3)
    v.driving=false
    for(const frame of frames){
      Object.assign(v.foot,frame)
      assert.ok(collect(v));assert.equal(collect(v),'')
    }
    v.driving=true
    assert.equal(chapter(v),4)
    assert.ok(startChapter(v,ending));complete()
    assert.equal(chapter(v),5)
    assert.equal(album(structuredClone(v)).ending,ending)
    assert.ok(!startChapter(v,'ride'))
    for(let i=0;i<properties.length;i++){
      assert.ok(buyProperty(v,i))
      assert.equal(buyProperty(v,i),false)
    }
    const before=c.cash
    accept(v,{...offer(v,'taxi'),client:ending==='theatre'?'Teo':'Lina'})
    complete()
    assert.equal(c.cash-before,175+25+35)
    c.damage.lampo=85;c.room={x:0,z:-1}
    const balance=c.cash
    assert.ok(service(v));assert.equal(c.cash,balance)
  }
})

test('District trials can be completed using movement, pay on records and clear their gates',()=>{
  for(const mode of ['run','boat'] as const){
    const v=visit(),a=album(v),c=career(v),course=courses[mode]
    assert.ok(startTrial(v,mode))
    assert.ok(!startTrial(v,mode))
    for(let n=0;n<10000&&a.trial;n++){
      const p=v.driving?v.car:v.foot,q=v.goal!,yaw=Math.atan2(q.x-p.x,p.z-q.z)
      const turn=angle(yaw-p.heading)
      const steer=mode==='boat'?clamp(turn*1.6,-1,1):0
      move(v,{...idle,run:true,forward:p.speed<10?1:0,steer,yaw},false)
    }
    assert.ok(!a.trial,JSON.stringify({mode,goal:v.goal,p:v.driving?v.car:v.foot}))
    assert.equal(c.cash,course.reward)
    assert.ok(!v.goal)
    assert.ok(startTrial(v,mode))
    v.tick+=a.best[mode]!+100
    for(const point of course.points){
      Object.assign(v.driving?v.car:v.foot,point)
      advanceTrial(v)
    }
    assert.equal(c.cash,course.reward)
  }
})

test('Stop-release-reverse lock, wall-slide deflection, vehicle tuning, and Officina E actions work',()=>{
  // Stop-release-press-again reverse rule
  const v=visit()
  v.car.speed=8
  for(let i=0;i<60;i++)move(v,{...idle,brake:1},false)
  assert.equal(v.car.speed,0)
  assert.equal(v.brakeLock,true)
  move(v,idle,false)
  assert.equal(v.brakeLock,false)
  for(let i=0;i<30;i++)move(v,{...idle,brake:1},false)
  assert.ok(v.car.speed<0)
  for(let i=0;i<40;i++)move(v,{...idle,forward:1},false)
  assert.equal(v.car.speed,0)
  assert.equal(v.driveLock,true)
  move(v,idle,false)
  for(let i=0;i<20;i++)move(v,{...idle,forward:1},false)
  assert.ok(v.car.speed>0)

  // Per-vehicle handling: Rosso GT accelerates faster than Sole 60
  const rosso=visit(),sole=visit()
  switchVehicle(rosso,fleet.find(f=>f.id==='rosso'))
  switchVehicle(sole,fleet.find(f=>f.id==='mini'))
  for(let i=0;i<30;i++){
    move(rosso,{...idle,forward:1},false)
    move(sole,{...idle,forward:1},false)
  }
  assert.ok(rosso.car.speed>sole.car.speed)

  // Officina E-key prompts & counter interaction without accidental exit
  const g=visit()
  g.driving=false
  Object.assign(g.foot,{x:812,z:2593})
  assert.equal(visitAction(g),'Enter garage')
  assert.match(move(g,idle,true),/Walk up to the desk/)
  assert.ok(career(g).room)
  assert.equal(visitAction(g),'Leave garage')
  career(g).room!.z=-0.5
  assert.equal(visitAction(g),'Service')
  assert.equal(move(g,idle,true),'Open Service')
  assert.ok(career(g).room)
  career(g).room!.z=2
  assert.match(move(g,idle,true),/Outside the garage/)
  assert.equal(career(g).room,undefined)
})
