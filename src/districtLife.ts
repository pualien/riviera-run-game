import {pavementRoutes} from './coastResidents'
import {nearbyCars,streetClock} from './cityTraffic'
import {pedestrian} from './encounters'
import {localTransit} from './onegliaTransit'
import {rainGear} from './quayLife'
import {locals,reach} from './residents'
import {districtWalker,districtWalks,terraces} from './neighbourhoods'
import {attention} from './calata'
import {pavementHeight} from './streetPaving'
import {depots,jobStop} from './imperiaCareer'
import * as T from 'three'
import {imperia,person,trafficLights,type Visit} from './imperia'
import {makeCar} from './motorpool'
import {nearDante,trafficPose} from './piazzaTraffic'
import {portWalk,gallery} from './landmarkStops'
import type {loadPeople} from './models'

type Models=Awaited<ReturnType<typeof loadPeople>>
type Path=readonly (readonly [number,number])[]
const routes:Path[]=[
  portWalk,gallery,[[376,2924],[392,2917],[407,2911]],[[2840,1366],[2896,1367],[2960,1369]],
  [[-584,3337.5],[-572,3331.3],[-554,3320.5],[-544,3316.5],[-517,3316.2]],
  [[791,2601.8],[807,2601.8],[819,2599.4],[828,2596.9],[852,2585.7]],
  [[392,2722],[400,2724],[402,2733],[399,2740]],
  [[1034,2433],[1028,2409],[1021,2380],[1014,2352]]
]


function footpath(points:Path){
  const lengths=points.map(([x,z],i)=>i?Math.hypot(x-points[i-1][0],z-points[i-1][1]):0)
  const span=lengths.reduce((a,b)=>a+b)
  return (time:number,i:number)=>{
    const pace=1.04+.08*(i%4)
    const phase=(time*pace+span*(.14+i*.39))%(2*span)
    const dir=phase<span?1:-1
    let d=dir===1?phase:2*span-phase,k=1
    while(k<points.length-1&&d>lengths[k])d-=lengths[k++]
    const [x,z]=points[k-1],dx=(points[k][0]-x)/lengths[k],dz=(points[k][1]-z)/lengths[k]
    return {x:x+dx*d-dz*.46*dir,z:z+dz*d+dx*.46*dir,heading:Math.atan2(dir*dx,-dir*dz),pace}
  }
}

