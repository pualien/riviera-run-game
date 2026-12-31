import {Cooperation,partner,status,type Binding} from './cooperation'
import {sharedStreet,type Driver} from './cityTraffic'
import {person,withinCoast,type Visit} from './imperia'
import {fleet} from './fleet'

// Loss-tolerant traffic poses and a separate ordered event stream.
export type Guest={x:number,z:number,heading:number,speed:number,altitude:number,ride:string,gesture:number,wear?:number,braking?:boolean}
export function readGuest(data:unknown):Guest|undefined{
  if(typeof data!=='string'||data.length>300)return
  try{
    const a=JSON.parse(data)
    if(!Array.isArray(a)||a.length!==7)return
    const [x,z,heading,speed,altitude,ride,gesture]=a
    if(![x,z,heading,speed,altitude,gesture].every(Number.isFinite))return
    if(!withinCoast(x,z)||Math.abs(heading)>1e5||Math.abs(speed)>130||altitude<0||altitude>1000)return
    if(ride!==''&&ride!=='lampo'&&!fleet.some(f=>f.id===ride))return
    return {x,z,heading,speed,altitude,ride,gesture}
  }catch{return}
}
export function readStreet(rows:unknown,host:Guest){
  if(!Array.isArray(rows)||rows.length>9)return
  const cars:Driver[]=[]
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==9||!row.every(Number.isFinite))return
    const [slot,x,z,heading,speed,travel,steer,brake,kind]=row
    if(!Number.isInteger(slot)||slot<0||slot>=9||cars.some(c=>c.slot===slot)||
      Math.hypot(x-host.x,z-host.z)>140||Math.abs(heading)>1e5||Math.abs(speed)>50||
      Math.abs(travel)>1e9||Math.abs(steer)>2||![0,1,2].includes(kind))return
    cars.push({slot,x,z,heading,speed,travel,steer,braking:!!brake,lane:-1,d:0,
      transit:kind===1?'bus':kind===2?'scooter':undefined})
  }
  return cars
}
export class CoastLink{
  private host=false
  private binding?:Binding
  private events?:RTCDataChannel
  session?:Cooperation
  bind(binding:Binding){this.binding=binding}
  private ready(){
    if(!this.binding||!this.connected||this.session)return
    const ch=this.events!
    this.session=new Cooperation(this.binding,this.host,data=>{
      if(ch.readyState==='open')ch.send(data)
    })
    this.status='Connected';this.code=''
  }
  private reliable(ch:RTCDataChannel){
    this.events=ch
    ch.onopen=()=>this.ready()
    ch.onclose=()=>{if(this.events===ch)this.close()}
    ch.onmessage=e=>{if(this.events===ch)this.session?.receive(e.data)}
    this.ready()
  }
  private street?:{cars:Driver[],tick:number}
  private sequence=-1
  private taken?:{slot:number,x:number,z:number,expires:number}
  private take=(car:Driver)=>{
    this.taken={slot:car.slot,x:car.x,z:car.z,expires:performance.now()+800}
  }
  apply(v:Visit){
    const peer=this.guest
    if(this.session&&(!peer||performance.now()-this.received>900)){
      this.session.location=undefined
      if(!peer)this.session.peer=undefined
    }
    if(!peer||peer.altitude>2||Math.hypot(peer.x-person(v).x,peer.z-person(v).z)>85||performance.now()-this.received>900){
      sharedStreet.delete(v);return
    }
    const claim=this.taken
    if(claim&&claim.expires<performance.now())this.taken=undefined
    if(this.host&&claim&&peer.ride&&v.motorists){
      const car=v.motorists.find(c=>c.slot===claim.slot)
      if(car&&car.transit!=='bus'&&car.speed<4&&Math.hypot(car.x-claim.x,car.z-claim.z)<3&&Math.hypot(peer.x-car.x,peer.z-car.z)<5){
        v.motorists.splice(v.motorists.indexOf(car),1)
      }
      this.taken=undefined
    }
    const scene=this.street
    if(!scene){sharedStreet.set(v,{peer});return}
    const dt=Math.min(.15,(performance.now()-this.received)/1000)
    const cars=scene.cars.filter(c=>c.slot!==this.taken?.slot).map(c=>({...c,x:c.x+Math.sin(c.heading)*c.speed*dt,z:c.z-Math.cos(c.heading)*c.speed*dt,travel:c.travel+c.speed*dt}))
    sharedStreet.set(v,{peer,cars,take:this.take,clock:scene.tick+Math.round(dt*60)})
  }
  private pc?:RTCPeerConnection
  private channel?:RTCDataChannel
  private lastBody?:Visit["car"]
  private sent=0
  private received=0
  private remote?:Guest
  private waveUntil=0
  status='Offline'
  code=''
  get guest(){return performance.now()-this.received<12000?this.remote:undefined}
  get connected(){return this.channel?.readyState==='open'&&this.events?.readyState==='open'}
  private attach(ch:RTCDataChannel){
    this.channel=ch
    ch.onopen=()=>this.ready()
    this.ready()
    ch.onclose=()=>{if(this.channel===ch)this.close()}
    ch.onmessage=event=>{
      if(this.channel!==ch)return
      if(typeof event.data!=='string'||event.data.length>4096)return
      let packet
      try{packet=JSON.parse(event.data)}catch{return}
      if(!Array.isArray(packet)||packet.length!==8)return
      const [seq,body,wear,brake,tick,rows,claim,live]=packet
      if(!Number.isFinite(seq)||seq<=this.sequence||!Number.isSafeInteger(tick)||tick<0||
        !Number.isFinite(wear)||wear<0||wear>100)return
      const pose=readGuest(JSON.stringify(body))
      const state=partner(live)
      if(!pose||!state||!this.session)return
      this.session.tick=tick
      this.session.peer=state
      this.session.location=state.inside||pose.altitude>2?undefined:pose
      pose.wear=wear;pose.braking=!!brake
      if(!this.host){
        const cars=readStreet(rows,pose)
        this.street=cars?{cars,tick}:undefined
      }
      if(this.host&&Array.isArray(claim)&&claim.length===3&&claim.every(Number.isFinite)){
        const [slot,x,z]=claim
        this.taken={slot,x,z,expires:performance.now()+300}
      }
      this.sequence=seq
      this.received=performance.now();this.remote=pose
    }
  }
  close(){
    const pc=this.pc
    this.session?.close();this.session=undefined;this.events=undefined
    this.pc=undefined;this.channel=undefined;this.remote=undefined
    this.street=undefined;this.sequence=-1;this.taken=undefined
    this.status='Offline';this.code='';pc?.close()
  }
  wave(){this.waveUntil=performance.now()+2400}
  send(v:Visit){
    const ch=this.channel,now=performance.now()
    const p=person(v)
    if(!this.session||ch?.readyState!=='open'||p===this.lastBody&&now-this.sent<66||ch.bufferedAmount>4096)return
    this.lastBody=p
    this.sent=now
    const cars=this.host?v.motorists?.map(c=>[c.slot,c.x,c.z,c.heading,c.speed,c.travel,c.steer??0,+!!c.braking,c.transit==='bus'?1:c.transit?2:0]):null
    const t=this.taken
    ch.send(JSON.stringify([now,[p.x,p.z,p.heading,p.speed,Math.max(0,v.altitude??0),v.driving?v.vehicle??'lampo':'',Number(this.waveUntil>now)],v.career?.damage[v.vehicle??"lampo"]??0,+!!v.braking,v.tick,cars,!this.host&&t?[t.slot,t.x,t.z]:null,status(v)]))
  }
  async negotiate(action:'host'|'join'|'finish',input=''){
    const description=()=>{
      if(input.length>30000||!input.startsWith('RR3.'))throw Error('Invalid invitation')
      const sdp=atob(input.slice(4))
      if(!sdp.includes('m=application')||/m=(audio|video)/.test(sdp))throw Error('Expected game data')
      return sdp
    }
    if(action==='finish'){
      if(!this.pc||this.pc.signalingState!=='have-local-offer')throw Error('Create an invite first')
      await this.pc.setRemoteDescription({type:'answer',sdp:description()})
      if(!this.connected)this.status='Connecting'
      return
    }
    this.close()
    this.host=action==='host'
    const pc=this.pc=new RTCPeerConnection({iceServers:[]})
    pc.onconnectionstatechange=()=>{
      if(this.pc===pc&&pc.connectionState==='failed'){this.close();this.status='Network unavailable'}
    }
    this.status='Preparing'
    if(action==='host'){
      this.reliable(pc.createDataChannel('events'))
      this.attach(pc.createDataChannel('coast',{ordered:false,maxRetransmits:0}))
      await pc.setLocalDescription(await pc.createOffer())
    }else{
      pc.ondatachannel=e=>{
        if(this.pc!==pc)return
        if(e.channel.label==='events')this.reliable(e.channel)
        else if(e.channel.label==='coast')this.attach(e.channel)
      }
      await pc.setRemoteDescription({type:'offer',sdp:description()})
      await pc.setLocalDescription(await pc.createAnswer())
    }
    if(pc.iceGatheringState!=='complete')await new Promise<void>(resolve=>{
      const done=()=>{clearTimeout(timer);pc.onicegatheringstatechange=null;resolve()}
      const timer=setTimeout(done,4000)
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
    })
    if(this.pc!==pc)return
    this.code='RR3.'+btoa(pc.localDescription!.sdp)
    this.status=action==='host'?'Invite ready':'Reply ready'
  }
}
export const link=new CoastLink()
