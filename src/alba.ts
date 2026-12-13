import {letters,giveLetter} from './letters'
import type {State, Input} from './types'
import {angle, approach, clamp, distance, inside, local} from './motion'
import {islandBlocks} from './island'
import {freshStreet,hitStreet,tickStreet,type Street} from './streetScene'
import type {CarKind} from './motorpool'

type Point={x:number,z:number}
type Body=Point & {heading:number,speed:number,y:number}
type Model='coupe'|'sedan'|'pickup'
export const fleet={
  coupe:{name:'Lampo',price:0,top:26,accel:7.8,lock:.56,color:0xdf4823},
  sedan:{name:'Serena',price:90,top:22,accel:5.7,lock:.61,color:0x428e99},
  pickup:{name:'Rocca',price:140,top:19,accel:4.7,lock:.49,color:0xe6a345}
}
export const paints=[0x157e87,0xcb4229,0xf5c355,0x26354f]
export const sites={
  pier:{x:3,z:92,name:'Ferry quay'},garage:{x:-8,z:51,name:'Officina'},
  cafe:{x:-8,z:23,name:'Bar Sole'},clinic:{x:8,z:59,name:'Clinic'},
  police:{x:8,z:37,name:'Police station'},market:{x:-8,z:-35,name:'Fish market'},
  bureau:{x:-8,z:-58,name:'Federal Bureau'},fort:{x:8,z:-33,name:'Fort Alba'},
  yard:{x:38,z:-33,name:'Parade ground'},ring:{x:-8,z:5,name:'Boxing club'},
  circuit:{x:0,z:71,name:'Seafront circuit'}
}
export type Site=keyof typeof sites
export const siteKeys=Object.keys(sites) as Site[]
export const course=[[-35,72],[-72,71],[-72,0],[-72,-72],[0,-72],[72,-72],[72,0],[72,72],[0,72]].map(([x,z],i)=>({x,z,name:'Gate '+(i+1)+' / 9'}))
export const work={
  fare:{title:'Private hire',pay:45,stops:['pier','market']},
  taxi:{title:'Clinic pickup',pay:35,stops:['clinic','cafe']},
  crates:{title:'Lunch order',pay:55,stops:['market','cafe']},
  lemons:{title:'Lunch with lemons',pay:75,stops:['market','pier','cafe']},
  case:{title:'Missing manifest',pay:85,stops:['bureau','pier','market','bureau']},
  supply:{title:'Fort delivery',pay:100,stops:['market','yard','fort']},
  race:{title:'Seafront circuit',pay:75,stops:['circuit']},
} as const
export type Work=keyof typeof work
export const jobs=Object.keys(work) as Work[]
export type Job={kind:Work,id:string,stage:number,start:number}
export type Car=Body & {kind:Model,damage:number,owned:boolean,paint:number,travel:number,steer:number,braking:boolean}
type Unit=Body & {kind:CarKind,travel:number,route:Point[],active:boolean}
export type City={
  active:boolean,tick:number,foot:Body,cars:Car[],driving:number,lastCar:number,street:Street,
  units:Unit[],wanted:number,heat:number,arrest:number,health:number,rep:number,pass:boolean,
  job?:Job,pin?:Site,mail?:number,best:number,impact:number,reason:string,arrests:number,rescues:number,
  shuttle?:{from:Site,to:Site,frame:number,duration:number},fight?:{start:number,hits:number,last:number},
  lunch?:'catch'|'lemons',counter?:boolean,packed?:boolean,
  strikes:number,visits:number[],fought:number,inside:boolean
}
const body=(x:number,z:number,heading=0,speed=0):Body=>({x,z,heading,speed,y:0})
function vehicle(kind:Model,x:number,z:number,heading=0):Car{
  return {...body(x,z,heading),kind,damage:0,owned:kind==='coupe',paint:fleet[kind].color,travel:0,steer:0,braking:false}
}
function unit(kind:CarKind,x:number,z:number):Unit{
  return {...body(x,z),kind,active:kind==='police',travel:0,route:[]}
}
export function freshCity():City{
  return {active:true,tick:0,foot:body(1.38,86),cars:[vehicle('coupe',3,86),vehicle('sedan',-4.8,51,Math.PI),vehicle('pickup',-4.8,-35,Math.PI)],
    driving:-1,lastCar:0,street:freshStreet(),units:[unit('police',4.8,37),unit('federal',-5,-58),unit('military',31,-38),unit('ambulance',5,59)],
    wanted:0,heat:0,arrest:0,health:100,rep:0,pass:false,best:0,impact:-100,reason:'',arrests:0,rescues:0,
    strikes:0,visits:[],fought:0,inside:false}
}
export const counterCost=50
export const collectingLemons=(c:City)=>c.job?.kind==='lemons'&&c.job.stage===1
export const actor=(c:City)=>c.driving<0?c.foot:c.cars[c.driving]
export const cityTime=(s:State)=>s.imperia?.active?s.imperia.tick:s.city?.active?s.city.tick:s.worldTick
export const passengers=(j?:Job)=>j?.kind==='fare'||j?.kind==='taxi'
export function destination(c:City){
  const j=c.job
  if(j){
    if(j.kind==='race'&&j.stage)return course[j.stage-1]
    return sites[work[j.kind].stops[j.stage]]
  }
  if(c.shuttle)return sites[c.shuttle.to]
  if(c.pin)return sites[c.pin]
  if(c.mail!==undefined&&!c.wanted&&!c.fight){
    const a=letters[c.mail]
    return {...c.street.people[a.walker],name:a.to}
  }
}
export const routeGoal=(c:City)=>destination(c)??(c.driving<0?{...c.cars[c.lastCar],name:fleet[c.cars[c.lastCar].kind].name}:undefined)
export function district(p:Point){
  if(p.z>77)return 'Ferry quay'
  return p.z>0?p.x<0?'Pescheria':'Piazza Civica':p.x<0?'Mercato':'Fort Alba'
}
const near=(a:Point,b:Point,r:number)=>distance(a,b)<r
export function atSite(c:City){
  const p=actor(c)
  return siteKeys.find(k=>k!=='circuit'&&near(p,sites[k],k==='garage'?5.5:3.4))
}
export function closestCar(c:City){
  return c.cars.findIndex(v=>inside(v,c.foot,2.52,2.7))
}
export function closestLocal(c:City){
  return c.street.people.findIndex(p=>near(p,c.foot,2.25)&&p.panic<=0)
}
export function cityAction(c:City):string{
  if(c.shuttle)return ''
  if(c.fight)return 'Box'
  const p=actor(c),j=c.job
  if(Math.abs(p.speed)>.45&&c.driving>=0)return ''
  if(collectingLemons(c)&&c.driving<0&&near(p,sites.cafe,3.4))return 'Serve fish · +55'
  if(j&&!(j.kind==='race'&&j.stage)&&near(p,destination(c)!,c.driving<0?3.5:7)){
    if(j.kind==='race'&&c.driving>=0)return 'Start lap'
    if(passengers(j)&&c.driving>=0)return j.stage?'Drop off':'Pick up'
    if(!passengers(j)&&j.kind!=='race'&&c.driving<0)
      return collectingLemons(c)?'Pick up lemons':j.kind==='case'?['Meet agent','Read log','Ask vendor','File report'][j.stage]:
        j.stage===0?'Load order':j.kind==='supply'&&j.stage===1?'Deliver supplies':'Finish job'
  }
  if(c.driving>=0)return 'Exit '+fleet[c.cars[c.driving].kind].name
  if(c.mail!==undefined&&!j&&!c.wanted){
    const a=letters[c.mail],person=c.street.people[a.walker]
    if(person.panic<=0&&near(p,person,2.25))return 'Give letter to '+a.to
  }
  const i=closestCar(c),k=atSite(c)
  if(i>=0&&(!k||distance(p,c.cars[i])<distance(p,sites[k]))){
    const v=c.cars[i]
    return v.damage>=1?'Call tow':(v.owned?'Drive ':'Borrow ')+fleet[v.kind].name
  }
  if(k)return sites[k].name
  if(closestLocal(c)>=0)return 'Talk'
  return ''
}

