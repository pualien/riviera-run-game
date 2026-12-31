import * as T from 'three'
import {available,target} from './encounters'
import type {Visit} from './imperia'

export function combatView(root:T.Object3D,scene:T.Scene){
  const grip=root.getObjectByName('Grip')!
  const arm=root.getObjectByName('ArmR')!,elbow=root.getObjectByName('ForearmR')!
  const support=root.getObjectByName('ArmL')!,forearm=root.getObjectByName('ForearmL')!
  const gun=new T.Group()
  grip.add(gun)
  const steel=new T.MeshStandardMaterial({color:0x454947,metalness:.76,roughness:.36})
  const rubber=new T.MeshStandardMaterial({color:0x191b1d,roughness:.83})
  const box=new T.BoxGeometry()
  function part(w:number,h:number,l:number,y:number,z:number,mat=steel){
    const m=new T.Mesh(box,mat)
    m.scale.set(w,h,l);m.position.set(0,y,z);m.castShadow=true
    gun.add(m)
    return m
  }
  part(.036,.122,.048,-.018,0,rubber).rotation.x=-.19
  part(.041,.045,.206,.055,-.059)
  part(.012,.009,.014,.081,-.147,rubber)
  const barrel=part(.034,.034,.32,.055,-.315)
  const pump=part(.049,.046,.16,.018,-.255,rubber)
  const flashMat=new T.MeshBasicMaterial({color:0xffdd94,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  const flash=new T.Mesh(new T.OctahedronGeometry(),flashMat)
  gun.add(flash)
  // The brass leaves the moving hand in world coordinates and bounces once.
  const brass=new T.MeshStandardMaterial({color:0xb49353,metalness:.78,roughness:.27})
  const shell=new T.Mesh(new T.CylinderGeometry(.008,.009,.031,10),brass)
  const origin=new T.Vector3(),point=new T.Vector3()
  let ejection=-1,heading=0
  shell.visible=false
  scene.add(shell)
  const spark=new T.Mesh(flash.geometry, new T.MeshBasicMaterial({color:0xffe6aa,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  spark.visible=false;scene.add(spark)
  return {
    pose(v:Visit,reduced:boolean){
      const e=v.encounter
      const a=v.career?.patrol
      spark.visible=false
      if(a?.lastShot&&!reduced){
        const age=v.tick-a.lastShot
        if(age<5){
          spark.visible=true
          spark.position.set(a.car.x+Math.cos(a.car.heading),root.position.y+1.23,a.car.z+Math.sin(a.car.heading))
          spark.scale.setScalar(.18)
          spark.material.opacity=Math.exp(-age*.54)
        }
      }
      const punch=(v.tick-(e?.punch??-90))/30
      if(punch<1&&available(v)){
        const extension=Math.sin(Math.PI*punch)**2
        arm.rotation.set(.53+extension*.92,.17,.1)
        elbow.rotation.set(1.62-extension*1.52,0,0)
        support.rotation.set(.75,-.13,-.24)
        forearm.rotation.x=1.94
        root.rotation.y=-v.foot.heading+.29*extension
      }
      shell.visible=false
      gun.visible=!!e?.weapon&&available(v)
      if(!gun.visible||!e)return false
      const heavy=e.weapon===2,age=v.tick-(e.shot??-100)
      const kick=reduced?0:Math.exp(-age/5)*(heavy?.32:.17)
      root.rotation.y=-v.foot.heading
      arm.rotation.set(e.reload?.55:1.36+kick,.17,.03)
      elbow.rotation.set(e.reload?1.52:.21,-.05,0)
      if(heavy&&!e.reload){
        support.rotation.set(1.47,-.5,-.05)
        forearm.rotation.set(.21,-.28,0)
      }
      gun.rotation.x=-Math.PI/2
      barrel.visible=pump.visible=heavy
      flash.visible=age<5&&!reduced
      flash.position.set(0,.055,heavy?-.58:-.26)
      flash.scale.set(.067,.093,.17)
      flashMat.opacity=Math.exp(-age*.52)
      if(!reduced&&e.shot&&age<58){
        if(ejection!==e.shot){
          ejection=e.shot;heading=v.foot.heading
          gun.getWorldPosition(origin)
        }
        const t=age/60,r=t-.71
        const rise=r<0?1.57*t-4.9*t*t:-1.355+Math.max(0,1.08*r-4.9*r*r)
        const drift=1.3*Math.min(t,.71)+Math.max(r,0)*.62
        shell.visible=true
        shell.position.set(origin.x+drift*Math.cos(heading),origin.y+rise,origin.z+drift*Math.sin(heading))
        shell.rotation.set(t*19,t*7,t*13)
      }
      return true
    },
    sight(v:Visit,camera:T.Camera,yaw:number){
      const lock=document.getElementById('lock')!
      lock.hidden=!gun.visible
      if(lock.hidden)return
      const a=target(v,yaw),p=v.foot
      camera.updateMatrixWorld()
      point.set(a?.x??p.x+12*Math.sin(yaw),root.position.y+1.32,a?.z??p.z-12*Math.cos(yaw)).project(camera)
      lock.style.left=(50+50*point.x)+'%'
      lock.style.top=(50-50*point.y)+'%'
      lock.classList.toggle('locked',!!a)
    },
    dispose(){
      scene.remove(shell,spark)
      shell.geometry.dispose();brass.dispose();spark.material.dispose()
      gun.removeFromParent()
      box.dispose();flash.geometry.dispose();flashMat.dispose();steel.dispose();rubber.dispose()
    }
  }
}
