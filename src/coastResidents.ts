import {imperia,size,tileKey,inside,type Visit,type XY} from './imperia'
import {streetClock} from './cityTraffic'
import {roadFinish} from './streetSurvey'

// Each suitable pavement has a stable resident and a timetable. Reconstruct
// progress from the shared clock, including after leaving and returning.
type Walk=XY&{id:string,seed:number,dx:number,dz:number,length:number}
export function residentShift(seed:number,tick:number){
  const hour=(9+tick/3600)%24
  const late=seed%5===0
  if(late?hour>=1&&hour<8:hour<6+seed%3||hour>=20+seed%3)return
  const lunch=hour>=12&&hour<14
  const commute=hour<10||hour>=17&&hour<19
  return {pace:(commute?1.52:1.04),rest:lunch?35:commute?2:10}
}
export function pavementRoutes(){
  const cells=new Map<number,Walk[]>()
  function paths(x:number,z:number){
    const key=tileKey(x,z)
    const cached=cells.get(key)
    if(cached)return cached
    const walks:Walk[]=[]
    for(const road of imperia.tiles.get(key)?.roads??[]){
      const [kind,w,,tunnel,q]=road
      if(tunnel||kind>1||(!kind&&w<5)||kind&&!['pedestrian','footway'].includes(roadFinish(road).type))continue
      for(let j=2;j<q.length;j+=2){
        const u=q[j-2],v=q[j-1],du=q[j]-u,dv=q[j+1]-v,len=Math.hypot(du,dv)
        if(len<13)continue
        const dx=du/len,dz=dv/len
        for(let d=0;d<len-12;d+=36){
          const seed=Math.abs(Math.round(u*71+v*47+d))
          const side=kind?0:(seed%2?1:-1)*(w/2+.92)
          const a=u+dx*(d+2)-dz*side,b=v+dz*(d+2)+dx*side,length=Math.min(36,len-d)-4
          if(tileKey(a,b)!==key)continue
          let free=true
          for(let t=0;t<=length;t+=2){
            const px=a+t*dx,pz=b+t*dz
            if(imperia.blocked(px,pz)||!inside(imperia.data.boundary,px,pz)){free=false;break}
          }
          if(free)walks.push({x:a,z:b,id:'walk/'+u+'/'+v+'/'+d,dx,dz,length,seed})
        }
      }
    }
    if(cells.size>=36)cells.delete(cells.keys().next().value!)
    cells.set(key,walks)
    return walks
  }
  return (v:Visit,p:XY)=>{
    const tick=streetClock(v),near=[]
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      for(const path of paths(p.x+i*size,p.z+j*size)){
        const {id,x,z,dx,dz,length,seed}=path
        if(Math.abs(x-p.x)>90||Math.abs(z-p.z)>90)continue
        const shift=residentShift(seed,tick)
        if(!shift)continue
        const half=length/shift.pace+shift.rest
        const clock=(tick/60+seed%61)%(2*half),dir=clock<half?1:-1
        const progress=Math.min(length,clock%half*shift.pace)
        const d=dir===1?progress:length-progress
        const a=x+d*dx,b=z+d*dz,range=Math.hypot(a-p.x,b-p.z)
        if(range>52)continue
        const speed=progress===length?0:shift.pace
        const familiar=v.town?.friends[id]!==undefined&&range<6
        const heading=familiar?Math.atan2(p.x-a,b-p.z):Math.atan2(dx*dir,-dz*dir)
        near.push({id,x:a,z:b,speed,heading,familiar,range})
      }
    }
    return near.sort((a,b)=>a.range-b.range)
  }
}
