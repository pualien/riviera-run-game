import {cityTraffic,type Driver} from './cityTraffic'
import {advanceTraffic,nearDante,trafficPose,carGap,type Motorist} from './piazzaTraffic'
import {selected,type Vehicle} from './fleet'
import {walks,galleryDistance} from './landmarkStops'
import {attachStreets,streetMap} from './streetSurvey'
import {seawall} from './colomboRoad'
import {prepareSurvey} from './imperiaSurvey'
import {prepareDetails} from './imperiaDetail'
import {advanceService,fixtures,lip,local,serviceDistance} from './calata'
import {preparePhotos} from './imperiaPhotos'
import {angle,approach,clamp,distance} from './motion'
import type {Input} from './types'

export type XY={x:number,z:number}
export type Stop=XY&{name:string}
type Body=XY&{speed:number,heading:number}
export type Visit={motorists?:Driver[],traffic?:Motorist[],vehicle?:string,delivery?:number,deliverySpeed?:number,active:boolean,tick:number,car:Body,foot:Body,driving:boolean,travel:number,steer:number,goal?:Stop}
type Street=[number,number,string,number,number[]]
type Building=[number,number,number[],string]
type Land=[string,number[]]
export type District={boundary:number[],roads:Street[],land:Land[],buildings:Building[],trees:number[][],places:[string,number,number][],dem:number[]}
export type Tile=Pick<District,'roads'|'land'|'buildings'|'trees'>
export const size=192
export const tileKey=(x:number,z:number)=>Math.floor(x/size)*1000+Math.floor(z/size)
export const person=(v:Visit)=>v.driving?v.car:v.foot
const start={x:805,z:2597.4,heading:Math.PI/2,speed:0}
export function visit():Visit{
  return {active:true,tick:0,car:{...start},foot:{...start},driving:true,travel:0,steer:0}
}
export const sights:Stop[]=[
  {name:'Borgo Marina',x:805,z:2597.4},{name:'Oneglia · Calata Cuneo',x:2640,z:1374},
  {name:'Duomo di San Maurizio',x:390,z:2730},{name:'Piazza Dante',x:2358,z:1139},
  {name:'Villa Grock',x:2782,z:612},{name:'Borgo Parasio',x:420,z:2890},
  {name:'Borgo Prino',x:-547,z:3320},{name:'Borgo Foce',x:176,z:3058},
  {name:'Montegrazie',x:-2084,z:-2014},{name:'Moltedo',x:-3270,z:-2138},
  {name:'Poggi',x:-2202,z:3150},{name:'Torrazza',x:-3452,z:1306},
  {name:'Teatro Cavour',x:361,z:2638},
  {name:'Museo Navale e Planetario',x:754,z:2268},
  {name:'MACI · Villa Faravelli',x:1274,z:1745},
  {name:"Museo dell’Olivo Carlo Carli",x:2252,z:749},
  {name:'Collegiata di San Giovanni Battista',x:2653,z:1269},
  {name:'Convento di Santa Chiara',x:356,z:2978},
  {name:'Piazza San Giovanni',x:2609,z:1272},{name:'Via San Giovanni',x:2605,z:1300},
  {name:'Piazza Duomo',x:390,z:2730},{name:'Via Parasio',x:390,z:2901},
  {name:'Logge di Santa Chiara',x:332,z:2980.65},{name:'Oratorio di San Pietro',x:313,z:2925},
  {name:'Passeggiata degli Innamorati',x:315,z:3088.5},{name:'Spianata Borgo Peri',x:2852,z:1365.5},
  {name:'Porto Turistico',x:1040,z:2440}
]
export function inside(path:number[],x:number,z:number){
  let yes=false
  for(let i=0,j=path.length-2;i<path.length;j=i,i+=2){
    if((path[i+1]>z)!==(path[j+1]>z)&&x<path[i]+(path[j]-path[i])*(z-path[i+1])/(path[j+1]-path[i+1]))yes=!yes
  }
  return yes
}
export function bounds(path:number[]){
  let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity
  for(let i=0;i<path.length;i+=2){
    a=Math.min(a,path[i]);b=Math.min(b,path[i+1]);c=Math.max(c,path[i]);d=Math.max(d,path[i+1])
  }
  return [a,b,c,d]
}
function segment(p:XY,q:number[],i:number){
  const x=q[i],z=q[i+1],dx=q[i+2]-x,dz=q[i+3]-z
  const t=clamp(((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz||1),0,1)
  const point={x:x+t*dx,z:z+t*dz}
  return {...point,d:distance(p,point),heading:Math.atan2(dx,-dz)}
}
export class Imperia{
  tiles=new Map<number,Tile>()
  places=[...sights,{name:'Torre di Torrazza',x:-3579,z:1295.8},{name:'Santuario di Montegrazie',x:-1712.5,z:-1375.2}]
  private nodes:XY[]=[]
  private edges:number[][]=[]
  private ids=new Map<string,number>()
  private lastGoal=-1
  private next:number[]=[]
  sea:number[]
  beach:ReturnType<typeof shoreline>
  private fixtures=new Map<number,Array<XY&{r:number}>>()
  constructor(public data:District){
    // Trace the coastal arc between the southern and eastern extremes.
    const q=data.boundary
    let south=0,east=0
    for(let i=2;i<q.length-2;i+=2){
      if(q[i+1]>q[south+1])south=i
      if(q[i]>q[east])east=i
    }
    const arc=(a:number,b:number)=>a<=b?q.slice(a,b+2):q.slice(a).concat(q.slice(0,b+2))
    const coast=arc(south,east)
    this.sea=Math.min(...coast.filter((_,i)=>i%2))>0?
      [-9000,q[south+1],...coast,9000,q[east+1],9000,9000,-9000,9000]:
      [9000,q[east+1],...arc(east,south),-9000,q[south+1],-9000,9000,9000,9000]
    const each=(q:number[],add:(t:Tile)=>void)=>{
      const [x,z,u,v]=bounds(q)
      for(let i=Math.floor((x-8)/size);i<=Math.floor((u+8)/size);i++)
        for(let j=Math.floor((z-8)/size);j<=Math.floor((v+8)/size);j++){
          const k=i*1000+j
          if(!this.tiles.has(k))this.tiles.set(k,{roads:[],buildings:[],land:[],trees:[]})
          add(this.tiles.get(k)!)
        }
    }
    const names=new Set(this.places.map(s=>s.name))
    for(const [name,x,z] of data.places)if(!names.has(name)){this.places.push({name,x,z});names.add(name)}
    for(const b of data.buildings)each(b[2],t=>t.buildings.push(b))
    for(const l of data.land)each(l[1],t=>t.land.push(l))
    for(const p of data.trees)each(p,t=>t.trees.push(p))
    for(const r of data.roads){
      const [kind,,name,,q]=r
      each(q,t=>t.roads.push(r))
      if(kind>1)continue
      if(name&&!names.has(name)){
        const i=Math.floor(q.length/4)*2
        this.places.push({name,x:q[i],z:q[i+1]});names.add(name)
      }
      if(kind)continue
      let previous=-1
      for(let i=0;i<q.length;i+=2){
        const x=q[i],z=q[i+1],key=x+','+z
        let n=this.ids.get(key)
        if(n===undefined){
          n=this.nodes.push({x,z})-1;this.ids.set(key,n);this.edges.push([])
        }
        if(previous>=0){this.edges[n].push(previous);this.edges[previous].push(n)}
        previous=n
      }
    }
    this.beach=shoreline(this)
    const fixture=(x:number,z:number,r:number)=>{
      for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)
        for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
          const k=i*1000+j
          if(!this.fixtures.has(k))this.fixtures.set(k,[])
          this.fixtures.get(k)!.push({x,z,r})
        }
    }
    for(const [x,z] of this.beach.rows)fixture(x,z,.43)
    for(const {x,z} of this.beach.items)fixture(x,z,1.26)
  }
  height(x:number,z:number){
    const q=this.data.dem,u=clamp((x+5376)/16,0,671.99),v=clamp((z+5376)/16,0,671.99)
    const i=Math.floor(u)+673*Math.floor(v),a=u%1,b=v%1
    const elevation=((q[i]*(1-a)+q[i+1]*a)*(1-b)+(q[i+673]*(1-a)+q[i+674]*a)*b)*.1
    // Keep the walk level under the convent and ease the DEM into its retaining walls.
    if(x>312&&x<410&&z>2963&&z<3018){
      const blend=clamp((14-galleryDistance(x,z))/7,0,1)
      return elevation+(49-elevation)*blend*blend*(3-2*blend)
    }
    // Remove roof elevation bleed across the level paved port apron.
    if(x>2440&&x<2796&&z>1310&&z<1420){
      const blend=clamp(Math.min(x-2440,2796-x,z-lip(x)+59,1420-z)/20,0,1)
      return elevation+(1.2-elevation)*blend*blend*(3-2*blend)
    }
    // Keep the traffic island level and ease into the surrounding grades.
    const t=clamp((Math.hypot(x-2371,z-1148)-12)/22,0,1)
    return 11+(elevation-11)*t*t*(3-2*t)
  }
  blocked(x:number,z:number){
    if(seawall(x,z)||fixtures(x,z)||this.fixtures.get(tileKey(x,z))?.some(p=>(p.x-x)**2+(p.z-z)**2<p.r*p.r))return true
    if((x-2371)**2+(z-1148)**2<100)return true
    if(x>323&&x<398&&z>2974&&z<3007&&galleryDistance(x,z)<1.45)return false
    const t=this.tiles.get(tileKey(x,z))
    return t?.buildings.some(b=>inside(b[2],x,z))??false
  }
  // Leave clearance for both bumpers when placing a stationary car.
  clearRoad(x:number,z:number,heading:number){
    const s=Math.sin(heading),c=Math.cos(heading)
    const free=(u:number,w:number)=>!this.blocked(u,w)&&inside(this.data.boundary,u,w)
    if(!free(x,z))return false
    for(const d of [-1.9,1.9])for(const side of [-.85,.85])
      if(!free(x+d*s+c*side,z-d*c+s*side))return false
    return true
  }
  street(p:XY,global=false,walking=false){
    // The historic quay is pedestrianised in OSM. Use its open apron as a
    // dedicated free-roam arrival point without adding it to the road graph.
    if(global&&p.x===2640&&p.z===1374&&this.clearRoad(2640,1378,-1.51))
      return {x:2640,z:1378,heading:-1.51,d:4,name:'Calata Cuneo',width:8}
    const streets=global?this.data.roads:this.tiles.get(tileKey(p.x,p.z))?.roads??[]
    let best={x:start.x,z:start.z,heading:start.heading,d:Infinity,name:'',width:0}
    for(const [k,width,name,,q] of streets){
      if(k&&!(walking&&k===1&&name)&&(global||name!=='Calata Giovanni Battista Cuneo'))continue
      for(let i=0;i<q.length-2;i+=2){
        const hit=segment(p,q,i)
        if(hit.d<best.d&&(!global||this.clearRoad(hit.x,hit.z,hit.heading)))best={...hit,name,width}
      }
    }
    return best
  }
  // Junctions use shared OSM coordinates. Costs are actual segment lengths.
  // Cache a reverse shortest-path tree so moving does not rebuild the graph.
  route(p:XY,goal:XY){
    const nearest=(v:XY)=>{
      let best=Infinity,index=0
      for(let i=0;i<this.nodes.length;i++){
        const n=this.nodes[i],d=(n.x-v.x)**2+(n.z-v.z)**2
        if(d<best){best=d;index=i}
      }
      return index
    }
    const end=nearest(goal)
    if(end!==this.lastGoal){
      this.lastGoal=end
      this.next=Array(this.nodes.length).fill(-1)
      const queue=[end],cost=new Float64Array(this.nodes.length).fill(Infinity)
      cost[end]=0
      for(let h=0;h<queue.length;h++){
        const i=queue[h]
        for(const j of this.edges[i]){
          const c=cost[i]+distance(this.nodes[i],this.nodes[j])
          if(c>=cost[j])continue
          cost[j]=c;this.next[j]=i;queue.push(j)
        }
      }
    }
    let i=nearest(p)
    if(i!==end&&this.next[i]===-1)return []
    const path=[p]
    for(;i>=0;i=this.next[i])path.push(this.nodes[i])
    return [...path,goal]
  }
}
export let imperia:Imperia
let network:ReturnType<typeof cityTraffic>|undefined
let loading:Promise<void>|undefined
export function loadImperia(){
  return loading??=(async()=>{
    const r=await fetch('./imperia.bin')
    if(!r.ok||!r.body)throw Error('Missing district')
    const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
    const [layer]=await Promise.all([streetMap(),preparePhotos(),prepareDetails(),prepareSurvey()])
    imperia=new Imperia(data)
    attachStreets(imperia,layer)
    network=cityTraffic(imperia)
  })().catch(e=>{loading=undefined;throw e})
}
export function travel(v:Visit,stop:XY & {name?:string}){
  const f=selected(v)
  if(f?.air||f?.boat)delete v.vehicle
  const {x,z,heading}=imperia.street(stop,true)
  // Face the cathedral on arrival at the west side of the piazza.
  const facing=distance(stop,sights[2])<1&&heading<0?heading+Math.PI:heading
  if(local({x,z})&&serviceDistance({x,z},v.delivery??122)<4){v.delivery=x>2620?60:205;v.deliverySpeed=0}
  delete v.traffic;delete v.motorists
  v.car={x,z,heading:facing,speed:0};v.driving=true;v.steer=0;v.goal=undefined
  const walk=stop.name&&walks[stop.name]
  if(walk){
    const [x,z,heading]=walk
    if(!imperia.blocked(x,z)&&inside(imperia.data.boundary,x,z)){
      v.foot={x,z,heading,speed:0}
      v.driving=false
    }
  }
}
export function switchVehicle(v:Visit,f?:Vehicle){
  const old=selected(v)
  if(f?.boat){
    v.car={x:1050,z:2860,heading:1.04,speed:0}
  }else if(f?.air){
    v.car={...person(v),speed:f.category==='Planes'?24:0}
  }else if(old?.air||old?.boat||!v.driving||old?.bike){
    travel(v,person(v))
  }else v.car={...v.car,speed:0}
  v.vehicle=f?.id
  v.driving=true
  v.steer=v.travel=0
  delete v.goal
}
export function visitAction(v:Visit){
  const f=selected(v),name=f?.name??'Lampo'
  if(f?.boat||f?.air)return 'Back to road'
  return v.driving?Math.abs(v.car.speed)<.35?'Exit '+name:'':distance(v.foot,v.car)<3.4?(f?.bike?'Ride ':'Drive ')+name:''
}
function cruise(v:Visit,f:Vehicle,i:Input){
  const p=v.car,plane=f.category==='Planes',gas=i.forward-i.brake
  const moving=p.speed!==0
  const target=plane?(gas>0?f.speed:gas<0||i.hard?15:28):i.hard?0:gas<0?-5:gas*f.speed
  p.speed=approach(p.speed,target,(i.hard?16:f.boat?5:12)/60)
  v.steer=approach(v.steer,i.steer,.035)
  p.heading+=v.steer*(f.boat?clamp(p.speed/5,-1,1):plane?.65:1.25)/60
  const x=p.x+Math.sin(p.heading)*p.speed/60,z=p.z-Math.cos(p.heading)*p.speed/60
  const edge=Math.max(Math.abs(x),Math.abs(z))>5050
  if(edge||f.boat&&(!inside(imperia.sea,x,z)||inside(imperia.data.boundary,x,z))){
    if(plane)p.heading+=Math.PI
    else p.speed=0
    if(!moving)return ''
    return edge?'Map edge · Turn back':'Shore · Reverse to turn'
  }
  p.x=x;p.z=z
  if(v.goal&&distance(p,v.goal)<35){const msg='Arrived · '+v.goal.name;delete v.goal;return msg}
  return ''
}
export function move(v:Visit,i:Input,press:boolean){
  v.tick++
  const p=person(v),drive=v.driving
  const f=selected(v)
  if(f?.air||f?.boat){
    if(press){travel(v,p);return 'Back on the road'}
    return cruise(v,f,i)
  }
  const roundabout=nearDante(p)
  if(roundabout)advanceTraffic(v)
  network?.advance(v,p)
  const atPort=local(p)
  if(atPort)advanceService(v)
  const truck=(x:number,z:number)=>atPort&&serviceDistance({x,z},v.delivery!)<.36
  const traffic=(x:number,z:number)=>v.motorists?.some(a=>carGap({x,z},a)<(drive?1.65:.32))||roundabout&&v.traffic?.some(a=>carGap({x,z},trafficPose(a.travel))<.32)
  if(press&&visitAction(v)){
    p.speed=0
    if(drive){
      for(const side of [-1.65,1.65]){
        const x=p.x+side*Math.cos(p.heading),z=p.z+side*Math.sin(p.heading)
        if(truck(x,z)||traffic(x,z)||imperia.blocked(x,z)||!inside(imperia.data.boundary,x,z))continue
        v.foot={...p,x,z};v.driving=false;return ''
      }
      return 'Move to an open stretch of road'
    }
    v.driving=true;return ''
  }
  const gas=i.forward-i.brake
  if(drive){
    p.speed=approach(p.speed,i.hard?0:gas<0?(f?.bike?-2:-7):gas*(f?.speed??30),(i.hard?21:gas*p.speed<0?15:gas?(f?.pedal?3:8):f?.pedal?1:3)/60)
    v.steer=approach(v.steer,i.steer*Math.min(.55,Math.atan(25/Math.max(1,p.speed**2))),.044)
    p.heading+=p.speed*Math.tan(v.steer)/155
  }else{
    const len=Math.hypot(gas,i.steer)
    p.speed=approach(p.speed,Math.min(1,len)*(i.run?6:2.7),.36)
    if(len)p.heading+=clamp(angle(i.yaw+Math.atan2(i.steer,gas)-p.heading),-.3,.3)
  }
  if(!p.speed)return ''
  const ds=p.speed/60,s=Math.sin(p.heading),c=Math.cos(p.heading)
  const x=p.x+s*ds,z=p.z-c*ds
  const front=drive?Math.sign(ds)*(f?.bike?.9:1.75):0
  const blocked=(xx:number,zz:number)=>truck(xx,zz)||traffic(xx,zz)||imperia.blocked(xx,zz)||!inside(imperia.data.boundary,xx,zz)
  if(blocked(x,z)||drive&&atPort&&serviceDistance({x,z},v.delivery!)<1.08||drive&&(f?.bike?[-.32,.32]:[-.78,.78]).some(k=>blocked(x+s*front+c*k,z-c*front+s*k))||
     !drive&&distance({x,z},v.car)<1.17){
    p.speed=0;return ''
  }
  p.x=x;p.z=z
  if(drive)v.travel+=ds
  if(v.goal&&distance(p,v.goal)<9){const msg='Arrived · '+v.goal.name;delete v.goal;return msg}
  return ''
}


