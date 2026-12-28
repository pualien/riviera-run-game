import * as T from 'three'
import type {Crush} from './imperiaCareer'

// Cracks in laminated glass stay bonded to the film. Build the two impact
// patterns once in pane coordinates, so a save reload gives the same cracks.
export function laminatedGlass(body:T.Group,lowerLeft:T.Vector3,lowerRight:T.Vector3,upperLeft:T.Vector3,upperRight:T.Vector3){
  const layers=[-1,1].map(side=>{
    const points:T.Vector3[]=[]
    let seed=side+37
    function random(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    }
    function pane(x:number,y:number){
      const u=T.MathUtils.clamp(.5+side*.281+x*.61,.013,.987)
      const t=T.MathUtils.clamp(.234+y*1.24,.023,.982)
      return lowerLeft.clone().lerp(lowerRight,u).lerp(upperLeft.clone().lerp(upperRight,u),t)
    }
    const rays=Array.from({length:16},(_,i)=>({
      angle:(i+random()*.7)*Math.PI/8,
      point:pane(0,0),
      end:.105+random()**2*.48
    }))
    function line(a:T.Vector3,b:T.Vector3,width:number){
      const normal=new T.Vector3(0,upperLeft.z-lowerLeft.z,lowerLeft.y-upperLeft.y)
      const d=b.clone().sub(a).cross(normal)
      if(d.lengthSq()<1e-10)return
      d.setLength(width)
      const c=a.clone().add(d),e=b.clone().add(d)
      points.push(a,b,c,c,b,e)
    }
    const counts:number[]=[]
    for(let j=1;j<=20;j++){
      const radius=.007*j+.00115*j*j
      for(const ray of rays){
        if(radius>ray.end)continue
        const a=ray.angle+(random()-.5)*.069,r=radius*(.94+.12*random())
        const next=pane(Math.cos(a)*r,Math.sin(a)*r)
        line(ray.point,next,.0016-j*.000047)
        ray.point=next
      }
      for(let i=0;i<rays.length;i++){
        const a=rays[i],b=rays[(i+1)%rays.length]
        if(radius<Math.min(a.end,b.end)&&(j===2||random()<.58/j))
          line(a.point,b.point,.00083)
      }
      counts.push(points.length)
    }
    const geometry=new T.BufferGeometry().setFromPoints(points)
    const material=new T.MeshBasicMaterial({color:0xe1f6fc,transparent:true,opacity:.74,
      side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
    const mesh=new T.Mesh(geometry,material)
    mesh.name=side<0?'Left windshield cracks':'Right windshield cracks'
    mesh.renderOrder=2
    body.add(mesh)
    return (load:number)=>{
      mesh.visible=load>.42
      geometry.setDrawRange(0,counts[Math.max(0,Math.min(19,Math.floor((load-.42)*34)))])
    }
  })
  return (zones?:Crush)=>layers.forEach((show,i)=>show(zones?.[i]??0))
}
