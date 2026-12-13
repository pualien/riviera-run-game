import {person} from './imperia'
import {Radio} from './radio'
import {rain,insideShop,marketOpen} from './life'
import {isBike} from './incidents'
import type {State,Pose} from './types'
import {nearest} from './roads'

type Point=Pick<Pose,'x'|'z'>
export function spatial(listener:Point,yaw:number,source:Point,indoors=false){
  const x=source.x-listener.x,z=source.z-listener.z,d=Math.hypot(x,z)
  const side=(x*Math.cos(yaw)+z*Math.sin(yaw))/Math.max(1,d)
  const volume=(indoors?.16:1)*Math.max(0,1-d/34)**2
  return {d,pan:Math.max(-1,Math.min(1,side)),volume}
}

const bakery={x:-8.01,z:112.48}
const call='Fresh bread, warm from the oven!'
export const radioLine='The courtyard’s filling up.'
type Caption=(line:string)=>boolean

export class Sound {
  private radio=new Radio()
  private ctx?:AudioContext
  private master!:GainNode
  private engine!:GainNode
  private road!:GainNode
  private wind!:GainNode
  private motor!:OscillatorNode
  private seconds=0
  private stride=0
  private lastTick=0
  private surf!:AudioBuffer
  private duck=0
  private tones=new Set<OscillatorNode>()
  private scooters:{osc:OscillatorNode,gain:GainNode,pan:StereoPannerNode}[]=[]
  private nextCall=0
  private nextScooter=0
  private talking?:SpeechSynthesisUtterance
  private quiet(){
    if(this.talking)window.speechSynthesis.cancel()
    this.talking=undefined
  }
  private speak(line:string,level:number){
    if(!level||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return
    // Keep dialogue on the device even if a browser offers cloud voices.
    const voices=window.speechSynthesis.getVoices().filter(v=>v.localService&&/^en\b/i.test(v.lang))
    if(!voices.length)return
    this.quiet()
    const speech=this.talking=new SpeechSynthesisUtterance(line)
    speech.voice=voices[line===call?1:0]??voices[0]
    speech.lang=speech.voice.lang
    speech.volume=Math.min(1,level)
    speech.onend=speech.onerror=()=>{if(this.talking===speech)this.talking=undefined}
    window.speechSynthesis.speak(speech)
  }
  start(){
    if(!window.AudioContext)return
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext()
      this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination)
      const channel=()=>{
        const g=ctx.createGain()
        g.gain.value=0;g.connect(this.master);return g
      }
      this.engine=channel();this.road=channel();this.wind=channel()
      this.motor=ctx.createOscillator()
      this.motor.type='triangle';this.motor.connect(this.engine);this.motor.start()
      window.speechSynthesis?.getVoices()
      for(let i=0;i<2;i++){
        const osc=ctx.createOscillator(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
        const filter=ctx.createBiquadFilter()
        osc.type='sawtooth';filter.frequency.value=570;gain.gain.value=0
        osc.connect(filter).connect(gain).connect(pan).connect(this.master)
        osc.start()
        this.scooters.push({osc,gain,pan})
      }
      const buffer=this.surf=ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate)
      const wave=buffer.getChannelData(0)
      for(let j=0;j<wave.length;j++)wave[j]=Math.random()*2-1
      for(const [gain,frequency] of [[this.road,860],[this.wind,365]] as const){
        const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
        src.buffer=buffer;src.loop=true
        filter.frequency.value=frequency
        src.connect(filter);filter.connect(gain);src.start()
      }
    }
    void this.ctx.resume().catch(()=>{})
  }
  cue(name:string,voiceLevel=0){
    const c=this.ctx
    if(!c)return
    const tone=(freq:number,duration:number,level:number,delay=0)=>{
      const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+delay
      o.frequency.value=freq
      o.connect(g);g.connect(this.master)
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+duration*.13)
      g.gain.exponentialRampToValueAtTime(.0001,t+duration)
      o.start(t);o.stop(t+duration)
      this.tones.add(o)
      o.onended=()=>{this.tones.delete(o);g.disconnect();o.disconnect()}
    }
    if(name==='departure')for(const f of [95,142,191,238])tone(f,3,.14)
    if(name==='radio'){this.duck=c.currentTime+2.6;tone(880,.16,.053);this.speak(radioLine,voiceLevel)}
    if(name==='handoff'||name==='departure'||name==='impact')this.quiet()
    if(name==='handoff'){tone(440,.62,.1);tone(660,.72,.09,.19)}
    if(name==='impact'){this.grit(.66,1840,.25);tone(51,.47,.42);tone(119,.2,.16,.07);this.grit(.26,560,.55)}
    if(name==='passenger')tone(140,.21,.18)
    if(name==='curb'||name==='entered'||name==='exited')tone(65,.32,.3)
  }
  update(s:State,volume:number,yaw:number,voices:boolean,caption:Caption,station=0,music=.5){
    const c=this.ctx,t=c?.currentTime??0
    const city=s.city?.active?s.city:undefined
    const visit=s.imperia?.active?s.imperia:undefined
    const driving=visit?visit.driving:city?city.driving>=0:s.seated
    const p=visit?person(visit):city?city.cars[city.driving]??city.foot:s.seated?s.van:s.foot
    const v=driving?Math.abs(p.speed):0
    if(c)this.master.gain.setTargetAtTime(volume,t,.04)
    if(!volume||!voices)this.quiet()
    const inside=!visit&&!city&&insideShop(s)
    const stall=spatial(p,yaw,bakery,inside)
    if(!visit&&!city&&s.phase!=='results'&&stall.d<11&&marketOpen(s)&&!rain(s)&&s.worldTick>=this.nextCall&&caption('Forno · '+call)){
      this.nextCall=s.worldTick+60*45
      if(voices)this.speak(call,volume*stall.volume)
      if(c)this.grit(.16*stall.volume,1420,.19,stall.pan)
    }
    // Captions also work in browsers without Web Audio.
    for(let i=0;i<2;i++){
      const sound=this.scooters[i]
      if(visit){sound?.gain.gain.setTargetAtTime(0,t,.05);continue}
      if(city&&sound){
        const u=city.units[i]
        const pos=spatial(p,yaw,u)
        sound.gain.gain.setTargetAtTime(city.wanted>i?pos.volume*.023:0,t,.08)
        sound.osc.frequency.setTargetAtTime(460+135*Math.sin(t*5+i),t,.045)
        sound.pan.pan.setTargetAtTime(pos.pan,t,.04)
        continue
      }
      const bike=s.actors.find(a=>isBike(a)&&a.id===(i?'07':'06'))
      if(!bike){sound?.gain.gain.setTargetAtTime(0,t,.05);continue}
      const pos=spatial(p,yaw,bike,inside)
      const approach=((p.x-bike.x)*Math.sin(bike.heading)-(p.z-bike.z)*Math.cos(bike.heading))/Math.max(1,pos.d)
      sound?.gain.gain.setTargetAtTime(pos.volume*(.024+.006*bike.speed),t,.045)
      sound?.pan.pan.setTargetAtTime(pos.pan,t,.04)
      sound?.osc.frequency.setTargetAtTime((76+10*bike.speed)*(1+approach*bike.speed/160),t,.04)
      if(pos.d<6&&bike.speed>2&&approach>0&&s.worldTick>=this.nextScooter&&s.phase!=='results'){
        this.nextScooter=s.worldTick+720
        caption(Math.abs(pos.pan)<.3?'[Scooter approaching]':pos.pan<0?'[Scooter on the left]':'[Scooter on the right]')
      }
    }
    if(!c)return
    const listening=driving||city?.shuttle||!city&&s.shore.ride
    this.radio.tune(c,this.master,station,listening?music*((t<this.duck||this.talking) ? .12 : .42):0)
    this.motor.frequency.setTargetAtTime(43+(v*7)%58+Math.min(v,11)*3,t,.08)
    this.engine.gain.setTargetAtTime(driving?.071+v*.003:0,t,.08)
    this.road.gain.setTargetAtTime(v*.011+rain(s)*(inside?.032:.173),t,.075)
    const market=visit?false:city?p.x<0&&p.z<0:nearest(p.x,p.z).road==='market'
    this.wind.gain.setTargetAtTime((market?.036:.13+.033*Math.sin(t*1.35))*(t<this.duck?.63:1),t,.18)
    const dt=Math.max(0,Math.min(.1,((city?.tick??s.worldTick)-this.lastTick)/60))
    this.lastTick=city?.tick??s.worldTick
    if(!driving&&p.speed>.1){
      this.stride+=p.speed*dt/(p.speed>2.6?1.245:.705)
      if(this.stride>=1){
        this.stride%=1
        this.grit(p.speed>2.6?.14:.077,p.z>=208?490:1050,.145)
      }
    }
    const cycle=Math.floor(t/(market?6.5:12))
    if(cycle!==this.seconds){
      this.seconds=cycle
      if(market)this.grit(.13,380,.75)
      const bell=c.createOscillator(),gain=c.createGain()
      bell.type='sine'
      bell.connect(gain);gain.connect(this.master)
      const freq=market?590:1250
      bell.frequency.setValueAtTime(freq,t)
      bell.frequency.exponentialRampToValueAtTime(freq*(market?1.48:.58),t+.29)
      gain.gain.setValueAtTime(.0001,t)
      gain.gain.linearRampToValueAtTime(market?.028:.014,t+.086)
      gain.gain.exponentialRampToValueAtTime(.0001,t+.52)
      bell.start(t);bell.stop(t+.54)
      this.tones.add(bell)
      bell.onended=()=>{this.tones.delete(bell);bell.disconnect();gain.disconnect()}
    }
  }
  private grit(volume:number,hz:number,span:number,side=0){
    const c=this.ctx!,t=c.currentTime
    const src=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain()
    src.buffer=this.surf
    filter.frequency.value=hz
    const pan=c.createStereoPanner()
    pan.pan.value=side
    src.connect(filter).connect(amp).connect(pan).connect(this.master)
    amp.gain.setValueAtTime(volume,t)
    amp.gain.exponentialRampToValueAtTime(.0001,t+span)
    src.start(t,t%5,span)
    src.onended=()=>{src.disconnect();filter.disconnect();amp.disconnect();pan.disconnect()}
  }
  pause(){this.quiet();void this.ctx?.suspend().catch(()=>{})}
  clear(){
    this.quiet()
    for(const o of this.tones)o.stop()
    this.duck=this.stride=this.nextCall=this.nextScooter=0
  }
  dispose(){this.quiet();void this.ctx?.close()}
}
