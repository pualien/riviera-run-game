import * as T from 'three'
import {actor,collectingLemons,blockedAt,passengers,routeGoal,sites} from './alba'
import {buildIsland} from './island'
import {makeCar,type CarKind} from './motorpool'
import {streetView} from './streetScene'
import {angle,clamp,distance,inside} from './motion'
import {atmosphere,paint,type surfaces} from './surfaces'
import type {loadModels} from './models'
import {fabrics} from './life'
import type {State} from './types'

type Look={x:number,y:number,center:boolean}
type Models=Awaited<ReturnType<typeof loadModels>>
type Tex=Awaited<ReturnType<typeof surfaces>>
type Moving={x:number,z:number,heading:number,speed:number}

export function albaView(camera:T.PerspectiveCamera,m:Models,tex:Tex,shade:T.Material){
  const scene=new T.Scene()
  const sky=atmosphere(scene,tex.clouds)
  buildIsland(scene,tex)
  const streets=streetView(scene)
  const shadow=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  function add(root:T.Group,car=false){
    const plane=new T.Mesh(shadow,shade)
    plane.position.y=.038;plane.scale.set(car?3.5:1.04,1,car?6.6:.85)
    root.add(plane)
    scene.add(root)
  }
  const carCache=new Map<string,ReturnType<typeof makeCar>>()
  const people=new Map<string,ReturnType<Models['person']>>()
  function place(obj:T.Group,p:Moving){
    obj.visible=true
    obj.position.set(p.x,0,p.z)
    obj.rotation.y=-p.heading
  }
  function car(id:string,p:Moving,kind:CarKind,travel:number,paint?:number,damage=0,lights=false,steer=0,braking=false){
    const key=id+':'+paint
    let model=carCache.get(key)
    if(!model){model=makeCar(kind,paint);carCache.set(key,model);add(model.root,true)}
    place(model.root,p)
    model.update(travel,steer,braking,damage,lights,frame)
    return model
  }
  function person(id:string,p:Moving,style:Parameters<Models['person']>[0],gesture:'signal'|'idle'|'seated'|'lift'='idle'){
    let model=people.get(id)
    if(!model){
      model=m.person(style)
      people.set(id,model)
      if(gesture==='seated')scene.add(model.root)
      else add(model.root)
    }
    place(model.root,p)
    model.update(delta,p.speed,gesture)
    return model
  }
  const mat=new T.MeshStandardMaterial({color:0x275378,roughness:.89})
  const matFloor=new T.Mesh(new T.BoxGeometry(3.66,.036,3.8),mat)
  matFloor.position.set(-7.98,.02,5);matFloor.receiveShadow=true
  scene.add(matFloor)
  const label=paint(512,112,g=>{
    g.fillStyle='#192e43';g.fillRect(0,0,512,112)
    g.lineWidth=7;g.strokeStyle='#ffcb62';g.strokeRect(4,4,504,104)
    g.font='900 57px sans-serif';g.textAlign='center';g.fillStyle='#fff4cd'
    g.fillText('ALBA BOXING',256,77,460)
  })
  const plate=new T.Mesh(new T.PlaneGeometry(3.1,.68),new T.MeshStandardMaterial({map:label,side:T.DoubleSide}))
  plate.position.set(-9.8,2.4,5);plate.rotation.y=Math.PI/2;scene.add(plate)
  const posts=new T.MeshStandardMaterial({color:0x364856})
  for(const z of [3.58,6.42]){
    const post=new T.Mesh(new T.CylinderGeometry(.047,.047,2.25,8),posts)
    post.position.set(-9.8,1.125,z);scene.add(post)
  }
  // The daily special hangs beside the café door, above the serving shelf.
  const specials=['ROSEMARY','LEMON'].map(flavor=>{
    const map=paint(512,256,g=>{
      g.fillStyle='oklch(28% .044 227)';g.fillRect(0,0,512,256)
      g.strokeStyle=g.fillStyle='oklch(85% .14 84)'
      g.lineWidth=6;g.strokeRect(9,9,494,238)
      g.textAlign='center';g.font='bold 38px system-ui'
      g.fillText('BAR SOLE   /   TODAY',256,65)
      g.fillStyle='oklch(97% .02 86)';g.font='900 60px system-ui'
      g.fillText('GRILLED FISH',256,146,458)
      g.fillText('+ '+flavor,256,216,455)
    })
    return new T.MeshBasicMaterial({map,toneMapped:false})
  })
  const menu=new T.Mesh(new T.PlaneGeometry(2.42,1.21),specials[0])
  menu.rotation.y=Math.PI/2;menu.position.set(-9.85,1.94,25.1)
  const bags=new T.Group()
  function fixture(parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,color:number){
    const part=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}))
    part.position.set(x,y,z)
    parent.add(part)
  }
  fixture(scene,.66,.93,2.38,-9.69,.49,25.1,0x186462)
  fixture(scene,.85,.09,2.56,-9.64,1,25.1,0xecc78d)
  for(const z of [24.42,24.8,25.18]){
    fixture(bags,.21,.32,.28,-9.57,1.2,z,0xce9056)
    fixture(bags,.24,.065,.31,-9.57,1.35,z,0xffdb9c)
  }
  scene.add(menu,bags)
  const gold=new T.MeshBasicMaterial({color:0xffc33f,toneMapped:false})
  const beacon=new T.Mesh(new T.TorusGeometry(.78,.045,7,48),gold)
  beacon.rotation.x=-Math.PI/2;scene.add(beacon)
  const pin=new T.Mesh(new T.OctahedronGeometry(.27),gold)
  scene.add(pin)
  let frame=0,delta=0,tilt=0,idle=0,yaw=0,lastDrive=-2
  const aim=new T.Vector3(),arm=new T.Vector3()
  function view(s:State,dt:number,look:Look,low:boolean,reduced:boolean,reset:boolean){
    const c=s.city!,p=actor(c),driving=c.driving>=0||!!c.shuttle
    delta=Math.min(dt,.1);frame=c.tick
    for(const v of carCache.values())v.root.visible=false
    for(const v of people.values())v.root.visible=false
    menu.visible=!!c.lunch
    menu.material=specials[c.lunch==='lemons'?1:0]
    bags.visible=!!c.counter
    if(collectingLemons(c)&&distance(p,sites.pier)<55)person('porter',at(5,92,Math.PI),'crew','signal')
    streets(c.street,frame)
    c.cars.forEach((v,i)=>car('p'+i,v,v.kind,v.travel,v.paint,v.damage,false,v.steer,v.braking))
    c.street.cars.forEach((v,i)=>{
      if(distance(p,v)<128)car('t'+i,v,v.kind,v.travel,[0x417271,0xecddb1,0x357189,0xa44c34,0xbc8c44][i%5],v.damage,false,0,v.speed<.5)
    })
    c.units.forEach((v,i)=>{
      const lights=v.active&&(i===3||c.wanted>i)
      car('u'+i,v,v.kind,v.travel,undefined,0,lights,0,v.speed<.1)
    })
    c.street.people.forEach((a,i)=>{
      if(distance(p,a)<64)person('r'+i,a,(['walker','Emi','vendor','Teo','Nico','Lina'] as const)[i%6],a.panic?'signal':'idle')
    })
    function at(x:number,z:number,heading:number){return {x,z,heading,speed:0}}
    for(const [i,station] of [sites.police,sites.bureau,sites.fort].entries()){
      if(distance(p,station)>54)continue
      const officer=person('o'+i,at(station.x*1.14,station.z+1,i===1?1.57:-1.57),i===1?'courier':'crew',c.wanted?'signal':'idle')
      officer.jacket(['#164170','#26364e','#536335'][i])
    }
    const ride=c.job&&passengers(c.job)
    if(distance(p,sites.market)<55)person('seller',at(-9.44,-34,1.57),'Lina','idle')
    if(ride&&!c.job!.stage){
      const site=c.job!.kind==='fare'?sites.pier:sites.clinic
      person('fare',at(site===sites.pier?6.6:site.x,site.z,Math.PI),'Emi','signal')
    }
    if(c.shuttle)car('bus',p,'sedan',frame*.2,0xf2bc34)
    if(driving){
      const peopleInside=(id:string,offset:number)=>{
        const rider=person(id,{...p,speed:0},id==='guest'?'Emi':'courier','seated')
        // The seated skeleton is 1.29 m tall. Keep the crown below each
        // roof, including in the low coupe and when the suspension settles.
        const kind=c.shuttle?'sedan':c.cars[c.driving].kind
        const height=kind==='coupe'?.13:kind==='sedan'?.21:.35
        rider.root.scale.setScalar(kind==='coupe'?.85:kind==='sedan'?.91:1)
        rider.root.position.set(p.x+offset*Math.cos(p.heading),height,p.z+offset*Math.sin(p.heading))
        if(id==='driver')rider.jacket(fabrics[s.life.outfit])
      }
      peopleInside('driver',c.shuttle?.37:-.37)
      if(ride&&c.job!.stage)peopleInside('guest',.37)
    }
    const boxer=person('boxer',at(-7.94,5,Math.PI/2),'Nico',c.fight?'lift':'idle')
    const courier=!driving&&person('player',p,'courier',c.fight?'lift':'idle')
    if(courier){
      courier.jacket(fabrics[s.life.outfit])
      if(c.fight){
        const jab=(v:typeof boxer,t:number)=>{
          const u=Math.sin(Math.PI*clamp(t/22,0,1))
          v.root.getObjectByName('ArmR')!.rotation.x=1.04+.54*u
          v.root.getObjectByName('ForearmR')!.rotation.x=1.13*(1-u)
        }
        jab(courier,c.tick-c.fight.last)
        jab(boxer,(c.tick-c.fight.start+11)%65)
      }
    }
    const target=routeGoal(c)
    pin.visible=beacon.visible=!!target&&!c.shuttle&&!c.fight
    if(target){
      const racing=c.job?.kind==='race'&&c.job.stage>0
      const onCar=!c.pin&&!c.job
      beacon.visible=beacon.visible&&!onCar
      beacon.scale.setScalar(racing?5:1.42)
      beacon.position.set(target.x,.067,target.z)
      pin.scale.setScalar(onCar?.54:1)
      pin.position.set(target.x,(onCar?2.05:3.1)+(reduced?0:.14*Math.sin(frame*.052)),target.z)
      pin.rotation.y=reduced?0:frame*.018
    }
    if(reset||look.center||lastDrive!==c.driving||c.shuttle||c.fight){
      yaw=c.fight?-.25:p.heading;tilt=idle=0
    }
    lastDrive=c.driving
    if(look.x||look.y){
      yaw+=look.x;tilt=clamp(tilt+look.y,-.59,.31);idle=1.25
    }else if(idle>0)idle-=dt
    else if(driving&&Math.abs(p.speed)>.1){
      yaw+=angle(p.heading-yaw)*(1-Math.exp(-dt*6.6));tilt*=Math.exp(-dt*3)
    }
    const vertical=camera.aspect<.86
    const back=driving?vertical?9.3:6.77:vertical?5.3:3.76
    aim.set(c.fight?-7.3:p.x,driving?1.39:1.33,p.z)
    if(!driving&&!c.fight){aim.x+=.34*Math.cos(yaw);aim.z+=.34*Math.sin(yaw)}
    arm.set(-Math.sin(yaw),((driving?1.69:.72)/back)-tilt,Math.cos(yaw))
    let len=back
    for(let d=.28;d<back;d+=.14){
      const x=aim.x+d*arm.x,z=aim.z+d*arm.z
      if(blockedAt(x,z,.16)||!driving&&aim.y+d*arm.y<1.73&&c.cars.some(a=>inside(a,{x,z},1.06,2.22))){
        len=d;break
      }
    }
    camera.position.copy(aim).addScaledVector(arm,len)
    camera.position.y=Math.max(.4,camera.position.y)
    if(courier) courier.root.visible=len>.78
    aim.y+=tilt*2-(vertical?.3:.12)
    if(driving){aim.x+=Math.sin(yaw)*3;aim.z-=Math.cos(yaw)*3}
    camera.lookAt(aim)
    camera.fov=vertical?67:56;camera.updateProjectionMatrix()
    sky(frame/60,s.dusk,camera.position,low,0)
    return yaw
  }
  return {scene,view}
}
