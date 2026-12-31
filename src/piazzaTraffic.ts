import type {Visit,XY} from './imperia'
import {approach,clamp} from './motion'

export type Motorist={travel:number,speed:number,braking?:boolean}
const radius=18,lap=2*Math.PI*radius
export const nearDante=(p:XY)=>Math.abs(p.x-2371)<105&&Math.abs(p.z-1148)<105

// Counterclockwise in plan, north is negative Z. Position and wheel angle
// both use the same accumulated metres, including during braking.
export function trafficPose(travel:number){
  const a=travel/radius
  return {x:2371+radius*Math.cos(a),z:1148-radius*Math.sin(a),heading:-a}
}
export function carGap(p:XY,car:ReturnType<typeof trafficPose>&{transit?:string}){
  const dx=p.x-car.x,dz=p.z-car.z,c=Math.cos(car.heading),s=Math.sin(car.heading)
  const bus=car.transit==='bus',bike=car.transit==='scooter'
  return Math.hypot(Math.max(0,Math.abs(dx*c+dz*s)-(bus?1.07:bike?.43:.97)),Math.max(0,Math.abs(dx*s-dz*c)-(bus?2.69:bike?1.01:2.15)))
}

export function advanceTraffic(v:Visit){
  if(!v.traffic){
    const offset=Math.atan2(1148-v.car.z,v.car.x-2371)*radius
    v.traffic=Array.from({length:4},(_,i)=>({travel:offset+lap*(i+.28)/4,speed:5}))
  }
  const cars=v.traffic
  for(let i=0;i<cars.length;i++){
    const car=cars[i],next=cars[(i+1)%cars.length]
    const gap=next.travel-car.travel+(i===cars.length-1?lap:0)
    let room=gap-6
    // Predict the player's short forward path, and yield to a parked car
    // even after its driver has got out.
    for(const p of v.driving?[v.car]:[v.car,v.foot]){
      const lead=clamp(p.speed*.45,-3,6)
      const x=p.x+Math.sin(p.heading)*lead,z=p.z-Math.cos(p.heading)*lead
      for(const q of [p,{x,z}]){
        const dist=Math.hypot(q.x-2371,q.z-1148)
        const margin=q===p&&p===v.car?5.3:4
        if(Math.abs(dist-radius)>margin)continue
        const ahead=((Math.atan2(1148-q.z,q.x-2371)*radius-car.travel)%lap+lap)%lap
        room=Math.min(room,ahead-Math.sqrt(margin**2-(dist-radius)**2))
      }
    }
    const target=Math.min(5.8+i*.23,Math.sqrt(Math.max(0,room)*6))
    car.braking=target<car.speed-.01||room<=.01
    car.speed=approach(car.speed,target,(target<car.speed?5:1.7)/60)
    car.travel+=Math.min(car.speed/60,Math.max(0,room))
  }
  if(cars.length&&cars[0].travel>lap)for(const car of cars)car.travel-=lap
}
