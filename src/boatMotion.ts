import type * as T from 'three'
import {swell} from './tide'
import {wake,type Track} from './wake'
import {clamp} from './motion'
import type {Visit} from './imperia'
import type {Vehicle} from './fleet'

// Same shore mask and offshore wave phases as the Ligurian water vertex shader.
export function seaLevel(shore:T.DataTexture,x:number,z:number,time:number){
  const {width,height,data}=shore.image
  if(!data)return swell(x,z,time)
  const i=clamp(Math.floor((x+3456)*width/8704),0,width-1)
  const j=clamp(Math.floor((z-768)*height/4096),0,height-1)
  const k=(i+j*width)*2
  const f=clamp((data[k]/255-.06)/.62,0,1)
  const strength=f*f*(3-2*f)*data[k+1]/255
  return swell(x,z,time)+strength*(.18*Math.sin(.073*x+.242*z+1.57*time)+.079*Math.sin(-.35*x+.17*z+1.96*time))
}

export function boatMotion(scene:T.Scene,shore:T.DataTexture){
  const level=(x:number,z:number,t:number)=>seaLevel(shore,x,z,t)
  const trail=wake(scene,'Prop wash',1.45,6.6,level)
  const history:Track[]=[]
  let last:Visit['car']|undefined,lastTick=-1
  return (v:Visit,boat:Vehicle|undefined,dusk:boolean)=>{
    if(!boat&&!last)return
    const c=v.car,t=v.tick/60
    if(!boat||last!==c||v.tick-lastTick>60)history.length=0
    if(boat&&(last!==c||v.tick-lastTick>=4)){
      const stern=boat.id==='yacht'?5.4:3
      history.unshift({x:c.x-stern*Math.sin(c.heading),z:c.z+stern*Math.cos(c.heading),
        heading:c.heading,speed:clamp(c.speed/9,0,1)})
      if(history.length>26)history.pop()
      lastTick=v.tick
    }
    last=boat?c:undefined
    trail(t,dusk,i=>history[i])
    if(!boat)return
    const sin=Math.sin(c.heading),cos=Math.cos(c.heading)
    const at=(u:number,d:number)=>level(c.x+cos*u-sin*d,c.z+sin*u+cos*d,t)
    const span=boat.id==='yacht'?5:2.7
    return {y:at(0,0),pitch:Math.atan((at(0,-span)-at(0,span))/(2*span))+.045*clamp(c.speed/12,0,1),
      roll:Math.atan((at(1,0)-at(-1,0))*.5)-v.steer*.09}
  }
}
