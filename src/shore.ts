import {ground} from './roads'
import type {State,Pose} from './types'
import type {Track} from './wake'

type XZ={x:number,z:number}
export const shore={
  board:{x:-102,z:-19},garage:{x:-111,z:-20},desk:{x:-124,z:-19},
  kiosk:{x:-118,z:23},screen:{x:-96,z:26},lookout:{x:-135,z:37},
  ladder:{x:-92,z:48},practice:{x:-94,z:-25},bay:{x:-117,z:-16},
  market:{x:-54,z:.74},office:{x:-9.24,z:-193},cove:{x:-129,z:16}
} as const
export const buoys=[{x:-119,z:56},{x:-102,z:61}]
export const gates=[{x:-94,z:-9},{x:-103,z:5},{x:-121,z:5},{x:-134,z:-7},{x:-134,z:-24}]
export const cones=gates.flatMap(({x,z},i)=>[-1,1].map(side=>({x:x+(i===1||i===2?0:4*side),z:z+(i===1||i===2?4*side:0)})))
export type ShoreState={
  enabled?:boolean,
  swim:number,swimming:boolean,lap:number,entered:number,dry:XZ,eligible:boolean,
  ride:boolean,from:number,request:boolean,launch?:boolean,trail?:Track[],
  course:number,start:number,clean:boolean,vehicle:'van'|'trike',
  swimBest:number,vanBest:number,trikeBest:number,terns:boolean
}
export function freshShore(old?:ShoreState):ShoreState{
  return {swim:0,swimming:false,lap:0,entered:0,dry:{x:-117,z:36},eligible:false,
    ride:false,from:0,request:false,course:-1,start:-1,clean:true,vehicle:'van',
    swimBest:old?.swimBest??0,vanBest:old?.vanBest??0,trikeBest:old?.trikeBest??0,terns:old?.terns??false}
}

type Travel=State
const distance=(p:XZ,q:XZ)=>Math.hypot(p.x-q.x,p.z-q.z)
const standing=({x,z}:XZ,heading=0):Pose=>({x,z,y:ground(x,z),heading,speed:0})
const best=(ticks:number,record:number)=>record?Math.min(record,ticks):ticks
const seconds=(ticks:number)=>(ticks/60).toFixed(1)+' s'
const open=(s:State)=>s.life.entries.some(e=>e.item==='boathouse')
const free=(s:State)=>s.shore.enabled!==false&&s.phase==='explore'&&!s.life.job&&!s.life.trial&&!s.life.suspended&&
  s.cargo==='delivered'&&(!s.ride||s.ride.stage==='done')

// Extend the original road envelope only in Explore. The garage footprint
// is locked until purchase. Foot access continues over sand, then between
// the marker lines for an eligible swimmer.
export function shoreMargin(s:State,x:number,z:number,drive=false){
  if(x> -40||s.phase!=='explore'||!s.shore||s.shore.enabled===false)return -Infinity
  if(x> -127.3&&x< -103.8&&z< -21.8&&!open(s))return -Infinity
  const ramp=Math.min(x+86, -40-x,6-Math.abs(z-4))
  const yard=Math.min(x+143,-82-x,z+36,16-z)
  if(drive)return Math.max(ramp,yard)
  const sand=Math.min(x+141,-84-x,z-14,41-z)
  const swim=free(s)?Math.min(x+137,-87-x,z-36,71.6-z):-Infinity
  return Math.max(ramp,yard,sand,swim)
}

