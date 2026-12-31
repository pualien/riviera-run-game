import {hiddenFromPatrol} from './freeRoam'
import type {Room} from './quayMenu'
import {album,finishJob,type Album,type Chapter} from './sunday'
import {selected,type Vehicle} from './fleet'
import {imperia,person,sights,trafficLights,type Stop,type Visit,type XY} from './imperia'
import {distance} from './motion'

export type Job={chapter?:Chapter,kind:'delivery'|'taxi',client:string,pickup:Stop,end:Stop,loaded:boolean,fee:number}
// Front left, front right, rear left, rear right in chassis space.
export type Crush=[number,number,number,number]
export const crush=(v:Visit)=>v.career?.crush?.[v.vehicle??'lampo']
export type Career={
  crush?:Record<string,Crush>,
  cash:number,done:number,owned:string[],damage:Record<string,number>,job?:Job,
  speeding:number,patrol?:{level?:number,lastShot?:number,hidden?:boolean,trail:XY[],car:XY & {heading:number},close:number,away:number},
  room?:Room,album?:Album
}
export function career(v:Visit):Career{
  return v.career??={cash:0,done:0,owned:[],damage:{},speeding:0}
}
export const depots=[{name:'Borgo Marina',x:809,z:2594},{name:'Calata Cuneo',x:2644,z:1375}]
export const depot=(v:Visit)=>depots.find(d=>distance(d,person(v))<11)
export const price=(f:Vehicle)=>f.air?900:f.boat?450:f.pedal?60:f.bike?150:200+f.slot*50
export const damage=(v:Visit,id=v.vehicle??'lampo')=>career(v).damage[id]??0
export const repairCost=(v:Visit,id?:string)=>album(v).properties.includes(0)?0:Math.ceil(damage(v,id)*.65)
export function service(v:Visit,f?:Vehicle,id=v.vehicle??'lampo'){
  const c=career(v),cost=f?price(f):repairCost(v,id)
  if(!c.room||c.room.shop||c.cash<cost||f&&c.owned.includes(f.id))return false
  c.cash-=cost
  if(f)c.owned.push(f.id)
  else {
    c.damage[id]=0
    if(v.town?.heat)delete v.town.heat[id]
    if(v.town?.puncture===id)delete v.town.puncture
    if(v.town&&id===(v.vehicle??'lampo'))delete v.town.fire
    if(c.crush)delete c.crush[id]
    if(id===(v.vehicle??'lampo')){delete v.impact;delete v.hit}
  }
  return true
}
function stop(index:number){
  const site=sights[index],{x,z}=imperia.street(site,true)
  return {x,z,name:site.name}
}
export function offer(v:Visit,kind:Job['kind']):Job{
  const c=career(v),first=!c.done
  const pickup=first?0:kind==='taxi'?[3,6,13,0][c.done%4]:c.done%2
  const target=first?13:kind==='taxi'?[6,1,2,4][c.done%4]:[7,0,4,13][c.done%4]
  return {kind:first?'delivery':kind,client:first?'Lina':kind==='taxi'?'Teo':'Emi',
    pickup:stop(pickup),end:stop(target),fee:first?220:kind==='taxi'?175:145,loaded:false}
}
export function jobStop(j:Job){return j.loaded?j.end:j.pickup}
export function accept(v:Visit,j:Job){
  const c=career(v)
  if(c.job||c.patrol||c.room||c.album?.trial)return
  c.job=j;v.goal=jobStop(j)
}
export function jobPrompt(v:Visit){
  const c=career(v),j=c.job
  if(!j||c.patrol||distance(person(v),jobStop(j))>16)return ''
  const f=selected(v)
  if(!v.driving||f&&f.category!=='Cars')return 'Bring a car'
  if(Math.abs(v.car.speed)>.35)return 'Stop here'
  if(j.chapter&&j.chapter!=='ride')return j.loaded?'Start screening':'Load projector'
  return j.loaded?j.kind==='taxi'?'Drop off '+j.client:'Hand over parcel':j.kind==='taxi'?'Pick up '+j.client:'Collect parcel'
}
export function handoff(v:Visit){
  const c=career(v),j=c.job,prompt=jobPrompt(v)
  if(!j||!prompt||prompt==='Bring a car'||prompt==='Stop here')return ''
  if(!j.loaded){
    j.loaded=true;v.goal=j.end
    if(j.chapter==='ride')return 'Teo · “Take me to the theatre. I know that handwriting.”'
    if(j.chapter)return 'Emi · “The projector works. Let’s give them a show.”'
    return j.client+' · '+(j.kind==='taxi'?'Thanks for the lift!':'Please take this to ' + j.end.name)
  }
  const pay=j.fee+finishJob(v,j)+(c.owned.includes(v.vehicle??'')?45:0)
  c.cash+=pay;c.done++
  delete c.job;delete v.goal
  if(j.chapter==='ride')return 'Teo · “Find two film tins.” · +€'+pay+' · Open Story'
  if(j.chapter)return 'Premiere · +€'+pay+' · Read the ending in Story'
  return 'Job complete · +€'+pay+(c.done===1?' · Story unlocked':' · Balance €'+c.cash)
}

