import {sessions} from './cooperation'
import {nearbyCars,sharedStreet} from './cityTraffic'
import {report,town} from './neighbourhood'
import {parking,local} from './calata'
import {selected} from './fleet'
import {imperia,person,type Visit,type XY} from './imperia'
import {career} from './imperiaCareer'
import {distance} from './motion'
import {trafficPose,carGap} from './piazzaTraffic'
import type {Object3D} from 'three'

let solver:typeof import('./falls')|undefined
export async function prepareFalls(){
  const m=await import('./falls')
  await m.prepareFalls()
  solver=m
}
export function disposeFalls(){solver?.clearFalls()}
export type Command='weapon'|'fire'|'take'|'guard'|'dodge'|'reload'|'unarmed'|'pistol'|'scatter'
export type Encounter={
  stolen?:boolean,vacant?:number[],paint?:number,weapon:number,rounds:number[],reload?:number,shot?:number,hit?:boolean,
  punch?:number,hello?:string,greeted?:number,
  robbed?:Record<string,number>,
  reactions:Record<string,XY&{tick:number,heading:number,down:boolean}>
}
export const weapons=['Holstered','Pistol','Scattergun']
const capacity=[0,12,4]
export function available(v:Visit){
  return !v.town?.transit&&(v.town?.detained??0)<=v.tick&&!v.driving&&!v.jump&&!v.climb&&!v.swimming&&!v.career?.room&&!v.career?.album?.trial
}

export function inCar(v:Visit){
  const f=selected(v)
  return v.driving&&(!f||f.category==='Cars')&&!v.career?.album?.trial&&(v.town?.detained??0)<=v.tick
}
// Use the final pose after pavement avoidance. Never serialize scene objects.
type Target=XY&{id:string}
const crowd=new WeakMap<Visit,Target[]>()
export function beginCrowd(v:Visit){solver?.clearFalls(v.tick);crowd.set(v,[])}
export function pedestrian(v:Visit,id:string,root:Object3D){
  const r=v.encounter?.reactions[id]
  if(r){
    const t=(v.tick-r.tick)/60
    const weight=Math.min(1,Math.max(0,(4-t)*1.5))
    root.position.x+=(r.x-root.position.x)*weight
    root.position.z+=(r.z-root.position.z)*weight
    root.rotation.y=-r.heading
    if(r.down&&solver?.fall(root,r.tick,v.tick-r.tick,r.heading))return
    if(r.down){
      const fall=Math.min(1,t*2.4)*weight
      root.position.y-=fall*.61
      root.getObjectByName('Spine')!.rotation.x=-.96*fall
      for(const side of ['L','R']){
        root.getObjectByName('Thigh'+side)!.rotation.x=1.36*fall
        root.getObjectByName('Shin'+side)!.rotation.x=-2.2*fall
      }
    }
    for(const side of ['L','R']){
      const sign=side==='L'?-1:1
      root.getObjectByName('Arm'+side)!.rotation.set(r.down?1.1:.25,0,sign*(r.down?.28:1.55)*weight)
      root.getObjectByName('Forearm'+side)!.rotation.set(r.down?.46:1.55,r.down?0:sign*1.42,0)
    }
    return
  }
  const {x,z}=root.position
  const e=v.encounter
  if(e?.hello===id&&v.tick-(e.greeted??0)<95){
    root.rotation.y=-Math.atan2(v.foot.x-x,z-v.foot.z)
    root.getObjectByName('ArmR')!.rotation.set(2.26,.04,.45+.25*Math.sin(v.tick*.32))
  }
  const witness=v.town?.reported
  if(witness&&v.tick-witness<150&&distance(root.position,person(v))<14){
    root.getObjectByName('ArmL')!.rotation.set(.68,0,-.18)
    root.getObjectByName('ForearmL')!.rotation.x=2.41
  }
  const since=v.tick-(v.encounter?.shot??-1000)
  if(since<95&&distance(root.position,person(v))<16){
    const duck=Math.min(1,since/10,(95-since)/45)
    root.getObjectByName('Spine')!.rotation.x=-.58*duck
    for(const side of ['L','R']){
      root.getObjectByName('Arm'+side)!.rotation.x=1.14*duck
      root.getObjectByName('Forearm'+side)!.rotation.x=1.97*duck
    }
  }
  if((available(v)||inCar(v)&&v.encounter?.weapon)&&distance(root.position,person(v))<36)crowd.get(v)?.push({id,x,z})
}