// Free cable shuttle. Positions are metres on the physical cable (including
// its sag), and all three stop times use the same persistent world clock.
export const stations=[
  {...shore.office,name:'Ferry office',xCar:-12.5,zCar:-193},
  {...shore.market,name:'Market',xCar:-54,zCar:-3.2},
  {...shore.cove,name:'Cove',xCar:-129,zCar:19.1}
]
export const leg=24*60,dwell=8*60
const clock=(tick:number)=>Math.floor(tick/leg)%stations.length
const following=(i:number)=>(i+1)%stations.length
export function cablePoint(i:number,f:number){
  const a=stations[i],b=stations[following(i)]
  const x=a.xCar+(b.xCar-a.xCar)*f,z=a.zCar+(b.zCar-a.zCar)*f
  // Intermediate masts take the line well above terracotta roofs.
  const ha=ground(a.x,a.z),hb=ground(b.x,b.z)
  const h=i===1?17:33
  const ends=.103
  const mid=(f-ends)/(1-2*ends)
  const y=f<ends?ha+(h-ha)*f/ends:f>1-ends?hb+(h-hb)*(1-f)/ends:h-3.1*4*mid*(1-mid)
  return {x,z,y:y+.13,heading:Math.atan2(b.xCar-a.xCar,a.zCar-b.zCar),speed:0}
}
export function shuttleAt(tick:number){
  const i=clock(tick),elapsed=tick%leg
  const u=Math.max(0,(elapsed-dwell)/(leg-dwell))
  return {...cablePoint(i,u*u*(3-2*u)),stop:i,next:following(i),stationary:elapsed<dwell,
    seconds:Math.ceil(((elapsed<dwell?dwell:leg)-elapsed)/60)}
}
const stopNear=(p:XZ)=>stations.findIndex(q=>distance(p,q)<2.78)

