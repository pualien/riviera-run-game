import * as T from 'three'
import {available,inCar,target} from './encounters'
import {person,imperia,type Visit} from './imperia'

export function combatView(root:T.Object3D,scene:T.Scene,driver:T.Object3D){
  const sideGrip=driver.getObjectByName('Grip')!
  const grip=root.getObjectByName('Grip')!
  const arm=root.getObjectByName('ArmR')!,elbow=root.getObjectByName('ForearmR')!
  const support=root.getObjectByName('ArmL')!,forearm=root.getObjectByName('ForearmL')!
  const pole=new T.Group()
  const shaft=new T.Mesh(new T.CylinderGeometry(.006,.014,2.4,8),new T.MeshStandardMaterial({color:0x303d48,metalness:.6}))
  shaft.position.y=1.04;pole.add(shaft)
  const reel=new T.Mesh(new T.CylinderGeometry(.065,.065,.044,16).rotateZ(Math.PI/2),new T.MeshStandardMaterial({color:0xc2a36d}))
  reel.position.set(.03,.085,-.055);pole.add(reel)
  const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:0xc2d0c8,transparent:true,opacity:.6}))
  scene.add(line);grip.add(pole);line.frustumCulled=false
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
    pose(v:Visit,reduced:boolean,yaw:number){
      const e=v.encounter
      pole.visible=line.visible=v.town?.fishing!==undefined&&available(v)
      if(pole.visible){
        const bite=v.tick-v.town!.fishing!>=155
        arm.rotation.set(1.05,0,.03);elbow.rotation.x=.58
        pole.rotation.x=-2.7+(bite&&!reduced?.11*Math.sin(v.tick*.61):0)
        const tip=pole.localToWorld(new T.Vector3(0,2.24,0))
        const h=v.foot.heading,q=line.geometry.attributes.position
        q.setXYZ(0,tip.x,tip.y,tip.z)
        q.setXYZ(1,v.foot.x+6*Math.sin(h),.04,v.foot.z-6*Math.cos(h));q.needsUpdate=true
      }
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
      const dodging=(v.town?.dodge??0)-v.tick
      if(available(v)&&((v.town?.cover??0)>v.tick||dodging>0)){
        const slide=dodging>0?Math.sin(dodging/27*Math.PI):0
        root.position.y-=.21+.16*slide
        root.getObjectByName('Spine')!.rotation.set(-.37,0,.4*slide)
        for(const side of ['L','R']){
          root.getObjectByName('Thigh'+side)!.rotation.x+=.68+.21*slide
          root.getObjectByName('Shin'+side)!.rotation.x-=1.36+.42*slide
        }
        arm.rotation.x=support.rotation.x=1.04
        elbow.rotation.x=forearm.rotation.x=1.88
      }
      shell.visible=false
      const hand=v.driving?sideGrip:grip
      if(gun.parent!==hand)hand.add(gun)
      gun.visible=!!e?.weapon&&(available(v)||inCar(v))
      if(!gun.visible||!e)return false
      const heavy=e.weapon===2,age=v.tick-(e.shot??-100)
      const kick=reduced?0:Math.exp(-age/5)*(heavy?.32:.17)
      if(v.driving){
        const relative=Math.atan2(Math.sin(yaw-v.car.heading),Math.cos(yaw-v.car.heading))
        driver.getObjectByName('ArmR')!.rotation.set(1.34+kick,-relative,-.08)
        driver.getObjectByName('ForearmR')!.rotation.x=.23
      }else root.rotation.y=-v.foot.heading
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
      return !v.driving
    },
    sight(v:Visit,camera:T.Camera,yaw:number){
      const lock=document.getElementById('lock')!
      lock.hidden=!gun.visible
      if(lock.hidden)return
      const a=target(v,yaw),p=person(v)
      camera.updateMatrixWorld()
      point.set(a?.x??p.x+12*Math.sin(yaw),(v.driving?imperia.roadHeight(p.x,p.z):root.position.y)+1.32,a?.z??p.z-12*Math.cos(yaw)).project(camera)
      lock.style.left=(50+50*point.x)+'%'
      lock.style.top=(50-50*point.y)+'%'
      lock.classList.toggle('locked',!!a)
    },
    dispose(){
      scene.remove(shell,spark,line)
      pole.removeFromParent()
      for(const m of [shaft,reel,line]){m.geometry.dispose();m.material.dispose()}
      shell.geometry.dispose();brass.dispose();spark.material.dispose()
      gun.removeFromParent()
      box.dispose();flash.geometry.dispose();flashMat.dispose();steel.dispose();rubber.dispose()
    }
  }
}
