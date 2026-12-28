import * as T from 'three'
import {batch} from './bikes'

const black=0x171b1e,leather=0x653726,stitch=0xbb8954,alloy=0xc0beba
const point=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// The trim and instruments share the deformable shell, including in the workshop.
export function cabin(p:ReturnType<typeof batch>){
  p.box(black,1.51,.115,.25,0,.891,-.741,.044)
  p.box(leather,1.47,.038,.057,0,.898,-.597,.013)
  p.box(black,.47,.145,.16,-.39,.965,-.742,.056)
  for(const x of [-.49,-.29]){
    p.append(new T.CylinderGeometry(.066,.066,.028,24).rotateX(Math.PI/2),alloy,x,.968,-.655)
    p.append(new T.CircleGeometry(.058,24),black,x,.968,-.639)
    for(let i=0;i<11;i++){
      const a=i*.45-.68
      p.box(stitch,.005,.006,.003,x+.049*Math.cos(a),.968+.049*Math.sin(a),-.637)
    }
    p.rail(0xf04b29,.003,point(x,.968,-.636),point(x-.033,.993,-.636))
  }
  for(const side of [-1,1]){
    const x=side*.395
    p.box(leather,.48,.386,.118,x,.905,.178,.057,.15)
    for(const s of [-1,1]){
      p.box(0x382722,.092,.35,.155,x+s*.204,.898,.127,.045,.15)
      p.box(stitch,.006,.307,.009,x+s*.141,.913,.247,0,.15)
    }
    for(let j=0;j<5;j++)p.box(0x442619,.265,.009,.015,x,.867+j*.043,.233+j*.0065,0,.15)
    p.box(leather,.269,.145,.135,x,1.143,.224,.057)
    p.rail(black,.022,point(side*.69,1.19,.51),point(side*.73,.766,.24))
    p.box(0x201e1c,.073,.31,.94,side*.8,.686,-.077,.026)
    p.box(alloy,.05,.024,.185,side*.754,.775,-.28,.01)
    p.box(black,.54,.11,.39,x,.817,.76,.045)
    p.box(leather,.51,.167,.112,x,.925,.99,.043,.19)
    // Rear shelf speaker grille.
    p.append(new T.CylinderGeometry(.118,.116,.018,22),black,x,.882,1.29)
    for(let i=-4;i<=4;i++)p.box(0x494647,.011,.006,.19-i*i*.005,x+i*.021,.892,1.29)
  }
  p.box(black,.182,.194,.61,0,.721,-.282,.037)
  p.rail(alloy,.014,point(0,.808,-.275),point(0,.932,-.253))
  p.oval(leather,.035,.038,.035,0,.939,-.253)
  for(let i=0;i<6;i++)p.box(black,.235,.009,.037,0,.932+i*.014,-.598)
}

// Local +Y along the glass, +Z into the cabin. Both pivots use the exact
// rake of the windscreen, with a slow return to park after rain stops.
export function wipers(body:T.Group){
  const frame=new T.Group()
  frame.name='Windshield wipers'
  frame.position.set(0,.904,-1.051)
  frame.rotation.x=Math.atan2(.65,.377)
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
  body.add(mirrors)
  const pos=new T.Vector3(),reverse=new T.Quaternion().setFromAxisAngle(point(0,1,0),Math.PI)
  let last=-Infinity
  return {
    update(eye:T.Camera,tick:number,enabled:boolean){
      const offset=pos.copy(eye.position).sub(mount.position)
      const distanceSq=offset.lengthSq()
      offset.applyQuaternion(camera.quaternion.copy(mount.quaternion).invert())
      mirrors.visible=enabled&&distanceSq<36&&offset.z>-.7
      if(!mirrors.visible){last=-Infinity;return}
      if(tick>=last&&tick-last<6)return
      const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate,visible=marker.visible
      const carVisible=mount.visible
      camera.position.set(0,1.04,-.73).applyQuaternion(mount.quaternion).add(mount.position)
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
      for(const m of mirrors.children)(m as T.Mesh).geometry.dispose()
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