export function districtLife(scene:T.Scene,models:Models,shade:T.Material){
  const cover=rainGear(),transit=localTransit(scene,models,shade)
  const walkers:ReturnType<Models['person']>[]=[]
  const drivers:{car:ReturnType<typeof makeCar>,driver:ReturnType<Models['person']>}[]=[]
  const walk=imperia.promenade
  const paths=routes.map(footpath)
  if(walk.points.length>1)paths.push(footpath(walk.points))
  const floor=(x:number,z:number)=>pavementHeight(imperia,x,z)+walk.lift(x,z)
  const shadow=new T.PlaneGeometry(3.2,5.4).rotateX(-Math.PI/2)
  const lamps:T.Group[]=[]
  const black=new T.MeshStandardMaterial({color:0x263336})
  const red=new T.MeshBasicMaterial({color:0xff3521}),green=new T.MeshBasicMaterial({color:0x33ff8a})
  const amber=new T.MeshBasicMaterial({color:0xffae19})
  const pole=new T.CylinderGeometry(.055,.075,2.7,8),head=new T.BoxGeometry(.37,.84,.29),bulb=new T.SphereGeometry(.125,8,6)
  function addLamp(){
    const g=new T.Group()
    const post=new T.Mesh(pole,black),box=new T.Mesh(head,black)
    post.position.y=1.35;box.position.y=2.7
    const a=new T.Mesh(bulb,red),b=new T.Mesh(bulb,green)
    a.position.set(0,2.9,.15);b.position.set(0,2.5,.15)
    const yellow=new T.Mesh(bulb,amber);yellow.position.set(0,2.7,.15)
    g.add(post,box,a,b,yellow);scene.add(g);lamps.push(g)
    g.visible=false
    return g
  }
  const firstLamp=addLamp()
  const agents=(['Lina','Emi','Teo'] as const).map(name=>{
    const actor=models.person(name);scene.add(actor.root);return actor
  })
  const patrol=makeCar('sedan',0x1d4373)
  const beacon=new T.Mesh(new T.BoxGeometry(1.05,.15,.25),new T.MeshBasicMaterial({color:0x3388ff}))
  beacon.position.y=1.53;patrol.root.add(beacon);scene.add(patrol.root)
  const streetActors=new Map<number,ReturnType<Models['person']>>()
  const contact=new T.PlaneGeometry(.92,.72).rotateX(-Math.PI/2)
  function resident(id:number){
    const actor=models.person(locals[id%locals.length])
    const feet=new T.Mesh(contact,shade)
    feet.position.y=.006
    actor.root.add(feet)
    scene.add(actor.root)
    return actor
  }
  function patron(id:number){
    const m=resident(id+3)
    const right=reach(m.root,1),left=reach(m.root,-1)
    const head=m.root.getObjectByName('Head')!
    return {m,pose(t:number){
      m.update(0,0,'seated')
      const phase=t*1.7+id*3.4
      head.rotation.set(-.12+.05*Math.sin(phase),.22*Math.sin(phase*.42),0)
      right(.12,.845,-.47)
      left(-.18,.85+.09*Math.max(0,Math.sin(phase)),-.41)
    }}
  }
  const pedestrians=pavementRoutes(),coastal:ReturnType<typeof resident>[]=[]
  const patrons=new Map<number,ReturnType<typeof patron>>()
  function update(v:Visit,dt:number,low:boolean,dusk:boolean,reduced=false,rain=0){
    const p=person(v)
    const chase=v.career?.patrol
    patrol.root.visible=!!chase&&chase.close>=0
    if(chase){
      const {x,z,heading}=chase.car
      patrol.root.position.set(x,imperia.roadHeight(x,z)+.04,z);patrol.root.rotation.y=-heading
      beacon.material.color.set(v.tick%48<24?0x2288ff:0xeeeefe)
      patrol.update(v.tick*.32,0,false,0,dusk,v.tick)
    }
    const job=v.career?.job
    agents.forEach((actor,i)=>{
      const q=depots[i]??(job?jobStop(job):undefined)
      actor.root.visible=!!q&&distanceTo(q)<58&&(i<2||!depots.some(d=>Math.hypot(d.x-q.x,d.z-q.z)<10))
      if(!q||!actor.root.visible)return
      let x=q.x,z=q.z
      if(i===2){
        const road=imperia.street(q)
        for(const sign of [1,-1]){
          const u=x+sign*3.1*Math.cos(road.heading),w=z+sign*3.1*Math.sin(road.heading)
          if(!imperia.blocked(u,w)){x=u;z=w;break}
        }
      }
      actor.root.position.set(x,imperia.roadHeight(x,z)+.03,z)
      actor.root.rotation.y=-Math.atan2(p.x-x,z-p.z)
      const distance=distanceTo(q)
      actor.detail(distance)
      actor.update(dt,0,distance<12?'signal':'idle',(v.tick%150)/150)
    })
    function distanceTo(a:{x:number,z:number}){return Math.hypot(a.x-p.x,a.z-p.z)}
    lamps.forEach(g=>g.visible=false)
    trafficLights(p,streetClock(v)).forEach((q,i)=>{
      if(!lamps[i])addLamp()
      const g=lamps[i];g.visible=true
      g.position.set(q.x,imperia.roadHeight(q.x,q.z),q.z);g.rotation.y=-q.heading
      g.children[2].visible=q.red;g.children[3].visible=!q.red&&!q.amber;g.children[4].visible=q.amber
    })
    for(const entry of drivers)if(entry)entry.car.root.visible=false
    function drive(i:number,travel:number,speed:number,{x,z,heading}:ReturnType<typeof trafficPose>,steer:number,braking=speed<.1){
      const distance=distanceTo({x,z})
      if(distance>(low?48:100))return
      if(!drivers[i]){
        const car=makeCar(i%2?'sedan':'coupe',[0x687d8b,0xf0e3ce,0x354c40,0x963b2b,0x293449,0xceb894,0x7d8074][i%7])
        const driver=models.person('crew')
        driver.root.position.set(-.37,.13,0);driver.root.scale.setScalar(.85)
        driver.update(0,0,'seated')
        car.body.add(driver.root)
        const contact=new T.Mesh(shadow,shade)
        contact.position.y=.045;car.root.add(contact)
        drivers[i]={car,driver};scene.add(car.root)
      }
      const {car,driver}=drivers[i]
      driver.detail(distance)
      car.root.visible=true
      car.root.position.set(x,imperia.roadHeight(x,z)+.035,z)
      const h=(a:number,b:number)=>imperia.roadHeight(x+a*Math.cos(heading)-b*Math.sin(heading),z+a*Math.sin(heading)+b*Math.cos(heading))
      car.root.rotation.set(Math.atan((h(0,-1.3)-h(0,1.3))/2.6),-heading,Math.atan((h(1,0)-h(-1,0))/2),'YXZ')
      car.update(travel,steer,braking,0,dusk,v.tick)
    }
    if(nearDante(p))v.traffic?.forEach(({travel,speed,braking},i)=>drive(i,travel,speed,trafficPose(travel),-.143,braking))
    transit.hide()
    for(const c of nearbyCars(v)??[]){
      if(!c.transit)drive(4+c.slot,c.travel,c.speed,c,c.steer??0,c.braking)
      else if(distanceTo(c)<(low?54:101)){
        const dx=Math.sin(c.heading)*1.31,dz=-Math.cos(c.heading)*1.31
        const rise=imperia.roadHeight(c.x+dx,c.z+dz)-imperia.roadHeight(c.x-dx,c.z-dz)
        transit.show(c,imperia.roadHeight(c.x,c.z)+.035,Math.atan(rise/2.62))
      }
    }
    for(const m of coastal)m.root.visible=false
    if(Math.max(Math.abs(p.x),Math.abs(p.z))>5050||p.x< -3440&&p.z>4350){
      const walkers=pedestrians(v,p)
      for(let i=0;i<Math.min(walkers.length,low?4:9);i++){
        const a=walkers[i],m=coastal[i]??=resident(i)
        m.root.visible=true
        m.root.position.set(a.x,pavementHeight(imperia,a.x,a.z)+.025,a.z)
        m.root.rotation.y=-a.heading
        m.detail(a.range)
        m.update(dt,a.speed,a.familiar?'signal':'idle')
        cover(m.root,i,v.tick/60,rain,reduced)
        pedestrian(v,a.id,m.root)
      }
    }
    for(const m of streetActors.values())m.root.visible=false
    for(const {m} of patrons.values())m.root.visible=false
    for(const [path,{legs,length}] of districtWalks.entries()){
      if(distanceTo(legs[0])>length+54)continue
      const count=path<3?2:path===3?4:path>=5?3:6
      for(let i=0;i<count;i++){
        const a=districtWalker(path,i,streetClock(v)/60),range=distanceTo(a)
        if(range>(low?25:48))continue
        const id=path*7+i
        let m=streetActors.get(id)
        if(!m){
          m=resident(path*3+i)
          streetActors.set(id,m)
        }
        const {turn,weight,sourceX,sourceZ}=attention(v,a,a.heading)
        const nx=Math.cos(a.heading),nz=Math.sin(a.heading)
        const side=(a.x-sourceX)*nx+(a.z-sourceZ)*nz>0?1:-1
        const step=side*weight*(path<3?.16:path===3?.39:path>=5?.39:1.04)
        const x=a.x+nx*step,z=a.z+nz*step
        if(step&&!imperia.blocked(x,z)){a.x=x;a.z=z}
        m.root.visible=true
        m.root.position.set(a.x,pavementHeight(imperia,a.x,a.z)+.035,a.z)
        m.root.rotation.y=-a.heading-.19*turn
        m.detail(range)
        m.update(dt,a.speed,'idle',0,(x,z)=>pavementHeight(imperia,x,z)+.019)
        pedestrian(v,'street'+id,m.root)
        // The bus draws attention while boarding. Walkers waiting by
        // the arcade turn to the display until the next gait cycle.
        const watchingBus=path===5&&nearbyCars(v)?.some(b=>b.transit==='bus'&&b.speed<.2&&Math.hypot(a.x-b.x,a.z-b.z)<9)
        const glance=watchingBus?.61:path<3&&a.speed<.1?.36:0
        if(path>=3)cover(m.root,id,v.tick/60,rain,reduced)
        m.root.getObjectByName('Head')!.rotation.y=-turn*(reduced?.35:1)+(reduced?0:glance*Math.cos(a.heading))
      }
    }
    for(const [i,table] of terraces.entries()){
      if(!table.occupied||distanceTo(table)>(low?15:27))continue
      for(const side of [-1,1]){
        const id=i*2+Number(side>0)
        let guest=patrons.get(id)
        if(!guest){guest=patron(id);patrons.set(id,guest)}
        const {x,z,yaw}=table,m=guest.m
        m.root.visible=true
        m.root.position.set(x+side*.72*Math.cos(yaw),pavementHeight(imperia,x,z)+.012,z-side*.72*Math.sin(yaw))
        m.root.rotation.y=yaw+side*Math.PI/2
        m.detail(distanceTo(table))
        guest.pose(reduced?0:v.tick/60)
      }
    }
    for(const walker of walkers)if(walker)walker.root.visible=false
    paths.forEach((path,pathIndex)=>{
      for(let i=0;i<(low?3:5);i++){
        const a=path(v.tick/60,i)
        const dist=Math.hypot(p.x-a.x,p.z-a.z)
        if(dist>(low?30:52))continue
        // Step to the side of walkers instead of vanishing at arm's length.
        const nx=Math.cos(a.heading),nz=Math.sin(a.heading)
        const side=(a.x-p.x)*nx+(a.z-p.z)*nz<0?-1:1
        const startled=v.driving&&Math.abs(v.car.speed)>4&&dist<9
        const avoid=side*Math.max(0,1-dist/(startled?9:2.5))*(startled?2.45:.81)
        if(avoid&&!imperia.blocked(a.x+nx*avoid,a.z+nz*avoid)){
          a.x+=nx*avoid;a.z+=nz*avoid
        }
        if(imperia.blocked(a.x,a.z)||Math.hypot(v.car.x-a.x,v.car.z-a.z)<2.35)continue
        const slot=pathIndex*5+i
        if(!walkers[slot]){
          const m=models.person(locals[(pathIndex*2+i)%locals.length]);walkers[slot]=m;scene.add(m.root)
        }
        const m=walkers[slot]
        m.root.visible=true
        m.root.position.set(a.x,floor(a.x,a.z)+.035,a.z)
        m.root.rotation.y=-a.heading
        if(startled)m.root.rotation.y=-Math.atan2(p.x-a.x,a.z-p.z)
        m.detail(dist)
        m.update(dt,startled?0:a.pace,startled?'signal':'idle',.48,(x,z)=>floor(x,z)+.025)
        pedestrian(v,'walk'+slot,m.root)
      }
    })
  }
  function clearCamera(camera:T.Vector3){
    for(const {root} of streetActors.values()){
      if(root.visible&&Math.abs(camera.y-root.position.y-1.42)<1.17&&
        Math.hypot(camera.x-root.position.x,camera.z-root.position.z)<1.08)root.visible=false
    }
  }
  return {update,firstLamp,clearCamera,dispose:transit.dispose}
}