// Render compression over the first 100 ms. The career always stores the
// final deformation so pausing or saving on the impact tick loses no damage.
export function visibleCrush(v:Visit){
  const final=crush(v),before=v.hit?.before,age=v.tick-(v.impact??-90)
  if(!final||!before||age>=6||age<0)return final
  const rest=(1-(age+1)/7)**2
  return final.map((value,i)=>value-(value-before[i])*rest) as Crush
}

export function impact(v:Visit,side=0,normal=1){
  const axle=v.car.speed<0?2:0
  const speed=Math.abs(v.car.speed)*normal
  v.car.speed=speed>4?-Math.sign(v.car.speed)*speed*.16:0
  v.slip=0
  if(speed<4)return ''
  const id=v.vehicle??'lampo'
  const c=career(v),prior=damage(v)/100
  const zones=c.crush??={}
  const before:Crush=zones[id]??[prior,prior,prior,prior]
  const next:Crush=[...before]
  const force=Math.min(1,(speed-2)/28)
  next[axle]=Math.min(1,next[axle]+force*(1-Math.max(0,side)*.9))
  next[axle+1]=Math.min(1,next[axle+1]+force*(1+Math.min(0,side)*.9))
  zones[id]=next
  c.damage[id]=Math.min(100,damage(v)+Math.round(speed*1.45))
  const {x,z,heading}=v.car
  v.hit={before,side,force,direction:axle?-1:1,x,z,heading}
  v.impact=v.tick
  return 'Impact · '+damage(v)+'% damage'
}

// Follow the player's actual tire track, including corners, at 19 m/s, steering around walls.
export function pursuit(v:Visit){
  const c=career(v),p=person(v),a=c.patrol
  if(!a){
    const light=v.driving&&p.speed>12&&trafficLights(p,v.tick).some(l=>l.red&&distance(l,p)<8)
    const crash=v.driving&&v.impact===v.tick&&damage(v)>10
    if(v.driving&&(p.speed>23||light||crash))c.speeding+=p.speed>23?1:90
    else c.speeding=Math.max(0,c.speeding-1)
    if(c.speeding<180)return ''
    c.speeding=0
    c.patrol={trail:[],car:{x:p.x,z:p.z,heading:p.heading},away:0,close:-100}
    return 'Police · Pull over or lose the patrol'
  }
  const level=a.level??1
  const last=a.trail.at(-1)??a.car
  if(distance(last,p)>1)a.trail.push({x:p.x,z:p.z})
  if(a.trail.length>240)a.trail.shift()
  const q=a.trail[0]
  if(q&&a.close>=0&&distance(a.car,p)>5){
    const d=distance(q,a.car),step=Math.min((19+(level-1)*1.85)/60,d)
    const base=Math.atan2(q.x-a.car.x,a.car.z-q.z)
    let heading=base
    for(const delta of [0,.45,-.45,.95,-.95]){
      const h=base+delta,nx=a.car.x+Math.sin(h)*step,nz=a.car.z-Math.cos(h)*step
      if(!imperia?.blocked(nx,nz)){heading=h;break}
    }
    a.car.heading=heading
    a.car.x+=Math.sin(heading)*step;a.car.z-=Math.cos(heading)*step
    if(d<=step+.001)a.trail.shift()
  }
  const gap=distance(a.car,p)
  if(a.level&&a.close>=0&&v.tick%10===0)a.hidden=gap<55&&hiddenFromPatrol(v)
  a.close=a.close<0?a.close+1:gap<9&&!a.hidden&&(!a.level||Math.abs(p.speed)<.5)?a.close+1:0
  a.away=a.hidden||gap>75+(level-1)*8?a.away+1:0
  if(a.close>=150){
    const fee=Math.min(c.cash,50*level)
    c.cash-=fee;delete c.patrol;v.car.speed=0
    if(v.encounter)v.encounter.weapon=0
    if(v.town&&a.level&&a.level>=3){
      v.town.detained=v.tick+180
      if(v.encounter?.stolen){v.town.impound=v.vehicle;delete v.vehicle;delete v.encounter.stolen;delete v.encounter.paint}
      return 'Detained · €'+fee+(v.town.impound?' · Vehicle impounded':'')
    }
    return fee?'Stopped · €'+fee+' fine':'Stopped · Warning'
  }
  if(a.away>240+(level-1)*45){delete c.patrol;return 'Patrol lost'}
  return ''
}

export function conditions(tick:number){
  const hour=(9+tick/3600)%24
  const rain=Math.floor(tick/5400)%5
  const night=Math.max(0,Math.min(1,hour>=18?(hour-18)/2:(6-hour)/2))
  const time=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.floor(tick/60)%60).padStart(2,'0')
  return {time,night,dusk:hour>=18||hour<6,showers:rain===2,wet:rain===2||rain===3}
}
