import {coachPanel} from '../src/coachPanel'
import {quayReflections} from '../src/quayReflections'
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

test('Stamped roof and fascia have smooth normals and a curved centre',()=>{
  for(const [rise,bow] of [[.04,0],[0,-.02]]){
    const g=coachPanel(1.7,.4,1.4,.09,rise,bow)
    const {position,normal}=g.attributes
    for(let i=0;i<position.count;i++){
      assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5)
    }
    g.computeBoundingBox()
    assert.ok(Math.abs(g.boundingBox!.max.y-(.2+rise))<1e-5)
    assert.ok(Math.abs(g.boundingBox!.min.z-(-.7+bow))<1e-5)
  }
})

test('Quay capture skips low quality and publishes only a completed local environment',()=>{
  const scene=new T.Scene(),walker=new T.Group(),marker=new T.Group()
  const {root}=quayCoupe()
  const faces:number[]=[]
  marker.visible=false
  const renderer={
    coordinateSystem:T.WebGLCoordinateSystem,
    shadowMap:{autoUpdate:true},getRenderTarget:()=>null,
    getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    setRenderTarget(target:unknown,face:number){if(target)faces.push(face)},
    render(){
      assert.equal(root.visible||marker.visible||walker.visible,false)
      assert.equal(renderer.shadowMap.autoUpdate,false)
    }
  }
  const probe=quayReflections(scene,renderer as unknown as T.WebGLRenderer,walker,marker)
  probe.register(root)
  const paint=(root.getObjectByName('Coachwork') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material
  const glass=(root.getObjectByName('Glazing') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material
  probe.update(root.position,false,0,false)
  probe.update({x:60,z:0},true,0,false)
  assert.equal(faces.length,0)
  for(let i=0;i<6;i++){
    probe.update(root.position,true,0,false)
    assert.equal(paint.envMap,null)
    assert.ok(root.visible&&walker.visible&&!marker.visible&&renderer.shadowMap.autoUpdate)
  }
  probe.update(root.position,true,0,false)
  assert.deepEqual(faces,[0,1,2,3,4,5])
  assert.ok(glass.envMap&&glass.envMap===paint.envMap)
  probe.update(root.position,true,0,true)
  assert.equal(faces.length,7)
  probe.update(root.position,false,0,false)
  assert.equal(glass.envMap,null)
  probe.dispose()
})

test('Calata brake lamps intensify independently of the headlights',()=>{
  for(const car of [quayCoupe(),portTruck()]){
    const lens=car.root.getObjectByName('Signal lenses') as T.Mesh
    const {color,position}=lens.geometry.attributes
    const sample=(lights:boolean,braking:boolean)=>{
      if('body' in car)car.update(2,.3,braking,0,lights,12)
      else car.update(2,.3,braking,lights,12)
      let front=0,rear=0
      for(let i=0;i<position.count;i++){
        if(Math.abs(position.getX(i))<.3)continue
        if(position.getZ(i)<0)front=Math.max(front,color.getY(i))
        else rear=Math.max(rear,color.getX(i))
      }
      return {front,rear}
    }
    const off=sample(false,false),dayBrake=sample(false,true)
    const running=sample(true,false),nightBrake=sample(true,true)
    assert.ok(off.front<running.front)
    assert.equal(dayBrake.front,off.front)
    assert.equal(nightBrake.front,running.front)
    assert.ok(off.rear<running.rear&&running.rear<nightBrake.rear)
    assert.equal(dayBrake.rear,nightBrake.rear)
    assert.deepEqual(sample(false,false),off)
  }
})
