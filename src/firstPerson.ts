import * as T from 'three'
import {grip} from './driverHands'
import {flightDeck,instruments} from './flightDeck'
import type {Visit} from './imperia'
import type {Vehicle} from './fleet'
import {lampoWheel} from './lampo'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// The controls stay with the vehicle when the player looks around. Render
// only the near-detail pieces in this group and release them on a switch.
export function firstPerson(mount:T.Group,vehicle:T.Group,body:T.Group|undefined,f?:Vehicle){
  const root=new T.Group()
  root.name='Driver view'
  const car=!f||f.category==='Cars'
  const parent=car?body!.getObjectByName('Cockpit')!:f.air?mount:vehicle
  parent.add(root)
  const eye=v(0,0,0)
  let down=.095,fov=71
  const pan=f?.air?1.32:1.55
  let controls:(state:Visit)=>void=()=>{}
  const arms:((color:string)=>void)[]=[]
  if(f?.air){
    eye.set(0,f.category==='Helicopters'?1.04:1.28,f.id==='twin'?-8:f.id==='jet'?-3.3:-1.22)
    root.position.copy(eye)
    eye.set(0,0,0)
    vehicle.visible=false
    const deck=flightDeck(root,f)
    down=f.category==='Helicopters'?.217:.19
    fov=77
    controls=deck.update
    for(const s of [-1,1])arms.push(grip(root,deck.controls[s<0?0:1],s,v(0,0,0),v(s*.321,-.585,.034)))
  }else{
    const bike=!!f?.bike,boat=!!f?.boat,yacht=f?.id==='yacht'
    const target=parent.getObjectByName(bike?'Handlebars':boat?'Helm':'Steering wheel')!
    // Mirror the control transform rather than adding the hands to the
    // permanent mesh. No hands are visible in a parked or workshop vehicle.
    const axis=new T.Group()
    axis.matrixAutoUpdate=false
    root.add(axis)
    let display:(state:Visit)=>void=()=>{}
    if(bike){
      eye.set(0,f.pedal?1.648:1.532,.137)
      down=.302;fov=80
      const panel=new T.Group()
      panel.position.set(0,.086,-.039)
      axis.add(panel)
      const stem=new T.Mesh(new T.CylinderGeometry(.012,.017,.068,12),new T.MeshStandardMaterial({color:0x333337}))
      stem.position.set(0,.027,-.036);stem.rotation.x=-.77
      axis.add(stem)
      display=instruments(panel,f,v(0,0,0),f.pedal?.111:.19,-.649)
    }else if(boat){
      eye.set(-.41,yacht?2.894:1.543,yacht?-.146:.315)
      down=.214;fov=75
      display=instruments(root,f,yacht?v(.143,2.489,-.759):v(.248,1.133,-.311),.221,-.254)
    }else{
      const dims=body!.userData.cabinDimensions
      eye.set(-.371,(dims.waist===1.016?1.42:dims.waist===.913?1.26:1.168)-parent.position.y,.032)
    }
    for(const s of [-1,1]){
      const elbow=v(eye.x+s*(bike?.384:.312),eye.y-(bike?.622:.474),eye.z+.079)
      const hold=bike?v(s*.27,0,0):v(s*lampoWheel.radius,0,0)
      arms.push(grip(root,axis,s,hold,elbow,bike?s*Math.PI/2:0))
    }
    controls=state=>{
      target.updateMatrix()
      axis.matrix.copy(target.matrix)
      if(car){
        // The column is inclined relative to the cabin floor.
        target.parent!.updateMatrix()
        axis.matrix.premultiply(target.parent!.matrix)
      }
      axis.matrixWorldNeedsUpdate=true
      display(state)
    }
  }
  const direction=new T.Quaternion(),offset=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ')
  return {
    root,
    update(camera:T.PerspectiveCamera,state:Visit,color:string,horizontal:number,tilt:number,reduced:boolean){
      controls(state)
      root.updateWorldMatrix(true,true)
      for(const arm of arms)arm(color)
      camera.position.copy(eye).applyMatrix4(root.matrixWorld)
      root.getWorldQuaternion(direction)
      if(reduced){
        // Keep the seat position but remove bank and suspension movement.
        direction.setFromAxisAngle(T.Object3D.DEFAULT_UP,-state.car.heading)
      }
      angles.set(tilt-down,-T.MathUtils.clamp(horizontal,-pan,pan),0,'YXZ')
      camera.quaternion.copy(direction).multiply(offset.setFromEuler(angles))
      camera.fov=camera.aspect<.86?Math.min(109,fov+(f?.air?32:22)):fov
    },
    dispose(){
      if(f?.air)vehicle.visible=true
      root.removeFromParent()
      root.traverse(o=>{
        if(o instanceof T.InstancedMesh)o.dispose()
        if(o instanceof T.Mesh){
          o.geometry.dispose()
          o.material.dispose()
        }
      })
    }
  }
}
