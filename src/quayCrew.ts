import {landingCycle} from './landing'
export {landingCycle} from './landing'
import * as T from 'three'
import {batch} from './bikes'
import {terraceBeat,sortingBench,serviceTables,tableService} from './calata'
import type {loadPeople} from './models'
import {reach} from './residents'

const {lerp,smoothstep:ease}=T.MathUtils
export function trayPose(seconds:number,reduced=false){
  const {x,y}=landingCycle(seconds,reduced)
  return {x,y}
}

// A fixed runway carries the travelling hoist. Only the trolley, cable and
// lifting frame move. The load remains horizontal as the boat rolls.
function hoist(station:T.Group,pickup:T.Object3D){
  const beam=batch(),cart=batch(),grab=batch(),steel=0x33575b,paint=0xc58a38
  const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
  const start=v(.225,3.54,-.418)
  const end=station.worldToLocal(pickup.getWorldPosition(new T.Vector3()))
  end.y=start.y
  beam.box(steel,.42,.12,.42,1.33,.06,-.6)
  beam.box(steel,.17,3.61,.17,1.33,1.805,-.6)
  beam.box(steel,1.46,.16,.17,.81,3.61,-.6)
  beam.rail(steel,.048,v(1.33,2.52,-.6),v(.41,3.56,-.6))
  beam.rail(steel,.065,start,end)
  const crown=v(1.33,4.23,-.6)
  beam.rail(steel,.071,crown,v(1.33,3.5,-.6))
  beam.rail(steel,.029,crown,end)
  beam.rail(steel,.024,crown,v(.32,3.58,-.6))
  beam.box(paint,.23,.36,.25,1.33,1.14,-.6)
  beam.add(station,.62)
  cart.box(paint,.32,.23,.29,0,-.045,0)
  cart.box(steel,.26,.09,.19,0,-.168,0)
  const trolley=cart.add(station,.45)
  const cable=new T.Mesh(new T.CylinderGeometry(.016,.016,1,6),new T.MeshStandardMaterial({color:0x313331}))
  station.add(cable)
  grab.box(paint,.45,.05,.058,0,.2,0)
  for(const s of [-1,1]){
    grab.box(steel,.029,.21,.045,.211*s,.106,0)
    grab.rail(steel,.013,v(.19*s,.21,0),v(0,.41,0))
  }
  const hook=grab.add(station,.58)
  const deck=new T.Vector3()
  return (cycle:ReturnType<typeof landingCycle>,load:T.Mesh)=>{
    station.worldToLocal(pickup.getWorldPosition(deck))
    const {across,lifted,x,y,release}=cycle
    trolley.position.lerpVectors(end,start,across)
    const height=lerp(lerp(deck.y,1.034,across),2.37,lifted)
    hook.position.set(lerp(deck.x,start.x,across),height+release*1.27,lerp(deck.z,start.z,across))
    load.position.set(hook.position.x+x-start.x,height+y-1.034,hook.position.z)
    const top=trolley.position.y-.19,bottom=hook.position.y+.41
    cable.position.set(hook.position.x,(top+bottom)/2,hook.position.z)
    cable.scale.y=top-bottom
  }
}

