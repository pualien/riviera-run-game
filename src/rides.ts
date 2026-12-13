import type {State} from './types'
import {clamp,distance,door,pose,type Collision} from './motion'

export const stops=[
  {x:7.2,z:174,name:'Workshop',rider:'Emi'},
  {x:8.4,z:-177,name:'Ferry',rider:'Nico'}
]
export type Ride={from:number,stage:'boarding'|'aboard'|'leaving'|'done',at:number,side:number,duration:number}
export const busyRide=(s:State)=>s.ride?.stage==='boarding'||s.ride?.stage==='leaving'
export const aboard=(s:State)=>busyRide(s)||s.ride?.stage==='aboard'
export function nearStop(s:State){
  if(s.life?.vehicle==='trike'||s.life?.job||s.life?.suspended||!s.seated||s.phase==='results'||busyRide(s)||s.ride?.stage==='done')return -1
  const v=s.van
  return stops.findIndex(({x,z},i)=>s.ride?.from!==i&&Math.abs(z-v.z)<5.5&&v.x>.05&&v.x<x)
}
export function rideOffer(s:State){
  const n=nearStop(s)
  if(n<0||Math.abs(s.van.speed)>=.1)return ''
  return s.ride?'Drop off '+stops[1-n].rider:'Pick up '+stops[n].rider
}
// Both the scene and the collision queries must use the same path. Leave
// room for the second passenger waiting at the destination and stand
// just inside the curb so pedestrians can still pass behind the arrival.
export function stopPosition(n:number,leaving:boolean){
  const stop=stops[n]
  return {x:stop.x-(leaving?.18:0),z:stop.z+(leaving?1.25:0)}
}
export function walkFraction(ride:Ride,worldTick:number){
  if(ride.stage==='aboard')return 1
  if(ride.stage==='done')return 0
  const ticks=worldTick-ride.at
  return clamp((ride.stage==='leaving'?ride.duration-ticks:ticks)/Math.max(1,ride.duration-42),0,1)
}
export function rideObstacle(s:State,collision:Collision,n:number,leaving:boolean){
  if(Math.cos(s.van.heading)<.64)return 'Turn van · passenger door to curb'
  const curb=stopPosition(n,leaving)
  let step=collision.stand(1)
  const blocked='Passenger path blocked · reposition van'
  if(!step)return blocked
  // Only test the path ahead. A walker passing behind the passenger must
  // not suddenly return them to the curb while they are already at the door.
  if(s.ride&&busyRide(s)){
    const f=walkFraction(s.ride,s.worldTick)
    const here=pose(curb.x+(step.x-curb.x)*f,curb.z+(step.z-curb.z)*f)
    if(leaving)step=here
    else Object.assign(curb,here)
  }
  if(!collision.clearPath(curb,step))return blocked
  // clearPath sweeps the static world. Sample the walking capsule against
  // traffic, other walkers and the angled body of the player's van too.
  const samples=Math.max(1,Math.ceil(distance(step,curb)/.25))
  for(let i=0;i<samples;i++){
    const p=pose(curb.x+(step.x-curb.x)*i/samples,curb.z+(step.z-curb.z)*i/samples)
    if(!collision.canStand(p)||leaving&&distance(p,stops[n])<.56)return blocked
  }
  return ''
}
export function startRide(s:State,collision:Collision){
  const n=nearStop(s)
  if(n<0||!rideOffer(s)||rideObstacle(s,collision,n,!!s.ride))return false
  const v=s.van
  const length=distance(stopPosition(n,!!s.ride),door(v,1,1.48))
  const duration=42+Math.max(1,Math.ceil(60*length/2.45))
  s.ride={from:s.ride?.from??n,stage:s.ride?'leaving':'boarding',at:s.worldTick,side:1,duration}
  v.speed=0;v.braking=true
  return true
}
export function rideTick(s:State,collision:Collision){
  const ride=s.ride
  if(!ride||!busyRide(s))return
  const leaving=ride.stage==='leaving'
  // Obstacles can appear during a transfer or on restoring a saved ride.
  // Revert to the last stable state instead of crossing the obstruction.
  if(rideObstacle(s,collision,leaving?1-ride.from:ride.from,leaving)){
    if(leaving)ride.stage='aboard'
    else delete s.ride
    return 'blocked'
  }
  if(s.worldTick-ride.at<ride.duration)return
  ride.stage=leaving?'done':'aboard'
  return 'passenger'
}
export function passengerGoal(s:State){
  if(!s.ride||s.ride.stage==='done')return ''
  const stop=stops[1-s.ride.from]
  return busyRide(s)?(s.ride.stage==='boarding'?'Boarding…':'Stepping out…'):
    stops[s.ride.from].rider+' → '+stop.name+' · '+Math.round(Math.hypot(s.van.z-stop.z,s.van.x-stop.x))+' m'
}
