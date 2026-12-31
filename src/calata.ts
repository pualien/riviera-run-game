import {nearbyCars} from './cityTraffic'
import {approach,clamp} from './motion'
import type {Visit,XY} from './imperia'

// South faces of the port blocks, west to east. Breaks preserve the alleys.
// Each tuple gives two OSM endpoints, estimated occupied floors and render tint.
export const blocks=[
  [2464,1379.5,2478,1378,4,0xd7b177],[2478,1378,2491,1376.9,3,0xe69d82],
  [2491,1376.9,2505,1375,4,0xf4ddaf],[2505,1375,2524.5,1373.4,5,0xc78066],
  [2524.5,1373.4,2538,1372.1,5,0xd8b18f],[2538,1372.1,2554.4,1370.5,5,0xf6d797],
  [2554.4,1370.5,2574.2,1368.6,4,0xd7a28a],[2574.2,1368.6,2582.5,1367.8,4,0xe5cc8e],
  [2582.5,1367.8,2592.5,1366.9,3,0xe9bc89],[2592.5,1366.9,2602.2,1365.9,3,0xeecea2],
  [2610.3,1366.9,2621,1366.7,3,0xf1d3a0],[2621,1366.7,2633.2,1366.4,3,0xe2a099],
  [2633.2,1366.4,2637.5,1365.5,3,0xffebb2],[2637.5,1365.5,2643.7,1365.4,5,0xe9be96],
  [2643.7,1365.4,2653.9,1365.2,3,0xd99875],[2653.9,1362.3,2662.4,1362.1,3,0xf6e2b9],
  [2667.2,1362,2682.6,1361.7,2,0xce805d],[2682.6,1361.7,2696.4,1361.5,3,0xdec99d],
  [2696.4,1361.5,2709.4,1362.1,4,0xe8c989],[2715.4,1362,2728,1362,4,0xe7b4a1],
  [2728,1362,2742,1362,4,0xe5c585],[2742,1362,2754.7,1361.9,4,0xeccba9],
  [2759,1361.9,2771,1361.6,3,0xc78167]
]
export const lip=(x:number)=>1403.9-(x-2465)*.069
export const sortingBench={x:2625,z:lip(2625)-2.85}
export const diningBlocks=new Set([5,11,14,17,20])
export const cafes=blocks.flatMap(([x,z,u,v],i)=>{
  if(i%3===0||u-x<8)return []
  return [.26,.74].map(t=>({block:i,x:x+(u-x)*t,z:z+(v-z)*t+4.1}))
})
// Keep the narrow eastern pavement and the garage entrance clear.
const bays:[number,'sedan'|'coupe'|'scooter',number][]=[
  [2513,'sedan',0x234057],[2559,'coupe',0xe8ddbf],
  [2596,'scooter',0xf3cb67],[2597.35,'scooter',0x426588],
  [2610,'sedan',0x782d32],[2615,'scooter',0x82cbb5],[2616.35,'scooter',0xd34236],
  [2674,'coupe',0x38645b]
]
export const bayDepth=19.56
export const parking=bays.map(([x,kind,color])=>{
  const bike=kind==='scooter',heading=bike?.34:-Math.PI/2-Math.atan(.069)
  return {x,z:lip(x)-bayDepth,kind,color,heading,s:Math.sin(heading),c:Math.cos(heading),
    halfWidth:bike?.39:.93,halfLength:bike?1.01:2.16}
})
// Serve one occupied table per restaurant with space on the seaward side.
// Shared 60 Hz timeline for captions, voices and seated gestures.
export function terraceBeat(tick:number,index:number){
  const t=tick+281*index,phase=t%1860
  const reply=phase>=320?1:0,offset=phase-(reply?320:108)
  const ramp=Math.max(0,Math.min(1,offset/18,(158-offset)/31))
  return {reply,offset,weight:ramp*ramp*(3-2*ramp),round:Math.floor(t/1860)}
}
export const serviceTables=cafes.filter((a,i)=>diningBlocks.has(a.block)&&i%3!==0&&lip(a.x)-a.z>21)
  .filter((a,i,list)=>!i||a.block!==list[i-1].block)
