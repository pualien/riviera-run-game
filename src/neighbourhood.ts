import type {Cone} from './streetProps'
import {imperia,person,type Visit,type XY} from './imperia'
import {career,damage,depot} from './imperiaCareer'
import {condition} from './freeRoam'
import {selected} from './fleet'
import {distance} from './motion'

export type Responder=XY&{kind:'medic'|'fire'|'backup',heading:number,route:XY[],until:number,arrived?:number}
type Site=XY&{kind:'crash'|'fight'|'fire',tick:number}
export type Town={
  bank:number,hunger:number,thirst:number,sleep:number,fuel:Record<string,number>,upgrades:string[],
  friends:Record<string,number>,respect:number,responders:Responder[],sites:Site[],
  cones?:Cone[],held?:number,letAt?:number,meals?:number,depth?:number,air?:number,decor?:number,
  parked?:XY&{id?:string,heading:number,paint?:number,stolen?:boolean},
  block?:XY&{heading:number},blockUntil?:number,blast?:number,
  heat?:Record<string,number>,puncture?:string,fire?:number,dodge?:number,
  fishing?:number,catch?:number,training?:number,
  reported?:number,impound?:string,detained?:number,cover?:number,
  transit?:{target:number,route:XY[],heading:number},combo?:number,lastStrike?:number
}
export function town(v:Visit):Town{
  return v.town??={bank:0,hunger:100,thirst:100,sleep:100,fuel:{},upgrades:[],friends:{},respect:0,responders:[],sites:[]}
}
export const fuel=(v:Visit)=>v.town?.fuel[v.vehicle??'lampo']??100
export const powered=(v:Visit)=>!selected(v)?.pedal&&!selected(v)?.boat&&!selected(v)?.air
export const harbour=(v:Visit)=>Math.hypot(person(v).x-805,person(v).z-2597)<48||
  Math.hypot(person(v).x-2630,person(v).z-1381)<165
