import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import {roads,halfWidth,side,type RoadName} from '../src/roads'
import {town} from '../src/town'

// Only skip painting the textures. Run the same town generator, visibility
// pass, instance transforms and obstacle generation as the renderer.
function makeTown(scene:T.Scene){
  const noop=()=>{}, gradient=()=>({addColorStop:noop})
  const context={createLinearGradient:gradient,createRadialGradient:gradient,
    save:noop,restore:noop,translate:noop,beginPath:noop,moveTo:noop,lineTo:noop,
    fill:noop,fillRect:noop,fillText:noop,strokeRect:noop}
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  const document={createElement:()=>({getContext:()=>context})}
  Object.defineProperty(globalThis,'document',{configurable:true,value:document})
  try{return town(scene,new T.MeshStandardMaterial())}
  finally{
    if(original)Object.defineProperty(globalThis,'document',original)
    else Reflect.deleteProperty(globalThis,'document')
  }
}

function box(x:number,y:number,z:number,w:number,h:number,d:number,heading=0){
  return new OBB(new T.Vector3(x,y,z),new T.Vector3(w/2,h/2,d/2),
    new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationY(-heading)))
}

// Sample both traffic lanes at the actual spline vertices, overlapping the
// samples along the direction of travel. Exclude the workshop and port apron.
const lanes=(Object.keys(roads) as RoadName[]).flatMap(name=>{
  const width=halfWidth(name)
  return roads[name].filter(p=>p.z>=-193&&p.z<=205).flatMap(p=>[-1,1].map(dir=>{
    const q=side(p,dir*width/2)
    const bounds=box(q.x,q.y+1.4,q.z,width,2.2,2.8,p.heading)
    return {name,dir,bounds,radius:bounds.halfSize.length()}
  }))
})

function intrusion(prop:OBB){
  const radius=prop.halfSize.length()
  return lanes.find(l=>l.bounds.center.distanceToSquared(prop.center)<=(radius+l.radius)**2 &&
    l.bounds.intersectsOBB(prop))
}

test('Clearance probe catches the original uncollidable Market bell tower',()=>{
  const hit=intrusion(box(-27,13,72,5.4,29,5.4))
  assert.equal(hit?.name,'market')
  assert.equal(hit?.dir,-1)
})

test('Rendered town geometry and static colliders clear both lanes of every approach',()=>{
  const scene=new T.Scene()
  const {obstacles}=makeTown(scene)
  function check(shape:OBB,label:string){
    const hit=intrusion(shape)
    if(hit)assert.fail(label+' at '+shape.center.toArray().map(n=>n.toFixed(2)).join(', ')+
      ' crosses '+hit.name+(hit.dir<0?' left':' right')+' lane')
  }
  for(const o of obstacles)check(box(o.x,o.y,o.z,o.w,o.h,o.d,o.heading),'collider')
  scene.updateMatrixWorld()
  // Top-down tiles stay within the close-detail range, including their corners.
  const camera=new T.OrthographicCamera(-30,30,30,-30,.01,80)
  camera.rotation.x=-Math.PI/2
  const transform=new T.Matrix4(),shape=new OBB()
  let instances=0,tallBuildings=0
  for(let x=-60;x<=120;x+=60)for(let z=-180;z<=180;z+=60){
    camera.position.set(x,24,z)
    camera.updateMatrixWorld()
    Reflect.apply(scene.onBeforeRender,scene,[null,scene,camera])
    scene.traverseVisible(mesh=>{
      if(!(mesh instanceof T.Mesh))return
      const geo=mesh.geometry
      if(!geo.boundingBox)geo.computeBoundingBox()
      const count=mesh instanceof T.InstancedMesh?mesh.count:1
      for(let i=0;i<count;i++){
        if(mesh instanceof T.InstancedMesh){
          mesh.getMatrixAt(i,transform)
          transform.premultiply(mesh.matrixWorld)
        }else transform.copy(mesh.matrixWorld)
        const [u,,v]=transform.elements.slice(12)
        if(u<x-30||u>=x+30||v<z-30||v>=z+30)continue
        shape.fromBox3(geo.boundingBox).applyMatrix4(transform)
        geo.boundingBox.getCenter(shape.center).applyMatrix4(transform)
        check(shape,mesh.name||geo.type)
        if(mesh instanceof T.InstancedMesh)instances++
        if(shape.halfSize.y>14)tallBuildings++
      }
    })
  }
  assert.ok(instances>1000,'expected a populated street scene')
  assert.ok(tallBuildings>0,'tall landmarks were absent from the scan')
})