export function blockedAt(x:number,z:number,r:number){
  // The Bar Sole serving shelf extends past the window.
  if(Math.abs(x+9.65)<.45+r&&Math.abs(z-25.1)<1.28+r)return true
  return Math.max(Math.abs(x),Math.abs(z))+r>=105||islandBlocks.some(b=>Math.abs(x-b.x)<b.w*.5+r&&Math.abs(z-b.z)<b.d*.5+r)
}
function clearFoot(c:City,p:Point){
  return !blockedAt(p.x,p.z,.33)&&!c.cars.some(a=>inside(a,p,1.22,2.38))&&!c.street.cars.some(a=>inside({...a,y:0},p,1.2,2.34))&&!c.units.some(a=>inside(a,p,1.2,2.34))
}
function leaveCar(c:City){
  const v=actor(c)
  for(const [side,ahead] of [[-1.6,.3],[1.6,.3],[-1.55,-1.2],[1.55,-1.2],[0,-2.9],[0,2.9]]){
    const exit=local(v,side,ahead)
    if(!clearFoot(c,exit))continue
    c.foot=body(exit.x,exit.z,v.heading)
    v.speed=0;c.driving=-1
    return true
  }
  return false
}
function report(c:City,reason:string,level=1){
  c.wanted=Math.min(3,Math.max(c.wanted+1,level))
  c.reason=reason;c.heat=60*32
  return reason+' · '+['','Police dispatched','Federal response','Fort patrol dispatched'][c.wanted]
}
function respawn(c:City,arrest:boolean){
  if(arrest)c.arrests++
  else c.rescues++
  actor(c).speed=0
  c.driving=-1;c.foot=body(7,arrest?37:59,-Math.PI/2)
  c.health=100;c.heat=c.wanted=c.arrest=0;c.reason='';c.inside=false
  c.rep=Math.max(0,c.rep-(arrest?2:0))
  c.job=c.fight=c.pin=undefined
  c.units=[unit('police',4.8,37),unit('federal',-5,-58),unit('military',31,-38),unit('ambulance',5,59)]
  return arrest?'Arrested · Released at the station':'Knocked out · Recovered at the clinic'
}
export function recoverCity(c:City){
  if(c.shuttle||c.fight)return 'Finish this activity first'
  if(c.wanted)return 'Pursuit active · Use the map to surrender'
  const car=c.cars[c.lastCar]
  const bay=[51,46,56,41,63].find(z=>[...c.cars,...c.street.cars].every(v=>v===car||!near(v,{x:-4.8,z},4.6)))
  if(!bay)return 'Garage bays full'
  Object.assign(car,body(-4.8,bay,Math.PI),{steer:0,damage:Math.min(.65,car.damage)})
  c.driving=-1;c.foot=body(-6.48,bay,Math.PI)
  if(c.job?.kind==='race'||passengers(c.job))c.job=undefined
  return 'Towed to Officina · Roadworthy'
}
function credit(s:State,amount:number,id:string=crypto.randomUUID(),lunch?:City['lunch']){
  if(s.life.entries.some(e=>e.id===id))return false
  s.life.entries.push({id,amount,kind:'alba',...(lunch?{lunch}:{})})
  return true
}
function nextJob(s:State){
  const c=s.city!,j=c.job!,w=work[j.kind]
  j.stage++
  if(j.kind==='race'){
    if(j.stage===1)j.start=c.tick
    if(j.stage<=course.length)return j.stage===1?'Follow the gold gates · 90 s':'Gate '+(j.stage-1)+' cleared'
    const time=c.tick-j.start
    c.best=c.best?Math.min(time,c.best):time
  }else if(j.stage<w.stops.length){
    if(j.kind==='lemons')return j.stage===1?'Collect lemons at the quay · Map to skip':'Lemons aboard · Return to Bar Sole'
    if(j.kind==='case')return ['','Agent Riva · Find the ferry log.','Log · The market signed for it.','Vendor · Take this copy to Riva.'][j.stage]
    return (passengers(j)?'Passenger aboard':'Order updated')+' · '+destination(c)!.name
  }
  c.job=undefined
  const lunch=j.kind==='lemons'?'lemons':j.kind==='crates'?'catch':undefined
  if(!credit(s,w.pay,j.id,lunch))return 'Already paid'
  if(lunch)c.lunch=lunch
  if(j.kind==='case')c.pass=true
  c.rep+=2
  return (j.kind==='case'?'Fort pass issued':w.title)+' · +'+w.pay+' credits'
}