export function tableService(seconds:number,index:number){
  const phase=(seconds+index*4.3)%13
  const serve=.5+.5*Math.cos(Math.min(Math.abs(phase-5),1.8)*Math.PI/1.8)
  return {serve,look:Math.sin(phase*Math.PI*2/13),y:1.115-.23*serve,z:-.39-.09*serve}
}
export function fixtures(x:number,z:number,vacant?:number[]){
  if(x<2462||x>2772||z<1360||z>1405)return false
  for(const a of parking){
    if(vacant?.includes(a.x))continue
    const dx=x-a.x,dz=z-a.z
    if(Math.abs(dx*a.s-dz*a.c)<a.halfLength&&Math.abs(dx*a.c+dz*a.s)<a.halfWidth)return true
  }
  if(Math.hypot(x-sortingBench.x+1.33,z-sortingBench.z-.69)<.4)return true
  if(Math.abs(x-sortingBench.x)<1.07&&z>sortingBench.z-.29&&z<sortingBench.z+.88)return true
  if(cafes.some(a=>Math.abs(a.x-x)<1.55&&Math.abs(a.z-z)<.88))return true
  if(blocks.some(([a,b,c,d])=>x>=a&&x<=c&&z>=Math.min(b,d)-.5&&z<b+(d-b)*(x-a)/(c-a)+1.16))return true
  return x>2494&&x<2724&&Math.abs(z-(1398-(x-2495)*.064))<.32&&Math.abs((x-2493)%4-2)<.33
}

// One port service vehicle runs at walking speed, away from the terraces.
const length=266,radius=3.05,turn=Math.PI*radius
export const lap=2*(length+turn)
export function servicePose(s:number){
  const u=s%lap,back=u>=length+turn,d=u%(length+turn)
  const angle=Math.max(0,(d-length)/radius),sign=back?-1:1
  const x=(back?2750:2484)+sign*(Math.min(length,d)+radius*Math.sin(angle))
  const z=lip(x)-12.4+sign*radius*Math.cos(angle)
  return {x,z,heading:Math.atan2(sign*Math.cos(angle),sign*(.069*Math.cos(angle)+Math.sin(angle)))}
}
export function local(p:XY){return p.x>2340&&p.x<2890&&p.z>1240&&p.z<1520}
export function serviceDistance(p:XY,s:number){
  return bodyGap(p,servicePose(s))
}
function bodyGap(p:XY,a:ReturnType<typeof servicePose>){
  const dx=p.x-a.x,dz=p.z-a.z
  const t=Math.sin(a.heading),c=Math.cos(a.heading)
  return Math.hypot(Math.max(0,Math.abs(dx*t-dz*c)-2.08),Math.max(0,Math.abs(dx*c+dz*t)-.98))
}
export function advanceService(v:Visit,following=false){
  const s=v.delivery??=122
  // Pause for the landing on the eastbound leg only. Count down in
  // simulation ticks so the same collection survives pause and reload.
  const quayStop=sortingBench.x-2484
  if(v.unloading){v.unloading--;return}
  const gap=s<quayStop?quayStop-s:Infinity
  const near=(p:XY,r:number)=>serviceDistance(p,s)<r||serviceDistance(p,s+2.6)<r
  const stop=following||near(v.car,3.3)||(!v.driving&&near(v.foot,1.3))
  const target=stop?0:Math.min(2.55,Math.sqrt(4*gap))
  v.deliverySpeed=approach(v.deliverySpeed??0,target,stop?.082:.035)
  if(v.deliverySpeed/60>=gap){
    v.delivery=quayStop
    v.unloading=240
    v.deliverySpeed=0
  }else v.delivery=(s+v.deliverySpeed/60)%lap
}
export function promenade(i:number,t:number){
  const length=295,pace=1.03+.09*(i%4),walk=length/pace+1,half=walk+2.6
  const clock=(i*41/pace+t)%(2*half),u=clock%half,dir=clock<half?1:-1
  const blend=clamp(Math.min(u,walk-u),0,1)
  const station=u<1?pace*u*u/2:u<walk-1?(u-.5)*pace:length-pace*blend*blend/2
  const x=2469+(dir>0?station:length-station)
  const z=lip(x)-(i%2?4.7:5.7)
  const heading=Math.PI-.069-dir*blend*Math.PI/2
  return {x,z,dir,heading,speed:pace*blend}
}

