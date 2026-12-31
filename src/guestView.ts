import {makeCar} from './motorpool'
import {combatView} from './combatView'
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
  let previous='',metres=0,combat:ReturnType<typeof combatView>|undefined
  let helicopter:ReturnType<typeof buildRide>|undefined
  const police:ReturnType<typeof makeCar>[]=[]
  const flash=new T.Mesh(new T.SphereGeometry(.12,6,4),new T.MeshBasicMaterial({color:0xffe6aa}))
  flash.visible=false;scene.add(flash)
  return {update(v:Visit,dt:number,dusk:boolean){
    const q=link.guest,pair=link.session,state=pair?.peer
    flash.visible=false
    for(const unit of police)if(unit)unit.root.visible=false
    if(helicopter)helicopter.root.visible=false
    if(q&&pair&&state){
      if(state.wanted>=4&&state.patrol&&distance(state.patrol,person(v))<220){
        if(!helicopter){
          helicopter=buildRide({...fleet.find(f=>f.id==='utility')!,color:0x28415b})
          scene.add(helicopter.root)
        }
        const angle=pair.tick/60*.34
        helicopter.root.visible=true
        helicopter.root.position.set(state.patrol.x+26*Math.cos(angle),imperia.roadHeight(q.x,q.z)+32,state.patrol.z+26*Math.sin(angle))
        helicopter.root.rotation.set(.04,angle,.17,'YXZ')
        helicopter.animate({...v,tick:pair.tick},dusk)
      }
      const units=[state.patrol,state.block,state.backup]
      for(const [i,a] of units.entries()){
        if(!a||distance(a,person(v))>145)continue
        if(!police[i]){police[i]=makeCar('police');scene.add(police[i].root)}
        const car=police[i],weight=distance(a,car.root.position)<8?1-Math.exp(-dt*20):1
        car.root.visible=true
        car.root.position.lerp(new T.Vector3(a.x,imperia.roadHeight(a.x,a.z)+.04,a.z),weight)
        car.root.rotation.y=-a.heading
        car.update(i===1?0:v.tick*.26,0,i===1,0,dusk,v.tick)
        if(!i&&v.tick-pair.returnFire<5){
          flash.visible=true;flash.position.copy(car.root.position);flash.position.y+=1.24
        }
      }
    }
    if(!q||!pair||!state||state.inside||distance(q,person(v))>145){rig.visible=false;return}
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
    if(!guest){guest=models.person('courier');guest.jacket('#257e86');rig.add(guest.root);combat=combatView(guest.root,scene,guest.root)}
    rig.position.lerp(new T.Vector3(q.x,(model?.boat?0:state.below?imperia.height(q.x,q.z):imperia.roadHeight(q.x,q.z))+.045+q.altitude,q.z),weight)
    rig.rotation.y+=angle(-q.heading-rig.rotation.y)*weight
    guest.root.visible=!ride||!!model?.bike
    if(guest.root.visible){
      guest.root.position.y=model?.bike?.3:0
      guest.update(dt,Math.abs(q.speed),ride?'seated':q.gesture?'signal':'idle',.5)
      const mirror:Visit={...v,foot:{...q,heading:0},car:q,vehicle:q.ride,driving:!!ride,career:undefined,
        jump:0,swimming:false,climb:undefined,town:v.town&&{...v.town,transit:undefined,fishing:undefined,detained:0,
          cover:state.guard?v.tick+5:0,dodge:state.dodge?v.tick+14:0},
        encounter:{weapon:state.weapon,rounds:[],reactions:{},shot:pair.shot,punch:pair.punch,reload:state.reload?1:0}}
      combat!.pose(mirror,false,0)
    }
    metres+=q.speed*dt
    if(ride)ride.animate({...v,braking:q.braking,career:{cash:0,done:0,owned:[],speeding:0,damage:{[q.ride]:q.wear??0}},car:{...q},travel:metres,steer:0,driving:true,vehicle:q.ride,hit:undefined,impact:undefined},dusk)
  },dispose(){helicopter?.dispose();combat?.dispose();ride?.dispose();rig.removeFromParent()}}
}
