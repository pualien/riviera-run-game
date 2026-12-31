import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {visit} from '../src/imperia'
import {impact,career,crush,service,damage,visibleCrush} from '../src/imperiaCareer'
import {makeLampo} from '../src/motorpool'
import {buildRide} from '../src/fleetView'
import {fleet} from '../src/fleet'

test('Opposite corners persist independently through a save, vehicle switch and garage repair',()=>{
  const v=visit()
  v.car.speed=2
  impact(v)
  assert.equal(crush(v),undefined)
  v.car.speed=24
  impact(v,-1)
  const front=crush(v)!
  assert.ok(front[0]>.7&&front[1]<.1)
  assert.deepEqual(front.slice(2),[0,0])
  v.car.speed=-7
  impact(v,1)
  const saved=JSON.parse(JSON.stringify(v))
  const zones=crush(saved)!
  assert.deepEqual(zones.slice(0,2),front.slice(0,2))
  assert.ok(zones[3]>zones[2])
  saved.vehicle='rosso'
  assert.equal(crush(saved),undefined)
  saved.car.speed=18
  impact(saved)
  delete saved.vehicle
  Object.assign(career(saved),{cash:200,room:{x:0,z:-1}})
  assert.ok(service(saved))
  assert.equal(damage(saved),0)
  assert.equal(crush(saved),undefined)
  saved.vehicle='rosso'
  assert.ok(crush(saved)![0]>0)
})

test('A rear strike leaves the nose and front lamps intact, repair restores lens colors',()=>{
  const car=makeLampo()
  const signals=car.body.getObjectByName('Signal lenses') as T.Mesh
  const {position,color}=signals.geometry.attributes
  car.update(0,0,true,0,true,0)
  const clean=color.array.slice()
  car.update(0,0,true,.4,true,1,undefined,[0,0,0,.9])
  const delta=signals.geometry.morphAttributes.position![3]
  let broken=0
  for(let i=0;i<position.count;i++){
    if(position.getZ(i)<0){
      assert.equal(Math.abs(delta.getZ(i)),0)
      assert.equal(color.getX(i),clean[3*i])
    }else if(position.getX(i)>.45&&color.getX(i)<clean[3*i])broken++
  }
  assert.ok(broken>0)
  car.update(0,0,true,0,true,2)
  assert.deepEqual(color.array,clean)
  assert.deepEqual(signals.morphTargetInfluences,[0,0,0,0])
})

test('All player models carry finite surface properties and animate after a switch',()=>{
  for(const f of fleet){
    const ride=buildRide(f),v=visit()
    v.vehicle=f.id
    ride.animate(v,true)
    let count=0
    ride.root.traverse(m=>{
      if(!(m instanceof T.Mesh)||!m.geometry.attributes.surface)return
      const {surface,position}=m.geometry.attributes
      assert.equal(surface.count,position.count)
      assert.ok(surface.array.every(Number.isFinite))
      count++
    })
    assert.ok(count,f.name)
    ride.dispose()
  }
})

test('Rear glass fails separately and a garage can service a stored vessel',()=>{
  const car=makeLampo()
  car.update(0,0,false,.46,false,0,undefined,[0,0,1,1])
  assert.equal(car.windshieldBroken,false)
  assert.equal(car.body.getObjectByName('Fractured glazing')!.visible,true)
  const v=visit()
  v.vehicle='speed'
  v.car.speed=13
  impact(v)
  delete v.vehicle
  const c=career(v)
  c.cash=100;c.room={x:0,z:-1}
  assert.ok(damage(v,'speed')>0)
  assert.ok(service(v,undefined,'speed'))
  assert.equal(damage(v,'speed'),0)
  assert.equal(c.crush?.speed,undefined)
  assert.ok(c.cash<100)
})

