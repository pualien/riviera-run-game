import type {Imperia,Visit,XY} from './imperia'
import {roadFinish} from './streetSurvey'
import {angle,approach,clamp} from './motion'
import {carGap} from './piazzaTraffic'

type Lane=XY&{rank:number,dx:number,dz:number,length:number,to:string,heading:number}
export type Driver=XY&{slot:number,lane:number,d:number,heading:number,travel:number,speed:number,braking?:boolean,steer?:number}
const key=(x:number,z:number)=>Math.floor(x/96)*1000+Math.floor(z/96)
const distance=(a:XY,b:XY)=>Math.hypot(a.x-b.x,a.z-b.z)
const pose=(l:Lane,d:number)=>({x:l.x+d*l.dx,z:l.z+d*l.dz,heading:l.heading})

// Intersect the two forward paths in metres. Only arbitrate overlapping
// arrival windows. A driver already entering the crossing finishes first.
export function yieldDistance(a:Driver,b:Driver,rankA:number,rankB:number){
  const x=b.x-a.x,z=b.z-a.z
  if(Math.abs(x)>32||Math.abs(z)>32)return Infinity
  const ax=Math.sin(a.heading),az=-Math.cos(a.heading)
  const bx=Math.sin(b.heading),bz=-Math.cos(b.heading)
  const cross=ax*bz-az*bx
  if(Math.abs(cross)<.42)return Infinity
  const da=(x*bz-z*bx)/cross,db=(x*az-z*ax)/cross
  if(da<3||da>23||db< -3||db>23)return Infinity
  if(db<3)return da-4.8
  const ta=da/Math.max(3,a.speed),tb=db/Math.max(3,b.speed)
  if(Math.abs(ta-tb)>2.1)return Infinity
  // At equal rank give way to the vehicle coming from the right.
  return rankB>rankA||rankB===rankA&&cross<0?da-4.8:Infinity
}

