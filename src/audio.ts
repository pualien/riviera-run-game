import {sessions} from './cooperation'
import {drivetrain} from './drivetrain'
import {harbourMix,quayCue,quayLoops,spatial} from './quayAudio'
export {spatial} from './quayAudio'
import {meetings,quayLine} from './quayLife'
import {fountainSite,marinaBell,theatreCafe} from './neighbourhoods'
import {sortingBench,lip,terraceBeat,serviceTables,servicePose,local,tableService} from './calata'
import {sheltered} from './coastalRain'
import {selected} from './fleet'
import {nearDante,trafficPose} from './piazzaTraffic'
import {imperia,person} from './imperia'
import {Radio} from './radio'
import {rain,insideShop,marketOpen} from './life'
import {isBike} from './incidents'
import type {State,Pose} from './types'
import {nearest} from './roads'

type Point=Pick<Pose,'x'|'z'>
export function streetCue(p:Point,tick:number,last:number){
  const elapsed=tick-last
  if(elapsed<=0||elapsed>=60)return
  const crossed=(period:number,at:number)=>(tick+period-at)%period<elapsed
  if(Math.hypot(p.x-marinaBell.x,p.z-marinaBell.z)<31){
    if(crossed(1379,208))return 'bell'
    if(crossed(879,531))return 'gull'
  }
  const d=Math.hypot(p.x-theatreCafe.x,p.z-theatreCafe.z)
  if(d<15&&crossed(677,98))return 'coffee'
  if(d<7){
    if(crossed(1860,153))return 'question'
    if(crossed(1860,385))return 'reply'
  }
}

// Skip the artificial closing edges of Imperia.sea.
export function nearestCoast(sea:number[],p:Point){
  let x=p.x,z=p.z,d=Infinity
  for(let i=4;i<sea.length-6;i+=2){
    const a=sea[i-2],b=sea[i-1],dx=sea[i]-a,dz=sea[i+1]-b
    const t=Math.max(0,Math.min(1,((p.x-a)*dx+(p.z-b)*dz)/(dx*dx+dz*dz||1)))
    const u=a+t*dx,w=b+t*dz,r=(u-p.x)**2+(w-p.z)**2
    if(r<d){d=r;x=u;z=w}
  }
  return {x,z,d:Math.sqrt(d)}
}

const terraceLines=[
  ['Due caffè, per favore.','Arrivano subito!'],
  ['Oggi che pesce avete?','Acciughe e orata.'],
  ['Possiamo avere il conto?','Certo, ve lo porto.'],
  ['Ancora un po’ di focaccia?','Grazie, volentieri.']
]
const bakery={x:-8.01,z:112.48}
const call='Fresh bread, warm from the oven!'
export const radioLine='The courtyard’s filling up.'
type Caption=(line:string)=>boolean

