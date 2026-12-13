import test from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import {Journal} from '../src/save'
import {createSim,freshState,idleInput} from '../src/sim'
import {angle} from '../src/motion'
import {actor,atSite,blockedAt,borrow,cityAction,command,course,destination,
  fleet,freshCity,interactCity,paints,recoverCity,sites,stepCity,work} from '../src/alba'

function visit(){
  const s=freshState()
  s.phase='explore';s.cargo='delivered'
  s.receipt={id:s.id,route:'Market',ticks:5400,onTime:true,bonus:25,base:100,program:false}
  return Object.assign(s,{city:freshCity()})
}
type Visit=ReturnType<typeof visit>

function move(s:Visit,to:{x:number,z:number}){
  Object.assign(actor(s.city),{x:to.x,z:to.z,speed:0})
}
function advance(s:Visit,ticks:number){
  for(let i=0;i<ticks;i++)stepCity(s,idleInput,false)
}

test('M4 · walkable stops, drivable roads, fort gate, coast and an independent player vehicle',()=>{
  const s=visit(),c=s.city,delivery=structuredClone(s.van)
  for(const p of Object.values(sites))assert.ok(!blockedAt(p.x,p.z,.37),p.name)
  for(const axis of [-72,0,72])for(let n=-98;n<=98;n++){
    assert.ok(!blockedAt(n,axis,6.5)&&!blockedAt(axis,n,6.5))
  }
  for(let x=0;x<=38;x++)assert.ok(!blockedAt(x,-33,2.4))
  assert.ok(blockedAt(10,-21,.33)&&blockedAt(-12,23,.33)&&blockedAt(0,105,.33))
  assert.equal(cityAction(c),'Drive Lampo')
  stepCity(s,idleInput,true)
  assert.equal(c.driving,0)
  for(let i=0;i<50;i++)stepCity(s,{...idleInput,forward:1},false)
  assert.ok(actor(c).z<85)
  assert.equal(cityAction(c),'')
  for(let i=0;i<35;i++)stepCity(s,{...idleInput,hard:true},false)
  stepCity(s,idleInput,true)
  assert.equal(c.driving,-1)
  assert.deepEqual(s.van,delivery)
})

test('M4 · purchase, paint, retrieve and reload keep one debit per vehicle',async t=>{
  const s=visit(),c=s.city,db=new Journal(71)
  t.after(()=>db.close())
  move(s,sites.garage)
  command(s,'buy-1',fleet.sedan.price-1)
  assert.equal(c.cars[1].owned,false)
  command(s,'buy-1',125);command(s,'buy-1',125)
  assert.ok(c.cars[1].owned)
  assert.equal(s.life.entries.length,1)
  command(s,'get-1',35)
  command(s,'paint-2',35)
  assert.equal(c.cars[1].paint,paints[2])
  assert.ok(await db.commit(db.capture(s)))
  const saved=await db.restore()
  assert.equal(db.profile.balance,125-fleet.sedan.price)
  assert.deepEqual(saved?.city,c)
})

test('M5 · hard contact wrecks a car, towing and repair restore it without duplicate charges',()=>{
  const s=visit(),c=s.city
  interactCity(s)
  const car=c.cars[0]
  Object.assign(car,{x:0,z:102.72,heading:Math.PI,speed:21,damage:.68})
  stepCity(s,idleInput,false)
  assert.equal(car.damage,1)
  assert.equal(car.speed,0)
  assert.ok(c.health<100&&c.health>0)
  assert.match(recoverCity(c),/Officina/)
  assert.equal(c.driving,-1)
  assert.ok(car.damage>0&&car.damage<1)
  move(s,sites.garage)
  command(s,'repair',14)
  assert.ok(car.damage>0)
  command(s,'repair',15);command(s,'repair',15)
  assert.equal(car.damage,0)
  assert.deepEqual(s.life.entries.map(e=>e.amount),[-15])
  move(s,sites.clinic)
  command(s,'heal',0)
  assert.equal(c.health,100)
})

test('M5–6 · a broken stall stays broken after restore and the district reacts',()=>{
  const s=visit(),c=s.city
  interactCity(s)
  const prop=c.street.props.find(p=>p.kind==='fruit')!
  c.street.cars=[]
  Object.assign(c.cars[0],{x:prop.x,z:prop.z+2.21,heading:0,speed:6})
  stepCity(s,idleInput,false)
  assert.equal(c.street.broken,1)
  assert.ok(prop.brokenAt>=0&&c.cars[0].damage>0&&c.wanted>0)
  const saved=structuredClone(s)
  advance(saved,5)
  assert.equal(saved.city.street.broken,1)
  assert.equal(saved.city.street.props.find(p=>p.kind==='fruit')!.brokenAt,prop.brokenAt)
})