test('Local buckling changes the surface normal, wheel alignment and bonded glass on the struck side',()=>{
  const car=makeLampo()
  const shell=car.body.getObjectByName('Coachwork') as T.Mesh
  const wheels=car.root.getObjectByName('Road wheels') as T.InstancedMesh
  const rest=wheels.instanceMatrix.array.slice()
  const left=car.body.getObjectByName('Left windshield cracks') as T.Mesh
  const right=car.body.getObjectByName('Right windshield cracks') as T.Mesh
  const normal=shell.geometry.morphAttributes.normal![1]
  assert.ok(normal.array.every(Number.isFinite))
  assert.ok(normal.array.some(x=>Math.abs(x)>.3))
  car.update(0,0,false,.24,false,0,undefined,[0,.58,0,0])
  assert.ok(right.visible&&!left.visible)
  const first=right.geometry.drawRange.count
  car.update(0,0,false,.46,false,1,undefined,[0,1,0,0])
  assert.ok(right.geometry.drawRange.count>first)
  assert.ok(car.body.getObjectByName('Glazing')!.visible)
  assert.deepEqual(wheels.instanceMatrix.array.slice(0,16),rest.slice(0,16))
  assert.notDeepEqual(wheels.instanceMatrix.array.slice(16,32),rest.slice(16,32))
  car.update(0,0,false,0,false,2)
  assert.ok(!left.visible&&!right.visible)
  assert.deepEqual(wheels.instanceMatrix.array,rest)
})

test('All five cabins respond to steering and road speed independently of damage',()=>{
  for(const f of [undefined,...fleet.filter(item=>item.category==='Cars')]){
    const v=visit()
    const model=f?buildRide(f):undefined
    const car=model?.cabin??makeLampo()
    const wheel=car.body.getObjectByName('Steering wheel')!
    const hand=car.body.getObjectByName('Speedometer')!
    const start=hand.rotation.z
    v.vehicle=f?.id;v.car.speed=16;v.steer=.21
    if(model)model.animate(v,false)
    else car.update(0,v.steer,false,0,false,0,undefined,undefined,v.car.speed)
    assert.ok(wheel.rotation.z<0)
    assert.ok(hand.rotation.z<start)
    assert.ok(car.body.getObjectByName('Windshield wipers'))
    model?.dispose()
  }
})

test('Impact compression progresses over six ticks and depends on closing speed',()=>{
  const v=visit()
  v.car.speed=24
  impact(v,1,.5)
  const final=crush(v)!
  assert.equal(damage(v),17)
  const first=visibleCrush(v)![1]
  assert.ok(first>0&&first<final[1])
  v.tick+=3
  assert.ok(visibleCrush(v)![1]>first)
  v.tick+=3
  assert.deepEqual(visibleCrush(v),final)
})

test('Scanned deck follows the struck corner and leaves independent steering after repair',()=>{
  for(const f of [undefined,...fleet.filter(item=>item.category==='Cars')]){
    const ride=f&&buildRide(f)
    const car=ride?.cabin??makeLampo()
    const shell=car.body.getObjectByName('Coachwork') as T.Mesh
    const wheels=car.root.getObjectByName('Road wheels') as T.InstancedMesh
    const pos=shell.geometry.attributes.position
    assert.ok(shell.userData.bonnet instanceof T.Vector3)
    const pristine=pos.array.slice()
    const state=()=>Array.from(wheels.instanceMatrix.array)
    const start=state()
    car.update(0,.35,false,0,false,0)
    const turn=state()
    assert.notDeepEqual(turn.slice(0,32),start.slice(0,32))
    assert.deepEqual(turn.slice(32),start.slice(32))
    car.update(0,.35,false,.7,false,1,undefined,[.92,0,0,0])
    assert.notDeepEqual(state().slice(0,16),turn.slice(0,16))
    assert.deepEqual(state().slice(16),turn.slice(16))
    const delta=shell.geometry.morphAttributes.position![0]
    let folds=0
    for(let i=0;i<pos.count;i++){
      if(pos.getZ(i)<-1.42&&pos.getZ(i)>-1.76&&pos.getX(i)<0&&pos.getY(i)>.73&&
        Math.abs(delta.getY(i)*shell.morphTargetInfluences![0])>.01)folds++
    }
    assert.ok(folds>40)
    car.update(0,0,false,0,false,2,undefined,[0,0,0,0])
    assert.deepEqual(state(),start)
    assert.deepEqual(shell.morphTargetInfluences,[0,0,0,0])
    assert.deepEqual(pos.array,pristine)
    ride?.dispose()
  }
})