export class Sound {
  private radio=new Radio()
  private quay?:ReturnType<typeof quayLoops>
  private served?:string
  private ctx?:AudioContext
  private master!:GainNode
  private acoustic!:BiquadFilterNode
  private reflection!:GainNode
  private engine!:GainNode
  private road!:GainNode
  private wind!:GainNode
  private spray!:GainNode
  private sprayPan!:StereoPannerNode
  private wash!:GainNode
  private washPan!:StereoPannerNode
  private sampled={x:Infinity,z:Infinity}
  private coast={x:0,z:0,d:Infinity}
  private exhaust!:OscillatorNode
  private resonance!:GainNode
  private motor!:OscillatorNode
  private siren!:OscillatorNode
  private sirenGain!:GainNode
  private sirenPan!:StereoPannerNode
  private nextSirenCaption=0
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
  private speak(line:string,level:number,italian=false,reply=0){
    if(!level||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return
    // Keep dialogue on the device even if a browser offers cloud voices.
    const voices=window.speechSynthesis.getVoices().filter(v=>v.localService&&(italian?/^it\b/i:/^en\b/i).test(v.lang))
    if(!voices.length)return
    this.quiet()
    const speech=this.talking=new SpeechSynthesisUtterance(line)
    speech.voice=voices[italian?reply:line===call?1:0]??voices[0]
    speech.lang=speech.voice.lang
    speech.volume=Math.min(1,level)
    speech.onend=speech.onerror=()=>{if(this.talking===speech)this.talking=undefined}
    window.speechSynthesis.speak(speech)
  }
  start(){
    if(!window.AudioContext)return
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext()
      this.master=ctx.createGain();this.master.gain.value=0;this.acoustic=ctx.createBiquadFilter()
      this.acoustic.frequency.value=20000
      this.master.connect(this.acoustic).connect(ctx.destination)
      const bounce=ctx.createDelay(.3)
      bounce.delayTime.value=.083
      this.reflection=ctx.createGain();this.reflection.gain.value=0
      const damp=ctx.createBiquadFilter()
      damp.frequency.value=2250
      this.master.connect(bounce).connect(damp).connect(this.reflection).connect(this.acoustic)
      const channel=()=>{
        const g=ctx.createGain()
        g.gain.value=0;g.connect(this.master);return g
      }
      this.engine=channel();this.road=channel();this.wind=channel()
      this.motor=ctx.createOscillator()
      this.motor.type='triangle';this.motor.connect(this.engine);this.motor.start()
      this.exhaust=ctx.createOscillator()
      this.resonance=ctx.createGain();this.resonance.gain.value=0
      this.exhaust.connect(this.resonance).connect(this.engine)
      this.exhaust.start()
      this.siren=ctx.createOscillator();this.sirenGain=ctx.createGain();this.sirenPan=ctx.createStereoPanner()
      this.siren.type='triangle';this.sirenGain.gain.value=0
      this.siren.connect(this.sirenGain).connect(this.sirenPan).connect(this.master)
      this.siren.start()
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
      this.wash=ctx.createGain();this.wash.gain.value=0
      this.washPan=ctx.createStereoPanner()
      this.wash.connect(this.washPan).connect(this.master)
      this.spray=ctx.createGain();this.spray.gain.value=0
      this.sprayPan=ctx.createStereoPanner()
      this.spray.connect(this.sprayPan).connect(this.master)
      for(const hz of [460,1900,3450]){
        const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
        source.buffer=buffer;source.loop=true
        filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.68
        source.connect(filter).connect(hz===3450?this.spray:this.wash);source.start(0,hz/1000)
      }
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
    if(name==='blast'){this.grit(.6,970,.68);tone(48,.67,.4)}
    if(name==='punch'){this.grit(.21,430,.12);tone(83,.12,.17)}
    if(name==='returnFire'){this.grit(.24,1750,.14);tone(90,.135,.21)}
    if(name==='shot'||name==='scatter'){
      const heavy=name==='scatter'
      this.grit(.52,heavy?1500:2900,.095)
      tone(heavy?69:108,.17,.34)
      this.grit(.18,720,heavy?.52:.32)
    }
    if(name==='departure')for(const f of [95,142,191,238])tone(f,3,.14)
    if(name==='radio'){this.duck=c.currentTime+2.6;tone(880,.16,.053);this.speak(radioLine,voiceLevel)}
    if(name==='handoff'||name==='departure'||name==='impact')this.quiet()
    if(name==='handoff'){tone(440,.62,.1);tone(660,.72,.09,.19)}
    if(name==='impact'){this.grit(.66,1840,.25);tone(51,.47,.42);tone(119,.2,.16,.07);this.grit(.26,560,.55)}
    if(name==='passenger')tone(140,.21,.18)
    if(name==='curb'||name==='entered'||name==='exited')tone(65,.32,.3)
    if(name==='horn'){tone(415,.22,.11);tone(523,.22,.09);tone(415,.16,.1,.26);tone(523,.16,.08,.26)}
  }
  say(line:string,voiceLevel=0){
    if(voiceLevel&&line)this.speak(line,voiceLevel)
  }
  update(s:State,volume:number,yaw:number,voices:boolean,caption:Caption,station=0,music=.5,precipitation=0,reduced=false){
    const c=this.ctx,t=c?.currentTime??0
    const visit=s.imperia?.active?s.imperia:undefined
    const driving=visit?visit.driving:s.seated
    const p=visit?person(visit):s.seated?s.van:s.foot
    const v=driving?Math.abs(p.speed):0
    if(c)this.master.gain.setTargetAtTime(volume,t,.04)
    if(!volume||!voices)this.quiet()
    const inside=visit?!!visit.career?.room:insideShop(s)
    const submerged=(visit?.town?.depth??0)>.35
    if(c){
      this.acoustic.frequency.setTargetAtTime(submerged?540:inside?10500:19500,t,.14)
      this.reflection.gain.setTargetAtTime(inside?.19:submerged?.07:visit&&sheltered(p.x,p.z)?.13:.025,t,.1)
      if(submerged&&visit&&Math.floor(visit.tick/68)!==Math.floor(this.lastTick/68))this.grit(.16,410,.44,.2)
    }
    const stall=spatial(p,yaw,bakery,inside)
    if(!visit&&s.phase!=='results'&&stall.d<11&&marketOpen(s)&&!rain(s)&&s.worldTick>=this.nextCall&&caption('Forno · '+call)){
      this.nextCall=s.worldTick+60*45
      if(voices)this.speak(call,volume*stall.volume)
      if(c)this.grit(.16*stall.volume,1420,.19,stall.pan)
    }
    const passing=inside?[]:visit?.motorists??[]
    const traffic=passing.map(a=>({x:a.x,z:a.z,heading:a.heading,speed:a.speed}))
    if(visit?.town&&!inside){
      for(const unit of visit.town.responders)traffic.push({x:unit.x,z:unit.z,heading:unit.heading,speed:unit.arrived?0:12})
      if(visit.town.transit)traffic.push({x:p.x,z:p.z,heading:p.heading,speed:12})
    }
    if(visit&&nearDante(p))for(const car of visit.traffic??[])traffic.push({...trafficPose(car.travel),speed:car.speed})
    if(visit){
      const cue=streetCue(p,visit.tick,this.lastTick)
      if(cue){
        const pos=spatial(p,yaw,cue==='bell'||cue==='gull'?marinaBell:theatreCafe)
        const level=pos.volume*(driving?.4:1)
        if(cue==='question'||cue==='reply'){
          const line=cue==='question'?'A che ora comincia lo spettacolo?':'Alle nove, al Cavour.'
          if(!driving&&!this.talking&&t>=this.duck&&caption(line)&&voices)
            this.speak(line,volume*level*.46,true,Number(cue==='reply'))
        }else if(c&&volume){
          if(cue==='coffee')this.crockery(c,pos.pan,level)
          if(cue==='gull')this.gull(c,pos.pan,level)
          if(cue==='bell')this.chime(c,pos.pan,level,[[635,.04,0],[1292,.019,0],[1938,.013,.008],[635,.018,.42]],.85)
        }
      }
    }
    const room=visit?.career?.room
    const elapsed=(visit?.tick??0)-this.lastTick
    if(room?.shop&&c&&volume&&elapsed>0&&elapsed<60){
      // Interior camera faces the counter, independent of street yaw.
      const bakery=room.shop==='bakery'
      const pos=spatial(room,0,{x:bakery?-1.55:1.55,z:-2})
      if(room.served&&room.served!==this.served){
        this.grit(.12,510,.16,0)
        this.crockery(c,0,.92)
      }else if(visit!.tick%(bakery?697:511)<elapsed){
        if(bakery){
          this.grit(.16*pos.volume,730,.42,pos.pan)
          this.chime(c,pos.pan,pos.volume,[[316,.028,.25],[814,.013,.26],[1230,.012,.29]],.32)
        }else{
          this.crockery(c,pos.pan,pos.volume)
          this.chime(c,pos.pan,pos.volume,[[2400,.016,.39],[3060,.012,.44]],.23)
        }
      }
    }
    this.served=room?.served
    const alongQuay=visit&&!inside&&p.x>2431&&p.x<2805&&Math.abs(p.z-lip(p.x))<42
    if(c&&volume&&alongQuay){
      this.quay??=quayLoops(c,this.master)
      this.quay(harbourMix(p,yaw,visit.tick/60,driving,reduced))
    }else this.quay?.()
    if(visit&&!inside&&local(p)){
      traffic.push(...visit.quayTraffic??[])
      const event=!reduced&&quayCue(visit.tick,this.lastTick)
      if(event){
        const deck=event==='deck'||(event==='latch'&&visit.tick%1920<120)
        const pos=spatial(p,yaw,deck?{x:2622.5,z:lip(2623)+2.76}:sortingBench)
        const level=pos.volume*(driving?.36:1)
        if(event==='order'||event==='reply'){
          const reply=event==='reply'
          const text=reply?'Appena sbarcate!':'Sono di oggi le acciughe?'
          if(!driving&&pos.d<7&&!this.talking&&t>=this.duck&&caption(text)&&voices)
            this.speak(text,volume*level*.54,true,Number(reply))
        }else if(c&&volume&&pos.d<26){
          if(event==='latch')this.chime(c,pos.pan,level,[[847,.031,0],[1832,.014,.032],[513,.024,.094]],.22)
          else{
            this.grit(.24*level,event==='lid'?840:460,.22,pos.pan)
            this.chime(c,pos.pan,level,[[event==='deck'?128:194,.05,0],[378,.025,.034],[745,.012,.078]],.14)
          }
        }
      }
      if(elapsed>0&&elapsed<60){
        if(!driving&&!this.talking&&t>=this.duck){
          for(let i=0;i<meetings.length;i++){
            const line=quayLine(i,visit.tick,this.lastTick)
            if(!line)continue
            const pos=spatial(p,yaw,line.point)
            if(pos.d<6&&caption(line.text)&&voices)this.speak(line.text,volume*pos.volume*.46,true,line.speaker)
          }
          serviceTables.forEach((table,i)=>{
            const pos=spatial(p,yaw,table)
            if(pos.d>7)return
            const {reply,offset,round}=terraceBeat(visit.tick,i)
            if(offset<0||offset>=elapsed)return
            const line=terraceLines[(i+Math.floor(round/2))%terraceLines.length][reply]
            if(caption(line)&&voices)this.speak(line,volume*pos.volume*.46,true,reply)
          })
        }
        if(c&&volume&&visit.tick%731<elapsed){
          const x=2624+13*Math.sin(visit.tick/178)
          const pos=spatial(p,yaw,{x,z:lip(x)+3})
          if(pos.d<31)this.gull(c,pos.pan,pos.volume*(driving?.4:1),Math.floor(visit.tick/731))
        }
      }
      traffic.push({...servicePose(visit.delivery??122),speed:visit.deliverySpeed??0})
      if(c&&volume&&visit.tick>this.lastTick&&visit.tick-this.lastTick<60){
        serviceTables.forEach((table,i)=>{
          const pos=spatial(p,yaw,table)
          if(pos.d>17)return
          const now=tableService(visit.tick/60,i),prev=tableService(this.lastTick/60,i)
          if(now.serve>=.98&&prev.serve<.98)this.crockery(c,pos.pan,pos.volume*(driving?.34:1))
        })
      }
    }
    const voicesNear=traffic.map(a=>({...a,...spatial(p,yaw,a,sheltered(p.x,p.z))})).sort((a,b)=>a.d-b.d)
    // Captions also work in browsers without Web Audio.
    for(let i=0;i<2;i++){
      const sound=this.scooters[i]
      if(visit){
        const car=voicesNear[i]
        sound?.gain.gain.setTargetAtTime(car?car.volume*(.009+.0025*car.speed):0,t,.09)
        if(car&&sound){
          const forward=(p.x-car.x)*Math.sin(car.heading)-(p.z-car.z)*Math.cos(car.heading)
          const radial=car.speed*forward/Math.max(1,car.d)
          sound.pan.pan.setTargetAtTime(car.pan,t,.08)
          sound.osc.frequency.setTargetAtTime((39+car.speed*4.8)*343/(343-radial),t,.095)
        }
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
    if(!c){this.lastTick=visit?.tick??s.worldTick;return}
    const listening=driving||!visit&&s.shore.ride
    this.radio.tune(c,this.master,station,listening?music*((t<this.duck||this.talking) ? .12 : .42):0)
    const ride=visit?selected(visit):undefined
    const motorType:OscillatorType=ride?.category==='Motorbikes'?'sawtooth':ride?.category==='Planes'||ride?.category==='Helicopters'?'sine':'triangle'
    if(this.motor.type!==motorType)this.motor.type=motorType
    const engine=drivetrain(p.speed)
    const load=visit?.engineLoad??0
    // Four cylinders firing once per two revolutions.
    let motorHz=engine.rpm/30
    let motorLevel=driving?.044+engine.rpm*.000012+.074*load:0
    if(ride?.pedal){
      motorLevel=0
    }else if(ride?.boat){
      motorHz=34+Math.min(v,30)*2.1
      motorLevel=driving?.085+Math.min(v,30)*.0035:0
    }else if(ride?.category==='Planes'){
      motorHz=76+Math.min(v,95)*1.35
      motorLevel=driving?.075+Math.min(v,95)*.0015:0
    }else if(ride?.category==='Helicopters'){
      const chop=.6+.4*Math.sin(t*56)
      motorHz=31+Math.min(v,60)*.9
      motorLevel=driving?(.09+Math.min(v,60)*.0015)*chop:0
    }else if(ride?.category==='Motorbikes'){
      motorHz=58+(v*9)%64+Math.min(v,16)*2.4
      motorLevel=driving?.045+Math.min(v,44)*.002:0
    }
    this.exhaust.frequency.setTargetAtTime(motorHz*2,t,.065)
    this.resonance.gain.setTargetAtTime((motorType==='triangle'&&!ride?.boat) ? .12+.43*load : 0,t,.045)
    const hit=visit?.metalHit
    if(driving&&hit&&elapsed>0&&elapsed<12&&hit.tick>this.lastTick&&hit.tick<=visit.tick){
      const level=Math.min(1,v/13)
      this.grit(.16*level,440,.095,hit.side*.74)
      this.chime(c,hit.side*.74,level,[[118,.067,0],[347,.018,.009]],.094)
    }
    this.motor.frequency.setTargetAtTime(motorHz,t,.08)
    this.engine.gain.setTargetAtTime(motorLevel,t,.08)
    const patrol=visit?.career?.patrol
    const emergency=visit?.town?.responders.find(a=>!a.arrived&&a.kind!=='backup')
    const source=patrol&&patrol.close>=0?patrol.car:emergency??(visit?sessions.get(visit)?.peer?.patrol:undefined)
    if(visit&&source){
      const sp=spatial(p,yaw,source,inside||sheltered(p.x,p.z))
      let muffled=false
      if(sp.d<34)for(let k=1;k<sp.d;k+=2){
        if(imperia.blocked(p.x+(source.x-p.x)*k/sp.d,p.z+(source.z-p.z)*k/sp.d)){muffled=true;break}
      }
      this.siren.frequency.setTargetAtTime(Math.floor(t*1.6)%2?840:630,t,.03)
      this.sirenGain.gain.setTargetAtTime(sp.volume*(muffled?.019:.085),t,.06)
      this.sirenPan.pan.setTargetAtTime(sp.pan,t,.06)
      if(visit.tick>=this.nextSirenCaption&&sp.d<60){
        this.nextSirenCaption=visit.tick+360
        caption(source===emergency?'[Emergency siren]':'[Police siren]')
      }
    }else{
      this.sirenGain.gain.setTargetAtTime(0,t,.06)
    }
    if(visit&&imperia&&Math.hypot(p.x-this.sampled.x,p.z-this.sampled.z)>2){
      this.sampled={x:p.x,z:p.z}
      this.coast=nearestCoast(imperia.sea,p)
    }
    const shore=spatial(p,yaw,this.coast)
    const wash=visit?Math.max(0,1-this.coast.d/90)**2*(ride?.boat?1.35:1):0
    const swell=.64+.24*Math.cos(t*1.41)+.12*Math.sin(t*2.35)
    // Quay walls shelter the basin. Fade the open-coast noise under local ripples.
    const basin=alongQuay?Math.min(1,(p.x-2431)/34,(2805-p.x)/34,(42-Math.abs(p.z-lip(p.x)))/17):0
    this.wash.gain.setTargetAtTime(wash*swell*(1-.82*basin)*(inside?.035:driving?.12:.23),t,.26)
    this.washPan.pan.setTargetAtTime(shore.pan*.78,t,.22)
    const spray=visit&&nearDante(p)?spatial(p,yaw,fountainSite):undefined
    this.spray.gain.setTargetAtTime((spray?.volume??0)*(driving?.13:.34)*(1+.075*Math.sin((visit?.tick??0)/60*3.1)),t,.15)
    this.sprayPan.pan.setTargetAtTime(spray?.pan??0,t,.09)
    const rainfall=visit?precipitation*(sheltered(p.x,p.z)?.22:1):rain(s)
    this.road.gain.setTargetAtTime(v*.011+rainfall*(inside?.032:.173),t,.075)
    const market=visit?false:nearest(p.x,p.z).road==='market'
    this.wind.gain.setTargetAtTime((1-.57*basin)*(inside?.016:market?.036:(ride?.air?.18:.13)+.033*Math.sin(t*1.35))*(t<this.duck?.63:1),t,.18)
    const dt=Math.max(0,Math.min(.1,((visit?.tick??s.worldTick)-this.lastTick)/60))
    this.lastTick=visit?.tick??s.worldTick
    if(!driving&&!visit?.swimming&&p.speed>.1){
      this.stride+=p.speed*dt/(p.speed>2.6?1.245:.705)
      if(this.stride>=1){
        this.stride%=1
        this.grit(p.speed>2.6?.14:.077,p.z>=208?490:1050,.145)
      }
    }
    if(visit)return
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
  private gull(c:AudioContext,side:number,level:number,call=0){
    const t=c.currentTime,voice=c.createOscillator(),gain=c.createGain(),pan=c.createStereoPanner()
    voice.type='triangle'
    pan.pan.value=side
    voice.connect(gain).connect(pan).connect(this.master)
    const pitch=1+.088*Math.sin(call*7.6)
    for(let i=0;i<(call%3===1?1:2);i++){
      const start=t+i*(.53+.046*Math.cos(call)),hz=pitch*(i?.89:1)
      voice.frequency.setValueAtTime(731*hz,start)
      voice.frequency.exponentialRampToValueAtTime(1290*hz,start+.078)
      voice.frequency.exponentialRampToValueAtTime(1100*hz,start+.16)
      voice.frequency.exponentialRampToValueAtTime(1160*hz,start+.21)
      voice.frequency.exponentialRampToValueAtTime(612*hz,start+.4)
      gain.gain.setValueAtTime(.00001,start)
      gain.gain.linearRampToValueAtTime((i?.014:.022)*level,start+.08)
      gain.gain.exponentialRampToValueAtTime(.00001,start+.43)
    }
    this.tones.add(voice)
    voice.onended=()=>{this.tones.delete(voice);voice.disconnect();gain.disconnect();pan.disconnect()}
    voice.start(t);voice.stop(t+1.02)
  }
  private crockery(c:AudioContext,side:number,volume:number){
    this.chime(c,side,volume,[[1750,.024,0],[3140,.009,0],[2110,.015,.083]],.19)
  }
  private chime(c:AudioContext,side:number,volume:number,partials:number[][],span:number){
    const pan=c.createStereoPanner()
    pan.pan.value=side
    pan.connect(this.master)
    const t=c.currentTime
    let active=0
    for(const [hz,level,delay] of partials){
      const tone=c.createOscillator(),gain=c.createGain()
      tone.frequency.value=hz
      tone.connect(gain).connect(pan)
      gain.gain.setValueAtTime(.0001,t+delay)
      gain.gain.linearRampToValueAtTime(volume*level,t+delay+.003)
      gain.gain.exponentialRampToValueAtTime(.0001,t+delay+span)
      this.tones.add(tone)
      active++
      tone.onended=()=>{
        this.tones.delete(tone);tone.disconnect();gain.disconnect()
        if(!--active)pan.disconnect()
      }
      tone.start(t+delay);tone.stop(t+delay+span+.01)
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
    this.quay?.();this.served=undefined
    this.duck=this.stride=this.nextCall=this.nextScooter=this.nextSirenCaption=0
  }
  dispose(){this.quiet();void this.ctx?.close()}
}
