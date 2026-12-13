export type RoadName = 'start'|'market'|'waterfront'|'end'
export type Point = { x:number, z:number, y:number, heading:number, s:number }
export type Nearest = Point & {road:RoadName,offset:number,distance:number}
export const halfWidth = (road:RoadName) => road==='market'?4.5:road==='end'?8:6

function smooth(t:number) {
  t=Math.min(1,Math.max(0,t))
  return t*t*(3-2*t)
}
export function ground(x:number,z:number){
  // The promenade joins the exposed Market bend at its seven-metre
  // elevation. From the yard the sand descends to wading and swim depth.
  if(x< -53&&z>=-6&&z<=12)return 7*smooth((x+82)/29)
  if(x< -78&&z>=-42&&z<=81){
    if(Math.abs(x+92)<1.07&&z<=47.1)return 0
    return -2.48*smooth((z-30)/22)
  }
  return 7*smooth((88-z)/80)*smooth((z+106)/88)*smooth((55-x)/45)
}

// Centripetal cubic Hermite splines sampled at approximately two metres per segment.
function path(nodes:number[][]):Point[]{
  const points:Point[]=[]
  const dist=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1])
  for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1], b=nodes[i], c=nodes[i-2]??a,d=nodes[i+1]??b
    const l=dist(a,b), count=Math.ceil(l/2)
    const p=Math.sqrt(l)/(Math.sqrt(l)+Math.sqrt(dist(c,a)))
    const q=Math.sqrt(l)/(Math.sqrt(l)+Math.sqrt(dist(b,d)))
    for(let n=0;n<count || (n===count && i===nodes.length-1);n++){
      const t=n/count
      const axis=(j:number)=>a[j]+smooth(t)*(b[j]-a[j])+t*(1-t)*((1-t)*p*(b[j]-c[j])-t*q*(d[j]-a[j]))
      const x=axis(0),z=axis(1),last=points.at(-1)
      points.push({x,z,y:ground(x,z),heading:0,s:last?last.s+Math.hypot(x-last.x,z-last.z):0})
    }
  }
  points.forEach((v,i)=>{
    const a=points[i-1]??v,b=points[i+1]??v
    v.heading=Math.atan2(b.x-a.x,a.z-b.z)
  })
  return points
}
export const roads:Record<RoadName,Point[]> = {
  start:path([[0,211],[0,110]]),
  market:path([[0,110],[-4,96],[-22,74],[-39,52],[-43,30],[-43,6],[-20,-9],[-16,-22],[-19,-35],[-38,-51],[-39,-74],[-24,-99],[-5,-120],[0,-135]]),
  waterfront:path([[0,110],[9,96],[47,78],[89,60],[104,36],[107,6],[103,-38],[88,-72],[55,-99],[12,-118],[0,-135]]),
  end:path([[0,-135],[0,-204]])
}
const segments=Object.keys(roads).flatMap(name=>{
  const road=name as RoadName, pts=roads[road]
  return pts.slice(1).map((b,i)=>{
    const a=pts[i],dx=b.x-a.x,dz=b.z-a.z
    return {road,a,b,dx,dz,inv:1/(dx*dx+dz*dz)}
  })
})
const cells=new Map<number,typeof segments>()
function nearby(x:number,z:number){
  const u=Math.floor(x/16),v=Math.floor(z/16),key=u*1024+v
  let candidates=cells.get(key)
  if(!candidates){
    const cx=16*u+8,cz=16*v+8
    let min=Infinity
    for(const {a} of segments) min=Math.min(min,(a.x-cx)**2+(a.z-cz)**2)
    const max=(Math.sqrt(min)+27)**2
    candidates=segments.filter(({a})=>(a.x-cx)**2+(a.z-cz)**2<=max)
    cells.set(key,candidates)
  }
  return candidates
}
export function nearest(x:number,z:number):Nearest {
  let best=Infinity,ratio=0,seg=segments[0]
  for(const item of nearby(x,z)){
    const {a,dx,dz,inv}=item
    const rx=x-a.x,rz=z-a.z
    const t=Math.max(0,Math.min(1,(rx*dx+rz*dz)*inv))
    const d=(rx-t*dx)**2+(rz-t*dz)**2
    if(d<best){best=d;ratio=t;seg=item}
  }
  const {a,b,dx,dz,road}=seg,px=a.x+ratio*dx,pz=a.z+ratio*dz
  const heading=a.heading+ratio*(b.heading-a.heading)
  return {x:px,z:pz,y:ground(px,pz),heading,s:a.s+ratio*(b.s-a.s),road,
    offset:(x-px)*Math.cos(heading)+(z-pz)*Math.sin(heading),distance:Math.sqrt(best)}
}
export function side(p:Point,offset:number) {
  const x=p.x+Math.cos(p.heading)*offset,z=p.z+Math.sin(p.heading)*offset
  return {x,z,y:ground(x,z)}
}
