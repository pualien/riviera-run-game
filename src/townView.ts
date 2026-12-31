import {coneView} from './streetProps'
import * as T from 'three'
import {makeCar} from './motorpool'
import {buildRide} from './fleetView'
import {fleet} from './fleet'
import {shuttle} from './onegliaTransit'
import {imperia,person,type Visit} from './imperia'
import {distance} from './motion'
import type {Responder} from './neighbourhood'

function gull(){
  const root=new T.Group()
  const feathers=new T.MeshStandardMaterial({color:0xe9e9df,side:T.DoubleSide,roughness:.79})
  const body=new T.Mesh(new T.SphereGeometry(1,12,8),feathers)
  body.scale.set(.088,.09,.28)
  const head=new T.Mesh(new T.SphereGeometry(.072,12,8),feathers)
  head.position.set(0,.045,-.231)
  const bill=new T.Mesh(new T.ConeGeometry(.026,.12,7).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0xeab54f}))
  bill.position.set(0,.04,-.328);root.add(body,head,bill)
  const wings=[-1,1].map(s=>{
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute([0,0,-.12,0,0,.137,s*.33,.094,.1,s*.37,.116,-.1,s*.72,.04,.16],3))
    mesh.setIndex([0,1,2,2,3,0,2,4,3]);mesh.computeVertexNormals()
    const wing=new T.Mesh(mesh,feathers);root.add(wing)
    return wing
  })
  return {root,wings}
}
export function streetScene(scene:T.Scene){
  const pool=new T.Group()
  scene.add(pool)
  const cones=coneView();pool.add(cones.root)
  const cars=new Map<Responder['kind'],ReturnType<typeof makeCar>>()
  let parked:ReturnType<typeof buildRide>|undefined,previous:object|undefined
  let barrier:ReturnType<typeof makeCar>|undefined
  let bus:ReturnType<typeof shuttle>|undefined,heli:ReturnType<typeof buildRide>|undefined
  const flock=Array.from({length:5},()=>gull())
  for(const bird of flock)pool.add(bird.root)
  const plumes=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.MeshBasicMaterial({transparent:true,opacity:.57,depthWrite:false}),24)
  const stamp=new T.Object3D(),colour=new T.Color()
  plumes.frustumCulled=false;pool.add(plumes)
  function update(v:Visit,dusk:boolean,reduced:boolean){
    cones.update(v)
    const t=v.town,p=person(v),time=v.tick/60
    if(previous!==t?.parked){
      parked?.dispose();parked=undefined;previous=t?.parked
    }
    if(t?.parked){
      const q=t.parked
      if(distance(p,q)<90){
        const f=fleet.find(item=>item.id===q.id)??fleet[2]
        if(!parked){parked=buildRide({...f,color:q.paint??(q.id?f.color:0xad2921)});pool.add(parked.root)}
        parked.root.visible=true
        parked.root.position.set(q.x,imperia.roadHeight(q.x,q.z)+.04,q.z);parked.root.rotation.y=-q.heading
        parked.animate({...v,vehicle:q.id,driving:false,travel:0,steer:0,impact:undefined,hit:undefined},dusk)
      }else if(parked)parked.root.visible=false
    }
    if(barrier)barrier.root.visible=false
    if(t?.block){
      if(!barrier){barrier=makeCar('police');pool.add(barrier.root)}
      const q=t.block
      barrier.root.visible=true
      barrier.root.position.set(q.x,imperia.roadHeight(q.x,q.z)+.04,q.z);barrier.root.rotation.y=-q.heading
      barrier.update(0,0,true,0,dusk,reduced?0:v.tick)
    }
    for(const a of cars.values())a.root.visible=false
    for(const a of t?.responders??[]){
      if(distance(p,a)>120)continue
      let car=cars.get(a.kind)
      if(!car){
        car=makeCar(a.kind==='medic'?'ambulance':a.kind==='backup'?'police':'pickup',
          a.kind==='fire'?0xbd211b:a.kind==='backup'?0x234f86:0xf1eddd)
        cars.set(a.kind,car);pool.add(car.root)
      }
      car.root.visible=true;car.root.position.set(a.x,imperia.roadHeight(a.x,a.z)+.04,a.z)
      car.root.rotation.y=-a.heading
      car.update((a.arrived??v.tick)*.2,0,!!a.arrived,0,dusk,reduced?0:v.tick)
    }
    if(bus)bus.root.visible=false
    if(t?.transit){
      if(!bus){bus=shuttle();pool.add(bus.root)}
      bus.root.visible=true;bus.root.position.set(p.x,imperia.roadHeight(p.x,p.z)+.06,p.z)
      bus.root.rotation.y=-t.transit.heading
      bus.update({travel:time*12})
    }
    if(heli)heli.root.visible=false
    const chase=v.career?.patrol
    if(chase&&(chase.level??0)>=4&&chase.close>=0){
      if(!heli){heli=buildRide({...fleet.find(f=>f.id==='utility')!,color:0x28415b});pool.add(heli.root)}
      const angle=time*.34
      heli.root.visible=true
      heli.root.position.set(chase.car.x+26*Math.cos(angle),imperia.roadHeight(p.x,p.z)+32,chase.car.z+26*Math.sin(angle))
      heli.root.rotation.set(.04,angle,.17,'YXZ')
      heli.animate(v,dusk)
    }
    const east=p.x>1700,x=east?2620:830,z=east?1405:2648
    for(const [i,b] of flock.entries()){
      b.root.visible=Math.hypot(p.x-x,p.z-z)<145
      if(!b.root.visible)continue
      const a=time*.21+i*.53
      b.root.position.set(x+(28+3*i)*Math.cos(a),8+i*1.6+Math.sin(a*3),z+20*Math.sin(a))
      b.root.rotation.set(.04,Math.atan2((28+3*i)*Math.sin(a),-20*Math.cos(a)),.18,'YXZ')
      const flap=reduced?0:Math.sin(time*14+i)*.55*Math.max(0,Math.sin(time*1.1+i))
      b.wings[0].rotation.z=-flap;b.wings[1].rotation.z=flap
    }
    const blast=v.tick-(t?.blast??-300)
    const heat=t?.heat?.[v.vehicle??'lampo']??0
    const steam=t?.fire===undefined&&blast>=80&&heat>30
    plumes.visible=t?.fire!==undefined||blast<80||steam
    plumes.material.opacity=steam?heat*.0035:.57
    if(plumes.visible){
      const car=v.car
      for(let i=0;i<24;i++){
        const age=((reduced?0:time*.6)+i*.618)%1
        stamp.position.set(car.x+Math.sin(car.heading)*1.3+.32*Math.sin(i*17)+age*age*1.4,
          imperia.roadHeight(car.x,car.z)+.91+age*3.1,car.z-Math.cos(car.heading)*1.3+.3*Math.cos(i*13))
        stamp.scale.setScalar((.14+.34*age)*(blast<80&&!reduced?1+4*Math.sin(Math.PI*blast/80):1));stamp.updateMatrix()
        plumes.setMatrixAt(i,stamp.matrix);plumes.setColorAt(i,colour.setHex(steam?0xd4e1e4:age<.12?0xffba39:age<.28?0xe45221:0x46484a))
      }
      plumes.instanceMatrix.needsUpdate=plumes.instanceColor!.needsUpdate=true
    }
  }
  return {update,dispose(){
    parked?.dispose();heli?.dispose();pool.removeFromParent()
    pool.traverse(obj=>{
      if(obj instanceof T.InstancedMesh)obj.dispose()
      if(obj instanceof T.Mesh){
        obj.geometry.dispose()
        for(const m of Array.isArray(obj.material)?obj.material:[obj.material])m.dispose()
      }
    })
  }}
}