// Window shoppers stay between the planters and the backs of the café chairs.
// Each route ends at a display. Slow down over the last second, then turn to look.
export const shopRoutes=[[0,1],[2,3],[4,5],[6,7],[8,9],[10,11],[13,14],[16,17],[18,18],[19,20],[21,22]]
export function shopper(i:number,time:number){
  const [west,east]=shopRoutes[i]
  const [a,b]=blocks[west],[,,c,d]=blocks[east]
  const length=c-a-5,pace=1.04+.08*(i%4),walk=length/pace+1,stop=4+i%5
  const half=walk+stop,t=(time+i*17)%(2*half),u=t%half,dir=t<half?1:-1
  const remaining=Math.max(0,walk-u)
  const travel=u<1?pace*u*u/2:remaining<1?length-pace*remaining*remaining/2:pace*(u-.5)
  const x=dir>0?a+2.5+travel:c-2.5-travel
  const slope=(d-b)/(c-a)
  const z=b+(x-a)*slope+2.43
  const speed=pace*Math.min(1,u,remaining)
  const heading=(dir*Math.PI/2+Math.atan(slope))*speed/pace
  return {x,z,speed,heading}
}

export type QuayDriver=ReturnType<typeof servicePose>&{
  slot?:number,travel:number,speed:number,braking:boolean,bike:boolean,wait?:number
}

// Keep separate stops on the return lane, with a gentler arc for cars.
export const stopX=2570
export const carStopX=2629
const stopTravel=(bike:boolean)=>length+turn+2750-(bike?stopX:carStopX)
export function quayPose(travel:number,bike:boolean){
  const q=servicePose(travel)
  const d=travel-stopTravel(bike),span=bike?8:12
  if(Math.abs(d)>=span)return q
  const t=1-Math.abs(d)/span,offset=bayDepth-12.4-radius
  q.z-=offset*t*t*(3-2*t)
  q.heading=Math.atan2(-1,-.069-Math.sign(d)*offset*6*t*(1-t)/span)
  return q
}

export function quayGap(p:XY,a:QuayDriver){
  const dx=p.x-a.x,dz=p.z-a.z,s=Math.sin(a.heading),c=Math.cos(a.heading)
  return Math.hypot(Math.max(0,Math.abs(dx*s-dz*c)-(a.bike?1.03:2.15)),
    Math.max(0,Math.abs(dx*c+dz*s)-(a.bike?.41:.97)))
}

// The general road network excludes this apron. Use the same signed distance
// along the loop for both directions and the two tight turning circles.
function enterQuay(v:Visit){
  const cars:QuayDriver[]=[]
  for(const start of [44,139,356,433]){
    for(let offset=0;offset<100;offset+=11){
      const travel=start+offset,pose=quayPose(travel,cars.length%2===1)
      if(bodyGap(v.car,pose)<8||!v.driving&&bodyGap(v.foot,pose)<5||
        serviceDistance(pose,v.delivery??122)<10)continue
      cars.push({slot:cars.length,...pose,travel,speed:2,braking:false,bike:cars.length%2===1})
      break
    }
  }
  return cars
}

