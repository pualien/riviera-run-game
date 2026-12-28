import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {quayCoupe} from '../src/motorpool'
import {portTruck} from '../src/portTruck'

test('Calata vehicles stay on the road and use a single rolling wheel set',()=>{
  for(const car of [quayCoupe(),portTruck()]){
    const wheels=car.root.getObjectByName('Road wheels') as T.InstancedMesh
    assert.equal(wheels.count,4)
    const bounds=new T.Box3().setFromObject(car.root)
    assert.ok(Math.abs(bounds.min.y)<.002)
    assert.ok(bounds.max.z<2.16&&bounds.min.z> -2.16)
    assert.ok(bounds.max.x<1.09&&bounds.min.x> -1.09)
    assert.ok(car.root.getObjectByName('Glazing'))
    assert.ok(car.root.getObjectByName('Coachwork'))
    const before=wheels.instanceMatrix.array.slice()
    if('body' in car)car.update(2,.3,true,0,true,12)
    else car.update(2,.3,true,true,12)
    assert.notDeepEqual(wheels.instanceMatrix.array,before)
    const lens=car.root.getObjectByName('Signal lenses') as T.Mesh
    const {color,position}=lens.geometry.attributes
    for(let i=0;i<position.count;i++){
      if(position.getZ(i)>0)assert.ok(color.getX(i)>color.getY(i)*3)
      else assert.ok(color.getY(i)>1)
    }
  }
})