export function command(s:State,key:string,money:number):string{
  const c=s.city!
  if(!c?.active||c.shuttle||c.fight)return ''
  const site=atSite(c)
  if(key==='direct'&&collectingLemons(c)){
    c.job!.kind='crates'
    return 'Direct to Bar Sole · 55 credits'
  }
  if(key==='eat'&&c.packed&&c.health<100&&c.driving<0&&!c.wanted){
    c.packed=false;c.health=100
    return 'Lunch from Bar Sole · Full health'
  }
  if(site==='cafe'&&c.driving<0&&c.lunch){
    if(key==='counter'&&!c.counter&&money>=counterCost&&credit(s,-counterCost,'alba/counter')){
      c.counter=c.packed=true
      return 'Lunch packed · Open map to eat'
    }
    if(key==='pack'&&c.counter&&!c.packed){
      c.packed=true
      return 'Lunch packed · Eat from the map'
    }
  }
  if(key==='surrender'&&c.wanted)return respawn(c,true)
  if(key==='tow')return recoverCity(c)
  if(key==='cancel'&&c.job){c.job=undefined;return 'Job cancelled'}
  if(key==='unpin'){c.pin=undefined;return 'Waypoint cleared'}
  if(key.startsWith('pin-')&&!c.job){
    const k=key.slice(4) as Site
    if(siteKeys.includes(k)){c.pin=k;return sites[k].name+' marked'}
  }
  if(key.startsWith('job-')&&!c.job&&!c.wanted){
    const kind=key.slice(4) as Work
    if(!jobs.includes(kind)||kind==='supply'&&!c.pass)return 'Obtain a federal pass first'
    c.pin=undefined
    c.job={kind,id:'alba/'+kind+'/'+crypto.randomUUID(),stage:0,start:c.tick}
    return work[kind].title+' · '+destination(c)!.name
  }
  if(site==='garage'){
    const v=c.cars[c.lastCar]
    if(key==='repair'&&v.damage>0&&money>=15){
      credit(s,-15);v.damage=0;return fleet[v.kind].name+' repaired · −15 credits'
    }
    const idx=Number(key.split('-')[1])
    if(key.startsWith('paint-')&&paints[idx]&&v.owned){
      v.paint=paints[idx];return 'Paint finish saved'
    }
    const car=c.cars[idx]
    if(key.startsWith('buy-')&&car&&!car.owned&&money>=fleet[car.kind].price){
      const price=fleet[car.kind].price
      if(credit(s,-price,'alba/own/'+car.kind)){
        car.owned=true;c.lastCar=idx
        return fleet[car.kind].name+' purchased · −'+price+' credits'
      }
    }
    if(key.startsWith('get-')&&car?.owned&&!c.wanted&&!c.job){c.lastCar=idx;return recoverCity(c)}
  }
  if(key==='heal'&&(site==='clinic'||site==='cafe')&&c.driving<0){
    c.health=100;return site==='clinic'?'Treated · Full health':'Lunch at Bar Sole · Full health'
  }
  if(key==='box'&&site==='ring'&&!c.job&&!c.wanted&&c.driving<0){
    c.fight={start:c.tick,hits:0,last:c.tick-40};c.foot=body(-6.6,5,-Math.PI/2)
    return 'Spar · Land five hits before the bell'
  }
  if(key.startsWith('bus-')&&site&&c.driving<0&&!c.job&&!c.wanted){
    const to=key.slice(4) as Site
    if(transit.includes(site)&&transit.includes(to)&&to!==site){
      c.shuttle={from:site,to,frame:0,duration:Math.round(60+distance(sites[site],sites[to])*4)}
      c.pin=undefined
      return 'Shuttle to '+sites[to].name
    }
  }
  return 'Unavailable · Check balance and current activity'
}
export const transit:Site[]=['pier','clinic','cafe','market','bureau']

