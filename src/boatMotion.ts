import type * as T from 'three'
import {swell} from './tide'
import {wake,type Track} from './wake'
import {clamp} from './motion'
import {localWaves} from './seaState'
import {bowSpray} from './bowSpray'
import type {Visit} from './imperia'
import type {Vehicle} from './fleet'

export function seaLevel(shore:T.DataTexture,x:number,z:number,time:number,wind=0,beaches?:T.DataTexture){
  return swell(x,z,time)+localWaves(shore,x,z,time,wind,beaches)
}
export type Level=(x:number,z:number,t:number)=>number

// Sample five points on the waterline. Long hulls span multiple crests.
export function hullPose(level:Level,x:number,z:number,heading:number,t:number,span:number,beam:number){
  const s=Math.sin(heading),c=Math.cos(heading)
  const bow=level(x+s*span,z-c*span,t),stern=level(x-s*span,z+c*span,t)
  const port=level(x-c*beam,z-s*beam,t),starboard=level(x+c*beam,z+s*beam,t)
  const center=level(x,z,t)
  return {y:(center*4+port+starboard+bow+stern)/8,pitch:Math.atan((bow-stern)/(2*span)),
    roll:Math.atan((starboard-port)/(2*beam)),impact:clamp((bow-center)*3,0,1)}
}

export function boatMotion(scene:T.Scene,shore:T.DataTexture,wind={value:0},beaches?:T.DataTexture){
  const level:Level=(x,z,t)=>seaLevel(shore,x,z,t,wind.value,beaches)
  const trail=wake(scene,'Prop wash',1.45,6.6,level,8)
  const spray=bowSpray(scene)
  const history:Track[]=[]
  let last:Visit['car']|undefined,lastTick=-1,lastType='',lastX=0,lastZ=0,lastHeading=0
  let pitch=0,roll=0
  function update(v:Visit,boat:Vehicle|undefined,dusk:boolean,reduced=false){
    if(!boat&&!last)return
    const c=v.car,t=v.tick/60,elapsed=v.tick-lastTick
    const cut=!boat||last!==c||lastType!==boat.id||elapsed<0||elapsed>60||Math.hypot(c.x-lastX,c.z-lastZ)>32
    if(cut){
      history.length=0;spray.reset()
      trail(t,dusk,()=>undefined)
    }
    last=boat?c:undefined
    if(!boat)return
    const scale=boat.id==='yacht'?1.78:1
    const pose=hullPose(level,c.x,c.z,c.heading,t,2.85*scale,scale)
    const plane=boat.id==='gozzo'?.012:boat.id==='rib'?.066:.047
    const trim=pose.pitch+plane*clamp(c.speed/13,0,1)
    const bank=pose.roll-v.steer*.115*clamp(c.speed/10,0,1)/scale
    const response=cut?1:1-Math.exp(-elapsed*.24/scale)
    pitch+=(trim-pitch)*response;roll+=(bank-roll)*response
    const turn=Math.atan2(Math.sin(c.heading-lastHeading),Math.cos(c.heading-lastHeading))
    // Reconstruct missed emissions on slow frames. Repeated renders at the
    // same tick cannot lengthen the trail or add droplets.
    if(reduced)spray.reset()
    for(let step=cut?0:elapsed-1;step>=0;step--){
      const tick=v.tick-step,k=step/Math.max(elapsed,1)
      const x=c.x+(lastX-c.x)*k,z=c.z+(lastZ-c.z)*k,heading=c.heading-turn*k
      if(cut||tick%4===0){
        history.unshift({time:tick/60,x:x-3.42*scale*Math.sin(heading),z:z+3.42*scale*Math.cos(heading),
          heading,speed:clamp(c.speed/9,0,1)})
        if(history.length>26)history.pop()
      }
      if(!reduced)spray.emit(tick,x,level(x,z,tick/60),z,heading,c.speed,scale,pose.impact,v.steer)
    }
    lastTick=v.tick;lastX=c.x;lastZ=c.z;lastHeading=c.heading;lastType=boat.id
    // Bridge the last four-tick sample to the current transom at full speed.
    const tip={time:t,x:c.x-3.42*scale*Math.sin(c.heading),z:c.z+3.42*scale*Math.cos(c.heading),
      heading:c.heading,speed:clamp(c.speed/9,0,1)}
    const between=history[0]?.time!==t
    trail(t,dusk,i=>between?(i===0?tip:history[i-1]):history[i],scale)
    spray.update(v.tick,dusk)
    return {y:pose.y,pitch,roll}
  }
  return Object.assign(update,{dispose(){spray.dispose();trail.dispose()}})
}
