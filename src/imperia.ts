import {sessions} from './cooperation'
import {crossings} from './crossings'
import {nearbyCars} from './cityTraffic'
import {rollProps,handleCone,conePrompt} from './streetProps'
import {streetTick,town,townAction,fuel,powered,type Town} from './neighbourhood'
import {exertion,hazards,refreshment,type Condition} from './freeRoam'
import {encounter,greeting,greet,type Encounter} from './encounters'
import {prepareCoastalSurvey} from './coastalSurvey'
import {promenade} from './moriani'
import {routeObstacle} from './onegliaRoute'
import {occupiedByLocal,passLocals} from './quayPeople'
import {entrance,atCounter,venues} from './quayMenu'
import {kerbRise} from './surfaceWeather'
import {driveCar} from './carHandling'
import {approachFixtures,gardenBoundary} from './streetApproaches'
import {pavementHeight} from './streetPaving'
import {pierAt,danteDoors} from './dante'
import {advanceTrial,nearbyFrame,collect,trackedTin} from './sunday'
import {career,damage,depot,handoff,impact,jobPrompt,pursuit,type Career,type Crush} from './imperiaCareer'
import {cityTraffic,type Driver} from './cityTraffic'
import {advanceTraffic,nearDante,trafficPose,carGap,type Motorist} from './piazzaTraffic'
import {selected,type Vehicle} from './fleet'
import {walks,galleryDistance,foceObstacle,foceWalk,foceFrame} from './landmarkStops'
import {attachStreets,roadFinish,streetMap} from './streetSurvey'
import {seawall} from './colomboRoad'
import {prepareSurvey} from './imperiaSurvey'
import {prepareDetails} from './imperiaDetail'
import {advanceQuay,quayCrossing,quayGap,type QuayDriver,fixtures,lip,local,serviceDistance} from './calata'
import {preparePhotos} from './imperiaPhotos'
import {angle,approach,clamp,distance} from './motion'
import type {Input,State} from './types'

export type XY={x:number,z:number}
export type Stop=XY&{name:string}
type Body=XY&{speed:number,heading:number}
export type Visit={
  underBridge?:boolean,town?:Town,encounter?:Encounter,condition?:Condition,
  metalHit?:{tick:number,side:number},onMetal?:boolean,engineLoad?:number,career?:Career,braking?:boolean,brakeLock?:boolean,driveLock?:boolean,slip?:number,impact?:number,hit?:{before?:Crush,side:number,force:number,direction:number,x:number,z:number,heading:number},altitude?:number,vertical?:number,
  swimming?:boolean,jump?:number,heldJump?:boolean,climb?:{start:XY,end:XY,tick:number},
  horn?:XY&{tick:number},quayWalk?:number,quayTraffic?:QuayDriver[],motorists?:Driver[],traffic?:Motorist[],vehicle?:string,delivery?:number,unloading?:number,deliverySpeed?:number,active:boolean,tick:number,car:Body,foot:Body & {foceDeck?:boolean},driving:boolean,travel:number,steer:number,goal?:Stop}
