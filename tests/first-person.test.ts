import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {firstPerson} from '../src/firstPerson'
import {buildRide} from '../src/fleetView'
import {fleet} from '../src/fleet'
import {visit} from '../src/imperia'
import {makeLampo} from '../src/motorpool'

test('Each seat tracks the moving controls and releases the exterior on exit',()=>{
  const camera=new T.PerspectiveCamera()
  const mount=new T.Group()
  mount.position.set(45,19,-311)
  mount.rotation.set(.086,-1.2,-.25,'YXZ')
  for(const f of [undefined,...fleet]){
    const ride=f?buildRide(f):undefined
    const model=ride??makeLampo()
    mount.add(model.root)
    const v=visit()
    v.vehicle=f?.id
    const seat=firstPerson(mount,model.root,model.body,f)
    const hands=seat.root.getObjectsByProperty('name','Gripping hand') as T.Mesh[]
    assert.equal(hands.length,2,f?.name)
    const rest=new T.Vector3(),now=new T.Vector3()
    for(const steer of [0,.49,-.49]){
      v.steer=steer;v.car.speed=12;v.vertical=steer*13
      if(ride)ride.animate(v,true)
      else (model as ReturnType<typeof makeLampo>).update(0,steer,false,0,true,0)
      seat.update(camera,v,'#225d7b',0,0,false)
      seat.root.updateWorldMatrix(true,true)
      assert.ok(camera.position.distanceTo(mount.position)<12)
      assert.ok(camera.quaternion.toArray().every(Number.isFinite))
      if(!steer)hands[1].getWorldPosition(rest)
      else assert.ok(hands[1].getWorldPosition(now).distanceTo(rest)>.01,f?.name)
      for(const hand of hands){
        assert.ok(hand.matrixWorld.elements.every(Number.isFinite))
        assert.ok(hand.geometry.attributes.position.array.every(Number.isFinite))
      }
    }
    assert.equal(model.root.visible,!f?.air)
    seat.dispose()
    assert.equal(model.root.visible,true)
    assert.equal(mount.getObjectByName('Driver view'),undefined)
    mount.remove(model.root)
    ride?.dispose()
  }
})
