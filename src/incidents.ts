import type {Actor,Pose,State} from './types'

export type Incident={
  tick:number
  kind:'traffic'|'barrier'
  actor?:string
  x:number
  y:number
  z:number
  side:number
  direction:number
  severity:number
  damage:number
  vehicle?:'van'|'trike'
}

// Shared between contact queries, steering, wheel placement and traffic.
const van={width:.97,length:2.25,track:.81,axle:1.35,lock:.611,acceleration:4.3,maxSpeed:70/3.6}
export const trikeSpec={width:.785,length:1.595,track:.654,axle:.98,lock:.694,acceleration:3.7,maxSpeed:42/3.6}
export const chassisSpec=(s:State)=>s.life?.vehicle==='trike'?trikeSpec:van

// Actor IDs and the original five array slots are stable across save versions.
export const isBike=(a:Actor)=>a.kind==='car'&&(a.id==='06'||a.id==='07')
export const vehicleWidth=(a:Actor)=>isBike(a)?.43:.92
export const vehicleLength=(a:Actor)=>isBike(a)?1.05:2.1

/** Separating axes of the two oriented footprints. Use the same dimensions
 * for the courier and for traffic so a bike can clear a narrow turning car. */
export function intersects(p:Pose,w:number,l:number,a:Actor){
  const x=a.x-p.x,z=a.z-p.z,aw=vehicleWidth(a),al=vehicleLength(a)
  if(Math.abs(x)>5||Math.abs(z)>5)return false
  const s=Math.abs(Math.sin(p.heading-a.heading)),c=Math.abs(Math.cos(p.heading-a.heading))
  const pc=Math.cos(p.heading),ps=Math.sin(p.heading),ac=Math.cos(a.heading),as=Math.sin(a.heading)
  return Math.abs(x*pc+z*ps)<w+aw*c+al*s&&Math.abs(x*ps-z*pc)<l+al*c+aw*s&&
    Math.abs(x*ac+z*as)<aw+w*c+l*s&&Math.abs(x*as-z*ac)<al+l*c+w*s
}

export function contact(state:State,attempt:Pose){
  const v=state.van
  const {width,length}=chassisSpec(state)
  const other=state.actors.find(a=>a.kind==='car'&&intersects(attempt,width,length,a))
  const direction=Math.sign(v.speed)
  const sin=Math.sin(v.heading),cos=Math.cos(v.heading)
  const offset=other?(other.x-v.x)*cos+(other.z-v.z)*sin:v.steer*2
  const side=Math.max(-1,Math.min(1,offset))
  const lead=other?other.speed*Math.cos(other.heading-v.heading):0
  const closing=Math.abs(v.speed-lead)
  // Contact ends travel before either chassis penetrates. A lighter same-lane
  // impact preserves the lead car's reduced forward speed. A barrier arrests it.
  v.speed=direction*Math.max(0,Math.min(v.speed*direction*.55,lead*direction*.68))
  v.slip=0
  v.braking=true
  if(closing<1.6||state.worldTick-(state.incident?.tick??-90)<45)return
  const severity=Math.min(1,closing/13)
  v.heaveRate=-.72*severity
  v.pitch-=direction*.071*severity
  v.roll-=side*.058*severity
  if(other){
    other.speed*=.68
    other.targetSpeed=0
    if(other.speed<.5){other.speed=0;other.dwell=Math.max(other.dwell,36)}
  }
  const vehicle=state.life?.vehicle??'van'
  const prior=state.incident?.vehicle===vehicle?state.incident.damage:0
  state.incident={
    tick:state.worldTick,kind:other?'traffic':'barrier',...(other?{actor:other.id}:{}),vehicle,
    x:v.x+sin*length*direction+cos*side*width*.8,z:v.z-cos*length*direction+sin*side*width*.8,y:v.y+.45,
    side,direction,severity,damage:Math.min(1,prior+severity*.56)
  }
}