export function quayCrew(parent:T.Group,models:Pick<Awaited<ReturnType<typeof loadPeople>>,'person'>,shade:T.Material){
  const station=new T.Group(),worker=models.person('crew')
  station.position.set(sortingBench.x,1.216,sortingBench.z)
  station.rotation.y=Math.PI+.069
  parent.add(station)
  station.add(worker.root)
  const lift=hoist(station,parent.getObjectByName('Catch pickup')!)
  const buyer=models.person('olive'),point=reach(buyer.root,1)
  station.add(buyer.root)
  const glance=buyer.root.getObjectByName('Head')!,lean=buyer.root.getObjectByName('Spine')!
  const bench=batch(),tray=batch()
  const teal=0x235456,wood=0x946549,blue=0x24708a
  bench.box(wood,1.92,.062,.5,0,.898,-.492)
  for(const sign of [-1,1]){
    for(const z of [-.32,-.66])bench.box(teal,.061,.9,.061,.85*sign,.45,z)
    bench.box(teal,.065,.09,.46,.85*sign,.29,-.492)
    if(sign<0){
      bench.box(teal,.39,.151,.39,-.715,1.006,-.492)
      bench.box(0x152e35,.36,.01,.36,-.715,1.084,-.492)
      continue
    }
    for(let i=0;i<3;i++){
      const y=1.006+i*.156
      bench.box(i===2?blue:teal,.391,.142,.399,.715*sign,y,-.492)
      bench.box(0x429098,.405,.022,.408,.715*sign,y+.064,-.492)
      bench.box(0x172b32,.114,.032,.01,.715*sign,y+.021,-.288)
    }
  }
  bench.box(teal,1.72,.065,.045,0,.28,-.672)
  bench.add(station,.74)
  tray.box(blue,.396,.026,.29,0,-.091,0)
  for(const s of [-1,1]){
    tray.box(blue,.018,.137,.29,s*.19,-.026,0)
    tray.box(blue,.396,.135,.018,0,-.026,s*.139)
    tray.box(0x5ba9b0,.418,.026,.019,0,.044,s*.146)
    tray.box(0xabc8bf,.048,.034,.103,s*.21,0,0)
  }
  tray.box(0xd0e5df,.348,.066,.235,0,-.045,0)
  const lid=batch()
  lid.box(teal,.408,.029,.407,0,0,.2)
  lid.box(0x429098,.141,.032,.046,0,.02,.317)
  const cover=lid.add(station,.62)
  cover.position.set(-.715,1.138,-.696)
  const catchFish=batch()
  catchFish.oval(0xc8d7ce,.238,.052,.054,0,0,0)
  catchFish.oval(0x446a74,.195,.024,.044,0,.016,0)
  catchFish.box(0x607e87,.052,.04,.019,-.128,0,0)
  catchFish.oval(0x142429,.013,.012,.014,.08,.008,.019)
  const fish=catchFish.add(station,.31)
  fish.name='Fresh fish'
  const catchRow=[fish,fish.clone(),fish.clone()]
  station.add(...catchRow.slice(1))
  const load=tray.add(station,.49)
  load.name='Catch tray'
  const contact=new T.Mesh(new T.PlaneGeometry(2.56,1.52).rotateX(-Math.PI/2),shade)
  contact.position.set(0,.01,-.31)
  station.add(contact)
  const left=reach(worker.root,-1),right=reach(worker.root,1)
  const head=worker.root.getObjectByName('Head')!,spine=worker.root.getObjectByName('Spine')!
  return (dt:number,time:number,visible:boolean,reduced:boolean)=>{
    const cycle=landingCycle(time,reduced)
    const {x,y,t,grip,interest}=cycle
    lift(cycle,load)
    cover.rotation.x=-1.42*(ease(t,10,12)-ease(t,19,20))
    worker.root.visible=buyer.root.visible=visible
    let hx=x-.21,hy=y,hz=-.418
    for(const [i,item] of catchRow.entries()){
      const u=(t-13-i*2)/2,transfer=ease(u,.24,.8)
      const reachFish=ease(u,0,.24)-ease(u,.8,1)
      const z=(i-1)*.077
      item.position.copy(load.position)
      item.position.z+=z
      item.position.y+=.014
      item.position.x=lerp(item.position.x,-.67,transfer)
      item.position.z=lerp(item.position.z,-.46+z,transfer)
      item.position.y=lerp(item.position.y,1.087,transfer)+.172*Math.sin(transfer*Math.PI)
      item.visible=t<21||t>=31
      if(reachFish){
        hx=lerp(hx,item.position.x+.065*transfer,reachFish)
        hy=lerp(hy,item.position.y+.026,reachFish)
        hz=lerp(hz,item.position.z,reachFish)
      }
    }
    if(!visible)return
    worker.update(reduced?0:dt,0)
    head.rotation.set(lerp(.11,-.37,grip),lerp(.32,-hx*.69,grip),0)
    const bend=ease(-hx,.435,.605)
    spine.rotation.set(-.205*grip-.29*bend,-x*.62*grip,.24*bend)
    left(lerp(-.22,hx,grip),lerp(.88,hy,grip),lerp(-.17,hz,grip))
    right(lerp(.22,x+.21,grip),lerp(.88,y,grip),lerp(-.17,-.418,grip))
    const approach=ease(t,4,8)-ease(t,22,26)
    const u=t<15?(t-4)/4:(t-22)/4
    const speed=u>0&&u<1?3*u*(1-u):0
    buyer.root.position.set(-3.48+2*approach,0,-.39)
    buyer.root.rotation.y=-Math.PI/2+Math.PI*(ease(t,20,22)-ease(t,28,31))
    buyer.update(reduced?0:dt,speed)
    lean.rotation.x=-.14*interest
    const choose=ease(t,11,12)-ease(t,13,14)
    glance.rotation.set(-.27*grip,.17*interest,.05*grip)
    if(approach===1)point(.24,.87+.39*choose,-.17-.37*choose,1.08)
  }
}

