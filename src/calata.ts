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
export const serviceTables=cafes.filter((a,i)=>diningBlocks.has(a.block)&&i%3!==0&&lip(a.x)-a.z>21)
  .filter((a,i,list)=>!i||a.block!==list[i-1].block)
export function tableService(seconds:number,index:number){
  const phase=(seconds+index*4.3)%13
  const serve=.5+.5*Math.cos(Math.min(Math.abs(phase-5),1.8)*Math.PI/1.8)
  return {serve,look:Math.sin(phase*Math.PI*2/13),y:1.115-.23*serve,z:-.39-.09*serve}
}
export function fixtures(x:number,z:number){
  if(x<2462||x>2772||z<1360||z>1405)return false
  for(const a of parking){
    const dx=x-a.x,dz=z-a.z
    if(Math.abs(dx*a.s-dz*a.c)<a.halfLength&&Math.abs(dx*a.c+dz*a.s)<a.halfWidth)return true
  }
  if(Math.abs(x-sortingBench.x)<1.07&&z>sortingBench.z-.29&&z<sortingBench.z+.88)return true
  if(cafes.some(a=>Math.abs(a.x-x)<1.55&&Math.abs(a.z-z)<.88))return true
  if(blocks.some(([a,b,c,d])=>x>=a&&x<=c&&z>=Math.min(b,d)-.5&&z<b+(d-b)*(x-a)/(c-a)+1.16))return true
  return x>2494&&x<2724&&Math.abs(z-(1398-(x-2495)*.064))<.32&&Math.abs((x-2493)%4-2)<.33
}

// One port service vehicle runs at walking speed, away from the terraces.
const length=266,radius=3.9,turn=Math.PI*radius
export const lap=2*(length+turn)
export function servicePose(s:number){
  const u=s%lap,back=u>=length+turn,d=u%(length+turn)
  const angle=Math.max(0,(d-length)/radius),sign=back?-1:1
  const x=(back?2750:2484)+sign*(Math.min(length,d)+radius*Math.sin(angle))
  const z=lip(x)-11.8+sign*radius*Math.cos(angle)
  return {x,z,heading:Math.atan2(sign*Math.cos(angle),sign*(.069*Math.cos(angle)+Math.sin(angle)))}
}
export function local(p:XY){return p.x>2340&&p.x<2890&&p.z>1240&&p.z<1520}
export function serviceDistance(p:XY,s:number){
  const a=servicePose(s),dx=p.x-a.x,dz=p.z-a.z
  const t=Math.sin(a.heading),c=Math.cos(a.heading)
  return Math.hypot(Math.max(0,Math.abs(dx*t-dz*c)-2.08),Math.max(0,Math.abs(dx*c+dz*t)-.98))
}
export function advanceService(v:Visit){
  const s=v.delivery??=122
  const near=(p:XY,r:number)=>serviceDistance(p,s)<r||serviceDistance(p,s+2.6)<r
  const stop=near(v.car,3.3)||(!v.driving&&near(v.foot,1.3))
  v.deliverySpeed=approach(v.deliverySpeed??0,stop?0:2.55,stop?.082:.028)
  v.delivery=(s+v.deliverySpeed/60)%lap
}
export function promenade(i:number,t:number){
  const length=295,d=(i*41+t*(1.03+.09*(i%4)))%(length*2)
  const x=2469+Math.min(d,2*length-d)
  const z=lip(x)-(i%2?4.7:5.7)
  const dir=d>length?-1:1
  return {x,z,dir,speed:clamp(Math.min(d,Math.abs(length-d),2*length-d),0,1)*(1.03+.09*(i%4))}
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
