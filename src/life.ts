import type {State} from './types'
import {aboard} from './rides'
import {shore} from './shore'
import {distance} from './motion'

export const places={
  lina:{x:-8.05,z:201},box:{x:-8.05,z:198},cafe:{x:-13.6,z:189.88},shop:{x:-13.6,z:178.76},
  office:{x:5,z:-198},bench:{x:-2.41,z:208.728},pier:{x:8.1,z:-187}
}
export const shop={
  boathouse:{title:'Reopen the boathouse',price:300,requires:''},
  lights:{title:'Promenade lights',price:150,requires:'boathouse'},
  cinema:{title:'Outdoor screen',price:200,requires:'lights'},
  trike:{title:'Cargo trike',price:250,requires:'boathouse'},
  trikePaint:{title:'Persimmon · trike',price:150,requires:'trike'},
  marine:{title:'Marine twill',price:50,requires:''},
  lemon:{title:'Lemon canvas',price:50,requires:''},
  paint:{title:'Lagoon blue · van',price:150,requires:''},
  frame:{title:'Repair marquee frame',price:100,requires:''},
  letters:{title:'Relight marquee letters',price:200,requires:'frame'}
}
export type Item=keyof typeof shop
export type Work='return'|'chairs'|'projector'|'circuit'
export type Outfit='rust'|'marine'|'lemon'
export type Trial={van:State['van'],foot:State['foot'],anchor:State['anchor'],vehicle:Life['vehicle'],incident:State['incident']}
export const fabrics={rust:'',marine:'#225d7b',lemon:'#e6ab32'}
export type Job={id:string,kind:Work,step:number,pay:number}
export type Entry={id:string,lunch?:'catch'|'lemons',amount:number,kind:'reel'|Work|'mail'|'award'|'purchase'|'alba',item?:Item,program?:boolean}
export type Card={x:number,y:number,z:number,yaw:number,tilt:number,fov:number,dusk:boolean}
export function freshLife(old?:Life){
  return {
    outfit:old?.outfit??'rust',patch:old?.patch??'',suspended:null,trial:null,
    entries:old?.entries??[],cards:old?.cards??{},decision:'open',met:old?.met??false,
    invited:old?.invited??false,inspected:false,job:null,vehicle:'van',dismissed:old?.dismissed??false,
    climate:old?.climate??{seed:5476,phase:0,cloud:0,rain:0,surface:0,pool:false},auto:old?.auto??true
  } as Life
}
export type Life={
  outfit:Outfit,patch:''|'driver'|'swim',suspended:Job|null,trial:Trial|null,
  entries:Entry[],cards:Record<string,Card>,decision:'open'|'accepted'|'declined',
  met:boolean,invited:boolean,inspected:boolean,job:Job|null,vehicle:'van'|'trike',dismissed:boolean,
  climate:{seed:number,phase:number,cloud:number,rain:number,surface:number,pool:boolean},auto:boolean
}
export const has=(l:Life,item:Item)=>l.entries.some(e=>e.item===item)
export const marquee=(l:Life)=>has(l,'letters')?2:has(l,'frame')?1:0
export const helped=(l:Life)=>l.entries.filter(e=>e.program).length
export const returned=(s:State)=>s.life.entries.some(e=>e.id===s.id+'/return')
export function stock(l:Life){
  return l.entries.reduce((n,e)=>e.kind==='reel'?Math.max(n-1,0):e.kind==='return'?Math.min(n+2,4):n,2)
}
export const quote=(l:Life)=>[80,80,60,40,40][stock(l)]
export const free=(s:State)=>s.phase==='explore'&&!s.life.job&&!s.life.suspended&&!s.life.trial&&!aboard(s)&&!s.shore?.ride&&!s.shore?.swim
export const near=(s:State,p:{x:number,z:number},d=2.15)=>!s.seated&&distance(s.foot,p)<d
export const marketOpen=(s:State)=>s.worldTick%18000<14700
export function recordReel(s:State){
  const id=s.id+'/stock'
  if(!s.life.entries.some(e=>e.id===id))s.life.entries.push({id,amount:0,kind:'reel',program:s.receipt?.program})
}
export function buy(l:Life,item:Item,balance:number){
  const product=shop[item]
  if(!product||has(l,item)||balance<product.price||product.requires&&!has(l,product.requires as Item))return false
  l.entries.push({id:'buy/'+item,amount:-product.price,item,kind:'purchase'})
  return true
}
export function accept(s:State,kind:Work){
  if(!free(s)||!s.receipt)return false
  if(kind!=='return'){
    if(kind==='circuit'&&(!has(s.life,'boathouse')||s.life.vehicle!=='van'))return false
    s.life.job={id:crypto.randomUUID(),kind,step:kind==='circuit'?1:0,pay:contracts[kind].pay}
    return true
  }
  if(returned(s))return false
  s.life.job={id:s.id+'/return',kind,step:1,pay:quote(s.life)}
  return true
}
export function deliver(s:State){
  const job=s.life.job
  if(!job||s.phase!=='explore'||s.life.entries.some(e=>e.id===job.id))return false
  s.life.entries.push({id:job.id,amount:job.pay,kind:job.kind})
  s.life.job=null
  return true
}
export const contracts={
  chairs:{pay:80,title:'Folding chairs',pickup:'Café',to:'Cove kiosk',stops:[places.cafe,shore.kiosk]},
  projector:{pay:110,title:'Projector',pickup:'Ferry office',to:'Workshop',stops:[places.office,places.bench]},
  circuit:{pay:160,title:'Screening circuit',pickup:'Boathouse',to:'Café → Ferry office',stops:[shore.board,places.cafe,places.office]}
}
export function contractAction(s:State){
  const job=s.life.job
  if(!job||job.kind==='return'||s.phase!=='explore'||s.seated)return ''
  const target=contracts[job.kind].stops[job.step]
  if(!target||!near(s,target,target===places.cafe?3.7:2.8))return ''
  return job.step===0?'Collect cargo':job.kind==='circuit'&&job.step===1?'Leave first case':'Complete job'
}
export function advanceJob(s:State){
  const action=contractAction(s),job=s.life.job
  if(!action||!job)return ''
  if(action==='Complete job')return deliver(s)?'Delivered · +'+job.pay+' credits':''
  job.step++
  return action==='Collect cargo'?'Collected · '+jobGoal(s):'One case left · Ferry office'
}
export function project(l:Life){return has(l,'cinema')?2:has(l,'lights')?1:0}
export function jobGoal(s:State){
  const job=s.life.job
  if(job&&job.kind!=='return'){
    const c=contracts[job.kind],next=c.stops[job.step]
    const dest=next===places.office?'Ferry office':next===places.cafe?'Café':next===places.bench?'Workshop':'Cove kiosk'
    return (job.step?'Deliver · ':'Collect · ')+dest+' · '+Math.round(distance(s.foot,next))+' m · +'+job.pay
  }
  return job?'Lina’s drop box · '+Math.round(distance(s.foot,places.box))+' m · +'+job.pay:''
}
export function localOffer(s:State){
  if(s.phase==='outbound'&&s.life.decision==='open'&&marketOpen(s)&&near(s,places.lina,2.38))return 'Speak to Lina'
  if(s.phase!=='explore'||s.seated)return ''
  if(near(s,places.shop,3.8))return 'Try on jackets'
  if(near(s,shore.board,3.2))return 'Community jobs'
  if(near(s,shore.desk,3.4))return 'Boathouse desk'
  if(near(s,shore.garage,3.6))return 'Garage'
  if(near(s,shore.screen,4.2))return 'Outdoor cinema'
  if(near(s,shore.lookout,3.8))return 'Tern postcard'
  if(s.life.job?.kind==='return'&&(near(s,places.box,2.5)||marketOpen(s)&&near(s,places.lina)))return 'Deliver crate'
  if(near(s,places.cafe,3.8))return 'Café table'
  if(near(s,places.pier,2.8))return 'Frame postcard'
  if(near(s,places.lina)&&marketOpen(s))return 'Visit Lina'
  if(near(s,{x:1.75,z:209.8},1.95))return 'Workshop'
  return ''
}
export function tickWeather(s:State){
  const l=s.life,w=l.climate
  w.phase=s.worldTick%18000
  const sec=w.phase/60,cap=(n:number)=>Math.max(0,Math.min(1,n))
  w.cloud=cap(Math.min((sec-60)/30,(180-sec)/30))
  w.rain=cap(Math.min((sec-90)/10,(150-sec)/10))
  w.surface=cap(w.surface+(w.rain?w.rain/2400:-1/7200))
  if(w.surface>.65)w.pool=true
  if(w.surface<.45)w.pool=false
  if(l.auto&&w.phase===0)s.dusk=!s.dusk
}
export const rain=(s:State)=>s.life.auto?s.life.climate.rain:0
export const insideShop=(s:State)=>s.foot.z>208||s.foot.x< -10&&s.foot.z>173&&s.foot.z<196
