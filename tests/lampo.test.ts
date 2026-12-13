import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeLampo} from '../src/motorpool'
import {rearView} from '../src/lampo'

test('Lampo wipers sweep in phase, finish the stroke and respect reduced motion and broken glass',()=>{
  const car=makeLampo()
  const frame=car.body.getObjectByName('Windshield wipers')!
  const [left,right]=frame.children
  car.wipe!(.45,true,false,false)
  assert.ok(left.rotation.z>1&&left.rotation.z===right.rotation.z)
  car.wipe!(.72,false,false,false)
  assert.equal(left.rotation.z,0)
  car.wipe!(.4,true,true,false)
  assert.equal(right.rotation.z,0)
  car.wipe!(.4,true,false,true)
  assert.equal(frame.visible,false)
})

test('Independent wheel travel leaves the shell fixed and lamp covers follow damage and repair',()=>{
  const {root,body,update}=makeLampo()
  const wheels=root.getObjectByName('Road wheels') as T.InstancedMesh
  const rest=wheels.instanceMatrix.array.slice()
  const lenses=body.getObjectByName('Lamp covers') as T.Mesh
  const signals=body.getObjectByName('Signal lenses') as T.Mesh
  const off=signals.geometry.attributes.color.array.slice()
  update(0,0,false,0,true,0,new Float32Array([.03,0,-.02,0]))
  const running=signals.geometry.attributes.color.array.slice()
  assert.notDeepEqual(running,off)
  assert.ok(Math.abs(wheels.instanceMatrix.array[13]-rest[13]-.03)<1e-6)
  assert.ok(Math.abs(wheels.instanceMatrix.array[45]-rest[45]+.02)<1e-6)
  assert.equal(body.position.y,0)
  update(0,0,true,.75,true,1)
  assert.notDeepEqual(signals.geometry.attributes.color.array,running)
  assert.equal(lenses.morphTargetInfluences![0],.75)
  assert.equal(body.getObjectByName('Glazing')!.visible,false)
  update(0,0,false,0,false,2)
  assert.equal(lenses.morphTargetInfluences![0],0)
  assert.equal(body.getObjectByName('Glazing')!.visible,true)
  assert.deepEqual(wheels.instanceMatrix.array,rest)
})

test('A single rear capture serves both mirrors and restores the active pass after failure',()=>{
  const scene=new T.Scene(),mount=new T.Group(),body=new T.Group(),marker=new T.Group()
  mount.add(body);scene.add(mount,marker)
  const eye=new T.PerspectiveCamera()
  eye.position.z=4
  let renders=0,target:T.WebGLRenderTarget|null=null
  const renderer={
    getRenderTarget:()=>target,
    setRenderTarget:(t:T.WebGLRenderTarget|null)=>{target=t},
    shadowMap:{autoUpdate:true},
    render:()=>{
      assert.ok(target&&!mount.visible&&!marker.visible)
      if(++renders===2)throw Error('capture failed')
    }
  }
  const mirror=rearView(scene,mount,body,renderer as unknown as T.WebGLRenderer,marker)
  eye.position.z=7.3
  mirror.update(eye,0,true)
  assert.equal(renders,0)
  eye.position.z=4
  mirror.update(eye,0,false)
  mirror.update(eye,1,true)
  mirror.update(eye,2,true)
  assert.equal(renders,1)
  assert.throws(()=>mirror.update(eye,7,true),/capture failed/)
  assert.ok(mount.visible&&marker.visible&&renderer.shadowMap.autoUpdate)
  assert.equal(target,null)
  mirror.dispose()
  assert.equal(body.children.length,0)
})
