import {roads,side} from './roads'

// Coordinates belong to both the covered footpath and the visible arcade.
// The two pedestrian lines keep their own side even while waiting.
export const shelters = [
  ...[42,72,108,132].map(i=>{
    const p=roads.market[i]
    return {...side(p,-5.85),heading:p.heading,court:i===72}
  }),
  {x:-9.35,z:-149,y:0,heading:0,court:false},
  {x:9.35,z:-168,y:0,heading:Math.PI,court:false}
]

export function underCover(x:number,z:number){
  return shelters.some(p=>(p.x-x)**2+(p.z-z)**2<1.08)
}

// Half extents of the striped footpath awnings, courtyard and Lina's stall.
// The walker stops above are points along a route, not the edges of the roofs.
export const roofs=[
  ...shelters.filter(p=>!p.court).map(p=>{
    const c=Math.cos(p.heading),s=Math.sin(p.heading)
    return {x:p.x-.086*c,z:p.z-.086*s,y:p.y+2.69,w:1.28,d:1.89,c,s}
  }),
  {x:-29.135,z:-15,y:10.84,w:6.19,d:7,c:1,s:0},
  {x:-9.157,z:201,y:2.68,w:.97,d:1.63,c:1,s:0}
]

export function roofEdge(r:typeof roofs[number],x:number,z:number){
  const dx=x-r.x,dz=z-r.z
  return Math.max(Math.abs(dx*r.c+dz*r.s)-r.w,Math.abs(dz*r.c-dx*r.s)-r.d)
}

// Signed metres to the closest eave. Bake once on the road grid and sample
// at the wheel on the CPU. Negative distances are under the canopy.
export function exposureDistance(x:number,z:number){
  let distance=1
  for(const roof of roofs)distance=Math.min(distance,roofEdge(roof,x,z))
  return distance
}
