import {sessions} from './cooperation'
import {alarm} from './encounters'
import {atCounter} from './quayMenu'
import {imperia,person,travel,type Visit} from './imperia'
import {career,damage,depot} from './imperiaCareer'
import {distance} from './motion'
import {selected} from './fleet'

export type Condition={
  health:number,energy:number,armour:number,tired?:boolean,
  tills?:Record<string,number>,hurt?:number,paints?:Record<string,number>
}
export const colours=[['Amalfi',0xe8c38b],['Laguna',0x127875],['Barolo',0x772232],['Ardesia',0x38404b]] as const
export function equip(v:Visit,choice:string){
  const c=career(v),s=condition(v),f=selected(v)
  if(c.patrol||c.room?.shop)return ''
  if(choice==='vest'&&c.cash>=40&&s.armour<60){
    c.cash-=40;s.armour=60
    return 'Body armour · €40'
  }
  const shade=colours.find(([name])=>name===choice)
  if(shade&&f&&!f.air&&!f.boat&&!f.pedal&&c.cash>=25){
    const paints=s.paints??={}
    if((v.encounter?.paint??paints[f.id])===shade[1])return 'Already painted'
    paints[f.id]=shade[1]
    if(v.encounter)delete v.encounter.paint
    c.cash-=25
    return shade[0]+' · €25'
  }
  return ''
}
export function condition(v:Visit):Condition{
  return v.condition??={health:100,energy:100,armour:0}
}
export function injure(v:Visit,damage:number,protectedHit=false){
  const s=condition(v)
  const absorb=protectedHit?Math.min(s.armour,damage):0
  s.armour-=absorb
  s.health=Math.max(0,s.health-damage+absorb)
  s.hurt=v.tick
}
export function refreshment(v:Visit,id:string){
  const s=condition(v)
  if(id==='book'||id==='map')return
  if(v.town){
    if(id==='water'||id==='espresso')v.town.thirst=100
    else v.town.hunger=100
  }
  s.energy=100;s.tired=false
  if(id!=='water'&&id!=='espresso')s.health=Math.min(100,s.health+(['pasta','trofie'].includes(id)?50:25))
}
export function recoverAtMarina(v:Visit){
  const c=career(v),s=condition(v)
  const fee=Math.min(c.cash,75),goal=v.goal
  c.cash-=fee;delete c.patrol
  s.health=s.energy=100;s.tired=false;delete s.hurt
  travel(v,{x:805,z:2597.4})
  v.goal=goal
  return 'Recovered at Borgo Marina'+(fee?' · Care €'+fee:'')
}
export function exertion(v:Visit,running:boolean){
  const s=condition(v)
  const effort=!v.driving&&running&&v.foot.speed>3&&!s.tired
  s.energy=Math.max(0,Math.min(100,s.energy+(effort?-.145:.085)))
  if(!s.energy)s.tired=true
  if(s.energy>=28)s.tired=false
}
export function hazards(v:Visit){
  const s=condition(v),a=v.career?.patrol
  if(v.impact===v.tick&&v.hit&&v.hit.force>.35){
    injure(v,Math.round((v.hit.force-.35)*(selected(v)?.bike?100:58)))
  }
  // An armed pursuit gives the player time to stop. Buildings interrupt sight.
  const level=a?.level??1
  if(a&&level>=3&&a.close>=0&&v.tick-(a.lastShot??-120)>=110){
    const p=person(v),d=distance(p,a.car)
    if(d<23&&d>3&&Math.abs(p.speed)>.5&&!v.swimming){
      if(!hiddenFromPatrol(v)&&(v.town?.dodge??0)<v.tick){
        a.lastShot=v.tick
        injure(v,v.driving&&!selected(v)?.bike?5:level*((v.town?.cover??0)>v.tick?2:4),true)
      }
    }
  }
  if(!s.health)return recoverAtMarina(v)
  return ''
}
export function hiddenFromPatrol(v:Visit){
  const a=v.career?.patrol
  if(!a)return false
  const p=person(v),steps=Math.ceil(distance(p,a.car)*3)
  for(let i=1;i<steps;i++){
    const t=i/steps
    if(imperia.blocked(p.x+(a.car.x-p.x)*t,p.z+(a.car.z-p.z)*t,v.encounter?.vacant))return true
  }
  return false
}

export function robTill(v:Visit){
  const c=career(v),room=c.room
  if(!room?.shop||room.served||!atCounter(room)||c.patrol||c.job)return ''
  const tills=condition(v).tills??={}
  if((tills[room.shop]??0)>v.tick)return 'Register empty'
  tills[room.shop]=v.tick+21600
  const amount=65+(v.tick%46)
  const pair=sessions.get(v)
  const receipt=pair?.reward('till/'+room.shop,amount)
  if(!pair)c.cash+=amount
  delete c.room
  v.foot.speed=0
  alarm(v,v.foot.heading,3)
  return 'Register · '+(receipt??'+€'+amount)+' · Police alerted'
}

export function resale(v:Visit){
  const c=career(v),f=selected(v)
  if(!v.encounter?.stolen||!f||c.patrol||c.job||v.driving||c.room||!depot(v)||distance(v.foot,v.car)>6)return 0
  return Math.round((f.bike?60:135)*(1-damage(v)*.007))
}
export function sellRide(v:Visit){
  const amount=resale(v)
  if(!amount)return ''
  career(v).cash+=amount
  delete v.vehicle
  delete v.encounter!.stolen;delete v.encounter!.paint
  v.car.speed=0
  return 'Sold · +€'+amount+' · Lampo returned'
}
