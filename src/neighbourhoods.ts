import {routeWalks} from './onegliaRoute'
import {arcades} from './dante'
import {shops,cafeTables} from './streetApproaches'

// Harbour wall stations, eastwards along Banchina Medaglie d'Oro.
export const marinaWall=[[781.8,2590],[794.2,2591.3],[804.6,2591.3],[814.6,2590.3],
  [824.2,2588.1],[833.4,2584.6],[874.2,2565.4]]
export function harbourPoint(x:number,offset:number){
  const n=marinaWall.findIndex(([u])=>u>x)
  const [a,b]=marinaWall[n-1],[c,d]=marinaWall[n]
  const slope=(d-b)/(c-a)
  return {x,z:b+(x-a)*slope+offset,yaw:-Math.atan(slope)}
}

export const terraces=shops.flatMap(([a,b,c,d],i)=>{
  const yaw=Math.atan2(d-b,a-c)
  return cafeTables(i).map((u,j)=>({
    x:(a+c)/2+u*Math.cos(yaw)+2.12*Math.sin(yaw),
    z:(b+d)/2-u*Math.sin(yaw)+2.12*Math.cos(yaw),
    yaw,occupied:(i+j)%3!==0
  }))
})

export const fountainSite={x:2371,z:1148}
export const marinaBell=harbourPoint(815,0)
export const theatreCafe=terraces[1]

// Each walk has its own turning points and viewing direction at rest.
// Keep the full width of the fountain roadway and the marina garage entrance.
const squares=arcades.map(a=>[1.9,a.length-1.9].map(t=>[a.x+a.dx*t-a.dz*1.08,a.z+a.dz*t+a.dx*1.08]))
export const districtWalks=[
  ...squares,
  [786,794.2,804.6,814.6,824.2,833.4,846].map(x=>[x,harbourPoint(x,1.42).z]),
  [[415,2562.5],[392,2577],[370.8,2590.4],[351,2608],[336,2621],[302,2647]],
  ...routeWalks
].map(points=>{
  let length=0
  const legs=points.slice(1).map(([u,v],i)=>{
    const [x,z]=points[i],span=Math.hypot(u-x,v-z),start=length
    length+=span
    return {start,x,z,dx:(u-x)/span,dz:(v-z)/span}
  })
  return {length,legs}
})

export function districtWalker(path:number,slot:number,time:number){
  const {length,legs}=districtWalks[path]
  const pace=1.09+.065*(slot%4),walk=length/pace+1,half=walk+3+slot%3
  const phase=path<3&&slot===1?1.42:.08+slot*.387
  const clock=(time+half*phase)%(2*half),t=clock%half,dir=clock<half?1:-1
  const blend=Math.max(0,Math.min(1,t,walk-t))
  const progress=t<1?pace*t*t/2:t<walk-1?pace*(t-.5):length-pace*blend*blend/2
  const station=dir>0?progress:length-progress
  let leg=legs[0]
  for(const a of legs)if(a.start<=station)leg=a
  const {x,z,dx,dz,start}=leg,offset=dir*blend*(path<3?.205:path===3?.34:path>=5?.16:.67)
  const heading=Math.atan2(dz,dx)+dir*blend*Math.PI/2
  return {x:x+dx*(station-start)-dz*offset,z:z+dz*(station-start)+dx*offset,heading,speed:pace*blend}
}