function clear(p:XY,q:XY,vacant?:number[]){
  const steps=Math.ceil(distance(p,q)*4)
  for(let i=1;i<steps;i++)if(imperia.blocked(p.x+(q.x-p.x)*i/steps,p.z+(q.z-p.z)*i/steps,vacant))return false
  return true
}
export function target(v:Visit,yaw:number,rob=false){
  const p=person(v)
  let best:Target|undefined,score=Infinity
  const peer=sessions.get(v)?.location
  const candidates=crowd.get(v)??[]
  for(const a of peer&&!rob?[...candidates,{...peer,id:'peer'}]:candidates){
    if(v.encounter?.reactions[a.id]||rob&&(v.encounter?.robbed?.[a.id]??0)>v.tick)continue
    const dx=a.x-p.x,dz=a.z-p.z,d=Math.hypot(dx,dz)
    const forward=dx*Math.sin(yaw)-dz*Math.cos(yaw)
    const lateral=Math.abs(dx*Math.cos(yaw)+dz*Math.sin(yaw))
    if(d>(rob?2.8:v.encounter?.weapon===2?14:35)||forward<0||!rob&&lateral>.55+forward*.095)continue
    const rank=rob?d:lateral+d*.035
    if(rank>=score||!clear(p,a,v.encounter?.vacant))continue
    const covered=(car:XY&{heading:number})=>{
      const t=Math.min(1,Math.max(0,((car.x-p.x)*dx+(car.z-p.z)*dz)/(d*d||1)))
      return carGap({x:p.x+t*dx,z:p.z+t*dz},car)<.05
    }
    if(!v.driving&&covered(v.car)||nearbyCars(v)?.some(covered)||v.quayTraffic?.some(covered)||v.traffic?.some(b=>covered(trafficPose(b.travel))))continue
    best=a;score=rank
  }
  return best
}
function vehicle(v:Visit){
  type Candidate={a:XY&{heading:number,speed:number},bike:boolean,coupe?:boolean,paint?:number,bay?:number,remove:()=>void}
  const cars:Candidate[]=[]
  const vacant=v.encounter?.vacant??[]
  if(local(v.foot))for(const a of parking){
    if(!vacant.includes(a.x))cars.push({a:{...a,speed:0},bike:a.kind==='scooter',coupe:a.kind==='coupe',
      paint:a.color,bay:a.x,remove:()=>{v.encounter!.vacant=[...vacant,a.x]}})
  }
  for(const a of nearbyCars(v)??[])if(a.transit!=='bus')cars.push({a,bike:a.transit==='scooter',coupe:a.slot%2===0,
    remove:()=>{sharedStreet.get(v)?.take?.(a);nearbyCars(v)!.splice(nearbyCars(v)!.indexOf(a),1)}})
  for(const a of v.quayTraffic??[])cars.push({a,bike:a.bike,coupe:!!a.slot,
    remove:()=>v.quayTraffic!.splice(v.quayTraffic!.indexOf(a),1)})
  for(const b of v.traffic??[])cars.push({a:{...trafficPose(b.travel),speed:b.speed},bike:false,
    remove:()=>v.traffic!.splice(v.traffic!.indexOf(b),1)})
  return cars.filter(({a,bike,bay})=>Math.abs(a.speed)<2.5&&distance(a,v.foot)<(bike?2.35:3.45)
    &&clear(v.foot,a,bay?[...vacant,bay]:vacant))
    .sort((a,b)=>distance(a.a,v.foot)-distance(b.a,v.foot))[0]
}
export function greeting(v:Visit){
  if(v.encounter?.weapon||v.career?.patrol||!available(v))return
  return crowd.get(v)?.find(a=>distance(v.foot,a)<2.7&&!v.encounter?.reactions[a.id])
}
export function greet(v:Visit){
  const a=greeting(v)
  if(!a)return ''
  const t=town(v),e:Encounter=v.encounter??={weapon:0,rounds:[...capacity],reactions:{}}
  const known=t.friends[a.id]!==undefined
  if(!known)t.respect++
  t.friends[a.id]=v.tick
  e.hello=a.id;e.greeted=v.tick
  v.foot.heading=Math.atan2(a.x-v.foot.x,v.foot.z-a.z)
  return known?'Ciao! Good to see you again.':'Buongiorno! · New contact'
}
export function offerCrime(v:Visit,yaw:number){
  if(v.encounter?.weapon&&target(v,yaw,true))return 'Rob'
  if(v.town?.parked&&distance(v.foot,v.town.parked)<3)return 'Reclaim ride'
  const car=vehicle(v)
  return car?car.bike?'Steal scooter':'Steal car':''
}
export function alarm(v:Visit,yaw:number,severity:number){
  const c=career(v),life=town(v)
  const witnesses=crowd.get(v)?.filter(q=>distance(q,person(v))<14&&!v.encounter?.reactions[q.id])
  if(witnesses?.length){
    life.reported=v.tick
    for(const a of witnesses)delete life.friends[a.id]
  }
  life.respect=Math.max(0,life.respect-severity)
  if(c.patrol){
    c.patrol.level=Math.min(5,(c.patrol.level??1)+severity)
    c.patrol.away=0
    return
  }
  const p=v.driving?v.car:v.foot
  for(const angle of [1.57,-1.57,0,3.14,.78,-.78]){
    const h=yaw+angle
    const road=imperia.street({x:p.x+18*Math.sin(h),z:p.z-18*Math.cos(h)})
    if(!Number.isFinite(road.d)||distance(p,road)<10||!imperia.clearRoad(road.x,road.z,road.heading))continue
    const {x,z}=road
    c.patrol={level:severity,trail:[],car:{x,z,heading:Math.atan2(p.x-x,z-p.z)},away:0,close:-180}
    return
  }
  const {x,z,heading}=imperia.street({x:p.x+22,z:p.z},true)
  c.patrol={level:severity,trail:[],car:{x,z,heading},away:0,close:-180}
}

