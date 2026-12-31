import {person,type Visit} from './imperia'
import {fleet} from './fleet'

// Only public poses cross this channel. Local saves, money, traffic and
// encounters stay on each player's device. No signaling service is needed.
export type Guest={x:number,z:number,heading:number,speed:number,altitude:number,ride:string,gesture:number}
export function readGuest(data:unknown):Guest|undefined{
  if(typeof data!=='string'||data.length>300)return
  try{
    const a=JSON.parse(data)
    if(!Array.isArray(a)||a.length!==7)return
    const [x,z,heading,speed,altitude,ride,gesture]=a
    if(![x,z,heading,speed,altitude,gesture].every(Number.isFinite))return
    if(Math.max(Math.abs(x),Math.abs(z))>5050||Math.abs(heading)>1e5||Math.abs(speed)>130||altitude<0||altitude>1000)return
    if(ride!==''&&ride!=='lampo'&&!fleet.some(f=>f.id===ride))return
    return {x,z,heading,speed,altitude,ride,gesture}
  }catch{return}
}
export class CoastLink{
  private pc?:RTCPeerConnection
  private channel?:RTCDataChannel
  private sent=0
  private received=0
  private remote?:Guest
  private waveUntil=0
  status='Offline'
  code=''
  get guest(){return performance.now()-this.received<12000?this.remote:undefined}
  get connected(){return this.channel?.readyState==='open'}
  private attach(ch:RTCDataChannel){
    this.channel=ch
    ch.onopen=()=>{if(this.channel===ch){this.status='Connected';this.code=''}}
    ch.onclose=()=>{if(this.channel===ch)this.close()}
    ch.onmessage=event=>{
      if(this.channel!==ch)return
      const pose=readGuest(event.data)
      if(!pose)return
      this.received=performance.now();this.remote=pose
    }
  }
  close(){
    const pc=this.pc
    this.pc=undefined;this.channel=undefined;this.remote=undefined
    this.status='Offline';this.code='';pc?.close()
  }
  wave(){this.waveUntil=performance.now()+2400}
  send(v:Visit){
    const ch=this.channel,now=performance.now()
    if(ch?.readyState!=='open'||now-this.sent<66||ch.bufferedAmount>4096||v.career?.room)return
    const p=person(v)
    this.sent=now
    ch.send(JSON.stringify([p.x,p.z,p.heading,p.speed,Math.max(0,v.altitude??0),v.driving?v.vehicle??'lampo':'',Number(this.waveUntil>now)]))
  }
  async negotiate(action:'host'|'join'|'finish',input=''){
    const description=()=>{
      if(input.length>30000||!input.startsWith('RR1.'))throw Error('Invalid invitation')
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
    const pc=this.pc=new RTCPeerConnection({iceServers:[]})
    pc.onconnectionstatechange=()=>{
      if(this.pc===pc&&pc.connectionState==='failed'){this.close();this.status='Network unavailable'}
    }
    this.status='Preparing'
    if(action==='host'){
      this.attach(pc.createDataChannel('coast',{ordered:false,maxRetransmits:0}))
      await pc.setLocalDescription(await pc.createOffer())
    }else{
      pc.ondatachannel=e=>{if(this.pc===pc)this.attach(e.channel)}
      await pc.setRemoteDescription({type:'offer',sdp:description()})
      await pc.setLocalDescription(await pc.createAnswer())
    }
    if(pc.iceGatheringState!=='complete')await new Promise<void>(resolve=>{
      const done=()=>{clearTimeout(timer);pc.onicegatheringstatechange=null;resolve()}
      const timer=setTimeout(done,4000)
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
    })
    if(this.pc!==pc)return
    this.code='RR1.'+btoa(pc.localDescription!.sdp)
    this.status=action==='host'?'Invite ready':'Reply ready'
  }
}
export const link=new CoastLink()
