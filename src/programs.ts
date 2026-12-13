import {roads,side,ground} from './roads'
import {chassisSpec,vehicleWidth,vehicleLength} from './incidents'
import {angle,cartCenter,clamp,distance,inside,pose} from './motion'
import type {State,Pose} from './types'

export type ProgramRun=Pose & {
  loading:number
  helped:boolean
  delivered:boolean
  leg:number
  travel:number
}

// The porter follows the waterfront pavement from the ferry office.
// Both end crossings lie beyond the traffic turnarounds. The last bend
// brings the cart through the café's central aisle to the service counter.
const at=(x:number,z:number)=>({x,z})
const route=[
  at(8.76,-200),at(8.94,-185),at(9.5,-179),at(9.5,-177),at(8.85,-173),
  at(8.92,-168),at(8.98,-143),...roads.waterfront.slice(2,-2).reverse().map(p=>side(p,6.96)),
  at(7.82,113),at(6.59,124),at(6.93,149),at(7.57,157),
  at(6.86,161),at(6.39,173),at(6.36,176),at(6.73,187.5),
  at(6.3,189.24),at(5.18,189.88),at(-9.1,189.88),at(-13.1,189.88),
  at(-14.17,190.52)
]

export function programAction(s:State){
  const p=s.programs
  return s.phase==='explore'&&!s.seated&&!s.life.job&&!s.life.suspended&&!s.life.trial&&
    !s.shore.ride&&!s.shore.launch&&p&&p.loading>0&&!p.helped&&distance(p,s.foot)<2.25
    ? 'Help load programs':''
}

export function helpPorter(s:State){
  if(!programAction(s))return false
  s.programs!.helped=true
  s.programs!.loading=Math.min(90,s.programs!.loading)
  return true
}

function blocked(s:State,p:{x:number,z:number}){
  const car=chassisSpec(s)
  return !s.seated&&distance(s.foot,p)<.77||inside(s.van,p,car.width+.5,car.length+.52)||
    s.actors.some(a=>a.kind==='car'?inside(a,p,vehicleWidth(a)+.48,vehicleLength(a)+.49):
      a.kind==='walker'&&distance(a,p)<.64)
}

// Yield before the cart noses onto either crossing. The walkers coming
// back from the board share this side of the pavement and queue behind it.
function yieldToWalker(s:State,porter:ProgramRun){
  if(porter.z> -158)return false
  return s.actors.some(a=>a.kind==='walker'&&(
    a.edge==='office+>board'&&porter.z< -197.6&&a.z< -191&&a.x>7.72||
    a.edge==='board>office-'&&porter.z< -198.4&&a.z< -195.5||
    a.edge==='west+>east+'&&porter.z< -161.65&&porter.z> -166&&a.x>4.5
  ))
}

export function programStep(s:State){
  if(s.phase!=='explore'||s.programs?.delivered)return
  if(!s.programs){
    const start=pose(route[0].x,route[0].z,Math.PI)
    if(blocked(s,start)||blocked(s,cartCenter(start)))return
    s.programs={...start,loading:2400,leg:1,travel:0,helped:false,delivered:false}
  }
  const p=s.programs
  if(p.loading>0){p.loading--;return}
  if(yieldToWalker(s,p)){p.speed=0;return}
  const next=route[p.leg]
  const d=distance(next,p)
  const heading=p.heading+clamp(angle(Math.atan2(next.x-p.x,p.z-next.z)-p.heading),-.032,.032)
  const speed=Math.min(1.38,p.speed+.048)
  const travel=Math.min(d,speed/60)
  const x=p.x+(next.x-p.x)*travel/d,z=p.z+(next.z-p.z)*travel/d
  const candidate={x,y:ground(x,z),z,heading,speed}
  if(blocked(s,candidate)||blocked(s,cartCenter(candidate))){p.speed=0;return}
  Object.assign(p,candidate)
  p.travel+=travel
  if(d<=travel&&++p.leg===route.length){
    p.speed=0
    p.delivered=true
  }
}
