import {lip,sortingBench} from './calata'
import {landingCycle} from './landing'
import {swell} from './tide'
import type {XY as Point} from './imperia'

export function spatial(listener:Point,yaw:number,source:Point,indoors=false){
  const x=source.x-listener.x,z=source.z-listener.z,d=Math.hypot(x,z)
  const side=(x*Math.cos(yaw)+z*Math.sin(yaw))/Math.max(1,d)
  const volume=(indoors?.16:1)*Math.max(0,1-d/34)**2
  return {d,pan:Math.max(-1,Math.min(1,side)),volume}
}

const trawler={x:2623,z:lip(2623)+3.6}
const landingEvents=[
  [1,'latch'],[10,'setDown'],[11.55,'order'],[15,'reply'],[20,'lid'],[22,'latch'],[31,'deck']
] as const

// Only fire shots crossed by a normal frame. Seeking or reloading a save
// must not replay all the contacts from an earlier part of the trip.
export function quayCue(tick:number,last:number){
  const elapsed=tick-last
  if(elapsed<=0||elapsed>=60)return
  const phase=tick%(32*60)
  for(const [second,cue] of landingEvents){
    const age=phase-Math.round(second*60)
    if(age>=0&&age<elapsed)return cue
  }
}

export function harbourMix(p:Point,yaw:number,seconds:number,driving=false,reduced=false){
  const boat=spatial(p,yaw,trawler)
  const {across,t}=landingCycle(seconds,reduced)
  const trolley=spatial(p,yaw,{
    x:2622.5+across*(sortingBench.x-.225-2622.5),
    z:trawler.z-.84+across*(sortingBench.z+.418-trawler.z+.84)
  })
  // Normalized derivative of the hoist's smoothstep, including the short
  // release stroke after the tray touches down.
  const motor=(start:number,end:number)=>{
    const u=(t-start)/(end-start)
    return u<=0||u>=1?0:4*u*(1-u)
  }
  const travel=motor(4,8)+motor(24,28)
  const lift=motor(1,4)+motor(8,10)+motor(22,24)+motor(28,31)+.54*(motor(10,11)+motor(21,22))
  const power=reduced?0:lift+.65*travel
  const cab=driving?.36:1
  const water={x:Math.min(2770,Math.max(2465,p.x)),z:0}
  water.z=lip(water.x)+.8
  const edge=spatial(p,yaw,water)
  const crest=.5+.5*swell(water.x,water.z,seconds)/.053
  return {
    diesel:{pan:boat.pan,gain:cab*boat.volume*(.124+.022*power),rate:1+.027*power},
    winch:{pan:trolley.pan,gain:cab*trolley.volume*power*.058,rate:.76+.34*lift+.15*travel},
    water:{pan:edge.pan*.78,gain:cab*edge.volume*(.068+.22*crest**2),rate:.78+.36*crest}
  }
}

// Four seconds, with an integer number of revolutions and modulation
// cycles. Fire two uneven exhaust pulses per turn and let the block ring.
export function machinery(kind:'diesel'|'winch',rate=16000){
  const samples=new Float32Array(rate*4),tau=2*Math.PI
  for(let i=0;i<samples.length;i++){
    const t=i/rate,phase=t*tau
    if(kind==='diesel'){
      const crank=12.5*t+.038*Math.sin(phase*1.25)+.021*Math.sin(phase*.5)
      const beat=2*crank,decay=Math.exp(-4.3*(beat-Math.floor(beat)))
      const pulse=decay*(.83+.17*Math.cos(crank*tau))
      samples[i]=.28*Math.sin(tau*beat*2)+.18*Math.sin(tau*beat*3)+
        pulse*(.46*Math.sin(tau*beat*5)+.19*Math.sin(tau*beat*13)+.085*Math.sin(tau*beat*29))
    }else{
      const shaft=phase*43+.13*Math.sin(phase*2)
      samples[i]=.33*Math.sin(shaft*3)+(.3+.08*Math.sin(shaft))*Math.sin(shaft*11)+
        .097*Math.sin(shaft*23)+.042*Math.sin(shaft*38)
    }
  }
  // The asymmetrical firing envelope introduces a small DC offset.
  const mean=samples.reduce((sum,v)=>sum+v,0)/samples.length
  for(let i=0;i<samples.length;i++)samples[i]-=mean
  return samples
}

// Small bubbles resonate at different pitches as water slaps the wall.
// Wrap each decay across the loop boundary rather than chopping the tail.
export function lapping(rate=16000){
  const water=new Float32Array(7*rate)
  let seed=1817
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<1400;i++){
    const start=Math.floor(rand()*water.length),hz=215+rand()**2*2580
    const weight=(.018+.12*rand()**5)*Math.sqrt(510/hz)
    const duration=.046+23/hz
    for(let k=0;k<rate*duration;k++){
      const t=k/rate
      const decay=Math.exp(-6*t/duration)*(1-Math.exp(-t*1700))
      water[(start+k)%water.length]+=weight*decay*Math.sin(Math.PI*2*hz*t*(1+.58*t))
    }
  }
  return water
}

export function quayLoops(c:AudioContext,master:GainNode){
  function loop(kind:'diesel'|'winch'|'water'){
    const source=c.createBufferSource(),gain=c.createGain(),pan=c.createStereoPanner()
    const samples=kind==='water'?lapping():machinery(kind)
    source.buffer=c.createBuffer(1,samples.length,16000)
    source.buffer.copyToChannel(samples,0)
    source.connect(gain)
    source.loop=true
    gain.gain.value=0
    gain.connect(pan).connect(master)
    source.start()
    return {gain,pan,source,kind}
  }
  const loops=[loop('diesel'),loop('winch'),loop('water')]
  let silent=true
  return (mix?:ReturnType<typeof harbourMix>)=>{
    if(!mix&&silent)return
    silent=!mix
    const t=c.currentTime
    for(const {gain,pan,source,kind} of loops){
      const params=mix?.[kind]
      gain.gain.setTargetAtTime(params?.gain??0,t,.072)
      if(!params)continue
      pan.pan.setTargetAtTime(params.pan,t,.06)
      source.playbackRate.setTargetAtTime(params.rate,t,.09)
    }
  }
}