export function encounter(v:Visit,yaw:number,command?:Command){
  if(!v.encounter&&!command)return ''
  const e:Encounter=v.encounter??={weapon:0,rounds:[...capacity],reactions:{}}
  for(const [id,r] of Object.entries(e.reactions))if(v.tick-r.tick>=240)delete e.reactions[id]
  if(e.reload&&v.tick>=e.reload){e.rounds[e.weapon]=capacity[e.weapon];delete e.reload}
  if(inCar(v)){
    if(command==='weapon')command=e.weapon?'unarmed':'pistol'
    if(command==='take'||command==='guard'||command==='dodge'||command==='scatter'||(!e.weapon&&command==='fire'))return ''
    if(e.weapon===2){e.weapon=0;delete e.reload}
  }else if(!available(v)){e.weapon=0;delete e.reload;return ''}
  if(command&&v.town?.fishing!==undefined)delete v.town.fishing
  if(command==='guard'){
    const life=town(v)
    life.cover=(life.cover??0)>v.tick?0:v.tick+480
    return life.cover?'Guard · Stay behind cover':'Standing'
  }
  if(command==='dodge'){
    const life=town(v)
    if((life.dodge??0)>v.tick||!v.condition||v.condition.energy<15)return 'Catch your breath'
    life.dodge=v.tick+27;v.condition.energy-=15
    return 'Dodge'
  }
  if(command==='reload'){
    if(e.weapon&&e.rounds[e.weapon]<capacity[e.weapon]&&!e.reload)e.reload=v.tick+96
    return ''
  }
  if(command==='weapon'||command==='pistol'||command==='scatter'||command==='unarmed'){
    if(e.reload)return 'Reloading'
    e.weapon=command==='weapon'?(e.weapon+1)%3:command==='pistol'?1:command==='scatter'?2:0
    if(!e.rounds[e.weapon]&&e.weapon)e.reload=v.tick+96
    return weapons[e.weapon]
  }
  if(e.weapon&&!v.driving)v.foot.heading=yaw
  if(!command)return ''
  const c=career(v)
  const rob=command==='take'
  const a=e.weapon?target(v,yaw,rob):undefined
  if(rob&&!a){
    const state=town(v)
    const previous={x:v.car.x,z:v.car.z,heading:v.car.heading,id:v.vehicle,paint:e.paint,stolen:e.stolen}
    if(state.parked&&distance(v.foot,state.parked)<3){
      const {x,z,heading,id,paint,stolen}=state.parked
      state.parked=previous;delete state.fire
      v.car={x,z,heading,speed:0};v.vehicle=id;e.paint=paint;e.stolen=stolen
      v.driving=true;v.travel=v.steer=v.slip=e.weapon=0;delete e.reload
      return 'Ride recovered'
    }
    const car=vehicle(v)
    if(!car)return 'Approach slow traffic or face a pedestrian with a weapon'
    state.parked=previous;delete state.fire
    car.remove()
    v.vehicle=car.bike?'scooter':car.coupe?'rosso':'estate'
    e.stolen=true;e.paint=car.paint
    const {x,z,heading}=car.a
    v.car={x,z,heading,speed:0}
    v.driving=true;v.travel=v.steer=v.slip=e.weapon=0
    delete e.reload
    alarm(v,yaw,1)
    return car.bike?'Scooter stolen · Police alerted':'Car stolen · Police alerted'
  }
  if(!e.weapon){
    if(v.tick-(e.punch??-50)<33)return ''
    const other=target(v,yaw)
    const victim=other?.id==='peer'?other:target(v,yaw,true)
    if(!victim||distance(v.foot,victim)>1.65)return 'Move within arm’s reach'
    if(v.condition&&v.condition.energy<12)return 'Catch your breath'
    if(v.condition)v.condition.energy-=12
    const life=town(v)
    life.combo=v.tick-(life.lastStrike??-200)<80?Math.min(3,(life.combo??0)+1):1
    life.lastStrike=v.tick
    report(v,'fight',victim)
    e.punch=v.tick
    v.foot.heading=Math.atan2(victim.x-v.foot.x,v.foot.z-victim.z)
    sessions.get(v)?.strike(0,yaw,victim.id==='peer')
    if(victim.id!=='peer')e.reactions[victim.id]={x:victim.x,z:victim.z,heading:v.foot.heading+Math.PI,tick:v.tick,down:true}
    alarm(v,yaw,1)
    return 'Strike ×'+life.combo+' · Police alerted'
  }
  if(!rob){
    if(e.reload||v.tick-(e.shot??-100)<(e.weapon===1?15:43))return ''
    e.shot=v.tick;e.hit=!!a
    sessions.get(v)?.strike(e.weapon,yaw,a?.id==='peer')
    if(!--e.rounds[e.weapon])e.reload=v.tick+96
  }
  alarm(v,yaw,rob?2:a?3:2)
  if(a){
    if(!rob)report(v,'fight',a)
    const p=person(v),heading=Math.atan2(a.x-p.x,p.z-a.z)
    if(!v.driving)v.foot.heading=heading
    if(a.id!=='peer')e.reactions[a.id]={x:a.x,z:a.z,heading:heading+Math.PI,tick:v.tick,down:!rob}
    if(rob){
      const wallets=e.robbed??={}
      wallets[a.id]=v.tick+3600
      const money=15+v.tick%31
      const pair=sessions.get(v)
      if(pair)return pair.reward(a.id,money)
      c.cash+=money
      return 'Wallet · +€'+money+' · Police alerted'
    }
  }
  return a?'Hit · Police alerted':'Shot fired · Police alerted'
}