export const stops=[
  {name:'Borgo Marina',x:805,z:2597.4},
  {name:'Piazza Dante',x:2355,z:1156},
  {name:'Calata Cuneo',x:2640,z:1378}
]
export function nearestStop(v:Visit){
  return stops.findIndex(a=>distance(a,person(v))<18)
}
export function report(v:Visit,kind:Site['kind'],where:XY){
  const t=town(v)
  if(t.sites.some(q=>q.kind===kind&&distance(q,where)<12&&v.tick-q.tick<600))return
  t.sites.push({x:where.x,z:where.z,tick:v.tick,kind})
  if(t.sites.length>8)t.sites.shift()
  dispatch(v,kind==='fire'?'fire':'medic',where)
}
function dispatch(v:Visit,kind:Responder['kind'],p:XY){
  const t=town(v)
  if(t.responders.some(q=>q.kind===kind))return
  const to=imperia.street(p)
  if(!Number.isFinite(to.d))return
  for(const delta of [64,-64,108,-108]){
    const from=imperia.street({x:p.x+delta,z:p.z+.42*delta})
    if(!Number.isFinite(from.d)||distance(from,to)<32)continue
    const route=imperia.route(from,to).slice(1).map(({x,z})=>({x,z}))
    if(!route.length)continue
    t.responders.push({x:from.x,z:from.z,kind,route,heading:from.heading,until:v.tick+2400})
    break
  }
}
function follow(p:XY,route:XY[],speed:number,heading:number){
  const q=route[0]
  if(!q)return heading
  const d=distance(p,q)
  if(d<speed/60){p.x=q.x;p.z=q.z;route.shift();return heading}
  const h=Math.atan2(q.x-p.x,p.z-q.z)
  p.x+=Math.sin(h)*speed/60;p.z-=Math.cos(h)*speed/60
  return h
}
export function streetTick(v:Visit){
  const t=town(v),c=career(v),p=person(v),body=condition(v)
  if(t.transit){
    const bus=t.transit
    bus.heading=follow(v.foot,bus.route,12,bus.heading)
    v.foot.heading=bus.heading;v.foot.speed=0
    if(!bus.route.length){
      const name=stops[bus.target].name
      delete t.transit
      return 'Bus · '+name
    }
    return ''
  }
  if(!c.patrol||v.tick>=(t.blockUntil??0))delete t.block
  if(v.driving&&v.tick%120===0&&(c.patrol?.level??0)>=4&&!t.block&&v.car.speed>8){
    const road=imperia.street({x:p.x+60*Math.sin(p.heading),z:p.z-60*Math.cos(p.heading)})
    if(road.d<6&&distance(p,road)>40&&imperia.clearRoad(road.x,road.z,road.heading+Math.PI/2)){
      t.block={x:road.x,z:road.z,heading:road.heading+Math.PI/2}
      t.blockUntil=v.tick+1200
    }
  }
  if(t.letAt!==undefined){
    const days=Math.floor((v.tick-t.letAt)/86400)
    if(days>0){t.letAt+=days*86400;t.bank+=days*45}
  }
  if(v.tick%60===0){
    t.hunger=Math.max(0,t.hunger-.07);t.thirst=Math.max(0,t.thirst-.1);t.sleep=Math.max(0,t.sleep-.052)
    if(Math.min(t.hunger,t.thirst,t.sleep)<10)body.energy=Math.min(60,body.energy)
    t.sites=t.sites.filter(q=>v.tick-q.tick<3600)
    if((c.patrol?.level??0)>=3)dispatch(v,'backup',p)
  }
  if(v.driving&&powered(v)){
    const id=v.vehicle??'lampo'
    const zones=c.crush?.[id]
    if(zones&&!selected(v)?.bike){
      const leak=Math.max(0,Math.max(zones[0],zones[1])-.58)
      const heat=t.heat??={}
      const previous=heat[id]??0
      // A damaged radiator loses cooling capacity under sustained load.
      const load=Math.min(1,Math.abs(v.car.speed)/18)
      heat[id]=Math.max(0,Math.min(100,previous+(leak*load*.22-(1-load)*.047)))
      if(previous<100&&heat[id]===100&&t.fire===undefined){
        c.damage[id]=Math.max(95,damage(v));t.fire=v.tick;report(v,'fire',p)
        return 'Engine overheated · Leave the vehicle'
      }
      if(previous<60&&heat[id]>=60)return 'Radiator leaking · Stop to cool down'
    }
    if(v.car.speed)t.fuel[id]=Math.max(0,fuel(v)-Math.abs(v.car.speed)/18000)
    if(v.impact===v.tick&&v.hit&&v.hit.force>.38){
      if(v.hit.force>.69)t.puncture=id
      if(damage(v)>=95){t.fire=v.tick;report(v,'fire',p)}
      else report(v,'crash',p)
    }
  }
  if(t.fire!==undefined&&v.tick-t.fire>=720){
    delete t.fire;t.blast=v.tick
    c.damage[v.vehicle??'lampo']=100
    if(distance(p,v.car)<5){body.health=Math.max(0,body.health-48);body.hurt=v.tick}
    return 'Engine destroyed · Call roadside service'
  }
  for(const a of t.responders){
    if(a.kind==='backup'&&!c.patrol){a.until=v.tick;continue}
    if(a.kind==='backup'&&v.tick%90===0&&distance(a,p)>12){
      const road=imperia.street(p)
      if(Number.isFinite(road.d))a.route=imperia.route(a,road).slice(1).map(({x,z})=>({x,z}))
    }
    if(a.route.length&&distance(a,p)>5)a.heading=follow(a,a.route,a.kind==='backup'?17:12,a.heading)
    else if(!a.arrived){
      a.arrived=v.tick
      if(a.kind!=='backup')a.until=v.tick+720
    }
    if(a.arrived&&v.tick-a.arrived===120){
      if(a.kind==='medic'&&distance(a,p)<14&&!c.patrol)body.health=Math.min(100,body.health+30)
      if(a.kind==='fire'&&distance(a,v.car)<18)delete t.fire
    }
  }
  if(t.responders.some(a=>a.until<=v.tick))t.responders=t.responders.filter(a=>a.until>v.tick)
  if(t.fishing!==undefined){
    if(!harbour(v)||v.driving||p.speed>.1||v.tick-t.fishing>240){delete t.fishing;return 'Line lost'}
    if(v.tick-t.fishing===155)return 'A bite! Reel in now'
  }
  return ''
}

