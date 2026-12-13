// Centreline stations from the district survey. The opening at the garden
// approach and driveways are estimates, shared by scenery and collision.
export const carli=[[2750.9,730.6],[2752.5,691],[2754.6,657.6],[2761.8,627.1],[2772.8,578.6]]
export const cascione=[[427.8,2554.3],[422.1,2558],[370.8,2590.4],[335.4,2621.4],[277.6,2666.5]]
export function gardenWall(side:number,z:number){
  return side>0?Math.abs(z-657)>2.5&&Math.abs(z-599)>2.3:
    Math.abs(z-682)>2.2&&Math.abs(z-623)>2.2
}
export function carliX(z:number){
  for(let i=1;i<carli.length;i++){
    const [x,a]=carli[i-1],[u,b]=carli[i]
    if(z>=b)return x+(u-x)*(a-z)/(a-b)
  }
  return carli.at(-1)![0]
}
export function gardenBoundary(x:number,z:number){
  if(x<2746||x>2778||z<586||z>726)return false
  const side=x-carliX(z)
  return Math.abs(Math.abs(side)-3.36)<.42&&gardenWall(side,Math.floor(z/2)*2+1)
}

// The long mapped shop walls around the theatre. Each bay has its own
// threshold elevation even where one footprint runs down most of a block.
export const shops=[
  [373.5,2593.6,405.4,2571.2],[405.4,2571.2,422.6,2560.5],
  [413,2560.6,364.7,2589.7],[421.6,2555.5,413,2560.6],
  [362.5,2591.2,351.7,2599.3],[348.5,2601.9,335.4,2612],
  [331.6,2614.6,299.2,2639.5],[299.2,2639.5,276.3,2657.8],
  [286.6,2670.7,324.2,2641],[326.6,2639.2,336.2,2632],
  [429.8,2555.4,444.1,2546.2]
]
export const cafeTables=(i:number)=>i===4||i===5?[-3,0,3]:[]
export function approachFixtures(put:(x:number,z:number,r:number)=>void){
  for(const side of [-1,1])put(2758+.15*side*2.39,657.6+.989*side*2.39,.53)
  shops.forEach(([a,b,c,d],i)=>{
    const yaw=Math.atan2(d-b,a-c)
    for(const u of cafeTables(i))for(const seat of [-.72,0,.72]){
      const x=(a+c)/2+(u+seat)*Math.cos(yaw)+2.12*Math.sin(yaw)
      const z=(b+d)/2-(u+seat)*Math.sin(yaw)+2.12*Math.cos(yaw)
      put(x,z,seat?.39:.54)
    }
  })
}