test('M6 · borrowing, arrest, clinic recovery and a timed sparring bout',()=>{
  const s=visit(),c=s.city
  move(s,{x:-3.24,z:51})
  assert.match(cityAction(c),/Borrow/)
  borrow(c)
  assert.equal(c.driving,1);assert.equal(c.wanted,1)
  assert.ok(c.units[0].active)
  advance(s,600)
  assert.equal(c.arrests,1)
  assert.equal(c.wanted,0);assert.equal(c.driving,-1)
  assert.equal(atSite(c),'police')
  move(s,sites.ring);c.health=10
  command(s,'box',0)
  advance(s,66)
  assert.equal(c.rescues,1);assert.equal(atSite(c),'clinic')
  assert.equal(c.health,100)
  move(s,sites.ring)
  command(s,'box',0)
  for(let i=0;i<5;i++){
    stepCity(s,idleInput,true)
    advance(s,29)
  }
  assert.equal(c.fought,1);assert.equal(c.fight,undefined)
  assert.deepEqual(s.life.entries.map(e=>e.amount),[20])
})

test('M7 · a restricted visit prompts a response, a completed case gives access for a supply run',()=>{
  const s=visit(),c=s.city
  command(s,'job-supply',0)
  assert.equal(c.job,undefined)
  move(s,sites.yard)
  stepCity(s,idleInput,false)
  assert.equal(c.wanted,3)
  assert.ok(c.units.slice(0,3).every(u=>u.active))
  command(s,'surrender',0)
  assert.equal(c.wanted,0)
  command(s,'job-case',0)
  for(const k of work.case.stops){
    assert.equal(destination(c),sites[k])
    move(s,sites[k]);interactCity(s)
  }
  assert.ok(c.pass)
  const saved=structuredClone(s)
  command(saved,'job-supply',0)
  for(const k of work.supply.stops){
    assert.equal(destination(saved.city),sites[k])
    move(saved,sites[k]);stepCity(saved,idleInput,true)
    assert.equal(saved.city.wanted,0)
  }
  assert.equal(saved.city.job,undefined)
  assert.deepEqual(saved.life.entries.map(e=>e.amount),[work.case.pay,work.supply.pay])
})

test('M8 · the city shuttle resumes at the same frame and honors its destination',()=>{
  const s=visit(),c=s.city
  move(s,sites.pier)
  command(s,'bus-market',0)
  assert.ok(c.shuttle)
  advance(s,53)
  const saved=structuredClone(s)
  const remaining=c.shuttle.duration-c.shuttle.frame
  command(saved,'job-fare',0)
  assert.equal(saved.city.job,undefined)
  advance(s,remaining);advance(saved,remaining)
  assert.deepEqual(s.city,saved.city)
  assert.equal(c.shuttle,undefined)
  assert.equal(atSite(c),'market')
})

test('M8 · private hires need a stationary car, survive a reload and pay once per fare',async t=>{
  const db=new Journal(72)
  t.after(()=>db.close())
  for(const kind of ['fare','taxi'] as const){
    const s=visit(),c=s.city,[from,to]=work[kind].stops
    command(s,'job-'+kind,0);interactCity(s)
    move(s,sites[from])
    actor(c).speed=6
    assert.equal(cityAction(c),'')
    actor(c).speed=0
    assert.equal(cityAction(c),'Pick up')
    interactCity(s)
    assert.equal(destination(c),sites[to])
    assert.equal(c.job?.stage,1)
    if(kind==='fare')assert.ok(await db.commit(db.capture(s)))
    const saved=kind==='fare'?await db.restore() as Visit:structuredClone(s)
    move(saved,sites[to])
    const pending=structuredClone(saved.city.job)
    assert.equal(cityAction(saved.city),'Drop off')
    interactCity(saved)
    assert.equal(saved.city.job,undefined)
    saved.city.job=pending
    interactCity(saved)
    assert.deepEqual(saved.life.entries.map(e=>e.amount),[work[kind].pay])
  }
})

test('M8 · ordered seafront gates award one time, expired attempts do not pay',()=>{
  const s=visit(),c=s.city
  interactCity(s)
  command(s,'job-race',0)
  move(s,sites.circuit)
  assert.equal(cityAction(c),'Start lap')
  interactCity(s)
  move(s,course[1]);stepCity(s,idleInput,false)
  assert.equal(destination(c),course[0])
  for(const gate of course){
    move(s,gate);stepCity(s,idleInput,false)
  }
  assert.equal(c.job,undefined)
  assert.ok(c.best>0)
  const best=c.best
  command(s,'job-race',0)
  move(s,sites.circuit);interactCity(s)
  c.tick+=5400
  stepCity(s,idleInput,false)
  assert.equal(c.job,undefined)
  assert.equal(c.best,best)
  assert.deepEqual(s.life.entries.map(e=>e.amount),[work.race.pay])
})