export function townAction(v:Visit,key:string){
  const t=town(v),c=career(v),body=condition(v),id=v.vehicle??'lampo'
  if(c.patrol||c.room||t.transit||c.album?.trial)return 'Unavailable right now'
  const spend=(n:number)=>{if(c.cash<n)return false;c.cash-=n;return true}
  if(key==='deposit'||key==='withdraw'){
    const n=Math.min(50,key==='deposit'?c.cash:t.bank)*(key==='deposit'?1:-1)
    c.cash-=n;t.bank+=n
    return 'Bank €'+t.bank+' · Cash €'+c.cash
  }
  if(key==='property'&&t.letAt===undefined&&spend(200)){t.letAt=v.tick;return 'Marina flat · €45 per day to your account'}
  if(key==='picnic'&&t.meals){
    t.meals--;t.hunger=t.thirst=100
    body.health=Math.min(100,body.health+22)
    return 'Picnic · '+t.meals+' meals left'
  }
  if(key==='food'&&spend(5)){t.hunger=t.thirst=100;body.energy=100;body.tired=false;return 'Panino and water'}
  if(key==='tow'&&damage(v)>=95&&Math.abs(v.car.speed)<.2){
    const fee=Math.min(c.cash,30)
    c.cash-=fee;c.damage[id]=65
    if(t.heat)delete t.heat[id]
    if(c.crush)delete c.crush[id]
    if(t.puncture===id)delete t.puncture
    delete t.fire
    return 'Emergency repair · €'+fee
  }
  if(key==='medic'&&!v.driving&&body.health<100&&c.cash>=10){
    if(t.responders.some(a=>a.kind==='medic'))return 'Ambulance already dispatched'
    dispatch(v,'medic',v.foot)
    if(!t.responders.some(a=>a.kind==='medic'))return 'No road access'
    c.cash-=10;return 'Ambulance requested'
  }
  if(key==='workout'&&!v.driving&&body.energy>40&&v.tick>=(t.training??0)){
    body.energy-=35;t.training=v.tick+3600;t.respect++
    return 'Street workout · Respect '+t.respect
  }
  if(key==='fish'&&harbour(v)&&!v.driving&&!v.swimming&&v.foot.speed<.1){
    if(t.fishing===undefined){if(v.encounter)v.encounter.weapon=0;t.fishing=v.tick;return 'Line cast · Reel in when the fish bites'}
    const elapsed=v.tick-t.fishing
    delete t.fishing
    if(elapsed<155||elapsed>240)return 'Line lost'
    t.catch=(t.catch??0)+1;c.cash+=12
    return 'Sea bass · +€12'
  }
  if(key.startsWith('bus-')&&nearestStop(v)>=0&&!v.driving&&!c.job){
    const target=Number(key.slice(4)),q=stops[target]
    if(!q||target===nearestStop(v))return 'Already here'
    const route=imperia.route(v.foot,q).slice(1).map(({x,z})=>({x,z}))
    if(!route.length)return 'No bus connection'
    t.transit={target,route,heading:v.foot.heading}
    if(v.encounter)v.encounter.weapon=0
    return 'Coastal bus · '+q.name
  }
  if(key==='fuel'&&powered(v)&&Math.abs(v.car.speed)<.2&&fuel(v)<100){
    const fee=depot(v)?0:10
    if(!spend(fee))return 'Free fuel at either garage'
    t.fuel[id]=100;return 'Tank full'
  }
  if(key==='tune'&&depot(v)&&powered(v)&&!t.upgrades.includes(id)&&spend(60)){
    t.upgrades.push(id);return 'Sport gearing fitted'
  }
  return 'Check the location, balance or availability'
}
