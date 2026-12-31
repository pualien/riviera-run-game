import R from '@dimforge/rapier3d-compat'
import * as T from 'three'

// Each short-lived solver uses metres relative to the contact point.
// Rendering only changes bone rotations, preserving the bind lengths.
type Segment={bone:T.Object3D,body:R.RigidBody,offset:T.Quaternion}
function create(root:T.Object3D,heading:number){
  const world=new R.World({x:0,y:-9.81,z:0})
  world.timestep=1/60
  world.createCollider(R.ColliderDesc.cuboid(5,.1,5).setTranslation(0,-.1,0))
  const origin=root.getWorldPosition(new T.Vector3())
  const segments:Segment[]=[]
  function part(name:string,tip:string,radius:number,parent?:Segment){
    const bone=root.getObjectByName(name)!,end=root.getObjectByName(tip)!
    const start=bone.getWorldPosition(new T.Vector3()).sub(origin)
    const axis=end.getWorldPosition(new T.Vector3()).sub(origin).sub(start)
    const middle=start.clone().addScaledVector(axis,.5)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize())
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(middle.x,middle.y,middle.z)
      .setRotation(q).setLinearDamping(.22).setAngularDamping(1.7))
    world.createCollider(R.ColliderDesc.capsule(Math.max(.01,axis.length()/2-radius*.6),radius)
      .setDensity(800).setFriction(.8).setCollisionGroups(0x00010002),body)
    if(parent){
      const anchor=(b:R.RigidBody)=>start.clone().sub(b.translation()).applyQuaternion(new T.Quaternion().copy(b.rotation()).invert())
      world.createImpulseJoint(R.JointData.spherical(anchor(parent.body),anchor(body)),parent.body,body,true)
    }
    const segment={bone,body,offset:q.invert().multiply(bone.getWorldQuaternion(new T.Quaternion()))}
    segments.push(segment)
    return segment
  }
  const trunk=part('Hips','Neck',.15)
  part('Neck','Head',.108,trunk)
  for(const s of ['L','R']){
    const arm=part('Arm'+s,'Forearm'+s,.06,trunk)
    part('Forearm'+s,'Hand'+s,.052,arm)
    const thigh=part('Thigh'+s,'Shin'+s,.087,trunk)
    part('Shin'+s,'Boot'+s,.07,thigh)
  }
  trunk.body.setLinvel({x:-2.3*Math.sin(heading),y:.3,z:2.3*Math.cos(heading)},true)
  trunk.body.setAngvel({x:2.25*Math.cos(heading),y:.45,z:2.25*Math.sin(heading)},true)
  const hips=trunk.bone.getWorldPosition(new T.Vector3()).sub(origin).sub(trunk.body.translation())
    .applyQuaternion(new T.Quaternion().copy(trunk.body.rotation()).invert())
  let frame=0
  return {dispose:()=>world.free(),pose(age:number){
    const goal=Math.min(age,132)
    while(frame<goal){world.step();frame++}
    const weight=Math.min(1,age/6,(240-age)/55)
    const h=hips.clone().applyQuaternion(new T.Quaternion().copy(trunk.body.rotation())).add(trunk.body.translation()).add(origin)
    trunk.bone.position.lerp(trunk.bone.parent!.worldToLocal(h),weight)
    for(const {bone,body,offset} of segments){
      const q=bone.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().copy(body.rotation())).multiply(offset)
      bone.quaternion.slerp(q,weight)
    }
  }}
}
const bodies=new Map<T.Object3D,{start:number,solver:ReturnType<typeof create>}>()
let loaded=false
export async function prepareFalls(){await R.init();loaded=true}
export function clearFalls(now=Infinity){
  for(const [root,b] of bodies)if(now<b.start||now-b.start>=240){
    b.solver.dispose();bodies.delete(root)
  }
}
export function fall(root:T.Object3D,start:number,age:number,heading:number){
  if(!loaded||age<0||age>=240)return false
  let entry=bodies.get(root)
  if(entry?.start!==start){
    entry?.solver.dispose()
    if(bodies.size>=6&&!entry)return false
    entry={start,solver:create(root,heading)}
    bodies.set(root,entry)
  }
  entry.solver.pose(age)
  return true
}
