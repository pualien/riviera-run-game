import * as T from 'three'
import {link} from './coastLink'
import {imperia,person,type Visit} from './imperia'
import {fleet} from './fleet'
import {buildRide} from './fleetView'
import type {loadPeople} from './models'
import {angle,distance} from './motion'

export function guestView(scene:T.Scene,models:Awaited<ReturnType<typeof loadPeople>>){
  const rig=new T.Group()
  rig.visible=false;scene.add(rig)
  let guest:ReturnType<typeof models.person>|undefined,ride:ReturnType<typeof buildRide>|undefined
  let previous='',metres=0
  return {update(v:Visit,dt:number,dusk:boolean){
    const q=link.guest
    if(!q||distance(q,person(v))>145){rig.visible=false;return}
    const weight=!rig.visible||distance(q,rig.position)>12?1:1-Math.exp(-dt*17)
    rig.visible=true
    const model=fleet.find(f=>f.id===q.ride)
    if(q.ride!==previous){
      ride?.dispose();ride=undefined;previous=q.ride
      if(q.ride){
        ride=buildRide(model??{...fleet[2],color:0xb63624})
        rig.add(ride.root)
      }
    }
    if(!guest){guest=models.person('courier');guest.jacket('#257e86');rig.add(guest.root)}
    rig.position.lerp(new T.Vector3(q.x,(model?.boat?0:imperia.height(q.x,q.z))+.045+q.altitude,q.z),weight)
    rig.rotation.y+=angle(-q.heading-rig.rotation.y)*weight
    guest.root.visible=!ride||!!model?.bike
    if(guest.root.visible){
      guest.root.position.y=model?.bike?.3:0
      guest.update(dt,Math.abs(q.speed),ride?'seated':q.gesture?'signal':'idle',.5)
    }
    metres+=q.speed*dt
    if(ride)ride.animate({...v,braking:q.braking,career:{cash:0,done:0,owned:[],speeding:0,damage:{[q.ride]:q.wear??0}},car:{...q},travel:metres,steer:0,driving:true,vehicle:q.ride,hit:undefined,impact:undefined},dusk)
  },dispose(){ride?.dispose();rig.removeFromParent()}}
}
