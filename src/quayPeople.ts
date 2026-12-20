import {fixtures,lip,serviceTables,sortingBench} from './calata'
import {clamp} from './motion'
import type {XY} from './imperia'

export const anglers=[2531,2633,2681].map(x=>({x,z:lip(x)-1.04}))
export const meetings=[2565,2637].map(x=>[
  {x:x-.79,z:lip(x)-2.36},{x:x+.77,z:lip(x)-2.46},{x,z:lip(x)-3.64}
])

// The server takes two short steps back with the tray. Reserve just that
// strip, leaving both ends of each terrace open to pedestrians.
const standing=[...anglers,...meetings.flat(),sortingBench].map(p=>({...p,travel:0}))
for(const table of serviceTables)standing.push({x:table.x,z:table.z+1.04,travel:.72})
const radius=.68
export function occupiedByLocal(x:number,z:number){
  return standing.some(p=>Math.abs(p.x-x)<radius&&Math.hypot(x-p.x,z-clamp(z,p.z,p.z+p.travel))<radius)
}

// Remove only the part of a step that would enter another person's space.
// Old saves inside a circle can always move out of it.
export function passLocals(from:XY,x:number,z:number){
  for(const p of standing){
    if(Math.abs(x-p.x)>=radius)continue
    const centre=clamp(z,p.z,p.z+p.travel)
    const dx=x-p.x,dz=z-centre,d=Math.hypot(dx,dz)
    if(d>=radius)continue
    const old=Math.hypot(from.x-p.x,from.z-clamp(from.z,p.z,p.z+p.travel))
    if(d>=old)continue
    if(d<.0001)return {x:from.x,z:from.z}
    const push=(Math.min(radius,old)-d)/d
    x+=dx*push;z+=dz*push
  }
  return {x,z}
}

const ease=(t:number)=>t*t*(3-2*t)
const approach=(dx:number)=>1-ease(clamp((Math.abs(dx)-.45)/2.35,0,1))
type Walk=XY&{speed:number,heading:number}

// Each walker commits to a passing side until clear. Use simulation time
// so pausing, a camera cut or a long absence cannot accumulate extra steps.
export function passing(){
  const tracks=new Map<number,{time:number,offset:number,side:number,turn:number}>()
  return (id:number,b:Walk,time:number,player:XY|undefined,base:number,terrace=false)=>{
    const prev=tracks.get(id),dt=prev?time-prev.time:Infinity
    const fresh=!prev||dt<0||dt>.35
    const dx=player?player.x-b.x:Infinity
    const dz=player?player.z-base:0
    const close=approach(dx)
    let side=!fresh&&close?prev.side:0
    let shift=0
    if(close&&Math.abs(dz)<1.25){
      if(!side){
        side=dz>0?-1:1
        if(terrace&&player){
          // Check the gap at the encounter, not at the start of the detour.
          const blocked=(sign:number)=>[-.5,0,.5].some(d=>fixtures(player.x+d,base+.92*sign))
          if(blocked(side)&&!blocked(-side))side=-side
        }
        if(!terrace&&base+side*.9<lip(b.x)-6.75)side=1
      }
      shift=side*close*clamp(.88+side*dz,0,1.12)
    }else side=0
    if(terrace)while(Math.abs(shift)>.05&&fixtures(b.x,base+shift))shift-=Math.sign(shift)*.05
    const target=base-b.z+shift
    const offset=fresh?target:prev.offset+clamp(target-prev.offset,-1.55*dt,1.55*dt)
    const across=fresh||!dt?0:(offset-prev.offset)/dt
    const desired=Math.atan2(across,Math.max(.8,b.speed))*Math.sign(Math.sin(b.heading))
    const turn=fresh?0:prev.turn+(desired-prev.turn)*(1-Math.exp(-dt*7))
    tracks.set(id,{time,offset,side,turn})
    return {z:b.z+offset,heading:b.heading+turn,speed:Math.hypot(b.speed,across)}
  }
}

// Keep a stable order within each lane even when three walkers meet.
// The two lanes fan away from one another, leaving room for oncoming pairs.
export function passingLanes(walks:Walk[]){
  const lanes=walks.map(b=>b.z)
  // Split each shortfall equally. Repeat locally so a third walker
  // can make space without pushing a neighbour into the road.
  for(let pass=0;pass<12;pass++){
    let changed=false
    for(let i=0;i<walks.length;i++)for(let j=0;j<i;j++){
      const dx=walks[i].x-walks[j].x
      if(Math.abs(dx)>=2.8)continue
      const side=i%2?1:-1
      const gap=(lanes[i]-lanes[j]+.069*dx)*side
      const shortfall=.84*approach(dx)-gap
      if(shortfall<.001)continue
      const offset=side*shortfall*.5
      lanes[i]=Math.min(lanes[i]+offset,lip(walks[i].x)-4.02)
      lanes[j]=Math.min(lanes[j]-offset,lip(walks[j].x)-4.02)
      changed=true
    }
    if(!changed)break
  }
  return lanes
}

// A brief exchange of glances just before two people pass. Look ahead
// again as their shoulders draw level. Ignore people approaching from behind.
export function acknowledge(walks:Walk[],lanes:number[],i:number){
  const b=walks[i],dir=Math.sign(Math.sin(b.heading))
  let turn=0,nod=0
  for(let j=0;j<walks.length;j++){
    const a=walks[j],ahead=(a.x-b.x)*dir
    if(ahead<=0||ahead>=3.2||a.speed<.6||b.speed<.6||Math.sin(a.heading)*dir>0)continue
    const across=(lanes[j]-lanes[i])*dir
    const weight=ease(clamp(ahead/.85,0,1))*approach(ahead)*(1-ease(clamp(Math.abs(across)-1,0,1)))
    const look=Math.atan2(across,ahead)*weight
    if(Math.abs(look)<=Math.abs(turn))continue
    turn=look
    nod=.095*weight*Math.sin(Math.PI*clamp((ahead-.28-i%2*.25)/1.1,0,1))
  }
  return {turn,nod}
}
