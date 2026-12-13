import {roads} from './roads'
import {contracts,places} from './life'
import {shore,landings,stations} from './shore'
import {aboard,stops} from './rides'
import {distance} from './motion'
import type {State} from './types'

type Point={x:number,z:number}
const pt=(x:number,z:number)=>({x,z})
export const landmarks={
  ferry:{name:'Ferry ramp',x:1,z:-203},workshop:{name:'Workshop',x:1.75,z:209.8},
  lina:{name:'Lina’s stall',...places.lina},pickup:{name:'Pickup sign',x:4,z:174},
  office:{name:'Ferry office',...places.office},pier:{name:'Pier',...places.pier},
  cafe:{name:'Café',...places.cafe},shop:{name:'Sartoria',...places.shop},
  market:{name:'Market shuttle',...shore.market},board:{name:'Job board',...shore.board},
  desk:{name:'Boathouse',...shore.desk},garage:{name:'Garage',...shore.garage},
  screen:{name:'Cinema',...shore.screen},lookout:{name:'Tern lookout',...shore.lookout},
  cove:{name:'Cove shuttle',...shore.cove},
  cable:stations[0],launch:landings[0],beach:landings[1]
}
export type Landmark=keyof typeof landmarks
export function available(s:State,k:Landmark){
  if(['market','cove','cable','launch','beach'].includes(k)&&s.shore.enabled===false)return false
  if(k==='pickup')return !s.ride&&s.life.vehicle==='van'
  if(k==='lina'||k==='ferry')return true
  return s.phase==='explore'&&(landmarks[k].x> -40||s.shore.enabled!==false)
}
export function harborGoal(s:State){
  if(s.shore.ride||s.shore.swim||s.life.trial||s.shore.course>=0)return
  const job=s.life.job
  if(job)return job.kind==='return'?places.box:contracts[job.kind].stops[job.step]
  if(s.ride&&aboard(s))return stops[1-s.ride.from]
  if(s.pin&&available(s,s.pin))return landmarks[s.pin]
}

function line(a:Point,b:Point){
  const n=Math.ceil(distance(a,b)/2)
  return Array.from({length:n+1},(_,i)=>pt(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))
}
const branch=roads.market.reduce((best,p)=>distance(p,pt(-43,6))<distance(best,pt(-43,6))?p:best)
export const harborLines=[...Object.values(roads),line(branch,pt(-94,4)),line(pt(-94,4),pt(-130,4))]
const grid=[-72,0,72]
export const cityLines=grid.flatMap(n=>[line(pt(-102,n),pt(102,n)),line(pt(n,-102),pt(n,102))])
// Cache a shortest path tree per destination. Driving off course only changes
// the starting vertex. Shared junctions are sampled at the same coordinates.
function network(lines:Point[][]){
  const nodes:Point[]=[],links:number[][]=[],ids=new Map<string,number>()
  function vertex(p:Point){
    const key=p.x.toFixed(3)+','+p.z.toFixed(3)
    const old=ids.get(key)
    if(old!==undefined)return old
    const id=nodes.length
    nodes.push(p);links.push([]);ids.set(key,id)
    return id
  }
  for(const path of lines){
    let last=vertex(path[0])
    for(const p of path.slice(1)){
      const id=vertex(p)
      links[last].push(id);links[id].push(last);last=id
    }
  }
  function nearest(p:Point){
    let best=Infinity,index=0
    for(let i=0;i<nodes.length;i++){
      const n=nodes[i],d=(n.x-p.x)**2+(n.z-p.z)**2
      if(d<best){best=d;index=i}
    }
    return index
  }
  let end=-1
  const next=new Int32Array(nodes.length)
  return (p:Point,q:Point)=>{
    const dest=nearest(q)
    if(dest!==end){
      end=dest;next.fill(-1)
      const costs=new Float64Array(nodes.length).fill(Infinity),queue=[end]
      costs[end]=0
      while(queue.length){
        const i=queue.pop()!
        for(const j of links[i]){
          const cost=costs[i]+distance(nodes[i],nodes[j])
          if(cost>=costs[j])continue
          costs[j]=cost;next[j]=i;queue.push(j)
        }
      }
    }
    const route=[p]
    for(let i=nearest(p);i>=0;i=next[i])route.push(nodes[i])
    route.push(q)
    return route
  }
}
const islandRoute=network(cityLines),portRoute=network(harborLines)
export function route(p:Point,q:Point,city:boolean){
  if(distance(p,q)<12||!city&&p.x< -85&&q.x< -85)return [p,q]
  if(city){
    // Reach the parade ground through the west gate.
    const gate=pt(0,-33)
    const inside=(a:Point)=>a.x>8&&a.x<62&&a.z< -10&&a.z> -62
    if(inside(p)&&inside(q))return [p,q]
    if(inside(q))return [...islandRoute(p,gate),q]
    if(inside(p))return [p,...islandRoute(gate,q)]
    return islandRoute(p,q)
  }
  return portRoute(p,q)
}