export function interactCity(s:State):string{
  const c=s.city!,action=cityAction(c)
  if(!action)return ''
  if(action==='Box'){
    const match=c.fight!
    if(c.tick-match.last<26)return ''
    match.last=c.tick;match.hits++;c.strikes++
    if(match.hits>=5){
      c.fight=undefined;c.rep++;c.fought++;credit(s,20)
      return 'Bout won · +20 credits'
    }
    return ''
  }
  if(action.startsWith('Exit ')){
    if(passengers(c.job)&&c.job?.stage)return 'Finish the fare or cancel it on the map'
    if(!leaveCar(c))return 'No room to exit · Move the car'
    return ''
  }
  if(action.startsWith('Drive ')){
    c.driving=c.lastCar=closestCar(c)
    return fleet[c.cars[c.driving].kind].name+' · Open the map for jobs'
  }
  if(action.startsWith('Give letter'))return giveLetter(s)
  if(action==='Talk'){
    const i=closestLocal(c)
    const again=c.visits.includes(i)
    if(!again)c.visits.push(i)
    const name=['Dina','Paolo','Rae','Milo','Bruna','Ada','Rafi','Luca','Nina','Isa','Ren','Ari'][i]
    if(c.lunch&&i===4)return name+' · '+(c.lunch==='lemons'?'Those ferry lemons made the dish.':'I had your catch at Bar Sole. Save me a seat next time!')
    return name+' · '+(again?'Back already? Good to see you.':[
      'Spar by the blue mat near Bar Sole.','Try the seafront circuit from the map.',
      'Need a car? Officina is across from the clinic.','The Bureau needs a courier. They issue fort passes.',
      'A lunch order is waiting at the fish market.','Take the free shuttle from the quay.'
    ][i%6])
  }
  if(action==='Call tow'||action.startsWith('Borrow ')||siteKeys.some(k=>sites[k].name===action))return 'menu'
  if(collectingLemons(c)&&near(c.foot,sites.cafe,3.4))c.job!.kind='crates'
  return nextJob(s)
}
export function borrow(c:City){
  const i=closestCar(c)
  if(c.driving>=0||i<0||c.cars[i].owned||c.cars[i].damage>=1)return ''
  c.driving=c.lastCar=i
  return report(c,'Unauthorized vehicle')
}