// The centre of the gap between the last scooter bay and the parked sedan.
// Both the paint and the pedestrian use this same cross-section of the apron.
export const crossingX=2606
const halfTrip=1800,request=210,depart=300,arrive=960,stopLine=5.35
export function quayCrossing(frame:number){
  const u=frame%halfTrip,back=frame>=halfTrip
  const t=clamp(u-depart,0,arrive-depart),remaining=arrive-depart-t
  const ramp=Math.min(1,t/45,remaining/45)
  const distance=t<45?t*t/90:remaining<45?615-remaining*remaining/90:t-22.5
  // Walk on a few metres past the kerb, turn, then approach from the pavement.
  const approach=clamp(1-u/150,0,1),exit=clamp((u-arrive)/150,0,1)
  const smooth=(t:number)=>t*t*(3-2*t)
  const walk=14*distance/615+2.6*(smooth(exit)-smooth(approach))
  const depth=back?5.4+walk:19.4-walk
  const speed=ramp*14*60/615+6.24*(exit*(1-exit)+approach*(1-approach))
  const turn=smooth(clamp((u-arrive-350)/100,0,1))
  const heading=(back?0:Math.PI)*(1-turn)+turn*(back?Math.PI:0)
  const check=clamp((u-request+30)/30,0,1)*(1-clamp(t/35,0,1))
  return {x:crossingX,z:lip(crossingX)-depth,speed,heading,
    look:check*Math.sin((u-request)*Math.PI/60),priority:u>=request&&u<arrive,
    waiting:u===depart,walking:t>0&&remaining>0}
}

// Vehicles already too close to brake clear the stripes before the first
// step. Keep the clock on the curb until both directions are clear.
function crossingGap(travel:number,speed:number){
  const east=travel<length+turn
  const ahead=east?crossingX-2484-travel:2750-crossingX-(travel-length-turn)
  const room=ahead-stopLine
  return room<-.001||room+.04<speed*speed/9.6?Infinity:Math.max(0,room)
}

function advanceCrossing(v:Visit,cars:QuayDriver[],truck:number){
  const frame=v.quayWalk??0,q=quayCrossing(frame)
  if(q.waiting){
    const player=v.car
    const inPath=(p:XY)=>Math.abs(p.x-crossingX)<stopLine-.01&&Math.abs(lip(p.x)-p.z-12.4)<7.8
    const movingIn=(a:XY&{speed:number,heading:number})=>{
      const dx=crossingX-a.x
      return dx*a.speed*Math.sin(a.heading)>0&&Math.abs(dx)<stopLine+a.speed*a.speed/9.6-.02
    }
    const van=servicePose(truck)
    if(inPath(van)||movingIn({...van,speed:v.deliverySpeed??0})||
       cars.some(a=>inPath(a)||movingIn(a))||(inPath(player)&&Math.abs(player.x-crossingX)<3.15)||
       (v.driving&&Math.abs(lip(player.x)-player.z-12.4)<8&&movingIn(player))||
       nearbyCars(v)?.some(inPath))return true
  }
  v.quayWalk=(frame+1)%(2*halfTrip)
  return q.priority
}

// Right to pull in, left before rejoining the westbound lane.
export function quayIndicator(a:QuayDriver){
  const d=a.travel-stopTravel(a.bike),span=a.bike?8:12
  if(d<0&&d> -span-8)return 1
  if(d>=0&&d<span&&(a.wait??0)<85)return -1
  return 0
}

// Individual headways and longer braking margins on the wet quay.
export function quayCruise(bike:boolean,slot:number,wet:number){
  return ((bike?6.7:5.7)+(slot<2?-.31:.28))*(1-.23*clamp(wet,0,1))
}

