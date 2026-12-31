import {quayIds,localDepth} from './coastalSurvey'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import grids from './oneglia-depth.json'

// Measure relative to the photographed facade plane. Keep deep recesses
// behind the window trim and the independently surveyed balcony fronts.
export function quayRelief(id:number,width:number,nominalHeight:number){
  const grid=(grids as Record<number,number[]>)[id]
  if(!grid)return
  const panel=quayIds.indexOf(id)+1
  const parts:T.BoxGeometry[]=[]
  function sample(x:number,y:number){
    const u=T.MathUtils.clamp(x*24/width,0,24),v=T.MathUtils.clamp(y*20/nominalHeight,0,20)
    const i=Math.min(23,Math.floor(u)),j=Math.min(19,Math.floor(v))
    const row=(k:number)=>T.MathUtils.lerp(grid[k*25+i],grid[k*25+i+1],u-i)
    const gridDepth=T.MathUtils.lerp(row(j),row(j+1),v-j)/1000
    // Restore local detail between registered grid nodes. Preserve the
    // surveyed values at the nodes and keep the returns watertight.
    const blend=.5*(Math.sin(Math.PI*u)**2+Math.sin(Math.PI*v)**2)
    const detail=panel?localDepth(panel,u/24,v/20):0
    return T.MathUtils.clamp(gridDepth+blend*detail*.52,-.08,.055)
  }
  function wall(x:number,bottom:number,w:number,h:number){
    const g=new T.BoxGeometry(w,h,.398,Math.ceil(w/.28),Math.ceil(h/.32))
    g.translate(x,bottom+h/2,.591)
    const {position:p,uv,normal}=g.attributes
    const colors=new Float32Array(p.count*3)
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),z=p.getZ(i)
      const depth=z>.59?sample(u,v):0
      if(z>.59)p.setZ(i,z+depth)
      // Darker reveals and cavities where the plaster lies behind the
      // surrounding surface. Avoid painting shadows into the source atlas.
      const cavity=Math.max(0,-depth)*2.1
      const shade=(1-cavity)*(1-.18*Math.abs(normal.getX(i))-.24*Math.max(0,-normal.getY(i)))
      colors.set([shade,shade,shade],i*3)
      uv.setXY(i,.5+(Math.abs(normal.getX(i))>.5?z:u),.5+(Math.abs(normal.getY(i))>.5?z:v))
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    g.computeVertexNormals()
    parts.push(g)
  }
  function publish(parent:T.Group,material:T.Material,frame:T.Matrix4,color:number){
    const mesh=new T.InstancedMesh(mergeGeometries(parts),material,1)
    mesh.setMatrixAt(0,frame)
    mesh.setColorAt(0,new T.Color(color))
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    for(const g of parts)g.dispose()
    parts.length=0
  }
  return {sample,wall,publish}
}