function motion(c:City,i:Input){
  const p=actor(c)
  if(c.driving<0){
    const forward=i.forward-i.brake,len=Math.hypot(i.steer,forward)
    const heading=i.yaw+Math.atan2(i.steer,forward)
    p.speed=approach(p.speed,Math.min(1,len)*(i.run?5.8:2.55),.32)
    if(len)p.heading+=clamp(angle(heading-p.heading),-.22,.22)
    else return ''
    const x=p.x+Math.sin(heading)*p.speed/60,z=p.z-Math.cos(heading)*p.speed/60
    if(clearFoot(c,{x,z:p.z}))p.x=x
    if(clearFoot(c,{x:p.x,z}))p.z=z
    return ''
  }
  const car=c.cars[c.driving],spec=fleet[car.kind]
  if(car.damage>=1){car.speed=0;return ''}
  const gas=i.forward-i.brake,speed=Math.abs(car.speed)
  car.braking=i.hard||gas*car.speed<0
  car.speed=approach(car.speed,i.hard||car.braking?0:gas<0?-6:gas*spec.top*(1-car.damage*.43),
    (i.hard?17:car.braking?11:gas?spec.accel:2.7)/60)
  car.steer=approach(car.steer,i.steer*Math.min(spec.lock,Math.atan(28/Math.max(1,speed*speed))),.042)
  if(!car.speed)return ''
  const ds=car.speed/60
  const heading=car.heading+ds*Math.tan(car.steer)/2.52
  const next={...car,heading,x:car.x+ds*Math.sin(heading),z:car.z-ds*Math.cos(heading)}
  for(const off of [1.23*Math.sign(ds),0,-1.23*Math.sign(ds)]){
    const at=local(next,0,off)
    const other=c.cars.find(v=>v!==car&&inside(v,at,1.88,3.04))
    const service=c.units.find(u=>inside(u,at,1.81,2.96))
    const hit=blockedAt(at.x,at.z,.94)?'wall':other||service?'traffic':hitStreet(c.street,at.x,at.z,.94,car.speed,c.tick)
    if(!hit)continue
    car.speed=hit==='prop'?car.speed*.7:0
    if(hit==='prop')Object.assign(car,{x:next.x,z:next.z,heading})
    if(hit!=='prop'&&(speed<1.6||c.tick-c.impact<24))return ''
    c.impact=c.tick
    car.damage=Math.min(1,car.damage+(hit==='prop'?.035:speed/34))
    if(other)other.damage=Math.min(1,other.damage+speed/46)
    if(hit!=='prop')c.health=Math.max(0,c.health-Math.round(Math.max(0,speed-6)*2.8))
    if(car.damage>=1)car.speed=0
    if(!c.health)return respawn(c,false)
    if(hit==='person')return report(c,'Pedestrian injured',2)
    if(hit==='prop')return report(c,'Property damage')
    if(hit==='traffic'&&speed>=5)return report(c,'Dangerous driving')
    return car.damage===1?'Wrecked · Call tow from map':'Impact · Officina repairs bodywork'
  }
  Object.assign(car,{x:next.x,z:next.z,heading,travel:car.travel+ds})
  return ''
}