type Street=[number,number,string,number,number[]]
type Building=[number,number,number[],string]
type Land=[string,number[]]
export type District={relief?:[number,number[]],sea?:number[],boundary:number[],roads:Street[],land:Land[],buildings:Building[],trees:number[][],places:[string,number,number][],dem:number[]}
export type Tile=Pick<District,'roads'|'land'|'buildings'|'trees'>
export const size=192
export const tileKey=(x:number,z:number)=>Math.floor(x/size)*1000+Math.floor(z/size)
export const withinCoast=(x:number,z:number)=>x>=-22500&&x<=16000&&z>=-15500&&z<=13000
export const person=(v:Visit)=>v.driving?v.car:v.foot
const start={x:805,z:2597.4,heading:Math.PI/2,speed:0}
export function visit():Visit{
  return {active:true,tick:0,car:{...start},foot:{...start},driving:true,travel:0,steer:0}
}
export function freshImperiaState():State{
  return {
    id:crypto.randomUUID(),tick:0,worldTick:0,deadline:7200,started:false,phase:'outbound',
    departure:false,departAt:0,gates:[],seated:false,cargo:'hand',
    foot:{x:0,y:0,z:0,heading:0,speed:0},van:{x:0,y:0,z:0,heading:0,speed:0,gear:'D',steer:0,travel:0,braking:false,pitch:0,roll:0,heave:0,heaveRate:0,slip:0,atCurb:false,curbHits:0},
    anchor:{x:0,y:0,z:0,heading:0,speed:0},receipt:null,actors:[],wet:false,dusk:false,radio:false,opening:false,
    life:{outfit:'rust',patch:'',suspended:null,trial:null,entries:[],cards:{},decision:'open',met:false,invited:false,inspected:false,job:null,vehicle:'van',dismissed:false,climate:{seed:5476,phase:0,cloud:0,rain:0,surface:0,pool:false},auto:true},
    shore:{enabled:false,shuttle:0,aboard:false,stopRequested:false,launch:0,onLaunch:false,swimming:false,waterTime:0,circuits:0,trials:0,outfits:[]},
    imperia:visit(),
  } as unknown as State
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
  {name:'Porto Turistico',x:1040,z:2440},
  {name:'Borgo Foce · Largo Varese',x:165,z:3099},{name:'Borgo Marina · Casa Lamboglia',x:743,z:2638},
  {name:'Borgo Foce · Scala',x:169.39,z:3091.07}
]
// Large immutable municipal and coastal rings. Index only edges crossing
// each 32 m row so collision tests have the same cost anywhere on the coast.
const rows=new WeakMap<number[],Map<number,number[]>>()
export function inside(path:number[],x:number,z:number){
  if(path.length>512){
    let table=rows.get(path)
    if(!table){
      table=new Map()
      for(let i=0,j=path.length-2;i<path.length;j=i,i+=2){
        const a=Math.floor(path[i+1]/32),b=Math.floor(path[j+1]/32)
        for(let r=Math.min(a,b);r<=Math.max(a,b);r++){
          if(!table.has(r))table.set(r,[])
          table.get(r)!.push(i)
        }
      }
      rows.set(path,table)
    }
    const row=table.get(Math.floor(z/32))
    let hit=false
    if(row)for(const i of row){
      const j=i?i-2:path.length-2
      if((path[i+1]>z)!==(path[j+1]>z)&&x<path[i]+(path[j]-path[i])*(z-path[i+1])/(path[j+1]-path[i+1]))hit=!hit
    }
    return hit
  }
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
// This Via Vianelli house backs into the retaining wall beneath Piazza
// Chiesa Vecchia. Its uphill corners are on the terrace in the coarse DEM.
export function roofLevel(path:number[],high:number,h:number){
  return path[0]===507.4&&path[1]===2873.6?Math.min(high+h,65):high+h
}
const chiesaSquare=[457,2858,473,2857,489,2862,499,2867,486.9,2882.4,470.5,2876,457,2875]
export class Imperia{
  crossings?:ReturnType<typeof crossings>
  roadHeight(x:number,z:number){return this.crossings?.sample(x,z)?.y??this.height(x,z)}
  tiles=new Map<number,Tile>()
  places=[...sights,
    ...Object.entries(danteDoors).map(([id,q])=>({name:venues[id as keyof typeof danteDoors].name,x:q.x,z:q.z})),
    {name:'Torre di Torrazza',x:-3579,z:1295.8},{name:'Santuario di Montegrazie',x:-1712.5,z:-1375.2},
    // Place long, multi-segment streets by the walking stops, with room to park.
    {name:'Via Fanny Roncati Carli',x:2753.5,z:675},{name:'Via Felice Cascione',x:359.9,z:2599.7}]
  private nodes:XY[]=[]
  private edges:{to:number,factor:number}[][]=[]
  private ids=new Map<string,number>()
  private lastGoal=-1
  private next:number[]=[]
  sea:number[]
  beach:ReturnType<typeof shoreline>
  private fixtures=new Map<number,Array<XY&{r:number}>>()
  buildGraph(){
    this.nodes=[];this.edges=[];this.ids.clear();this.lastGoal=-1;this.next=[]
    for(const r of this.data.roads){
      const [kind,,,,q]=r
      if(kind)continue
      const info=roadFinish(r)
      const rank=info.type==='primary'||info.type==='secondary'?1:info.type==='tertiary'?1.08:info.type==='residential'?1.22:1.45
      const fwd=info.oneway==='-1'?6:rank
      const rev=info.oneway==='yes'?6:rank
      let previous=-1
      for(let i=0;i<q.length;i+=2){
        const x=q[i],z=q[i+1],key=x+','+z
        let n=this.ids.get(key)
        if(n===undefined){
          n=this.nodes.push({x,z})-1;this.ids.set(key,n);this.edges.push([])
        }
        if(previous>=0){
          // Reverse search tree traces from goal back to origin, so incoming costs flip.
          this.edges[n].push({to:previous,factor:fwd})
          this.edges[previous].push({to:n,factor:rev})
        }
        previous=n
      }
    }
  }
  readonly promenade:ReturnType<typeof promenade>
  constructor(public data:District){
    this.promenade=promenade(data.roads.find(r=>r[2]==='Via Domenico Moriani')?.[4]??[])
    // Trace the coastal arc between the southern and eastern extremes.
    const q=data.boundary
    let south=0,east=0
    for(let i=2;i<q.length-2;i+=2){
      if(q[i+1]>q[south+1])south=i
      if(q[i]>q[east])east=i
    }
    const arc=(a:number,b:number)=>a<=b?q.slice(a,b+2):q.slice(a).concat(q.slice(0,b+2))
    const coast=arc(south,east)
    this.sea=data.sea??(Math.min(...coast.filter((_,i)=>i%2))>0?
      [-9000,q[south+1],...coast,9000,q[east+1],9000,9000,-9000,9000]:
      [9000,q[east+1],...arc(east,south),-9000,q[south+1],-9000,9000,9000,9000])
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
    approachFixtures(fixture)
    for(const [x,z] of this.beach.rows)fixture(x,z,.43)
    for(const {x,z} of this.beach.items)fixture(x,z,1.26)
  }
  private terrain={height:(x:number,z:number)=>this.elevation(x,z)}
  height(x:number,z:number){
    // Keep feet, trees and masonry on the same triangles as the steep terrace.
    if(x>440&&x<544&&z>2832&&z<2920)return pavementHeight(this.terrain,x,z)
    return this.elevation(x,z)
  }
  private elevation(x:number,z:number){
    const grid=this.data.relief
    const blend=clamp((Math.max(Math.abs(x),Math.abs(z))-5120)/240,0,1)
    let regional=0
    if(grid&&blend){
      const [width,h]=grid
      const u=clamp((x+23040)/32,0,width-1.001),v=clamp((z+16000)/32,0,h.length/width-1.001)
      const i=Math.floor(u)+width*Math.floor(v),a=u%1,b=v%1
      regional=((h[i]*(1-a)+h[i+1]*a)*(1-b)+(h[i+width]*(1-a)+h[i+width+1]*a)*b)*.1
      if(blend===1)return regional
    }
    const q=this.data.dem,u=clamp((x+5376)/16,0,671.99),v=clamp((z+5376)/16,0,671.99)
    const i=Math.floor(u)+673*Math.floor(v),a=u%1,b=v%1
    const elevation=((q[i]*(1-a)+q[i+1]*a)*(1-b)+(q[i+673]*(1-a)+q[i+674]*a)*b)*.1
    if(grid&&blend)return elevation+(regional-elevation)*blend
    // The 16 m DEM smooths the belvedere into the houses below Via Rocca.
    // Follow the retaining wall from (486.9,2882.4) to (499.3,2867.3).
    if(x>440&&x<544&&z>2832&&z<2920){
      const blend=clamp(Math.min(x-440,544-x,z-2832,2920-z)/24,0,1)
      const downhill=.77*(x-486.9)+.64*(z-2882.4)
      const grade=71-15*clamp((downhill-3)/12,0,1)
      return elevation+(grade-elevation)*blend*blend*(3-2*blend)*clamp((27-downhill)/12,0,1)
    }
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
  // Mirror the sloping strip in foreshore(). The municipal boundary
  // marks the top of the sand, several metres before deep water.
  beachFloor(p:XY){
    const q=this.sea
    let floor=-Infinity
    for(let i=2;i<q.length-8;i+=2){
      if(p.x<Math.min(q[i],q[i+2])-7||p.x>Math.max(q[i],q[i+2])+7||
         p.z<Math.min(q[i+1],q[i+3])-7||p.z>Math.max(q[i+1],q[i+3])+7)continue
      const {x,z,d,heading}=segment(p,q,i)
      if(d>7)continue
      const u=x-1.6*Math.cos(heading),w=z-1.6*Math.sin(heading)
      if(!this.tiles.get(tileKey(u,w))?.land.some(([kind,ring])=>kind==='sand'&&inside(ring,u,w)))continue
      const h=this.height(x,z)
      if(h>1.65)continue
      const t=Math.max(0,(d-.59)/5.8)
      floor=Math.max(floor,(1-t)*(h+.043)-t*.41-Math.max(0,t-1)*7)
    }
    return floor
  }
  blocked(x:number,z:number,vacant?:number[],below=false){
    const deck=this.crossings?.sample(x,z)
    if(deck&&!below)return deck.edge
    if(this.promenade.blocked(x,z)||gardenBoundary(x,z)||seawall(x,z)||fixtures(x,z,vacant)||this.fixtures.get(tileKey(x,z))?.some(p=>(p.x-x)**2+(p.z-z)**2<p.r*p.r))return true
    if(foceObstacle(x,z)||routeObstacle(x,z)||pierAt(x,z)||(x-2371)**2+(z-1148)**2<100)return true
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
    // Only the west edge has a named road. Keep the terrace label on foot.
    if(walking&&!global&&inside(chiesaSquare,p.x,p.z))best.name='Piazza Chiesa Vecchia'
    return best
  }
  // Junctions use shared OSM coordinates. Costs combine segment length with road class and one-way penalties.
  // Cache a reverse shortest-path tree so moving does not rebuild the graph.
  route(p:XY,goal:XY){
    if(!this.nodes.length)this.buildGraph()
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
      const cost=new Float64Array(this.nodes.length).fill(Infinity)
      cost[end]=0
      const heap:[number,number][]=[[0,end]]
      const push=(d:number,node:number)=>{
        heap.push([d,node])
        let k=heap.length-1
        while(k>0){
          const parent=(k-1)>>1
          if(heap[parent][0]<=heap[k][0])break
          ;[heap[parent],heap[k]]=[heap[k],heap[parent]]
          k=parent
        }
      }
      const pop=()=>{
        const top=heap[0],last=heap.pop()!
        if(heap.length){
          heap[0]=last
          let k=0
          for(;;){
            let best=k,l=k*2+1,r=l+1
            if(l<heap.length&&heap[l][0]<heap[best][0])best=l
            if(r<heap.length&&heap[r][0]<heap[best][0])best=r
            if(best===k)break
            ;[heap[k],heap[best]]=[heap[best],heap[k]]
            k=best
          }
        }
        return top
      }
      while(heap.length){
        const [dist,i]=pop()
        if(dist>cost[i])continue
        for(const edge of this.edges[i]){
          const c=dist+distance(this.nodes[i],this.nodes[edge.to])*edge.factor
          if(c>=cost[edge.to])continue
          cost[edge.to]=c;this.next[edge.to]=i;push(c,edge.to)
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
export const trafficLights=(p:XY,tick:number)=>network?.nearby(p,tick)??[]
export function installDistrict(data:District,layer:Parameters<typeof attachStreets>[1]){
  imperia=new Imperia(data)
  attachStreets(imperia,layer)
  imperia.crossings=crossings(data.roads,layer.roadInfo,(x,z)=>pavementHeight(imperia,x,z))

  for(const name of ['Galleria Francia','Via Francesca Maria Giancardi','Galleria Poggi']){
    const span=imperia.crossings.spans.find(a=>a.name===name)
    if(!span)continue
    const {x,z}=span.points[Math.floor(span.points.length/2)]
    imperia.places.push({x,z,name:(span.tunnel?'Tunnel · ':'Bridge · ')+name})
  }
  network=cityTraffic(imperia,9)
}
type Layer=Parameters<typeof attachStreets>[1]
export function extendRiviera(data:District,layer:Layer,extra:District&Pick<Layer,'roadInfo'>){
  data.boundary=extra.boundary
  data.sea=extra.sea
  data.relief=extra.relief
  for(const key of ['roads','buildings','land','trees'] as const)
    for(const row of extra[key])(data[key] as unknown[]).push(row)
  data.places.unshift(...extra.places)
  layer.roadInfo.push(...extra.roadInfo)
}
async function districtFile(name:string){
  const r=await fetch('./'+name+'.bin')
  if(!r.ok||!r.body)throw Error('Missing district '+name)
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
}
export function loadImperia(){
  return loading??=(async()=>{
    const [data,extra,layer]=await Promise.all([districtFile('imperia'),districtFile('riviera'),streetMap(),
      preparePhotos(),prepareDetails(),prepareSurvey(),prepareCoastalSurvey().catch(e=>console.warn(e))])
    extendRiviera(data,layer,extra)
    installDistrict(data,layer)
  })().catch(e=>{loading=undefined;throw e})
}
function resetMotion(v:Visit){
  delete v.underBridge
  v.slip=0;v.altitude=v.vertical=v.jump=0;v.swimming=v.heldJump=v.brakeLock=v.driveLock=false
  if(v.town){delete v.town.depth;delete v.town.transit;delete v.town.fire;delete v.town.fishing;delete v.town.cover}
  delete v.foot.foceDeck;delete v.encounter;delete v.climb;delete v.impact;delete v.hit
  if(v.career){delete v.career.room;v.career.speeding=0}
}
export function travel(v:Visit,stop:XY & {name?:string}){
  resetMotion(v)
  const f=selected(v)
  if(f?.air||f?.boat)delete v.vehicle
  const {x,z,heading}=imperia.street(stop,true)
  // Face the cathedral on arrival at the west side of the piazza.
  const facing=distance(stop,sights[2])<1&&heading<0?heading+Math.PI:heading
  if(local({x,z})&&serviceDistance({x,z},v.delivery??122)<4){v.delivery=x>2620?60:205;v.deliverySpeed=0;delete v.unloading}
  delete v.traffic;delete v.motorists;delete v.quayWalk;delete v.quayTraffic;delete v.horn
  v.car={x,z,heading:facing,speed:0};v.driving=true;v.steer=0;v.goal=undefined
  const door=Object.entries(danteDoors).find(([id])=>venues[id as keyof typeof danteDoors].name===stop.name)?.[1]
  if(door){
    v.foot={...door,speed:0};v.driving=false
  }
  const walk=stop.name&&walks[stop.name]
  if(walk){
    const [x,z,heading]=walk
    if(!imperia.blocked(x,z)&&inside(imperia.data.boundary,x,z)){
      v.foot={x,z,heading,speed:0}
      v.driving=false
    }
  }
}
// Only the explicit itinerary button starts this chain. Ordinary map
// destinations and delivery routes keep their normal arrival behaviour.
export const onegliaStops=[
  {x:2384.3,z:1202,name:'Via Belgrano · 1/5'},
  {x:2418.4,z:1326.8,name:'Piazza De Amicis · 2/5'},
  {x:2439.8,z:1348,name:'De Amicis · 3/5'},
  {x:2420.8,z:1390.2,name:'Via del Cantiere · 4/5'},
  {x:2622,z:1380.6,name:'Calata Cuneo · 5/5'}
]
export function startOneglia(v:Visit){
  travel(v,sights[3])
  Object.assign(v.car,{x:2355,z:1156,heading:2.66})
  v.goal={...onegliaStops[0]}
}

export function switchVehicle(v:Visit,f?:Vehicle){
  resetMotion(v)
  const old=selected(v)
  if(f?.boat){
    v.car={x:1050,z:2860,heading:1.04,speed:0}
  }else if(f?.air){
    v.altitude=f.category==='Planes'?105:65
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
  if(v.town?.transit)return 'Leave bus'
  if(v.town?.fishing!==undefined)return 'Reel in'
  const f=selected(v),name=f?.name??'Lampo'
  const room=career(v).room
  if(room?.shop)return atCounter(room)?room.served?room.shop==='books'||room.served==='supplies'?'Take purchase':'Finish meal':'Order':room.z>1?'Leave':''
  if(room)return room.z<=0?'Service':'Leave garage'
  if(v.career?.album?.trial)return ''
  if(nearbyFrame(v)>=0)return 'Open film tin'
  if(f?.boat){
    const dock=berth(v)
    return dock&&Math.abs(v.car.speed)<1?'Dock · '+dock.name:'Back to road'
  }
  if(f?.air)return v.altitude===0?'Leave aircraft':'Back to road'
  const prompt=jobPrompt(v)
  if(prompt&&prompt!=='Bring a car'&&prompt!=='Stop here')return prompt
  if(v.swimming||v.jump||v.climb||v.foot.foceDeck)return ''
  if(v.driving)return Math.abs(v.car.speed)<.35?'Exit '+name:''
  const shop=entrance(v.foot)
  if(shop&&!v.career?.patrol)return 'Enter '+venues[shop].name
  const prop=conePrompt(v)
  if(prop)return prop
  if(distance(v.foot,v.car)<3.4)return (f?.bike?'Ride ':'Drive ')+name
  return !v.career?.job&&!v.career?.patrol&&depot(v)?'Enter garage':greeting(v)?'Greet':''
}
export const docks=[
  {x:835,z:2671,name:'Borgo Marina',stop:sights[0]},
  {x:2640,z:1405,name:'Calata Cuneo',stop:sights[1]}
]
export const berth=(v:Visit)=>docks.find(q=>distance(q,v.car)<17)
function cruise(v:Visit,f:Vehicle,i:Input){
  const p=v.car,plane=f.category==='Planes',gas=i.forward-i.brake
  const moving=p.speed!==0
  if(f.air){
    v.altitude??=plane?105:65
    const lift=i.lift??0
    const stalled=plane&&p.speed<14
    const rate=stalled?-6:lift*15
    v.vertical=approach(v.vertical??0,rate,.4)
    const next=clamp(v.altitude+v.vertical/60,0,240)
    if(next<2&&v.vertical<0&&(!inside(imperia.data.boundary,p.x,p.z)||imperia.blocked(p.x,p.z))){
      v.vertical=0;v.altitude=2
      if(lift<0&&v.tick%120===0)return 'Land on clear ground'
    }else{
      v.altitude=next
    }
    if(!next||next===240)v.vertical=0
  }
  const top=f.speed*(1-damage(v)*.003)
  const target=plane&&(v.altitude??0)>0?(gas>0?top:gas<0||i.hard?15:28):i.hard?0:gas<0?-5:gas*top
  p.speed=approach(p.speed,target,(i.hard?16:gas>0?f.accel:f.boat?5:12)/60)
  v.steer=approach(v.steer,i.steer,.035*f.turn)
  p.heading+=v.steer*(f.boat?clamp(p.speed/5,-1,1):plane?.65:1.25)*f.turn/60
  const x=p.x+Math.sin(p.heading)*p.speed/60,z=p.z-Math.cos(p.heading)*p.speed/60
  const edge=!withinCoast(x,z)
  if(edge||f.air&&(v.altitude??0)<2&&(!inside(imperia.data.boundary,x,z)||imperia.blocked(x,z))||f.boat&&(!inside(imperia.sea,x,z)||inside(imperia.data.boundary,x,z))){
    // Boundaries are navigation limits. Only physical obstacles cause damage.
    const collision=!edge&&moving&&Math.abs(p.speed)>=4?impact(v):''
    if(plane){
      p.heading+=Math.PI
      if(collision)p.speed=Math.abs(p.speed)
    }else if(!collision)p.speed=0
    if(collision)return collision
    if(!moving)return ''
    return edge?'Map edge · Turn back':f.air?'Obstruction · Climb or turn':'Shore · Reverse to turn'
  }
  p.x=x;p.z=z
  if(!v.career?.album?.trial&&v.goal&&distance(p,v.goal)<35){const msg='Arrived · '+v.goal.name;delete v.goal;return msg}
  return ''
}
export function move(v:Visit,i:Input,press:boolean,wet:boolean|number=false){
  if(v.town?.transit){
    v.tick++
    if(press&&!imperia.blocked(v.foot.x,v.foot.z)){delete v.town.transit;return 'Left bus'}
    return streetTick(v)
  }
  if(v.town?.detained&&v.town.detained>v.tick){v.tick++;return ''}
  const room=career(v).room
  if(room){
    v.tick++
    if(press){
      if(room.shop){
        if(atCounter(room)){
          if(!room.served)return 'Open Service'
          if(room.served==='supplies'){
            const life=town(v);life.meals=(life.meals??0)+3
          }else refreshment(v,room.served)
          delete room.served
          return 'Grazie!'
        }
        if(room.z<=1)return 'Walk to the counter or back to the entrance'
        delete career(v).room
        if(room.shop!=='bakery'&&room.shop!=='trattoria'){
          v.foot.speed=0;v.foot.heading=danteDoors[room.shop].heading
          return 'Piazza Dante'
        }
        v.foot.speed=0;v.foot.heading=Math.PI
        return 'Calata Cuneo'
      }
      if(room.z<=0)return 'Open Service'
      delete career(v).room;v.foot.speed=0;return 'Outside the garage'
    }
    const scale=Math.max(1,Math.hypot(i.steer,i.brake-i.forward))
    const x=i.steer/scale,z=(i.brake-i.forward)/scale
    const width=room.shop?3:3.6
    const u=clamp(room.x+x/24,-width,width),w=clamp(room.z+z/24,room.shop==='home'?-2.65:room.shop?-.94:-1.3,2.4)
    v.foot.speed=60*Math.hypot(u-room.x,w-room.z)
    if(x||z)v.foot.heading=Math.atan2(x,-z)
    room.x=u;room.z=w
    return ''
  }
  if(v.career?.album?.trial){
    const status=advanceVisit(v,i,false,Number(wet))
    return advanceTrial(v)||status
  }
  if(press&&v.town?.fishing!==undefined){v.tick++;return townAction(v,'fish')}
  if(press&&nearbyFrame(v)>=0){v.tick++;return collect(v)}
  exertion(v,i.run)
  const msg=advanceVisit(v,v.condition?.tired&&i.run?{...i,run:false}:i,press,Number(wet))
  const life=town(v)
  if(v.swimming&&!v.climb&&imperia.beachFloor(v.foot)<-1.4){
    const oxygen=life.air??100
    life.depth=clamp((life.depth??0)-(oxygen<5?2:(i.lift??0))*.038,0,6)
    life.air=clamp(oxygen+(life.depth>.35?-.045:.18),0,100)
  }else{life.depth=0;life.air=100}
  rollProps(v)
  const update=streetTick(v)
  const recovery=hazards(v)
  if(recovery)return recovery
  if(press&&v.encounter){v.encounter.weapon=0;delete v.encounter.reload}
  const crime=encounter(v,i.yaw,press?undefined:i.command)
  const f=selected(v)
  const alert=f?.boat||f?.air?'':pursuit(v)
  return alert||crime||update||msg
}
function advanceVisit(v:Visit,i:Input,press:boolean,wet:number){
  v.tick++
  const p=person(v),drive=v.driving
  const f=selected(v)
  if(f?.air||f?.boat){
    if(press){
      const dock=f.boat&&Math.abs(p.speed)<1?berth(v):undefined
      travel(v,dock?.stop??p)
      return dock?'Docked · '+dock.name:'Back on the road'
    }
    return cruise(v,f,i)
  }
  const roundabout=nearDante(p)
  if(roundabout)advanceTraffic(v)
  network?.advance(v,p)
  const atPort=local(p)
  if(atPort)advanceQuay(v,wet)
  const truck=(x:number,z:number)=>atPort&&(serviceDistance({x,z},v.delivery!)<.36||v.quayTraffic!.some(a=>quayGap({x,z},a)<.36))
  const occupied=(x:number,z:number)=>{
    const t=v.town
    const remote=sessions.get(v)?.peer?.block
    return !!(remote&&carGap({x,z},remote)<.24||t?.block&&carGap({x,z},t.block)<.24||t?.parked&&carGap({x,z},t.parked)<.24)
  }
  const traffic=(x:number,z:number)=>occupied(x,z)||nearbyCars(v)?.some(a=>carGap({x,z},a)<(drive?.28:.32))||roundabout&&v.traffic?.some(a=>carGap({x,z},trafficPose(a.travel))<.32)
  if(v.climb){
    const a=v.climb,t=++a.tick/48
    p.x=a.start.x+(a.end.x-a.start.x)*t;p.z=a.start.z+(a.end.z-a.start.z)*t
    if(t>=1){delete v.climb;v.swimming=false}
    return ''
  }
  if(!drive){
    const jump=i.hard&&!v.heldJump
    v.heldJump=i.hard
    if(jump&&!v.jump&&!v.foot.foceDeck){
      // Mantle a low fixture or the quay lip, never a building footprint.
      for(let d=.4;d<=2.6;d+=.2){
        const x=p.x+Math.sin(p.heading)*d,z=p.z-Math.cos(p.heading)*d
        if(imperia.tiles.get(tileKey(x,z))?.buildings.some(b=>inside(b[2],x,z)))break
        if(atPort&&occupiedByLocal(x,z))break
        if(imperia.blocked(x,z,v.encounter?.vacant)||!inside(imperia.data.boundary,x,z))continue
        if(traffic(x,z)||truck(x,z)||distance({x,z},v.car)<1.17)break
        if(d>.5||v.swimming){
          v.climb={start:{x:p.x,z:p.z},end:{x,z},tick:0};p.speed=0
          return 'Climbing'
        }
        break
      }
      if(!v.swimming)v.jump=42
    }
    if(v.jump)v.jump--
  }
  if(press&&visitAction(v)){
    if(visitAction(v).endsWith('cone')){handleCone(v);return ''}
    if(visitAction(v)==='Greet')return greet(v)
    const msg=handoff(v)
    if(msg)return msg
    const shop=!drive&&entrance(v.foot)
    if(shop&&visitAction(v)==='Enter '+venues[shop].name){
      career(v).room={x:0,z:2,shop}
      v.foot.speed=0;v.foot.heading=0
      if(shop==='home')return 'Casa dei portici · Exit behind'
      return shop==='books'?'Walk to the bookseller':'Walk up to the counter to order'
    }
    if(!drive&&visitAction(v)==='Enter garage'){
      career(v).room={x:0,z:2};v.foot.speed=0;v.foot.heading=0
      return 'Walk up to the desk · Open Service'
    }
    p.speed=0
    if(drive){
      for(const side of [-1.65,1.65]){
        const x=p.x+side*Math.cos(p.heading),z=p.z+side*Math.sin(p.heading)
        if(truck(x,z)||traffic(x,z)||imperia.blocked(x,z,v.encounter?.vacant)||!inside(imperia.data.boundary,x,z)||atPort&&occupiedByLocal(x,z))continue
        v.foot={...p,x,z};v.driving=false;return ''
      }
      return 'Move to an open stretch of road'
    }
    v.driving=true;return ''
  }
  // Crossing from a lower street must not snap the player onto a viaduct.
  const current=imperia.crossings?.sample(p.x,p.z)
  if(!current||current.span.tunnel)delete v.underBridge
  const below=(x:number,z:number)=>{
    const deck=imperia.crossings?.sample(x,z)
    return !!(deck&&!deck.span.tunnel&&(v.underBridge||!current&&deck.y-imperia.height(x,z)>3.3))
  }
  const gas=i.forward-i.brake
  if(drive){
    if(!i.brake)v.brakeLock=false
    if(!i.forward)v.driveLock=false
    if(p.speed>.05&&i.brake)v.brakeLock=true
    if(p.speed<-.05&&i.forward)v.driveLock=true
    const brakingToStop=!!(i.hard||(p.speed>0&&i.brake)||(p.speed<0&&i.forward))
    const allowReverse=i.brake&&!i.hard&&!v.brakeLock&&p.speed<=.05
    const allowForward=i.forward&&!i.hard&&!v.driveLock&&p.speed>=-.05
    let want=allowReverse?-1:allowForward?1:0
    v.braking=brakingToStop||(i.brake>0&&p.speed<=0&&!!v.brakeLock)
    const id=v.vehicle??'lampo'
    if(powered(v)&&(fuel(v)<=0||v.town?.fire!==undefined||damage(v)>=100)){
      p.speed=approach(p.speed,0,.1)
      if(!p.speed)return ''
      want=0;i={...i,forward:0,brake:0}
    }
    const gripLoss=v.town?.puncture===id
    const top=(f?.speed??30)*(1-damage(v)*.005)*(v.town?.upgrades.includes(id)?1.16:1)*(gripLoss?.35:1)
    if(gripLoss)p.heading+=p.speed*.00026
    const targetSpeed=i.hard?0:want<0?(f?.bike?-2:-7):want>0?top:0
    if(f?.bike){
      const grip=(1-.26*wet)*f.grip
      const rate=i.hard?21:brakingToStop?f.brake:want?f.accel:f.pedal?1:3
      p.speed=approach(p.speed,targetSpeed,rate*grip/60)
      v.slip=0
      v.steer=approach(v.steer,i.steer*Math.min(.55,Math.atan(25/Math.max(1,p.speed**2)))*f.turn,.044*f.turn)
      p.heading+=p.speed*Math.tan(v.steer)/155
    }else driveCar(v,i,f,targetSpeed,imperia.crossings?.sample(p.x,p.z)?.span.tunnel?0:wet,(x,z)=>(below(x,z)?imperia.height(x,z):imperia.roadHeight(x,z))+
      (x>=2464&&x<=2772?kerbRise(x-2465,lip(x)-z):0))
  }else{
    const len=Math.hypot(gas,i.steer)
    const stairs=v.foot.foceDeck&&foceFrame(p.x,p.z).d>0
    const pace=(v.town?.cover??0)>v.tick?1.1:v.swimming?1.55:stairs?(i.run?.83:.615):v.foot.foceDeck?1.12:i.run?6:2.7
    p.speed=approach(p.speed,Math.min(1,len)*pace,.36)
    if(len)p.heading+=clamp(angle(i.yaw+Math.atan2(i.steer,gas)-p.heading),-.3,.3)
  }
  if(!p.speed)return ''
  const ds=p.speed/60,bearing=p.heading-(drive?v.slip??0:0),s=Math.sin(bearing),c=Math.cos(bearing)
  let x=p.x+s*ds,z=p.z-c*ds
  if(atPort&&!drive&&!v.swimming){
    const step=passLocals(p,x,z)
    x=step.x;z=step.z
    p.speed=Math.min(p.speed,60*Math.hypot(x-p.x,z-p.z))
  }
  const front=drive?Math.sign(ds)*(f?.bike?.9:1.75):0
  const water=!drive&&!imperia.crossings?.sample(x,z)&&!inside(imperia.data.boundary,x,z)&&inside(imperia.sea,x,z)&&withinCoast(x,z)
  const blocked=(xx:number,zz:number)=>truck(xx,zz)||traffic(xx,zz)||imperia.blocked(xx,zz,v.encounter?.vacant,below(xx,zz))||!water&&!inside(imperia.data.boundary,xx,zz)&&!imperia.crossings?.sample(xx,zz)
  const cornerBlocked=(cx:number,cz:number,side:number)=>{
    const k=side*(f?.bike?.32:.78)
    return blocked(cx+s*front+c*k,cz-c*front+s*k)
  }
  const carClear=(cx:number,cz:number)=>!blocked(cx,cz)&&(!atPort||serviceDistance({x:cx,z:cz},v.delivery!)>=1.08&&!v.quayTraffic!.some(a=>quayGap({x:cx,z:cz},a)<1.08))&&
    !cornerBlocked(cx,cz,-1)&&!cornerBlocked(cx,cz,1)
  if(drive&&atPort&&v.quayWalk!==undefined){
    const pedestrian=quayCrossing(v.quayWalk)
    const dx=pedestrian.x-x,dz=pedestrian.z-z
    if(pedestrian.walking&&Math.abs(dx*c+dz*s)<(f?.bike?.82:1.42)&&
      Math.abs(dx*s-dz*c)<Math.abs(front)+.64&&(dx*s-dz*c)*ds>0){
      p.speed=0;v.braking=true
      return ''
    }
  }
  if(drive&&!carClear(x,z)){
    const clearX=carClear(x,p.z),clearZ=carClear(p.x,z)
    const slideX=clearX&&Math.abs(c)*Math.abs(p.speed)<7
    const slideZ=clearZ&&Math.abs(s)*Math.abs(p.speed)<7
    if(slideX||slideZ){
      if(slideX){p.x=x;p.heading+=clamp(angle((p.speed*s>=0?Math.PI/2:-Math.PI/2)-p.heading),-.06,.06)}
      else{p.z=z;p.heading+=clamp(angle((p.speed*c>=0?0:Math.PI)-p.heading),-.06,.06)}
      p.speed*=.94
      v.travel+=Math.abs(ds)*.5
      return ''
    }
    // A glancing impact loses the normal component of velocity. When
    // both projections fail the obstacle blocks the whole path.
    const normal=clearX===clearZ?1:Math.abs(clearX?c:s)
    return impact(v,Number(cornerBlocked(x,z,1))-Number(cornerBlocked(x,z,-1)),normal)
  }
  if(!drive&&!v.swimming&&!v.jump){
    const deck=foceWalk(p,x,z,!!v.foot.foceDeck)
    if(deck?.above){
      p.speed=Math.min(1.12,60*Math.hypot(deck.x-p.x,deck.z-p.z))
      p.x=deck.x;p.z=deck.z;v.foot.foceDeck=true
      return ''
    }
    if(deck){x=deck.x;z=deck.z}
    if(v.foot.foceDeck&&!blocked(x,z)&&distance({x,z},v.car)>=1.17)delete v.foot.foceDeck
  }
  if(!drive&&(blocked(x,z)||distance({x,z},v.car)<1.17)){
    p.speed=0;return ''
  }
  v.swimming=water
  v.underBridge=below(x,z)
  p.x=x;p.z=z
  if(drive)v.travel+=ds
  if(!v.career?.album?.trial&&!career(v).job&&v.goal&&distance(p,v.goal)<9&&!trackedTin(v)){
    const index=onegliaStops.findIndex(a=>a.name===v.goal!.name)
    if(index>=0&&index+1<onegliaStops.length){
      v.goal={...onegliaStops[index+1]}
      return v.goal.name
    }
    const msg='Arrived · '+v.goal.name;delete v.goal;return msg
  }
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