test('M8 · all three cars can drive the full circuit in traffic before the deadline',()=>{
  for(const index of [0,1,2]){
    const s=visit(),c=s.city,v=c.cars[index]
    c.driving=c.lastCar=index
    // At the start line only. Use steering and throttle from here to the finish.
    Object.assign(v,{owned:true,x:0,z:72,heading:-Math.PI/2})
    command(s,'job-race',0)
    interactCity(s)
    const input={...idleInput}
    for(let i=0;i<5400&&c.job;i++){
      if(i%6===0){
        const target=destination(c)!
        const error=angle(Math.atan2(target.x-v.x,v.z-target.z)-v.heading)
        input.steer=Math.abs(error)>.04?Math.sign(error):0
        input.forward=v.speed<8?1:0
      }
      stepCity(s,input,false)
    }
    assert.ok(c.best>0&&c.best<=5400,v.kind)
    assert.equal(v.damage,0)
    assert.equal(c.wanted,0)
    assert.deepEqual(s.life.entries.map(e=>e.amount),[work.race.pay])
  }
})

test('Porto Alba · the city has an independent clock and one enter event per key press',async t=>{
  const s=visit(),game=await createSim(s)
  t.after(()=>game.dispose())
  const original=structuredClone(s)
  const press={...idleInput,interact:true}
  const first=game.step(press)
  assert.ok(first.includes('entered')&&first.includes('save'))
  for(let i=0;i<90;i++)assert.ok(!game.step(press).includes('exited'))
  assert.equal(s.city.tick,91)
  assert.equal(s.worldTick,original.worldTick)
  assert.deepEqual(s.foot,original.foot)
  assert.deepEqual(s.actors,original.actors)
  game.step(idleInput)
  assert.ok(game.step(press).includes('exited'))
  const replay=freshState(s)
  assert.ok(!replay.city?.active)
  assert.equal(replay.phase,'outbound')
})

test('M8 · the first fresh action after closing Dispatch picks up a fare',async t=>{
  const s=visit(),sim=await createSim(s)
  t.after(()=>sim.dispose())
  const press={...idleInput,interact:true}
  sim.step(press)
  sim.interrupt()
  command(s,'job-fare',0)
  assert.equal(sim.action(),'Pick up')
  sim.resumeCityInput()
  sim.step(press)
  assert.equal(s.city.job?.stage,1)
  assert.equal(destination(s.city),sites.market)
  assert.equal(s.worldTick,0)
})

test('Lunch routes pay once, including a change of plans after loading',()=>{
  for(const route of ['direct','skip','walk-in','lemons']){
    const s=visit(),c=s.city
    command(s,route==='direct'?'job-crates':'job-lemons',0)
    move(s,sites.market);interactCity(s)
    if(route==='skip')command(s,'direct',0)
    if(route==='lemons'){
      assert.equal(destination(c),sites.pier)
      move(s,sites.pier)
      assert.equal(cityAction(c),'Pick up lemons')
      interactCity(s)
    }
    move(s,sites.cafe)
    const pending=structuredClone(c.job)
    interactCity(s)
    assert.equal(c.job,undefined)
    assert.equal(c.lunch,route==='lemons'?'lemons':'catch')
    c.job=pending;interactCity(s)
    assert.equal(c.rep,2)
    assert.deepEqual(s.life.entries.map(e=>e.amount),[route==='lemons'?75:55])
  }
})

test('Bar Sole keeps the counter and remembers an eaten lunch after reload',async t=>{
  const s=visit(),c=s.city,db=new Journal(73)
  t.after(()=>db.close())
  move(s,sites.cafe);command(s,'counter',125)
  assert.ok(!c.counter)
  command(s,'job-lemons',125)
  for(const k of work.lemons.stops){move(s,sites[k]);interactCity(s)}
  command(s,'counter',49)
  assert.ok(!c.counter)
  command(s,'counter',200);command(s,'counter',150)
  assert.deepEqual(s.life.entries.map(e=>e.amount),[75,-50])
  command(s,'eat',150)
  assert.ok(c.packed)
  c.health=40;c.driving=0;command(s,'eat',150)
  assert.equal(c.health,40)
  c.driving=-1;command(s,'eat',150)
  assert.equal(c.health,100)
  assert.ok(await db.commit(db.capture(s)))
  const saved=(await db.restore())!
  assert.equal(saved.city?.packed,false)
  assert.equal(saved.city?.lunch,'lemons')
  command(saved,'pack',150)
  assert.equal(saved.city?.packed,true)
  assert.equal(db.profile.balance,150)
})
