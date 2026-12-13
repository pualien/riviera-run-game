import * as T from 'three'
import {paint} from './surfaces'
import type {State} from './types'

export function parcels(scene:T.Scene){
  const cargo=new T.Group(),crate=new T.Group(),chairs=new T.Group()
  const projector=new T.Group(),cases=new T.Group(),top=new T.Group()
  cargo.add(crate,chairs,projector,cases);cases.add(top)
  const steel=new T.MeshStandardMaterial({color:0xb1b5b1,roughness:.36,metalness:.65})
  const shell=new T.MeshStandardMaterial({color:0x204752,roughness:.61})
  const trim=new T.MeshStandardMaterial({color:0x262525,roughness:.83})
  const canvas=new T.MeshStandardMaterial({color:0xca5b38,roughness:.85})
  const tape=new T.MeshStandardMaterial({color:0xf9cb6b})
  const block=(parent:T.Group,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m)
    mesh.position.set(x,y,z);parent.add(mesh)
  }
  for(const dir of [-1,1]){
    const z=dir*.055
    block(chairs,dir===1?shell:canvas,0,.135,z,.37,.22,.031)
    block(chairs,dir===1?shell:canvas,0,-.116,z,.36,.19,.032)
    for(const side of [-1,1]){
      block(chairs,steel,side*.195,.013,z,.024,.623,.026)
      block(chairs,steel,side*.157,-.119,z+.032,.021,.372,.021)
    }
    block(chairs,steel,0,.319,z,.412,.021,.026)
    block(chairs,steel,0,-.297,z,.411,.028,.028)
    block(chairs,tape,0,.069*dir,0,.426,.034,.211)
  }
  chairs.position.y=.137
  for(const [index,parent] of [projector,cases,top].entries()){
    const thick=index===0?.285:.137
    const y=index===0?0:index===1?-.076:.075
    block(parent,index===0?trim:shell,0,y,0,.5,thick,.31)
    for(const sign of [-1,1]){
      block(parent,steel,sign*.205,y,0,.029,thick+.009,.322)
      block(parent,steel,sign*.058,y+.018,-.177,.016,.028,.044)
      block(parent,tape,0,y,.156*sign,.129,.045,.006)
    }
    block(parent,trim,0,y+.018,-.2,.131,.026,.023)
    block(parent,steel,0,y+thick*.19,0,.506,.009,.314)
  }
  const tag=new T.Mesh(new T.BoxGeometry(.185,.24,.009),new T.MeshStandardMaterial({map:paint(256,320,c=>{
    c.fillStyle='#ffedbb';c.fillRect(0,0,256,320)
    c.fillStyle='#9c3d30';c.fillRect(20,22,216,178)
    c.fillStyle='#f8c556';c.beginPath();c.arc(128,148,52,0,Math.PI*2);c.fill()
    c.font='bold 34px Georgia';c.fillStyle='#173d48';c.textAlign='center';c.fillText('CINEMA',128,244);c.fillText('Lina',128,289)
  })}))
  const wood=new T.MeshStandardMaterial({color:0xb47235,roughness:.9})
  const rim=new T.MeshStandardMaterial({color:0xe9b657})
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const side=new T.Mesh(new T.BoxGeometry(.48,.079,.03),wood)
      side.position.set(0,i*.092-.09,sign*.166);crate.add(side)
      const end=new T.Mesh(new T.BoxGeometry(.033,.078,.304),wood)
      end.position.set(sign*.217,i*.092-.09,0);crate.add(end)
    }
    for(const z of [-.14,.14]){
      const corner=new T.Mesh(new T.BoxGeometry(.037,.309,.035),rim)
      corner.position.set(sign*.235,0,z);crate.add(corner)
    }
  }
  const cover=new T.Mesh(new T.BoxGeometry(.44,.235,.31),new T.MeshStandardMaterial({color:0x78764c}))
  crate.add(cover)
  scene.add(cargo)
  return (s:State,film:T.Object3D,courier:T.Object3D,shelf:T.Object3D)=>{
    if(!tag.parent){film.add(tag);tag.position.set(0,-.21,.081);tag.rotation.z=-.23}
    tag.visible=s.life.decision==='accepted'
    cargo.visible=!!s.life.job?.step
    if(!cargo.visible)return
    const job=s.life.job!
    crate.visible=job.kind==='return'
    chairs.visible=job.kind==='chairs'
    projector.visible=job.kind==='projector'
    cases.visible=job.kind==='circuit'
    top.visible=job.step===1
    const mount=s.seated?shelf:courier
    if(cargo.parent!==mount)mount.add(cargo)
    cargo.position.set(0,s.seated?.19:1.04,s.seated?0:-.42)
  }
}