export function advanceQuay(v:Visit,wet=0){
  const cars=v.quayTraffic??=enterQuay(v)
  const truck=v.delivery??122
  const forward=(from:number,to:number)=>(to-from+lap)%lap
  const following=cars.some(a=>forward(truck,a.travel)<8)
  const priority=advanceCrossing(v,cars,truck)
  const limit=priority?crossingGap(truck,v.deliverySpeed??0):Infinity
  advanceService(v,following||limit<1.5)
  if(v.delivery!>truck+limit){v.delivery=truck+limit;v.deliverySpeed=0}
  for(const [slot,a] of cars.entries()){
    let gap=forward(a.travel,v.delivery!)-6.4
    for(const b of cars)if(b!==a)gap=Math.min(gap,forward(a.travel,b.travel)-6.4)
    if(priority)gap=Math.min(gap,crossingGap(a.travel,a.speed))
    const pullIn=stopTravel(a.bike)
    if(a.travel<pullIn)gap=Math.min(gap,pullIn-a.travel)
    if(a.wait){a.wait--;gap=0}
    // Look through bends and brake before a stopped car or pedestrian.
    const look=a.travel===pullIn?(a.bike?8:12):4+a.speed*a.speed/7
    for(let d=0;d<=look;d+=1){
      const q=quayPose(a.travel+d,a.bike)
      if(bodyGap(v.car,q)<2.5||!v.driving&&bodyGap(v.foot,q)<1||
        nearbyCars(v)?.some(b=>Math.hypot(q.x-b.x,q.z-b.z)<5)){
        gap=Math.min(gap,a.travel===pullIn?0:d-1);break
      }
    }
    const bend=(a.travel+4)%(length+turn)>length-2||Math.abs(a.travel-pullIn)<(a.bike?11:16)
    const caution=1-.28*clamp(wet,0,1)
    const target=Math.min(bend?3.1*caution:quayCruise(a.bike,slot,wet),Math.sqrt(Math.max(0,gap)*7*caution))
    a.braking=target<a.speed-.02||gap<=0
    a.speed=approach(a.speed,target,(a.braking?4.8:1.55)/60)
    const next=a.travel+Math.min(a.speed/60,Math.max(0,gap))
    if(a.travel<pullIn&&next>=pullIn){
      // A late collection takes longer, especially when loading in rain.
      const hour=(9+v.tick/3600)%24
      a.wait=(a.bike?300:420)+Math.round(96*wet)+(hour>=18||hour<7?120:0)
      a.speed=0
    }
    a.travel=next%lap
    Object.assign(a,quayPose(a.travel,a.bike))
  }
}

export function attention(v:Visit,p:XY,heading:number){
  const player=v.driving?v.car:v.foot
  const dx=player.x-p.x,dz=player.z-p.z,range=Math.hypot(dx,dz)
  const horn=v.horn
  const age=horn?(v.tick-horn.tick)/60:Infinity
  const sound=horn&&age>=0&&age<2.1?Math.max(0,1-Math.hypot(horn.x-p.x,horn.z-p.z)/22)*
    Math.min(1,age*6,(2.1-age)*1.6):0
  const close=clamp(1-range/(v.driving?6:2),0,1)
  let source:XY=player
  let weight=Math.max(sound,close),bearing=Math.atan2(dx,-dz)
  for(const fleet of [v.quayTraffic,nearbyCars(v)])for(const car of fleet??[]){
    const ahead=(p.x-car.x)*Math.sin(car.heading)-(p.z-car.z)*Math.cos(car.heading)
    const near=clamp(1-Math.hypot(car.x-p.x,car.z-p.z)/(5+(ahead>0?car.speed*.8:0)),0,1)
    if(near>weight){source=car;weight=near;bearing=Math.atan2(car.x-p.x,p.z-car.z)}
  }
  if(sound>close&&horn&&sound===weight)bearing=Math.atan2(horn.x-p.x,p.z-horn.z)
  const delta=bearing-heading
  return {sourceX:source.x,sourceZ:source.z,turn:clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-1.1,1.1)*weight,weight}
}

// A customer follows the outer edge of the terrace, stops to greet the
// diners and returns towards the alley. Ease both turns over one second.
export const terracePaths=[
  [2606,1372.55,2616,1372.46],
  [2639,1372.13,2631,1372.19],
  [2665,1368.04,2677,1367.86]
]
export function customer(index:number,time:number){
  const [x,z,u,w]=terracePaths[index]
  const walk=Math.abs(u-x)+1,half=walk+8
  const phase=(time+7*index)%(2*half),t=phase%half,back=phase>=half
  const speed=clamp(Math.min(t,walk-t),0,1)
  const d=t<1?t*t/2:t<walk-1?t-.5:walk-1-speed*speed/2
  const f=back?1-d/(walk-1):d/(walk-1)
  return {x:x+(u-x)*f,z:z+(w-z)*f,speed,heading:Math.sign(u-x)*(back?-1:1)*speed*Math.PI/2,
    greeting:!back&&t>walk+.3&&t<walk+1.6}
}