// Index directed road segments once. Visits store only numeric lane IDs.
export function cityTraffic(city:Imperia,capacity=5){
  const lanes:Lane[]=[],exits=new Map<string,number[]>(),cells=new Map<number,number[]>()
  function link(x:number,z:number,u:number,w:number,offset:number,rank:number){
    const length=Math.hypot(u-x,w-z)
    if(length<.1)return
    const dx=(u-x)/length,dz=(w-z)/length
    const id=lanes.length,from=x+','+z
    const lane={rank,x:x-dz*offset,z:z+dx*offset,dx,dz,length,to:u+','+w,heading:Math.atan2(dx,-dz)}
    lanes.push(lane)
    if(!exits.has(from))exits.set(from,[])
    exits.get(from)!.push(id)
    for(let d=0;d<length;d+=40){
      const k=key(x+d*dx,z+d*dz)
      if(!cells.has(k))cells.set(k,[])
      const ids=cells.get(k)!
      if(ids.at(-1)!==id)ids.push(id)
    }
  }
  for(const road of city.data.roads){
    const {type,dirt,oneway}=roadFinish(road)
    const [,width,name,,q]=road
    if(dirt||width<5||!/^(primary|secondary|tertiary|residential|unclassified)$/.test(type)||name==='Piazza Dante')continue
    const rank=type==='primary'?3:type==='secondary'?2:type==='tertiary'?1:0
    for(let i=2;i<q.length;i+=2){
      const [x,z,u,w]=q.slice(i-2,i+2)
      const offset=oneway==='yes'||oneway==='-1'?0:Math.min(1.65,width*.24)
      if(oneway!=='-1')link(x,z,u,w,offset,rank)
      if(oneway!=='yes')link(u,w,x,z,offset,rank)
    }
  }
  // Prefer the straightest continuation. Blend steering across short OSM edges.
  const next=lanes.map(l=>{
    let best=-1,score=.16
    for(const id of exits.get(l.to)??[]){
      const n=lanes[id],dot=l.dx*n.dx+l.dz*n.dz
      if(dot>score){best=id;score=dot}
    }
    return best
  })
  // Alternate crossing traffic at major junctions. Short connectors inherit
  // the stop line of their next lane so drivers brake before the turn.
  const signals=lanes.flatMap((l,id)=>{
    if((exits.get(l.to)?.length??0)<3||l.length<10)return []
    const q=pose(l,l.length-5)
    q.x-=l.dz*2.35;q.z+=l.dx*2.35
    if(city.blocked(q.x,q.z))return []
    return [{...q,id,axis:Math.abs(l.dx)>Math.abs(l.dz)?1:0}]
  })
  const controlled=new Map(signals.map(q=>[q.id,q]))
  const red=(axis:number,tick:number)=>Math.floor(tick/480)%2!==axis||tick%480>438
  const amber=(axis:number,tick:number)=>!red(axis,tick)&&tick%480>=348
  function nearby(p:XY,tick:number){
    return signals.filter(q=>distance(q,p)<68).map(q=>({...q,red:red(q.axis,tick),amber:amber(q.axis,tick)}))
  }
  function clear(q:ReturnType<typeof pose>){
    return Math.hypot(q.x-2371,q.z-1148)>27&&
      !(q.x>2435&&q.x<2796&&q.z>1350&&q.z<1412)&&city.clearRoad(q.x,q.z,q.heading)
  }
  function advance(v:Visit,p:XY){
    const cars=v.motorists??=[]
    if(cars.length<capacity&&(!cars.length||v.tick%60===0)){
      const candidates:{lane:number,d:number,range:number}[]=[]
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        for(const lane of cells.get(key(p.x+i*96,p.z+j*96))??[]){
          const l=lanes[lane]
          if(next[lane]<0||l.length<4)continue
          const d=clamp((p.x-l.x)*l.dx+(p.z-l.z)*l.dz-32,0,l.length-2)
          const range=distance(p,pose(l,d))
          if(range>(cars.length?62:22)&&range<103)candidates.push({lane,d,range})
        }
      }
      for(const {lane,d} of candidates.sort((a,b)=>a.range-b.range)){
        const q=pose(lanes[lane],d)
        if(cars.some(c=>distance(c,q)<(capacity>5?16:24))||distance(q,v.car)<9||!clear(q))continue
        let slot=0
        while(cars.some(c=>c.slot===slot))slot++
        cars.push({...q,lane,d,slot,travel:0,speed:5})
        if(cars.length===capacity)break
      }
    }
    // Evaluate crossing decisions against one snapshot, independent of array order.
    const limits=cars.map(c=>{
      const l=lanes[c.lane]
      if(!l)return 0
      let limit=Infinity
      for(const b of cars){
        if(b===c||!lanes[b.lane])continue
        const signal=controlled.get(b.lane)
        if(signal&&red(signal.axis,v.tick)&&lanes[b.lane].length-b.d>=6)continue
        limit=Math.min(limit,yieldDistance(c,b,l.rank,lanes[b.lane].rank))
      }
      return limit
    })
    for(let i=cars.length-1;i>=0;i--){
      const c=cars[i],l=lanes[c.lane]
      if(!l||distance(c,p)>123){cars.splice(i,1);continue}
      let room=Math.min(limits[i],next[c.lane]<0?l.length-c.d:25)
      let cruise=7+c.slot*.42
      let remaining=l.length-c.d,k=c.lane
      for(let n=0;n<6&&remaining<36&&k>=0;n++){
        const light=controlled.get(k)
        if(light&&remaining>=6&&(red(light.axis,v.tick)||amber(light.axis,v.tick)&&remaining-6>c.speed*c.speed/7)){
          room=Math.min(room,remaining-6);break
        }
        const outgoing=next[k]
        if(outgoing>=0){
          const bend=Math.abs(angle(lanes[outgoing].heading-lanes[k].heading))
          if(bend>.52)cruise=Math.min(cruise,Math.sqrt(10/Math.max(.3,bend)+4*Math.max(0,remaining-3)))
        }
        k=outgoing
        if(k>=0)remaining+=lanes[k].length
      }
      function yieldTo(a:XY,margin:number,width=2.1){
        const x=a.x-c.x,z=a.z-c.z,lead=x*l.dx+z*l.dz
        if(lead>0&&Math.abs(z*l.dx-x*l.dz)<width)room=Math.min(room,lead-margin)
      }
      // Leave space for an oncoming player to finish a turn across the centre line.
      const meeting=v.driving&&Math.cos(v.car.heading-c.heading)<-.55
      yieldTo(v.car,meeting?10:5.6,meeting?2.85:2.1)
      if(!v.driving){
        yieldTo(v.foot,3.8)
        const f=v.foot,lead=Math.min(1.25,distance(f,c)/Math.max(c.speed,2))*f.speed
        yieldTo({x:f.x+lead*Math.sin(f.heading),z:f.z-lead*Math.cos(f.heading)},3.8)
      }
      for(const other of cars)if(c!==other)yieldTo(other,6)
      const target=Math.min(cruise,Math.sqrt(Math.max(0,room)*6))
      c.braking=target<c.speed-.01||room<=.01
      c.speed=approach(c.speed,target,(target<c.speed?6:1.55)/60)
      const step=Math.min(c.speed/60,Math.max(0,room))
      let lane=c.lane,d=c.d+step
      while(d>=lanes[lane].length&&next[lane]>=0){
        d-=lanes[lane].length;lane=next[lane]
      }
      const q=pose(lanes[lane],d)
      // Taper lateral offsets when a two-way street joins a one-way.
      // Bound the physical displacement even on a short connector.
      const limit=step*1.12,span=distance(q,c)
      if(span>limit){
        q.x=c.x+(q.x-c.x)*limit/span
        q.z=c.z+(q.z-c.z)*limit/span
      }
      const turn=step*.31
      const yaw=clamp(angle(q.heading-c.heading),-turn,turn)
      q.heading=c.heading+yaw
      c.steer=approach(c.steer??0,step?Math.atan(2.4*yaw/step):0,.035)
      if(step>0&&!clear(q)){
        if(distance(c,p)>56)cars.splice(i,1)
        else {c.speed=0;c.braking=true}
        continue
      }
      // A stopped queue must be able to open a gap after a close pass.
      function closing(a:XY,clearance:number){
        const gap=carGap(a,q)
        return gap<clearance&&gap<=carGap(a,c)
      }
      if(closing(v.car,1.9)||!v.driving&&closing(v.foot,.7)||cars.some(a=>a!==c&&closing(a,1.18))){
        c.speed=0;c.braking=true;continue
      }
      if(!step&&next[lane]<0&&distance(c,p)>56){cars.splice(i,1);continue}
      Object.assign(c,q,{d,lane,travel:c.travel+step})
    }
  }
  return {advance,count:lanes.length,nearby}
}