export function waiter(parent:T.Group,models:Pick<Awaited<ReturnType<typeof loadPeople>>,'person'>,shade:T.Material,index:number){
  const table=serviceTables[index],station=new T.Group(),actor=models.person('crew')
  station.position.set(table.x,1.226,table.z+1.04)
  parent.add(station)
  actor.jacket(index%2?'#f4e4cb':'#eeeeea')
  const apron=batch(),cloth=index%2?0x263e38:0x49252b
  apron.append(new T.CylinderGeometry(.209,.24,.376,16,1,true,2.01,2.26).scale(1,1,.84),cloth,0,-.157,0)
  apron.append(new T.CylinderGeometry(.209,.209,.061,16).scale(1,1,.84),cloth,0,.043,0)
  apron.box(0xc3ac84,.125,.009,.012,.06,-.082,-.176)
  apron.add(actor.root.getObjectByName('Hips')!,.87,0)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.05,.82).rotateX(-Math.PI/2),shade)
  shadow.position.y=.006
  station.add(actor.root,shadow)
  const tray=batch()
  tray.box(0x66442d,.42,.028,.29,0,0,0)
  for(const side of [-1,1]){
    tray.append(new T.CylinderGeometry(.085,.074,.013,12),0xfff6df,side*.098,.021,0)
    tray.append(new T.CylinderGeometry(.051,.038,.073,12),0xeedebe,side*.098,.063,0)
    tray.append(new T.CircleGeometry(.042,12).rotateX(-Math.PI/2),0x362014,side*.098,.101,0)
  }
  const load=tray.add(station,.52)
  const left=reach(actor.root,-1),right=reach(actor.root,1)
  const head=actor.root.getObjectByName('Head')!,spine=actor.root.getObjectByName('Spine')!
  return (dt:number,time:number,range:number,reduced:boolean)=>{
    station.visible=range<28
    if(!station.visible)return
    const {serve,look,y,z}=tableService(reduced?0:time,index)
    const phase=reduced?5:(time+index*4.3)%13
    const retreat=T.MathUtils.clamp((Math.abs(phase-5)-2)/1.6,0,1)
    station.position.z=table.z+1.04+.72*retreat
    const speed=retreat>0&&retreat<1?.45:0
    actor.detail(range)
    actor.update(reduced?0:dt,speed)
    spine.rotation.x=-.14-.35*serve
    const beat=terraceBeat(Math.round(time*60),index)
    const attention=reduced?0:beat.weight*(1-serve)
    const nod=attention*Math.sin(time*(beat.reply?9:5))*.085
    head.rotation.set(-.19-.24*serve+nod,lerp(look*.74*(1-serve),.53,attention),-.055*attention)
    load.position.set(0,y,z)
    left(-.21,y,z)
    right(.21,y,z)
  }
}

