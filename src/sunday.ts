import {walks,portWalk} from './landmarkStops'
import {imperia,person,sights,switchVehicle,travel,type Stop,type Visit} from './imperia'
import {accept,career,offer,type Job} from './imperiaCareer'
import {fleet} from './fleet'
import {distance} from './motion'

type Venue='theatre'|'quay'
type Course='run'|'boat'
export type Chapter='ride'|Venue
export type Album={
  ride:boolean,ending?:Venue,found:number[],trust:Record<string,number>,properties:number[],
  best:Partial<Record<Course,number>>,trial?:{course:Course,start:number,index:number}
}
export function album(v:Visit):Album{
  const c=career(v)
  return c.album??={ride:false,found:[],trust:{Lina:c.done?1:0,Teo:0,Emi:0},properties:[],best:{}}
}
export function reputation(v:Visit){
  const a=album(v)
  return Object.values(a.trust).reduce((x,y)=>x+y,0)+a.found.length
}
export const properties=[
  {name:'Marina workshop',price:350,rep:3,site:0,perk:'Free repairs at both garages'},
  {name:'Oneglia print shop',price:480,rep:5,site:1,perk:'€35 in print sales with every job'}
]
export function buyProperty(v:Visit,id:number){
  const a=album(v),c=career(v),place=properties[id]
  if(!place||a.properties.includes(id)||c.cash<place.price||reputation(v)<place.rep||c.job||a.trial||c.patrol||c.room)return false
  c.cash-=place.price;a.properties.push(id)
  return true
}
export function roadStop(site:number){
  const s=sights[site],{x,z}=imperia.street(s,true)
  return {x,z,name:s.name}
}
export const frames=[
  ['Logge di Santa Chiara','Under the arches','The camera follows a girl carrying a folding chair. Lina recognises her mother.'],
  ['Piazza San Giovanni','Market day','A fishmonger draws a white rectangle on the wall. It is the first cinema screen in the square.'],
  ['Villa Grock','The pianist','A pianist practises with the sound off. Teo remembers the tune and hums the missing bars.'],
  ['Spianata Borgo Peri','Closing credits','Painted on a sail are the names of the dockworkers who paid for the film.']
].map(([name,title,note])=>{
  const [x,z,heading]=walks[name]
  return {name,title,note,x:x+Math.sin(heading)*1.6+Math.cos(heading)*1.3,z:z-Math.cos(heading)*1.6+Math.sin(heading)*1.3}
})
export function trackedTin(v:Visit){
  const goal=v.goal
  return !!goal&&frames.some(q=>q.name===goal.name&&goal.x===q.x&&goal.z===q.z)
}
export function nearbyFrame(v:Visit){
  if(v.driving||v.swimming||v.jump||v.climb||v.career?.room||v.career?.patrol||v.career?.album?.trial)return -1
  const a=album(v)
  return frames.findIndex((q,i)=>!a.found.includes(i)&&distance(person(v),q)<4)
}
export function collect(v:Visit){
  const i=nearbyFrame(v)
  if(i<0)return ''
  const a=album(v)
  a.found.push(i);career(v).cash+=60
  if(v.goal?.name===frames[i].name)delete v.goal
  return frames[i].title+' · +€60 · '+a.found.length+'/4'+(a.found.length===4?' · Lemon jacket unlocked':'')
}
export function chapter(v:Visit){
  const a=album(v)
  if(a.ending)return 5
  if(!career(v).done)return 1
  if(!a.ride)return 2
  return a.found.length<2?3:4
}
export const titles=['','The charts','The projectionist','Missing frames','Opening night','The Sunday Reel']
export function startChapter(v:Visit,choice:Chapter|'charts'){
  const c=career(v),a=album(v),n=chapter(v)
  if(c.job||a.trial||c.patrol||c.room)return false
  if(n===1&&choice==='charts'){accept(v,offer(v,'delivery'));return true}
  if(n===2&&choice==='ride'){
    accept(v,{kind:'taxi',client:'Teo',pickup:roadStop(13),end:roadStop(12),fee:240,loaded:false,chapter:choice})
    return true
  }
  if(n!==4||choice!=='theatre'&&choice!=='quay')return false
  accept(v,{kind:'delivery',client:'Emi',pickup:roadStop(0),end:roadStop(choice==='theatre'?12:1),fee:340,loaded:false,chapter:choice})
  return true
}
export function finishJob(v:Visit,j:Job){
  const a=album(v)
  const bonus=(a.trust[j.client]>=3?25:0)+(a.properties.includes(1)?35:0)
  a.trust[j.client]=(a.trust[j.client]??0)+1
  if(j.chapter==='ride')a.ride=true
  else if(j.chapter){
    a.ending=j.chapter
    a.trust[j.chapter==='theatre'?'Teo':'Lina']+=2
  }
  return bonus
}
export const courses={
  run:{name:'Oneglia footrace',points:portWalk.slice(1).map(([x,z])=>({x,z})),radius:3,reward:85},
  boat:{name:'Marina buoy circuit',points:[{x:1160,z:2860},{x:1220,z:2950},{x:1100,z:3000},{x:1050,z:2860}],radius:15,reward:125}
}
function gate(v:Visit):Stop{
  const t=album(v).trial!,course=courses[t.course]
  return {...course.points[t.index],name:'Gate '+(t.index+1)+' / '+course.points.length}
}
export function startTrial(v:Visit,course:Course){
  const c=career(v),a=album(v)
  if(c.job||c.room||c.patrol||a.trial)return false
  if(course==='run'){
    travel(v,sights[18]);v.foot.heading=Math.atan2(2,-13)
  }else{
    switchVehicle(v,fleet.find(f=>f.id==='speed'));v.car.heading=Math.PI/2
  }
  a.trial={course,index:0,start:v.tick}
  v.goal=gate(v)
  return true
}
export function cancelTrial(v:Visit){
  delete album(v).trial;delete v.goal
}
export const seconds=(ticks:number)=>(ticks/60).toFixed(1)+' s'
export function advanceTrial(v:Visit){
  const a=album(v),t=a.trial
  if(!t)return ''
  const course=courses[t.course]
  if(distance(person(v),course.points[t.index])>=course.radius)return ''
  if(++t.index<course.points.length){
    v.goal=gate(v)
    return 'Gate '+t.index+' cleared'
  }
  const time=v.tick-t.start,record=time<(a.best[t.course]??Infinity)
  const prize=record?course.reward:0
  if(record){a.best[t.course]=time;career(v).cash+=prize}
  cancelTrial(v)
  return seconds(time)+(record?' · New best · +€'+prize:' · Finish')
}