// Sample the same road edges and beach polygons for rendering and collisions.
function shoreline(imperia:Imperia){
  const rows:number[][]=[]
  for(const [kind,w,name,,path] of imperia.data.roads){
    if(kind||!["Banchina Medaglie d'Oro",'Via Nino Lamboglia','Lungomare Cristoforo Colombo','Lungomare Amerigo Vespucci'].includes(name))continue
    let step=8
    for(let i=2;i<path.length;i+=2){
      const x=path[i-2],z=path[i-1],dx=path[i]-x,dz=path[i+1]-z,len=Math.hypot(dx,dz)
      for(;step<len;step+=17.5){
        const edge=(w/2+2.25)*(dx<0?-1:1)
        const a=x+(dx*step-dz*edge)/len,b=z+(dz*step+dx*edge)/len
        if(name==='Lungomare Cristoforo Colombo'&&a> -248&&a< -181)continue
        if((a>916&&b<2800)||imperia.blocked(a,b)||!inside(imperia.data.boundary,a,b))continue
        if(imperia.street({x:a,z:b}).d<3.95)continue
        if(rows.some(([x,z])=>Math.hypot(x-a,z-b)<6))continue
        rows.push([a,b,6.35+Math.sin(a*7)*1.32])
      }
      step-=len
    }
  }
  const items:{x:number,z:number,heading:number,tint:number}[]=[]
  for(const [kind,path] of imperia.data.land){
    if(kind!=='sand')continue
    const [left,north,right,south]=bounds(path)
    if(right-left<50||left>1000||left< -780)continue
    const angle=left<0?.12:.39,c=Math.cos(angle),s=Math.sin(angle)
    const mx=left<0?(left+right)*.5:861,mz=left<0?(north+south)*.5-30:2626
    for(let col=-25;col<=25;col++){
      if(col%7===0||col>0&&col<5)continue
      for(let row=-2;row<=2;row++){
        const x=mx+col*5.25*c+row*5*s,z=mz-col*5.25*s+row*5*c
        if(!inside(path,x,z)||!inside(imperia.data.boundary,x,z)||imperia.blocked(x,z)||imperia.street({x,z}).d<6)continue
        if(!inside(path,x-1.6,z-1.6)||!inside(path,x+1.6,z+1.6))continue
        const tint=[0xf1dfbc,0x327586,0xb35843,0xf2e5cf][Math.floor((col+35)/7)%4]
        items.push({x,z,heading:angle,tint})
      }
    }
  }
  return {rows,items}
}
