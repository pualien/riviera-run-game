import * as T from 'three'
import {angle} from './motion'

// Pivot over the planted right boot. The left foot takes a short step,
// lifting on the way out and back while the knees absorb the weight.
function footing(root:T.Object3D){
  const hips=root.getObjectByName('Hips')!
  const legs=['R','L'].map(side=>({
    thigh:root.getObjectByName('Thigh'+side)!,
    shin:root.getObjectByName('Shin'+side)!,
    boot:root.getObjectByName('Boot'+side)!
  }))
  const length=legs[0].shin.position.length()*2
  return (step:number,lift:number)=>{
    const heel=.074+step
    const drop=Math.sqrt(length*length-heel*heel-.0055)
    hips.position.y=.097+drop
    legs.forEach(({thigh,shin,boot},i)=>{
      const z=i?-.074-step*.26:heel
      const h=drop-(i?lift:0)
      const knee=Math.acos(Math.min(1,Math.hypot(z,h)/length))
      const angle=Math.atan2(-z,h)
      thigh.rotation.set(angle+knee,0,0)
      shin.rotation.set(-2*knee,0,0)
      boot.rotation.set(knee-angle,0,0)
      boot.position.set(0,-length*.5,0)
    })
  }
}

// Solve a two-link arm in world space. Keep the elbow below and slightly
// outside the wrist, and leave the hand in line with the forearm.
function arm(root:T.Object3D,side:1|-1){
  const suffix=side===1?'R':'L'
  const upper=root.getObjectByName('Arm'+suffix)!
  const elbow=root.getObjectByName('Forearm'+suffix)!
  const wrist=root.getObjectByName('Hand'+suffix)!
  const grip=side===1?root.getObjectByName('Grip')!:new T.Object3D()
  if(side===-1){
    grip.name='ReceivingGrip'
    grip.position.set(-.012,-.066,-.012)
    wrist.add(grip)
  }
  const fore=wrist.position.clone().add(grip.position)
  const a=elbow.position.length(),b=fore.length()
  const shoulder=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3()
  const hinge=new T.Vector3(),line=new T.Vector3(),rest=new T.Vector3()
  const inv=new T.Quaternion(),bend=new T.Quaternion()
  function aim(bone:T.Object3D,local:T.Vector3,world:T.Vector3,weight:number){
    bone.parent!.getWorldQuaternion(inv).invert()
    line.copy(world).applyQuaternion(inv).normalize()
    bend.setFromUnitVectors(rest.copy(local).normalize(),line)
    bone.quaternion.slerp(bend,weight)
  }
  return (target:T.Vector3,weight:number,out:T.Vector3)=>{
    // Reset even at a paused frame, when the mixer skips constant tracks.
    upper.rotation.set(side===1?-.175:-.231,.037,.047*side)
    elbow.rotation.set(.335,0,0)
    wrist.rotation.set(0,0,0)
    upper.getWorldPosition(shoulder)
    axis.subVectors(target,shoulder)
    const length=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
    axis.normalize()
    const along=(length*length+a*a-b*b)/(2*length)
    pole.set(side*.39,-1,.12).applyQuaternion(root.quaternion)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    hinge.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
    aim(upper,elbow.position,hinge,weight)
    aim(elbow,fore,axis.multiplyScalar(length).sub(hinge),weight)
    return grip.getWorldPosition(out)
  }
}

// One moving parent for the whole handoff. No reparent at the meeting
// frame. Neither participant's simulation position nor the clock changes.
export function handoff(courier:T.Object3D,porter:T.Object3D){
  const give=arm(courier,1),take=arm(porter,-1)
  const receiver=porter.getObjectByName('Jacket') as T.SkinnedMesh
  const porterHead=porter.getObjectByName('Head')!
  const courierHead=courier.getObjectByName('Head')!
  const lead=footing(courier),follow=footing(porter)
  const anchor=new T.Group()
  const target=new T.Vector3(),forward=new T.Vector3()
  const giving=new T.Vector3(),receiving=new T.Vector3()
  const origin=porter.position.clone()
  const turn=T.MathUtils.smoothstep
  function pose(progress:number){
    const t=progress
    const start=courier.rotation.y
    forward.subVectors(origin,courier.position).setY(0)
    const distance=forward.length()
    forward.normalize()
    const yaw=Math.atan2(-forward.x,-forward.z)
    const face=turn(t,0,.265)
    const lean=turn(t,.18,.44)*(1-turn(t,.62,.95))
    courier.rotation.y=start+angle(yaw-start)*face*(1-turn(t,.72,1))
    porter.rotation.y=Math.PI+angle(yaw)*turn(t,0,.29)*(1-turn(t,.72,1))
    // Shift weight to the leading foot only at the outer edge of reach.
    const stride=Math.max(0,distance-1.06)*.5
    const step=stride*lean
    if(stride){
      const lift=.255*stride*Math.sin(Math.PI*lean)
      lead(step,lift)
      follow(step,lift)
    }
    courier.position.addScaledVector(forward,step)
    porter.position.copy(origin).addScaledVector(forward,-step)
    // The two hands occupy opposite halves of the 13.5 cm leather grip.
    const lift=turn(t,.18,.46)*(1-turn(t,.55,.88))
    const catchWeight=turn(t,.09,.43)*(1-turn(t,.63,.96))
    // Both follow the handle down. Teo's acknowledgement trails the catch.
    const watch=turn(t,.12,.38)*(1-turn(t,.52,.78))
    const nod=turn(t,.63,.76)*(1-turn(t,.76,.93))
    porterHead.rotation.set(-.055-.36*watch-.19*nod,.29*watch,-.06*watch)
    courierHead.rotation.set(-.022-.27*watch,-.29*watch,.054*watch)
    if(receiver.morphTargetInfluences)receiver.morphTargetInfluences[0]=turn(t,.345,.48)
    const reach=distance*.5-step-.034
    give(courier.localToWorld(target.set(.254,1.218,-reach)),lift,giving)
    take(porter.localToWorld(target.set(-.254,1.218,-reach)),catchWeight,receiving)
    giving.addScaledVector(forward,.034*lift)
    receiving.addScaledVector(forward,-.034*catchWeight)
    anchor.position.copy(giving).lerp(receiving,turn(t,.46,.55))
    anchor.rotation.y=start+angle(yaw-start)*face
    return anchor
  }
  return {anchor,pose}
}