export function trace(g:CanvasRenderingContext2D,path:Point[],x:(n:number)=>number,z:(n:number)=>number,width:number){
  g.beginPath()
  for(const p of path)g.lineTo(x(p.x),z(p.z))
  g.lineJoin=g.lineCap='round'
  g.lineWidth=width+4;g.strokeStyle='oklch(25% .04 233)';g.stroke()
  g.lineWidth=width;g.strokeStyle='oklch(84% .145 78)';g.stroke()
}

export function drawHarbor(canvas:HTMLCanvasElement,s:State,goal:Point){
  if(canvas.width!==360||canvas.height!==360)canvas.width=canvas.height=360
  const g=canvas.getContext('2d')
  if(!g)return
  const p=s.seated?s.van:s.foot
  const x=(n:number)=>180+(n-p.x)*2.5,z=(n:number)=>180+(n-p.z)*2.5
  g.clearRect(0,0,360,360)
  g.save()
  const disk=(u:number,v:number,r:number,color:string)=>{
    g.beginPath();g.arc(u,v,r,0,Math.PI*2);g.fillStyle=color;g.fill()
  }
  const ink='oklch(25% .04 233)',paper='oklch(97% .023 89)'
  disk(180,180,178,ink);disk(180,180,174,paper);disk(180,180,169,ink)
  disk(180,180,165,'oklch(39% .07 221)');g.clip()
  g.fillStyle='oklch(47% .044 164)'
  g.fillRect(x(-60),z(-211),455,1080)
  if(s.phase==='explore'&&s.shore.enabled!==false)g.fillRect(x(-143),z(-36),225,190)
  for(const path of harborLines){
    if(path[0].x<0&&(s.phase!=='explore'||s.shore.enabled===false))continue
    g.beginPath()
    for(const n of path)g.lineTo(x(n.x),z(n.z))
    g.lineWidth=28;g.strokeStyle='oklch(83% .026 143)';g.stroke()
  }
  const path=route(p,goal,false)
  trace(g,path,x,z,9)
  // Place the diamond at the visible end of the road, even on a bend.
  let mark=path[0]
  for(const n of path){if(distance(p,n)>46)break;mark=n}
  g.save();g.translate(x(mark.x),z(mark.z));g.rotate(Math.PI/4)
  g.fillStyle=ink;g.fillRect(-18,-18,36,36)
  g.fillStyle='oklch(84% .145 78)';g.fillRect(-13,-13,26,26)
  g.restore()
  g.save();g.translate(180,180);g.rotate(p.heading)
  g.beginPath();g.moveTo(0,-24);g.lineTo(17,17);g.lineTo(0,10);g.lineTo(-17,17);g.closePath()
  g.strokeStyle=ink;g.lineWidth=8;g.stroke();g.fillStyle=paper;g.fill();g.restore()
  disk(180,31,20,ink);g.font='800 26px system-ui';g.textAlign='center';g.fillStyle=paper;g.fillText('N',180,40)
  g.restore()
}