// All public streets form a grid. Join each end to a nearby junction, then
// use the nearer of the two L-shaped routes between those junctions.
const line=(n:number)=>clamp(Math.round(n/72)*72,-72,72)
function junction(p:Point){
  const x=line(p.x),z=line(p.z)
  const side=Math.abs(p.x-x)<Math.abs(p.z-z)
  return [side?{x,z:p.z}:{x:p.x,z},{x,z}]
}
function route(a:Point,b:Point){
  const [p,m]=junction(a),[q,n]=junction(b)
  if(p.x===q.x||p.z===q.z)return [p,q]
  const points=[p,m,{x:n.x,z:m.z},n,q]
  if(p.x===m.x&&m.x===n.x||p.z===m.z&&m.z===n.z)points.splice(1,1)
  return points
}
const beat=[{x:0,z:72},{x:-72,z:72},{x:-72,z:0},{x:-72,z:-72},{x:0,z:-72},{x:0,z:0}]
function dispatch(c:City){
  const p=actor(c)
  let caught=false
  for(const [index,u] of c.units.entries()){
    const medical=index===3,called=medical?c.health<=40:c.wanted>index
    if(!called&&index>0){
      if(u.active){
        const [x,z]=[[4.8,37],[-5,-58],[31,-38],[5,59]][index]
        Object.assign(u,unit(u.kind,x,z))
      }
      continue
    }
    if(called&&(!u.active||!u.route.length||c.tick%90===0||c.heat===32*60)){
      u.active=true
      const gate={x:0,z:-33}
      const outside=route(u,c.inside?gate:p)
      if(index===2&&u.x>10&&u.z<0){
        u.route=c.inside?[{x:p.x,z:p.z}]:[{x:u.x,z:-33},gate,...route(gate,p)]
      }else u.route=c.inside?[...outside,gate,{x:20,z:-33},{x:p.x,z:p.z}]:outside
      // Pull alongside a kerb, leaving the last few metres for the crew.
      if(!c.inside){
        const q=u.route.at(-1)!
        const k=Math.min(1,3/Math.max(1,distance(q,p)))
        u.route.push({x:q.x+(p.x-q.x)*k,z:q.z+(p.z-q.z)*k})
      }
    }
    if(!called&&!u.route.length)u.route=[...route(u,beat[0]),...beat]
    let target=u.route[0]
    while(target&&near(u,target,1.2)){u.route.shift();target=u.route[0]}
    const d=distance(u,p)
    if(called&&d<7.6&&Math.abs(p.speed)<2.5){
      if(medical){c.health=100;return 'Paramedics arrived · Health restored'}
      caught=true
    }
    u.speed=approach(u.speed,!target||d<4.4?0:called?13.5+index:6,.22)
    if(target&&u.speed){
      const h=Math.atan2(target.x-u.x,u.z-target.z)
      u.heading+=clamp(angle(h-u.heading),-.11,.11)
      const x=u.x+Math.sin(h)*u.speed/60,z=u.z-Math.cos(h)*u.speed/60
      if(blockedAt(x,z,1)||d<3.6||c.units.some(a=>a!==u&&near(a,{x,z},3.35)&&distance(a,u)>distance(a,{x,z}))){
        u.speed=0
      }else{
        u.x=x;u.z=z;u.travel+=u.speed/60
      }
    }
  }
  if(c.wanted){
    c.arrest=caught?c.arrest+1:Math.max(0,c.arrest-2)
    if(c.arrest>=120)return respawn(c,true)
    if((!c.inside||c.pass)&&--c.heat<=0){
      c.heat=1200;c.wanted--;c.arrest=0
      if(!c.wanted){c.reason='';return 'Search ended'}
    }
  }
  return ''
}
export function stepCity(s:State,i:Input,press:boolean){
  const c=s.city!
  c.tick++
  let message=''
  if(c.shuttle){
    const ride=c.shuttle,from=sites[ride.from],to=sites[ride.to]
    const t=++ride.frame/ride.duration
    c.foot=body(0,from.z+(to.z-from.z)*t,to.z>from.z?Math.PI:0,Math.abs(to.z-from.z)*60/ride.duration)
    if(t>=1){
      c.foot=body(to.x,to.z,to.x>0?-Math.PI/2:Math.PI/2)
      c.shuttle=undefined;message='Arrived · '+to.name
    }
  }else if(c.fight){
    const elapsed=c.tick-c.fight.start
    if(elapsed%65===0)c.health=Math.max(0,c.health-12)
    if(c.health===0)message=respawn(c,false)
    else if(elapsed>=420){c.fight=undefined;message='Bell · Try another bout'}
  }else message=motion(c,i)
  if(press&&!message)message=interactCity(s)
  const p=actor(c),j=c.job
  const base=p.x>10&&p.x<62&&p.z< -10&&p.z> -62
  if(base&&!c.inside&&!c.pass)message=report(c,'Restricted district',3)
  c.inside=base
  if(c.pin&&near(p,sites[c.pin],2.7))c.pin=undefined
  if(j?.kind==='race'&&j.stage){
    if(c.tick-j.start>5400){c.job=undefined;message='Time up · Lap ended'}
    else if(c.driving>=0&&near(p,course[j.stage-1],8.3))message=nextJob(s)
  }
  tickStreet(c.street,c.tick,p,c.driving>=0||!!c.shuttle,!!c.wanted,c.cars)
  return dispatch(c)||message
}