// The double-ended launch runs around the outside of the west quarter.
// Both directions use the same path and a continuous tangent through the bend.
export const landings=[
  {x:-9.8,z:-196.4,name:'Pier'},
  {x:-141,z:-28,name:'Cove'}
]
export const launchLeg=33*60
const berthNear=(p:XZ)=>landings.findIndex(q=>distance(p,q)<1.9)
export function launchAt(tick:number){
  const stop=Math.floor(tick/launchLeg)%2,elapsed=tick%launchLeg
  const run=(launchLeg-dwell)/60,t=Math.max(0,(elapsed-dwell)/60)
  // Four seconds of acceleration and braking. Integrate the speed envelope
  // analytically so reload, fast-forward and low frame rates agree.
  const ramp=4,turnRadius=46,arc=turnRadius*Math.PI/2
  const total=82+arc+125,cruise=total/(run-ramp)
  const meters=cruise*(t<ramp?t*t/(2*ramp):t>run-ramp?run-ramp-(run-t)**2/(2*ramp):t-ramp*.5)
  const distance=stop?total-meters:meters
  const curve=Math.max(0,Math.min(arc,distance-82))/turnRadius
  const x=-20-Math.min(82,distance)-turnRadius*Math.sin(curve)
  const z=-153-turnRadius*Math.cos(curve)+Math.max(0,distance-82-arc)
  const yaw=Math.PI/2+curve
  return {x,z,y:-.09,yaw,heading:Math.PI*stop-yaw,stop,next:1-stop,stationary:elapsed<dwell,
    speed:cruise*Math.min(1,t/ramp,(run-t)/ramp),
    seconds:Math.ceil(((elapsed<dwell?dwell:launchLeg)-elapsed)/60)}
}
export function boardLaunch(s:Travel){
  if(!free(s)||s.shore.ride||s.seated||s.shore.swim)return false
  const boat=launchAt(s.worldTick)
  if(!boat.stationary||boat.stop!==berthNear(s.foot))return false
  Object.assign(s.shore,{ride:true,launch:true,from:boat.stop,request:false})
  const {x,y,z,heading}=boat
  s.foot={x,y,z,heading,speed:0}
  return true
}
function land(s:Travel,at:number){
  const stop=landings[s.shore.enabled===false?0:at]??landings[0]
  // The outermost strip is pedestrian-only. Use it when a parked car
  // occupies the usual landing rather than moving the player's vehicle.
  const blocked=distance(s.van,stop)<3
  const spot=blocked?(stop===landings[0]?{x:-11.63,z:-196.58}:{x:-142.4,z:stop.z}):stop
  Object.assign(s.foot,standing(spot,Math.PI/2))
  s.shore.ride=s.shore.launch=s.shore.request=false
}
export function boardShuttle(s:Travel){
  if(!free(s)||s.shore.ride||s.seated||berthNear(s.foot)>=0)return false
  const car=shuttleAt(s.worldTick)
  if(!car.stationary||car.stop!==stopNear(s.foot))return false
  Object.assign(s.shore,{ride:true,launch:false,from:car.stop,request:false})
  s.foot=standing(car,car.heading)
  s.foot.y=car.y
  return true
}
export function requestStop(s:Travel){if(s.shore.ride&&!s.shore.launch)s.shore.request=true}
function alight(s:Travel){
  if(s.shore.launch){land(s,s.shore.from);return}
  const stop=stations[s.shore.from]??stations[0]
  Object.assign(s.foot,standing(stop,stop===stations[0]?Math.PI/2:stop===stations[1]?-Math.PI/2:Math.PI))
  s.shore.ride=s.shore.request=false
}
export function shoreAction(s:Travel){
  if(s.phase!=='explore'||s.seated||s.shore.enabled===false)return ''
  if(s.shore.ride)return s.shore.launch||s.shore.request?'':'Request stop'
  if(distance(s.foot,shore.ladder)<2.53)return 'Climb ladder'
  const berth=berthNear(s.foot)
  if(berth>=0){
    const b=launchAt(s.worldTick)
    return b.stationary&&b.stop===berth&&free(s)?'Board launch':''
  }
  const stop=stopNear(s.foot)
  if(stop<0)return ''
  const car=shuttleAt(s.worldTick)
  return car.stationary&&car.stop===stop&&free(s)?'Board shuttle':''
}
export function shoreHint(s:Travel){
  if(s.phase!=='explore'||s.shore.enabled===false)return ''
  const h=s.shore
  if(h.ride&&h.launch){
    const b=launchAt(s.worldTick)
    return 'Launch → '+landings[b.next].name+' · '+(b.seconds+(b.stationary?(launchLeg-dwell)/60:0))+' s'
  }
  if(h.ride){
    const c=shuttleAt(s.worldTick)
    return (h.request?'Stopping at ':'Next stop · ')+stations[c.next].name+' · '+(c.seconds+(c.stationary?16:0))+' s'
  }
  if(h.course>=0&&s.seated)return 'Gate '+(h.course+1)+' / '+gates.length+' · '+(h.clean?'Clean':'Practice')+' · '+seconds(h.start<0?0:s.worldTick-h.start)
  if(s.seated)return ''
  const berth=berthNear(s.foot)
  if(berth>=0){
    if(!free(s))return 'Finish work before boarding'
    const b=launchAt(s.worldTick)
    const wait=(berth*launchLeg-s.worldTick%(2*launchLeg)+2*launchLeg)%(2*launchLeg)
    return 'Free launch → '+landings[1-berth].name+' · '+
      (b.stationary&&b.stop===berth?'departs in '+b.seconds:'arrives in '+Math.ceil(wait/60))+' s'
  }
  const stop=stopNear(s.foot)
  if(stop>=0){
    if(!free(s))return 'Finish work before boarding'
    const car=shuttleAt(s.worldTick),here=car.stop===stop&&car.stationary
    const wait=((stop*leg-s.worldTick)%(3*leg)+3*leg)%(3*leg)
    return 'Free shuttle → '+stations[following(stop)].name+' · '+(here?'departs in '+car.seconds:'arrives in '+Math.ceil(wait/60))+' s'
  }
  if(s.foot.x< -80&&s.foot.z>33){
    if(!free(s))return 'Finish work before swimming'
    if(h.lap<2)return 'Swim to buoy '+(h.lap+1)+' · '+Math.round(distance(s.foot,buoys[h.lap]))+' m'
    return 'Return to the beach or use the ladder'
  }
  return ''
}
function finishSwim(s:Travel){
  const h=s.shore
  delete h.trail
  const completed=h.lap===2
  const score=s.worldTick-h.entered
  if(completed)h.swimBest=best(score,h.swimBest)
  h.swim=0;h.swimming=false;h.lap=0;h.entered=0
  return completed?'Two buoys · '+seconds(score)+' · Swim patch earned':''
}
export function recoverShore(s:Travel){
  const h=s.shore
  if(h.ride){alight(s);return true}
  if(s.seated||s.foot.x> -79||s.foot.z<39)return false
  const q=h.dry
  const exit=q&&q.x>=-139&&q.x<=-85&&q.z>=31&&q.z<40?q:{x:-117,z:36}
  Object.assign(s.foot,standing(exit))
  h.lap=0
  finishSwim(s)
  return true
}
export function climbLadder(s:Travel){
  if(shoreAction(s)!=='Climb ladder')return ''
  Object.assign(s.foot,standing({x:-92,z:36}))
  return finishSwim(s)||'Back on dry ground'
}
export function restoreShore(s:Travel){
  const h=s.shore
  if(h.ride)alight(s)
  // An Explore visitor may have saved on foot after landing. If the optional
  // district has gone offline, move only that visitor back to the main quay.
  if(h.enabled===false&&s.phase==='explore'&&!s.seated&&s.foot.x< -49&&s.van.x>=-49&&
      !s.life.job&&!s.life.trial&&!s.life.suspended){
    land(s,0)
    s.shore={...freshShore(h),enabled:false}
    return
  }
  if(s.foot.x< -79&&s.foot.z>39&&(!free(s)||s.foot.z>72||s.foot.x< -138||s.foot.x> -87))recoverShore(s)
}
export function practice(s:Travel){
  if(!free(s)||!open(s)||s.shore.ride)return false
  Object.assign(s.van,standing(shore.practice,Math.PI),{gear:'D',steer:0,roll:0,pitch:0,heave:0,heaveRate:0,slip:0,braking:true,atCurb:false})
  Object.assign(s.foot,standing(shore.practice,Math.PI))
  s.anchor=standing(shore.practice,Math.PI)
  s.seated=true
  Object.assign(s.shore,{course:0,start:-1,clean:true,vehicle:s.life.vehicle})
  return true
}
function courseStep(s:Travel){
  const h=s.shore,v=s.van
  if(!s.seated||v.x> -82||s.life.vehicle!==h.vehicle){
    h.course=-1
    return 'Practice ended'
  }
  if(h.start<0){
    if(Math.abs(v.speed)<.01)return ''
    h.start=s.worldTick
  }
  const sin=Math.sin(v.heading),cos=Math.cos(v.heading)
  for(const p of cones){
    const x=p.x-v.x,z=p.z-v.z
    if(Math.abs(x*cos+z*sin)<(h.vehicle==='van'?1.17:.96)&&Math.abs(x*sin-z*cos)<(h.vehicle==='van'?2.45:1.75))h.clean=false
  }
  if(distance(v,gates[h.course])>3.74)return ''
  if(++h.course<gates.length)return 'Gate '+h.course+' cleared'
  h.course=-1
  if(!h.clean)return 'Cone clipped · Try again'
  const key=h.vehicle==='trike'?'trikeBest':'vanBest',score=s.worldTick-h.start
  h[key]=best(score,h[key])
  return 'Clean run · '+seconds(score)+' · Driver patch earned'
}
export function shoreStep(s:Travel,eligible:boolean){
  const h=s.shore,p=s.foot
  if(h.ride&&h.launch){
    if(!eligible||!free(s)){land(s,0);return 'Launch suspended · Back at the pier'}
    const b=launchAt(s.worldTick)
    if(b.stop!==h.from){land(s,b.stop);return landings[b.stop].name+' · Arrived'}
    Object.assign(p,{x:b.x,y:b.y,z:b.z,heading:b.heading,speed:0})
    return ''
  }
  if(s.phase!=='explore'||s.shore.enabled===false)return ''
  h.eligible=eligible&&free(s)
  if(h.ride){
    const c=shuttleAt(s.worldTick)
    Object.assign(p,{x:c.x,y:c.y,z:c.z,heading:c.heading,speed:0})
    if(c.stationary&&h.from!==c.stop){
      h.from=c.stop
      if(h.request){alight(s);return stations[c.stop].name}
    }
    return ''
  }
  if(h.course>=0)return courseStep(s)
  if(s.seated||p.x> -79)return ''
  if(!h.terns&&distance(p,shore.lookout)<4){
    h.terns=true
    return 'Nesting terns · Lookout discovered'
  }
  if(p.z>32&&p.z<39){h.dry.x=p.x;h.dry.z=p.z}
  const depth=-1.24-p.y
  if(depth<=0)return h.entered?finishSwim(s):''
  if(!h.eligible){recoverShore(s);return 'Finish work before swimming'}
  if(!h.entered)h.entered=s.worldTick
  if(depth>.89)h.swimming=true
  else if(depth<.56)h.swimming=false
  h.swim=Math.min(1,Math.max(0,(depth-.28)/.77))
  if(s.worldTick%6===0){
    const trail=h.trail??=[]
    trail.unshift({x:p.x,z:p.z,heading:p.heading,speed:h.swim*Math.min(1,Math.abs(p.speed)/1.35)})
    if(trail.length>26)trail.pop()
  }
  if(h.lap<2&&distance(p,buoys[h.lap])<2.1)return ++h.lap===1?'Buoy 1 · Swim to buoy 2':'Buoy 2 · Return to shore'
  return ''
}
