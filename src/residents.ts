import * as T from 'three'
import {batch} from './bikes'
import motion from './quay-motion.json'

// The shared skeleton stays in bind proportions. Each resident has a cached
// rest mesh, with the same identity reused as route cells come back into view.
export const residents={
  olive:{base:'walker',coat:'#768654',jaw:.92,height:.96,width:.93,hair:0x2a1812,cut:'bob'},
  sand:{base:'vendor',coat:'#d3aa75',jaw:1.04,height:1.04,width:1.12,hair:0x959085,cut:'short'},
  marine:{base:'walker',coat:'#315069',jaw:1.08,height:1.08,width:1.01,hair:0x211c1a,cut:'curls'},
  coral:{base:'vendor',coat:'#bb5042',jaw:.83,height:.92,width:.87,hair:0x723718,cut:'tail'},
  linen:{base:'vendor',coat:'#ead4aa',jaw:.9,height:1.01,width:.96,hair:0x453123,cut:'bob'},
  wine:{base:'walker',coat:'#75374a',jaw:1.02,height:.97,width:1.13,hair:0x282320,cut:'short'},
  sage:{base:'vendor',coat:'#557878',jaw:1.09,height:1.06,width:1.07,hair:0xb4aea5,cut:'curls'},
  saffron:{base:'walker',coat:'#d49438',jaw:.94,height:.94,width:.9,hair:0x251919,cut:'tail'},
  ochre:{base:'vendor',coat:'#996532',jaw:1.04,height:.99,width:1.08,hair:0x403631,cut:'curls'},
  slate:{base:'walker',coat:'#485260',jaw:.97,height:1.05,width:1.04,hair:0xa59c8e,cut:'short'},
  peach:{base:'vendor',coat:'#e09977',jaw:.87,height:.94,width:.98,hair:0x372721,cut:'tail'},
  indigo:{base:'vendor',coat:'#48486b',jaw:1.07,height:1.02,width:.97,hair:0x713b25,cut:'bob'},
  mint:{base:'walker',coat:'#90aca1',jaw:1.06,height:.93,width:1.06,hair:0x39211c,cut:'short'},
  clay:{base:'walker',coat:'#b96d50',jaw:.88,height:1.03,width:.94,hair:0x81674e,cut:'curls'}
} as const
export type Resident=keyof typeof residents
export const locals=Object.keys(residents) as Resident[]

export const promenadeStyle=(index:number)=>locals[(index*3+1)%locals.length]

export function residentHair(head:T.Object3D,id:Resident){
  const {cut,hair}=residents[id]
  if(cut==='short')return
  const p=batch()
  if(cut==='curls'){
    for(let i=0;i<32;i++){
      const a=i*2.4,r=Math.sqrt(i/32)
      p.oval(hair,.036,.038,.038,.098*r*Math.cos(a),.228-.085*r*r,.018+.122*r*Math.sin(a))
    }
  }else if(cut==='tail'){
    p.oval(hair,.062,.066,.059,0,.151,.148)
    p.oval(hair,.051,.133,.046,0,.041,.197)
    p.oval(0xbd7655,.058,.012,.046,0,.129,.181)
  }else{
    for(let i=0;i<15;i++){
      const a=(i-7)*.247
      p.oval(hair,.033,.115+.016*Math.cos(i),.04,.086*Math.sin(a),.093,.018+.108*Math.cos(a))
    }
  }
  p.add(head,.88,.01)
}

function sample(data:number[][],phase:number,channel:number){
  const t=(phase%1)*data.length,i=Math.floor(t)
  return T.MathUtils.lerp(data[i][channel],data[(i+1)%data.length][channel],t-i)
}

// CMU 07_01 starts at right heel strike. Retain the game's lateral sway
// and stance timing so distance-driven steps and terrain correction agree.
export function gait(cycle:number,side:number,weight:number,thigh:T.Object3D,shin:T.Object3D,arm:T.Object3D,elbow:T.Object3D){
  const base=side*4
  thigh.rotation.x=T.MathUtils.lerp(thigh.rotation.x,sample(motion.walk,cycle,base),weight)
  shin.rotation.x=T.MathUtils.lerp(shin.rotation.x,sample(motion.walk,cycle,base+1),weight)
  arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,sample(motion.walk,cycle,base+2),weight)
  elbow.rotation.x=T.MathUtils.lerp(elbow.rotation.x,sample(motion.walk,cycle,base+3),weight)
}

// Two-link solve in rig space. The target is the palm, not the wrist.
// A downward pole keeps elbows below wrists on both sides of the table.
export function reach(root:T.Object3D,side:1|-1){
  const arm=root.getObjectByName(side===1?'ArmR':'ArmL')!
  const elbow=arm.children[0],wrist=elbow.children[0]
  const upper=elbow.position.clone().normalize(),lower=wrist.position.clone().normalize()
  const a=elbow.position.length(),b=wrist.position.length()
  const shoulder=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3(),fore=new T.Vector3()
  const parent=new T.Quaternion(),orientation=new T.Quaternion(),inverse=new T.Quaternion()
  const palm=new T.Vector3(),pitch=new T.Euler()
  return (x:number,y:number,z:number,angle=1.36)=>{
    root.worldToLocal(arm.getWorldPosition(shoulder))
    root.getWorldQuaternion(inverse).invert()
    arm.parent!.getWorldQuaternion(parent).premultiply(inverse)
    orientation.setFromEuler(pitch.set(angle,0,0))
    palm.set(.012*side,-.066,-.012).applyQuaternion(orientation)
    axis.set(x,y,z).sub(palm).sub(shoulder)
    const length=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
    axis.normalize()
    pole.set(.42*side,-1,.18)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const along=(length*length+a*a-b*b)/(2*length)
    pole.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along)
    fore.copy(axis).multiplyScalar(length).sub(pole).normalize()
    arm.quaternion.setFromUnitVectors(upper,pole.normalize()).premultiply(parent.invert())
    parent.invert().multiply(arm.quaternion)
    elbow.quaternion.setFromUnitVectors(lower,fore).premultiply(parent.invert())
    parent.invert().multiply(elbow.quaternion)
    wrist.quaternion.copy(parent.invert()).multiply(orientation)
  }
}

export function conversation(root:T.Group){
  const left=reach(root,-1),right=reach(root,1),head=root.getObjectByName('Head')!
  return (time:number,table:number,side:number,reduced:boolean)=>{
    const phase=(time/17.167+table*.371)%1,clip=motion.talk[side>0?0:1]
    const weight=reduced?0:Math.min(1,phase*18,(1-phase)*18)
    const value=(i:number)=>sample(clip,phase,i)*weight
    head.rotation.set(-.065-value(4)*.115,value(3)*.17,-value(3)*.065)
    // Mirror captured gestures onto the free hand and keep it above the tabletop.
    const lift=weight*Math.max(0,8+sample(clip,phase,1))
    left(-.24-value(0)*.038,.916+lift*.028,-.347-value(2)*.027)
    const stir=reduced?0:Math.max(0,Math.sin(time*.85+table+side))*Math.sin(time*5)*.021
    right((.18+stir)/root.scale.x,.946/root.scale.y,(-.52+stir*.38)/root.scale.z)
  }
}
