import * as T from 'three'
import {batch} from './bikes'

const black=0x171b1e
const point=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// Local +Y along the glass, +Z into the cabin. Both pivots use the exact
// rake of the windscreen, with a slow return to park after rain stops.
export function wipers(body:T.Group,waist:number,nose:number,wind:number,height:number){
  const frame=new T.Group()
  frame.name='Windshield wipers'
  frame.position.set(0,waist+.05,nose-.011)
  frame.rotation.x=Math.atan2(wind-nose,height-waist-.074)
  body.add(frame)
  const p=batch()
  p.rail(black,.009,point(0,0,0),point(.225,.053,0))
  p.box(black,.445,.023,.02,.358,.057,.002,.009)
  p.box(0x515459,.285,.009,.009,.36,.065,-.01)
  p.append(new T.CylinderGeometry(.021,.021,.024,12).rotateX(Math.PI/2),black)
  const left=p.add(frame,.55,.24),right=left.clone()
  left.position.x=-.704;right.position.x=-.024
  frame.add(right)
  let phase=0
  return (dt:number,rain:boolean,reduced:boolean,broken:boolean)=>{
    frame.visible=!broken
    if(reduced||broken)phase=0
    else if(rain||phase>0){
      phase+=Math.max(0,dt)*.89
      if(phase>=1)phase=rain?phase%1:0
    }
    const sweep=.5-.5*Math.cos(phase*Math.PI*2)
    left.rotation.z=right.rotation.z=1.41*sweep
  }
}

// A shared rear-facing capture gives each wing mirror its own lateral crop.
// Render only at close range. At distance the silver backing remains visible.
export function rearView(scene:T.Scene,mount:T.Group,body:T.Group,renderer:T.WebGLRenderer,marker:T.Object3D){
  const target=new T.WebGLRenderTarget(256,96,{type:T.HalfFloatType})
  const camera=new T.PerspectiveCamera(42,256/96,.27,4900)
  const mat=new T.MeshBasicMaterial({map:target.texture,color:0xd9e6ed})
  const mirrors=new T.Group()
  mirrors.name='Rear view'
  for(const side of [-1,1]){
    const g=new T.PlaneGeometry(.139,.067)
    const uv=g.attributes.uv
    for(let i=0;i<4;i++)uv.setX(i,.5-side*.223+(.5-uv.getX(i))*.51)
    const glass=new T.Mesh(g,mat)
    glass.position.set(side*.99,.997,-.716)
    mirrors.add(glass)
  }
  const center=new T.Mesh(new T.PlaneGeometry(.226,.055),mat)
  const uv=center.geometry.attributes.uv
  for(let i=0;i<4;i++)uv.setXY(i,1-uv.getX(i),.18+.64*uv.getY(i))
  mirrors.add(center)
  const motorcycle=new T.Group()
  motorcycle.name='Motorcycle mirrors'
  motorcycle.visible=false
  for(const side of [-1,1]){
    const g=new T.CircleGeometry(1,36).scale(.065,.035,1)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,.5-side*.198+(.5-uv.getX(i))*.51,.5+(uv.getY(i)-.5)*.753)
    const surface=new T.Mesh(g,mat)
    surface.position.set(.368*side,1.196,-.509)
    motorcycle.add(surface)
  }
  mount.add(motorcycle)
  function select(parent:T.Group){
    parent.add(mirrors)
    const anchor=parent.userData.cabinDimensions
    if(!anchor)return
    for(const mirror of mirrors.children){
      if(mirror===center)continue
      mirror.position.y=anchor.waist+.143
      mirror.position.z=anchor.nose+.322
    }
    center.position.set(0,anchor.height-.142,anchor.wind+.016)
  }
  select(body)
  const pos=new T.Vector3(),reverse=new T.Quaternion().setFromAxisAngle(point(0,1,0),Math.PI)
  let last=-Infinity
  return {
    select,
    update(eye:T.Camera,tick:number,enabled:boolean,bike=false){
      const offset=pos.copy(eye.position).sub(mount.position)
      const distanceSq=offset.lengthSq()
      offset.applyQuaternion(camera.quaternion.copy(mount.quaternion).invert())
      const visibleNow=enabled&&distanceSq<36&&offset.z>-.7
      mirrors.visible=visibleNow&&!bike
      motorcycle.visible=visibleNow&&bike
      if(!visibleNow){last=-Infinity;return}
      if(tick>=last&&tick-last<6)return
      const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate,visible=marker.visible
      const carVisible=mount.visible
      camera.position.set(0,bike?1.196:1.04,bike?-.51:-.73).applyQuaternion(mount.quaternion).add(mount.position)
      camera.quaternion.copy(mount.quaternion).multiply(reverse)
      try{
        renderer.shadowMap.autoUpdate=false
        mount.visible=marker.visible=false
        renderer.setRenderTarget(target)
        renderer.render(scene,camera)
        last=tick
      }finally{
        renderer.setRenderTarget(previous)
        mount.visible=carVisible;marker.visible=visible
        renderer.shadowMap.autoUpdate=shadow
      }
    },
    dispose(){
      for(const m of [...mirrors.children,...motorcycle.children])(m as T.Mesh).geometry.dispose()
      motorcycle.removeFromParent()
      mirrors.removeFromParent();mat.dispose();target.dispose()
    }
  }
}

// In body coordinates, measured with the driver at (-.37,.13,0), scale .85.
export const lampoWheel={x:-.386,y:.964,z:-.404,radius:.164}

export function lampoDriver(root:T.Group){
  const joints=['Spine','Neck','ArmL','ArmR','ForearmL','ForearmR'].map(name=>root.getObjectByName(name)!)
  const [spine,neck,left,right,elbowL,elbowR]=joints
  const rest=joints.map(b=>b.quaternion.clone())
  let posed=false
  return (active:boolean)=>{
    if(!active){
      if(posed)joints.forEach((b,i)=>b.quaternion.copy(rest[i]))
      posed=false
      return
    }
    if(!posed)joints.forEach((b,i)=>rest[i].copy(b.quaternion))
    posed=true
    // Seated clip, with separate reaches to the nine and three o'clock
    // grips. Counter the forward lean at the neck to keep the horizon level.
    spine.rotation.x=.11
    neck.rotation.x=-.11
    left.rotation.set(.988,-.126,.084)
    right.rotation.set(.959,.157,-.084)
    elbowL.rotation.x=1.124
    elbowR.rotation.x=1.215
  }
}
