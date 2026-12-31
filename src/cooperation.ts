import {person,imperia,withinCoast,type Visit,type XY} from './imperia'
import {career} from './imperiaCareer'
import {condition,injure} from './freeRoam'
import {town} from './neighbourhood'
import {sharedStreet} from './cityTraffic'
import {distance} from './motion'

type Pose=XY&{heading:number}
type Cue='shot'|'scatter'|'punch'|'returnFire'
export type Partner={
  cash:number,bank:number,health:number,armour:number,weapon:number,guard:boolean,dodge:boolean,
  reload:boolean,wanted:number,patrol?:Pose,block?:Pose,backup?:Pose,detained:boolean,inside:boolean,below:boolean
}
export function status(v:Visit){
  const c=career(v),t=town(v),s=condition(v),e=v.encounter,a=c.patrol
  const pose=(p?:Pose)=>p?[p.x,p.z,p.heading]:null
  return [c.cash,t.bank,s.health,s.armour,e?.weapon??0,(t.cover??0)>v.tick,(t.dodge??0)>v.tick,!!e?.reload,
    a?a.level??1:0,pose(a&&a.close>=0?a.car:undefined),pose(t.block),pose(t.responders.find(q=>q.kind==='backup')),
    (t.detained??0)>v.tick,!!c.room,!!v.underBridge]
}
export function partner(raw:unknown):Partner|undefined{
  if(!Array.isArray(raw)||raw.length!==15)return
  const [cash,bank,health,armour,weapon,guard,dodge,reload,wanted,a,b,c,detained,inside,below]=raw
  if(![cash,bank,weapon,wanted].every(n=>Number.isSafeInteger(n)&&n>=0)||weapon>2||wanted>5||
    ![health,armour].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||
    ![guard,dodge,reload,detained,inside,below].every(n=>typeof n==='boolean'))return
  const pose=(q:unknown)=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite)&&withinCoast(q[0],q[1])?
    {x:q[0],z:q[1],heading:q[2]}:undefined
  return {cash,bank,health,armour,weapon,guard,dodge,reload,wanted,patrol:pose(a),block:pose(b),backup:pose(c),detained,inside,below}
}
export const sessions=new WeakMap<Visit,Cooperation>()
type Bind={v:Visit,notice:(msg:string)=>void,sound:(cue:Cue)=>void}
export type Binding=Bind
export class Cooperation{
  private original:Visit
  private serial=0
  private received=0
  private loot=new Map<string,number>()
  private lastHit=-Infinity
  private pending=0
  balance=0
  peer?:Partner
  location?:XY
  tick=0
  shot=-500
  punch=-500
  returnFire=-500
  constructor(private bind:Bind,private host:boolean,private write:(data:string)=>void){
    this.original=structuredClone(bind.v)
    sessions.set(bind.v,this)
  }
  close(){
    const v=this.bind.v
    if(sessions.get(v)!==this)return
    sessions.delete(v);sharedStreet.delete(v)
    for(const k of Object.keys(v))Reflect.deleteProperty(v,k)
    Object.assign(v,this.original)
    this.bind.notice('Session ended · Solo save restored')
  }
  private send(kind:string,...args:unknown[]){
    this.write(JSON.stringify([++this.serial,kind,...args]))
  }
  // The host serializes every withdrawal and one-time reward. Personal
  // cash is debited before a deposit can be sent, even during menu pauses.
  transfer(deposit:boolean){
    const c=career(this.bind.v)
    if(this.pending)return 'Waiting for the host'
    const amount=Math.min(50,deposit?c.cash:this.balance)
    if(!amount)return 'Insufficient funds'
    if(deposit)c.cash-=amount
    const change=deposit?amount:-amount
    if(this.host){
      this.balance+=change
      if(!deposit)c.cash+=amount
      this.send('balance',this.balance,0)
    }else{
      this.pending=change
      this.send('transfer',change)
    }
    return deposit?'Deposited €'+amount:this.host?'Withdrew €'+amount:'Withdrawal requested'
  }
  private accept(id:string,amount:number){
    const v=this.bind.v
    if((this.loot.get(id)??0)>v.tick)return false
    this.loot.set(id,v.tick+(id.startsWith('till/')?21600:3600))
    if(this.loot.size>1024)for(const [k,until] of this.loot)if(until<=v.tick)this.loot.delete(k)
    return amount>0
  }
  reward(id:string,amount:number){
    if(!this.host){this.send('claim',id,amount);return 'Checking shared loot'}
    if(!this.accept(id,amount))return 'Already collected'
    career(this.bind.v).cash+=amount
    this.send('claimed',id,0)
    return '+€'+amount
  }
  strike(weapon:number,yaw:number,hit:boolean){
    const p=person(this.bind.v)
    this.send('attack',weapon,yaw,hit,p.x,p.z)
  }
  step(v:Visit){
    const e=v.encounter
    if(e)for(const [id,r] of Object.entries(e.reactions)){
      if(r.tick===v.tick&&id!=='peer')this.send('reaction',id,r.x,r.z,r.heading,r.down)
    }
    if(v.career?.patrol?.lastShot===v.tick)this.send('police')
  }
  receive(data:unknown){
    if(typeof data!=='string'||data.length>1024)return
    let row
    try{row=JSON.parse(data)}catch{return}
    if(!Array.isArray(row)||row[0]!==this.received+1)return
    this.received++
    const [,kind,a,b,c,d,e]=row,{v,sound,notice}=this.bind
    const validID=(s:unknown):s is string=>typeof s==='string'&&/^[a-zA-Z0-9._/ -]{1,128}$/.test(s)&&!(s in Object.prototype)
    if(kind==='transfer'&&this.host&&Number.isInteger(a)&&Math.abs(a)<=50&&a){
      const delta=Math.max(-this.balance,a)
      this.balance+=delta
      this.send('balance',this.balance,delta,true)
      notice('Shared account · €'+this.balance)
    }else if(kind==='balance'&&!this.host&&Number.isSafeInteger(a)&&a>=0&&Number.isInteger(b)&&Math.abs(b)<=50){
      this.balance=a
      if(b<0&&this.pending<0&&b>=this.pending)career(v).cash-=b
      if(c===true)this.pending=0
      notice('Shared account · €'+a)
    }else if(kind==='claim'&&this.host&&validID(a)&&Number.isInteger(b)&&b>0&&b<=110){
      this.send('claimed',a,this.accept(a,b)?b:-1)
    }else if(kind==='claimed'&&!this.host&&validID(a)&&Number.isInteger(b)&&b>=-1&&b<=110){
      if(b>0){career(v).cash+=b;notice('Collected €'+b)}
      if(b<0)notice('Already collected')
      if(a.startsWith('till/')&&validID(a.slice(5)))(condition(v).tills??={})[a.slice(5)]=v.tick+21600
      else if(v.encounter)(v.encounter.robbed??={})[a]=v.tick+3600
    }else if(kind==='reaction'&&validID(a)&&[b,c,d].every(Number.isFinite)&&withinCoast(b,c)&&typeof e==='boolean'){
      if(distance(person(v),{x:b,z:c})>180)return
      const encounter=v.encounter??={weapon:0,rounds:[0,12,4],reactions:{}}
      encounter.reactions[a]={x:b,z:c,heading:d,down:e,tick:v.tick-1}
    }else if(kind==='police'&&this.peer?.patrol&&distance(person(v),this.peer.patrol)<100){
      this.returnFire=v.tick;sound('returnFire')
    }else if(kind==='attack'&&[0,1,2].includes(a)&&[b,d,e].every(Number.isFinite)&&typeof c==='boolean'){
      const p=person(v),range=Math.hypot(p.x-d,p.z-e)
      if(range>100||career(v).room)return
      if(a)this.shot=v.tick
      else this.punch=v.tick
      sound(a===2?'scatter':a?'shot':'punch')
      if(!c||!this.location||distance(this.location,{x:d,z:e})>5||range>[2.2,36,15][a]||
        v.tick-this.lastHit<[27,12,36][a]||(v.town?.dodge??0)>v.tick)return
      if(Math.abs((p.x-d)*Math.cos(b)+(p.z-e)*Math.sin(b))>1.3+range*.1||
        (p.x-d)*Math.sin(b)-(p.z-e)*Math.cos(b)<-.1)return
      for(let f=.3;f<range;f+=.3)if(imperia.blocked(d+(p.x-d)*f/range,e+(p.z-e)*f/range))return
      this.lastHit=v.tick
      const damage=[12,24,42][a]
      injure(v,Math.round(damage*(v.driving?.35:(v.town?.cover??0)>v.tick?.5:1)),!!a)
      notice('Hit by friend · Health '+Math.ceil(condition(v).health))
    }
  }
}
