import * as T from 'three'
import {ground,nearest,halfWidth,side,roads} from './roads'
import type {Obstacle,Van,State} from './types'
import {streetPorter,arcades,umbrella} from './street-life'
import type {loadModels} from './models'

// These onlookers stand outside the foot traffic lanes. They share the
// courier rig, but have no jobs, inventory or persistent story state.
type Cast=Awaited<ReturnType<typeof loadModels>>
type Style='walker'|'vendor'|'crew'
type Spot=[x:number,z:number,yaw:number,style:Style,build:number,gesture:number]
function lookout(index:number,style:Style,build:number,angle:number):Spot{
  const p=roads.waterfront[index],q=side(p,8.06)
  return [q.x,q.z,-p.heading-Math.PI/2+angle,style,build,2]
}
const spots:Spot[]=[
  [-8.05,123.67,1.35,'walker',.96,0],
  [-8.01,112.48,1.78,'vendor',1.04,1],
  [-8.77,154.53,-.42,'crew',1.05,1],
  [-8.44,153.24,2.77,'walker',.94,0],
  [8.14,132.13,-1.69,'vendor',.96,2],
  [8.08,131.21,-2.36,'crew',1.01,1],
  [8.1,181.6,-1.41,'walker',1.07,2],
  [-51.92,20.56,1.53,'crew',.98,0],
  [-36.06,22.17,-.28,'vendor',1.02,1],
  [-36.38,21.04,2.94,'walker',.93,0],
  lookout(29,'crew',.95,.36),lookout(54,'vendor',1.04,-.31),
  lookout(55,'walker',.97,.45),lookout(100,'vendor',1.05,-.51)
]

export function locals(scene:T.Scene,models:Cast,obstacles:Obstacle[],contact:T.Material){
  arcades(scene,obstacles)
  const porter=streetPorter(scene,models,contact)
  const canopy=umbrella()
  const patch=new T.PlaneGeometry(.96,.85).rotateX(-Math.PI/2)
  const people=spots.map(([x,z,yaw,style,size,gesture],i)=>{
    const n=nearest(x,z)
    if(n.distance<halfWidth(n.road)+.57)throw Error('Onlooker in traffic lane')
    const actor=models.person(style)
    const {root}=actor
    const threshold=n.road==='market'||x< -7.76
    const y=ground(x,z)+(threshold?.074:.043)
    root.position.set(x,y,z)
    root.rotation.y=yaw
    root.scale.set(size*(.92+i%3*.065),size,size)
    obstacles.push({x,y:y+.85,z,w:.44,h:1.72,d:.41})
    const shadow=new T.Mesh(patch,contact)
    shadow.position.set(x,y+.009,z)
    const head=root.getObjectByName('Head')!,spine=root.getObjectByName('Spine')!
    const forearm=root.getObjectByName('ForearmR')!,arm=root.getObjectByName('ArmR')!
    const other=root.getObjectByName('ForearmL')!
    const shade=canopy.clone()
    shade.visible=false
    root.add(shade)
    scene.add(root,shadow)
    actor.update(i*.39,0)
    return (eye:T.Vector3,time:number,dt:number,v:Van,rain:number)=>{
      root.visible=shadow.visible=eye.distanceToSquared(root.position)<99**2
      if(!root.visible)return
      actor.update(dt,0)
      const t=time+i*2.83
      const alert=T.MathUtils.clamp((8-Math.hypot(v.x-x,v.z-z))*.24,0,1)*Math.min(1,Math.abs(v.speed)/5)
      // Stagger the glance, torso turn and hand gesture. The staggered
      // frequency keeps neighbours from moving in lockstep across the quay.
      const turn=t*(.65+.043*(i%5)),reach=gesture===1
      const beat=Math.pow(.5+.5*Math.cos(turn),5)
      const lean=Math.pow(.5+.5*Math.cos(turn+.27),4)
      head.rotation.y=.27*Math.sin(t*.84)+.13*Math.sin(t*.35)
      head.rotation.x=-.042*Math.sin(t*1.97)-.16*lean+.24*alert
      spine.rotation.x=(reach?-.095*lean:0)-.017*Math.sin(t*1.56)
      spine.rotation.y=.086*Math.sin(turn+.53)+.09*alert
      spine.rotation.z=.038*Math.sin(t*1.6)+.047*(i%2?1:-1)
      arm.rotation.x=1.07*alert+(gesture===2?.18:reach?.07+.49*beat:-.14+.047*Math.sin(t))
      arm.rotation.z=.082+.076*lean+.19*alert
      forearm.rotation.x=gesture===2?.33:.31+beat*(gesture===1?1.13:.43)
      other.rotation.x=gesture===2?.51:.3+.14*Math.cos(t+.36)
      // Street vendors under fabric canopies keep their hands free.
      const cover=T.MathUtils.smoothstep(rain,.05+.017*(i%4),.23+.022*(i%4))
      shade.visible=cover>0&&i!==1&&i!==7&&i!==8
      if(shade.visible){
        arm.rotation.set(.28,0,.041)
        forearm.rotation.set(1.22,0,0)
        shade.scale.set(.12+.88*cover,1,.12+.88*cover)
        shade.position.set(.298,1.115,-.38)
        shade.rotation.z=.31
      }
    }
  })
  return (eye:T.Vector3,time:number,dt:number,v:Van,s:State)=>{
    for(const animate of people)animate(eye,time,dt,v,s.life.auto?s.life.climate.rain:0)
    porter(s,eye,dt)
  }
}
