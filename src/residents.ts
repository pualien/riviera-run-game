import * as T from 'three'
import {terraceBeat} from './calata'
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
  if(cut==='short'&&id!=='sand'&&id!=='slate')return
  const p=batch()
  if(id==='sand'||id==='sage'||id==='linen'){
    const rim=id==='linen'?0x593426:0x322c28
    for(const side of [-1,1]){
      p.append(new T.TorusGeometry(.031,.00165,7,32).scale(1,.8,1),rim,side*.037,.082,-.114)
      p.box(rim,.004,.005,.129,side*.069,.088,-.051)
    }
    p.box(rim,.017,.004,.004,0,.086,-.114)
  }
  if(id==='sand'||id==='slate'){
    const straw=id==='sand'
    p.append(new T.CylinderGeometry(.098,.112,.081,24).scale(1,1,1.21),
      straw?0xc6a267:0x374850,0,.201,.008)
    p.append(new T.CylinderGeometry(.123,.125,.024,16).scale(1,1,1.21),
      straw?0x594030:0x273432,0,.176,.008)
    if(straw)p.append(new T.CylinderGeometry(.191,.194,.013,24).rotateX(.048),0xcba977,0,.161,.008)
    else p.oval(0x293941,.104,.012,.087,0,.16,-.112)
    p.add(head,.88,.01)
    return
  }
  if(cut==='curls'){
    // Swept locks follow the crown and taper to the temples.
    p.oval(hair,.094,.052,.118,0,.171,.016)
    for(let i=0;i<92;i++){
      const a=i*2.4,r=Math.sqrt(i/92)
      const curve=[]
      for(let j=0;j<=9;j++){
        const t=j/9,phase=i*7.31+t*6.4
        const u=a+.24*t+.105*Math.cos(phase)
        const q=r*.88+.15*t+.041*Math.sin(phase)
        const crown=.166+.076*Math.sqrt(Math.max(0,1-q*q))
        curve.push(new T.Vector3(.108*q*Math.cos(u),crown+.008*Math.sin(phase),.016+.136*q*Math.sin(u)))
      }
      const path=new T.CatmullRomCurve3(curve)
      const lock=new T.TubeGeometry(path,9,.007+.002*Math.sin(i),5)
      const points=lock.attributes.position
      for(let j=0;j<points.count;j++){
        const segment=Math.floor(j/6),center=path.getPointAt(segment/9)
        const radius=1-.93*T.MathUtils.smoothstep(segment,5,9)
        const pt=new T.Vector3().fromBufferAttribute(points,j).sub(center).multiplyScalar(radius).add(center)
        points.setXYZ(j,pt.x,pt.y,pt.z)
      }
      lock.computeVertexNormals()
      p.append(lock,hair,0,0,0)
    }
  }else if(cut==='tail'){
    p.oval(hair,.062,.066,.059,0,.151,.148)
    p.oval(hair,.051,.133,.046,0,.041,.197)
    p.oval(0xbd7655,.058,.012,.046,0,.129,.181)
  }else{
    for(let i=0;i<15;i++){
      const a=(i-7)*.247
      const tress=new T.SphereGeometry(1,14,14).scale(.022,.103+.012*Math.cos(i),.028)
      const points=tress.attributes.position
      for(let j=0;j<points.count;j++){
        const t=points.getY(j)*10
        points.setX(j,points.getX(j)+Math.sin(a)*(.004*Math.sin(5*t+i)-.016*t*t))
        points.setZ(j,points.getZ(j)+.012*Math.cos(a+t*4)-.014*t)
      }
      tress.computeVertexNormals()
      p.append(tress,hair,.086*Math.sin(a),.098,.018+.108*Math.cos(a))
    }
  }
  const hairMesh=p.add(head,.56,.01)
  hairMesh.material.onBeforeCompile=s=>{
    const declaration='varying vec3 lockPoint;\n'
    s.vertexShader=declaration+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lockPoint=position;`)
    s.fragmentShader=declaration+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float strand=atan(lockPoint.x,lockPoint.z-.02)+.08*sin(lockPoint.y*39.+lockPoint.x*31.);
      float fibre=1.-smoothstep(.0008,.003,length(fwidth(lockPoint)));
      float roots=smoothstep(.03,.24,lockPoint.y);
      diffuseColor.rgb*=(.73+.47*roots)*(1.+fibre*(.32*sin(strand*284.)+.18*sin(strand*517.)));`)
  }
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
  return (time:number,table:number,side:number,reduced:boolean,service=-1)=>{
    const phase=(time/17.167+table*.371)%1,clip=motion.talk[side>0?0:1]
    const weight=reduced?0:Math.min(1,phase*18,(1-phase)*18)
    const value=(i:number)=>sample(clip,phase,i)*weight
    head.rotation.set(-.065-value(4)*.115,value(3)*.17,-value(3)*.065)
    // Mirror captured gestures onto the free hand and keep it above the tabletop.
    const lift=weight*Math.max(0,8+sample(clip,phase,1))
    const beat=terraceBeat(Math.round(time*60),service)
    const listen=reduced||service<0?0:beat.weight
    const ask=side<0&&!beat.reply?listen:0
    // The waiter approaches from +Z. One guest orders, both follow the reply.
    head.rotation.y+=side*listen*.69
    head.rotation.x+=listen*(.17+.067*Math.sin(time*(beat.reply?6:9)))
    left(-.24-value(0)*.038,.916+lift*.028+ask*(.16+.04*Math.sin(time*8)),-.347-value(2)*.027)
    const stir=reduced?0:Math.max(0,Math.sin(time*.85+table+side))*Math.sin(time*5)*.021
    right((.18+stir)/root.scale.x,.946/root.scale.y,(-.52+stir*.38)/root.scale.z)
  }
}
