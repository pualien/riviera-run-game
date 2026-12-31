import * as T from 'three'
import {localDepth,portoOffset} from './coastalSurvey'
import {width,height} from './maurizioField'

// The original images are rectified offline. Only the cartouche has
// multi-view displacement. Keep the other photo crops on modelled planes.
export function panel(group:T.Group,material:T.Material,id:number,center:T.Vector3,yaw:number,w:number,h:number){
  const niche=id===1||id===2
  const g=new T.PlaneGeometry(w,h,id===0?width-1:niche?32:1,id===0?height-1:niche?12:1)
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    if(niche){
      const offset=w*.5*(1-Math.sqrt(Math.max(0,1-(2*u-1)**2)))
      position.setY(i,position.getY(i)-v*offset)
    }
    if(!id)position.setZ(i,localDepth(0,u,1-v))
    uv.setXY(i,.005+u*.99,1-(id+.008+.984*(1-v))/8)
  }
  if(!id)g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.receiveShadow=true
  mesh.rotation.y=yaw;mesh.position.copy(center)
  group.add(mesh)
}


// These three charts come from separate camera pairs, not the oratory atlas.
// At Casa Lamboglia the balcony slab is modelled, with measured offsets
// superimposed only around the surviving stereo matches.
export function stereoPanel(group:T.Group,material:T.Material,id:number,center:T.Vector3,yaw:number,w:number,h:number){
  const g=new T.PlaneGeometry(w,h,72,48)
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i)
    const fade=T.MathUtils.smoothstep(Math.min(u,1-u,v,1-v),0,.045)
    const slab=id===2?.71*T.MathUtils.smoothstep(v,.12,.19)*(1-T.MathUtils.smoothstep(v,.36,.48))
      *T.MathUtils.smoothstep(u,0,.24)*(1-T.MathUtils.smoothstep(u,.91,.98)):0
    position.setZ(i,fade*(localDepth(portoOffset+id,u,v)+slab))
    uv.setXY(i,.004+.992*u,1-(id+.006+.988*v)/3)
  }
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.name='Panoramax · '+['Foce ingresso','Foce persiane','Casa Lamboglia'][id]
  mesh.receiveShadow=true
  mesh.position.copy(center);mesh.rotation.y=yaw
  group.add(mesh)
}