// Fish in the open gaps between moored hulls. The rod turns about the
// angler's grip and the line stretches between its tip and a floating cork.
export function angler(parent:T.Group,models:Pick<Awaited<ReturnType<typeof loadPeople>>,'person'>,shade:T.Material,{x,z}:{x:number,z:number}){
  const stand=new T.Group(),actor=models.person(x===2633?'angler':'crew')
  stand.position.set(x,1.224,z)
  stand.rotation.y=Math.PI
  if(x!==2633)actor.jacket(x>2600?'#ab6033':'#35594c')
  parent.add(stand)
  const contact=new T.Mesh(new T.PlaneGeometry(1.35,1).rotateX(-Math.PI/2),shade)
  contact.position.y=.008
  stand.add(actor.root,contact)
  const rod=batch(),pole=new T.Vector3(0,0,-3.3)
  // Local -Z follows the blank. Keep the guides, handle and reel in
  // the same batch so they swing with the existing wrist constraint.
  rod.append(new T.CylinderGeometry(.003,.014,3.12,8).rotateX(-Math.PI/2),0x263336,0,0,-1.74)
  rod.rail(0xb28950,.019,new T.Vector3(0,0,.24),new T.Vector3(0,0,-.18))
  const steel=0x9ca9ad,graphite=0x253139
  for(const z of [-.18,.23])rod.append(new T.CylinderGeometry(.021,.021,.024,8).rotateX(Math.PI/2),graphite,0,0,z)
  for(const z of [-.52,-1.29,-1.97,-2.53,-2.96,-3.3]){
    const radius=.019+.004*z
    rod.append(new T.TorusGeometry(radius,.002,4,8),steel,0,-radius*1.52,z)
  }
  rod.rail(graphite,.009,new T.Vector3(),new T.Vector3(0,-.06,0))
  rod.append(new T.CylinderGeometry(.041,.041,.049,12).rotateZ(Math.PI/2),graphite,0,-.069,0)
  for(const x of [-.026,.026])rod.append(new T.CylinderGeometry(.044,.044,.005,12).rotateZ(Math.PI/2),steel,x,-.069,0)
  rod.rail(steel,.005,new T.Vector3(-.03,-.069,0),new T.Vector3(-.05,-.094,-.032))
  rod.rail(graphite,.011,new T.Vector3(-.05,-.094,-.032),new T.Vector3(-.079,-.094,-.032))
  pole.y=-.009
  const tackle=rod.add(stand)
  tackle.position.set(.1,1.04,-.42)
  const cork=new T.Mesh(new T.SphereGeometry(.055,8,6),new T.MeshStandardMaterial({color:0xe75d28}))
  const line=new T.Mesh(new T.CylinderGeometry(.0018,.0018,1,4),new T.MeshBasicMaterial({color:0xc2b79f}))
  stand.add(cork,line)
  const up=new T.Vector3(0,1,0),tip=new T.Vector3(),axis=new T.Vector3()
  const left=reach(actor.root,-1),right=reach(actor.root,1)
  return (time:number,range:number,reduced:boolean,visitorX:number)=>{
    stand.visible=range<62
    if(!stand.visible)return
    const t=reduced?0:time+x
    actor.detail(range)
    actor.update(0,0)
    // A passing visitor catches the angler's eye, then attention returns to the float.
    const glance=reduced?0:(1-ease(range,1.05,3.2))*Math.tanh(visitorX-x)*ease(Math.sin(t*1.65),-.6,.45)
    actor.root.getObjectByName('Spine')!.rotation.set(-.19+.07*Math.abs(glance),.14*glance,0)
    actor.root.getObjectByName('Head')!.rotation.set(-.28+.06*Math.sin(t)+.23*Math.abs(glance),.89*glance,0)
    tackle.rotation.x=.24+.055*Math.sin(t*1.1)
    right(.1,1.04,-.42)
    left(.033,.984+.018*Math.sin(t*3),-.425)
    tip.copy(pole).applyQuaternion(tackle.quaternion).add(tackle.position)
    cork.position.set(.2,-1.19+.04*Math.sin(t*1.8),-4.1)
    axis.subVectors(cork.position,tip)
    line.position.lerpVectors(tip,cork.position,.5)
    line.scale.y=axis.length()
    line.quaternion.setFromUnitVectors(up,axis.normalize())
  }
}
