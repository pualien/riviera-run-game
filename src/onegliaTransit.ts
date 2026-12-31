import * as T from 'three'
import {batch} from './bikes'
import {paint} from './surfaces'
import {runningGear} from './motorpool'
import {fleet} from './fleet'
import {buildRide} from './fleetView'
import type {loadPeople} from './models'
import type {Driver} from './cityTraffic'

type People=Awaited<ReturnType<typeof loadPeople>>
export function shuttle(){
  const root=new T.Group(),p=batch(),tyres=runningGear(true,false,'steel')
  const ink=0x143745,cream=0xefe9cc,glass=0x263e48
  p.box(cream,2.01,2.04,5.28,0,1.39,0,.19)
  p.box(ink,2.05,.48,5.29,0,.66,0,.104)
  p.box(0xd29941,2.04,.083,5.28,0,.96,0,.04)
  p.box(cream,1.43,.17,1.75,0,2.45,.12,.068)
  for(const s of [-1,1]){
    p.box(glass,1.83,.92,.07,0,1.66,s*2.628,.03)
    p.box(ink,1.92,.17,.1,0,.47,s*2.632)
    for(const side of [-.78,.78])p.box(s<0?0xffefbd:0xb11c13,.24,.14,.054,side,.76,s*2.656)
    for(let i=0;i<5;i++){
      p.box(glass,.042,.85,.904,s*1.005,1.693,i*.968-1.94,.014)
      p.box(0x64818b,.047,.03,.89,s*1.006,1.913,i*.968-1.94)
    }
    p.box(ink,.104,.33,.18,s*1.146,1.715,-2.16,.037)
    p.box(ink,.22,.047,.065,s*1.056,1.855,-2.16)
    for(const z of [-1.31,1.31])p.append(new T.CylinderGeometry(.391,.391,.046,24).rotateZ(Math.PI/2),0x13181d,s*1.007,.39,z)
  }
  p.box(ink,.056,1.81,.94,-1.013,1.232,-.96)
  for(const z of [-.74,-1.18])p.box(0x456470,.049,1.39,.38,-1.04,1.336,z)
  p.add(root,.34,.19)
  tyres.mesh.scale.x=1.21;root.add(tyres.mesh)
  const display=paint(512,80,g=>{
    g.fillStyle='#11191b';g.fillRect(0,0,512,80)
    g.font='bold 54px monospace';g.fillStyle='#ffcb6e';g.fillText('1  DE AMICIS',38,59)
  })
  const label=new T.Mesh(new T.PlaneGeometry(1.63,.244),new T.MeshBasicMaterial({map:display}))
  label.position.set(0,2.19,-2.651);label.rotation.y=Math.PI;root.add(label)
  label.material.addEventListener('dispose',()=>display.dispose())
  return {root,update(c:Pick<Driver,'travel'|'steer'>){tyres.roll(c.travel,c.steer??0)}}
}
function scooter(models:People){
  const bike=buildRide(fleet.find(f=>f.id==='scooter')!)
  const rider=models.person('crew')
  rider.update(0,0,'seated')
  rider.root.scale.setScalar(.9)
  rider.root.position.set(0,.31,.16)
  const joint=(name:string)=>rider.root.getObjectByName(name)!
  joint('Spine').rotation.x=-.22
  for(const s of [-1,1]){
    const side=s>0?'R':'L'
    joint('Thigh'+side).rotation.set(1.09,0,s*.19)
    joint('Shin'+side).rotation.x=-1.24
    joint('Arm'+side).rotation.set(.97,0,.1*s)
    joint('Forearm'+side).rotation.x=.64
  }
  bike.root.add(rider.root)
  return {root:bike.root,update(c:Driver){
    bike.animate({steer:c.steer??0,travel:c.travel,vehicle:'scooter'} as Parameters<typeof bike.animate>[0],false)
    bike.root.rotation.z=-(c.steer??0)*Math.min(.67,c.speed*.1)
  }}
}
export function localTransit(scene:T.Scene,models:People,shade:T.Material){
  const vehicles=new Map<string,ReturnType<typeof shuttle>>()
  const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  function show(c:Driver,y:number,pitch:number){
    const type=c.transit!
    let entry=vehicles.get(type)
    if(!entry){
      entry=type==='bus'?shuttle():scooter(models)
      const shadow=new T.Mesh(geo,shade)
      shadow.position.y=.036;shadow.scale.set(type==='bus'?3.4:1.45,1,type==='bus'?6.6:2.55)
      entry.root.add(shadow);scene.add(entry.root);vehicles.set(type,entry)
    }
    const root=entry.root
    root.visible=true;root.position.set(c.x,y,c.z)
    root.rotation.set(pitch,-c.heading,0,'YXZ')
    entry.update(c)
  }
  return {show,hide(){for(const v of vehicles.values())v.root.visible=false},dispose(){
    for(const v of vehicles.values()){
      v.root.removeFromParent()
      v.root.traverse(m=>{
        if(m instanceof T.InstancedMesh)m.dispose()
        if(m instanceof T.Mesh&&m.material!==shade&&!(m instanceof T.SkinnedMesh)){m.geometry.dispose();m.material.dispose()}
      })
    }
    geo.dispose()
  }}
}
