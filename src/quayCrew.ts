import * as T from 'three'
import {batch} from './bikes'
import {sortingBench,serviceTables,tableService} from './calata'
import type {loadPeople} from './models'
import {reach} from './residents'

// The tray rests on one end of the bench before sliding to the other.
// Position and hand contact use one clock even after leaving the harbour.
export function trayPose(seconds:number,reduced=false){
  const u=reduced?0:(seconds%12)/6
  const t=T.MathUtils.smoothstep(u%1,.21,.78)
  return {x:(u<1?1:-1)*(.5-t)*.45,y:1.034+.147*Math.sin(t*Math.PI)}
}

export function quayCrew(parent:T.Group,models:Awaited<ReturnType<typeof loadPeople>>,shade:T.Material){
  const station=new T.Group(),worker=models.person('crew')
  station.position.set(sortingBench.x,1.216,sortingBench.z)
  station.rotation.y=Math.PI+.069
  parent.add(station)
  station.add(worker.root)
  const bench=batch(),tray=batch()
  const teal=0x235456,wood=0x946549,blue=0x24708a
  bench.box(wood,1.92,.062,.5,0,.898,-.492)
  for(const sign of [-1,1]){
    for(const z of [-.32,-.66])bench.box(teal,.061,.9,.061,.85*sign,.45,z)
    bench.box(teal,.065,.09,.46,.85*sign,.29,-.492)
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
  for(let i=-1;i<=1;i++)tray.oval(0xb9c7bc,.147,.045,.04,0,.019,i*.078)
  const load=tray.add(station,.49)
  const contact=new T.Mesh(new T.PlaneGeometry(2.56,1.52).rotateX(-Math.PI/2),shade)
  contact.position.set(0,.01,-.31)
  station.add(contact)
  const left=reach(worker.root,-1),right=reach(worker.root,1)
  const head=worker.root.getObjectByName('Head')!,spine=worker.root.getObjectByName('Spine')!
  return (dt:number,time:number,visible:boolean,reduced:boolean)=>{
    worker.root.visible=visible
    if(!visible){load.position.set(.225,1.034,-.418);return}
    const {x,y}=trayPose(time,reduced)
    worker.update(reduced?0:dt,0)
    head.rotation.set(-.37,-x*.86,0)
    spine.rotation.set(-.205,-x*.62,0)
    load.position.set(x,y,-.418)
    left(x-.21,y,-.418)
    right(x+.21,y,-.418)
  }
}

export function waiter(parent:T.Group,models:Awaited<ReturnType<typeof loadPeople>>,shade:T.Material,index:number){
  const table=serviceTables[index],station=new T.Group(),actor=models.person('crew')
  station.position.set(table.x,1.226,table.z+1.04)
  parent.add(station)
  actor.jacket(index%2?'#f4e4cb':'#eeeeea')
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
    actor.detail(range)
    actor.update(reduced?0:dt,0)
    spine.rotation.x=-.14-.35*serve
    head.rotation.set(-.19-.24*serve,look*.74*(1-serve),0)
    load.position.set(0,y,z)
    left(-.21,y,z)
    right(.21,y,z)
  }
}
