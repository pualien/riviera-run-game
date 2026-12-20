import {MathUtils} from 'three'
import {angle,clamp} from './motion'
import type {XY} from './imperia'

const ease=MathUtils.smoothstep
type Observer=XY&{heading:number}
type Cue='passer'|'speaker'|'greeting'|'work'|'plate'
const priority={passer:1,speaker:2,greeting:2.5,work:1.45,plate:3}

// Rank only actors submitted by the visible scene. Reuse the selection
// object every frame and favour the current subject in a close group.
export class CourierFocus{
  private observer!:Observer
  private previous=-1
  private score=0
  id=-1
  yaw=0
  pitch=0
  smile=0
  squint=0

  begin(observer:Observer,squint=0){
    this.observer=observer
    this.previous=this.id
    this.id=-1
    this.score=this.yaw=this.pitch=this.smile=0
    this.squint=squint
  }

  notice(id:number,p:XY,cue:Cue,eyeHeight=1.62){
    const dx=p.x-this.observer.x,dz=p.z-this.observer.z
    const radius=cue==='passer'?3.2:5.2
    if(Math.abs(dx)>radius||Math.abs(dz)>radius)return
    const d=Math.hypot(dx,dz)
    if(d<.32||d>=radius)return
    const yaw=angle(Math.atan2(dx,-dz)-this.observer.heading)
    const visible=1-ease(Math.abs(yaw),1.05,1.52)
    const strength=visible*(1-ease(d,radius*.55,radius))
    const score=strength*priority[cue]*(id===this.previous?1.22:1)/(1+.23*d)
    if(score<=this.score)return
    this.id=id
    this.score=score
    this.yaw=clamp(yaw,-1.05,1.05)*strength
    this.pitch=clamp(Math.atan2(eyeHeight-1.65,d),-.45,.22)*strength
    this.smile=strength*(cue==='greeting'?1:cue==='speaker'?.58:cue==='passer'?.26:0)
  }
}

export function eyeExposure(heading:number,sun:XY,cloud:number,night:number,rain:number,sheltered:boolean){
  if(sheltered)return 0
  const forward=Math.sin(heading)*sun.x-Math.cos(heading)*sun.z
  const glare=ease(forward,.7,.98)*(1-cloud)*(1-night)
  return Math.max(.83*glare,.65*rain)
}

// Eyes acquire a subject before the neck turns. Release the look after a
// short exchange, even when the player stands still beside the same person.
export function expression(){
  let subject=-1,age=0
  const pose={eyes:0,yaw:0,pitch:0,smile:0,squint:0,attention:0}
  return (dt:number,focus:CourierFocus|undefined,run:number,reset:boolean)=>{
    if(reset){
      subject=-1;age=0
      pose.eyes=pose.yaw=pose.pitch=pose.smile=pose.squint=pose.attention=0
      return pose
    }
    if(dt<=0)return pose
    const id=focus?.id??-1
    if(subject!==id){subject=id;age=0}
    age+=dt
    const attention=id<0?0:(1-ease(age,1.35,2.3))*(1-run)
    const yaw=(focus?.yaw??0)*attention
    const pitch=(focus?.pitch??0)*attention
    const response=1-Math.exp(-dt*7)
    pose.eyes+=(yaw-pose.eyes)*(1-Math.exp(-dt*24))
    pose.yaw+=(yaw*.78-pose.yaw)*response
    pose.pitch+=(pitch-pose.pitch)*response
    pose.attention+=(attention-pose.attention)*response
    const smile=(focus?.smile??0)*attention*ease(age,.12,.43)
    pose.smile+=(smile-pose.smile)*(1-Math.exp(-dt*5))
    pose.squint+=((focus?.squint??0)-pose.squint)*response
    return pose
  }
}
