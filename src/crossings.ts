import type {District,XY} from './imperia'

type Node=XY&{y:number,nx:number,nz:number,d:number}
export type Span={name:string,width:number,tunnel:boolean,points:Node[],length:number}
type Leg={span:Span,a:Node,b:Node}
const cell=(x:number,z:number)=>Math.floor(x/48)*10000+Math.floor(z/48)
export function crossings(roads:District['roads'],info:string[][],height:(x:number,z:number)=>number){
  const grid=new Map<number,Leg[]>(),spans:Span[]=[]
  roads.forEach(([kind,width,name,tunnel,q],id)=>{
    const bridge=info[id][5]
    if(kind||(!tunnel&&(!bridge||bridge==='no'))||q.length<4)return
    const points:Node[]=[]
    let length=0
    for(let i=0;i<q.length;i+=2){
      const x=q[i],z=q[i+1],last=points.at(-1)
      if(last){
        const dist=Math.hypot(x-last.x,z-last.z)
        if(dist<.1)continue
        const n=Math.ceil(dist/6),start=length
        for(let k=1;k<n;k++)points.push({x:last.x+(x-last.x)*k/n,z:last.z+(z-last.z)*k/n,y:0,nx:0,nz:0,d:start+dist*k/n})
        length+=dist
      }
      points.push({x,z,y:0,nx:0,nz:0,d:length})
    }
    if(length<7)return
    const a=points[0],b=points.at(-1)!,start=height(a.x,a.z),end=height(b.x,b.z)
    const span={name,width,tunnel:!!tunnel,points,length}
    spans.push(span)
    for(const [i,p] of points.entries()){
      const prev=points[i-1]??p,next=points[i+1]??p
      const len=Math.hypot(next.x-prev.x,next.z-prev.z)||1
      p.nx=(prev.z-next.z)/len;p.nz=(next.x-prev.x)/len
      const t=p.d/length,curve=4*t*(1-t)
      p.y=start+(end-start)*t+.055+(tunnel?0:curve*Math.min(6,length*.023))
      if(!i)continue
      const leg={a:prev,b:p,span},r=width/2+2
      for(let u=Math.floor((Math.min(p.x,prev.x)-r)/48);u<=Math.floor((Math.max(p.x,prev.x)+r)/48);u++)
        for(let w=Math.floor((Math.min(p.z,prev.z)-r)/48);w<=Math.floor((Math.max(p.z,prev.z)+r)/48);w++){
          const key=u*10000+w
          if(!grid.has(key))grid.set(key,[])
          grid.get(key)!.push(leg)
        }
    }
  })
  function sample(x:number,z:number){
    const legs=grid.get(cell(x,z))
    if(!legs)return
    let best
    for(const {a,b,span} of legs){
      const dx=b.x-a.x,dz=b.z-a.z,l=b.d-a.d
      const projection=((x-a.x)*dx+(z-a.z)*dz)/(l*l)
      if(projection<0&&!a.d||projection>1&&b.d===span.length)continue
      const t=Math.max(0,Math.min(1,projection))
      const dist=(x-a.x-dx*t)**2+(z-a.z-dz*t)**2
      if(dist>(span.width/2+.63)**2||best&&dist>=best.dist)continue
      const station=a.d+t*l
      best={span,dist,station,y:a.y+t*(b.y-a.y),edge:Math.sqrt(dist)>span.width/2+.08}
    }
    return best
  }
  return {spans,sample}
}
