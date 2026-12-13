import * as T from 'three'
import {local} from './motion'
import {ground} from './roads'
import type {State} from './types'
import {paint} from './surfaces'
import {tireWater} from './drainage'
import {chassisSpec} from './incidents'

// Render short ballistic arcs at the point of tire or hand contact. Position
// comes from the fixed clock so a paused game also freezes the spray.
export function spray(scene:T.Scene,small:boolean){
  const count=small?90:270
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({
    transparent:true,opacity:.43,depthWrite:false,color:0xd9eaff
  }),count)
  drops.frustumCulled=false
  const disturbance=paint(192,192,c=>{
    c.lineCap='round'
    for(let i=0;i<130;i++){
      const angle=i*2.399
      c.beginPath()
      c.strokeStyle='rgba(233,255,255,'+(.17+Math.sin(i)*.12)+')'
      c.lineWidth=1+i%4
      c.arc(96,96,59+12*Math.sin(angle*5.31)+10*Math.sin(angle*16),angle,angle+.18)
      c.stroke()
    }
  })
  const ripple=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:disturbance,opacity:.55
  }))
  const mark=new T.Object3D()
  scene.add(drops,ripple)
  return (s:State,wet:number)=>{
    const swim=s.shore.swim
    const t=s.worldTick/60
    const target=swim?s.foot:s.van
    const speed=Math.abs(target.speed)
    const strength=swim?swim*(.25+.75*Math.min(1,speed/1.5)):wet>0?Math.min(1,Math.max(0,(speed-2)/9)):0
    drops.visible=strength>.03;ripple.visible=swim>.12
    if(ripple.visible){
      ripple.position.set(target.x,-1.23,target.z)
      ripple.rotation.y=t*.27
      ripple.scale.setScalar(1.63+.23*Math.cos(t*4.2))
      ripple.material.opacity=swim*.58
    }
    if(!drops.visible)return
    const wheel=chassisSpec(s)
    const trike=s.life.vehicle==='trike'
    const tires=swim?2:trike?3:4
    const budget=count/tires*strength
    let drawn=0
    for(let k=0;k<tires;k++){
      const side=k===2&&trike?0:k%2?1:-1
      const width=swim?.34:wheel.track
      const along=swim?.24:(k<2?-wheel.axle:wheel.axle)
      const contact=local(target,side*width,along)
      const water=swim?1:tireWater(contact.x,contact.z,wet,s.wet||s.life.climate.pool)
      const quantity=Math.floor(budget*water)
      for(let j=0;j<quantity;j++){
        const i=j*tires+k,life=(t*2.35+i*.618034)%1
        const u=(i*41%103)/103,v=(i*47%59)/59
        const q=local(target,side*width+(side||Math.sign(u-.5))*life*(.21+u*.44),along-life*(.8+v*speed*.19)*Math.sign(target.speed))
        const size=(.006+u*.017)*(1-life*.78)
        mark.scale.set(size,size*(1.12+v),size)
        mark.position.set(q.x,(swim?-1.226:ground(q.x,q.z)+.018)+life*(1-life)*(swim?1.31:.43+water*1.67)*v,q.z)
        mark.updateMatrix();drops.setMatrixAt(drawn++,mark.matrix)
      }
    }
    drops.count=drawn
    drops.instanceMatrix.needsUpdate=true
  }
}
