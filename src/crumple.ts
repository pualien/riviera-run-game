import * as T from 'three'
import type {Crush} from './imperiaCareer'

const {smoothstep}=T.MathUtils

// The skin is batched as non-indexed triangles. Split long spans on the
// bumper and fascia so a fold can travel across the panel without opening
// a gap under the grille. Leave the passenger cell and small fixtures alone.
export function refinePanels(g:T.BufferGeometry){
  const {position,normal,color}=g.attributes
  const positions=Array.from(position.array),normals=Array.from(normal.array),colors=Array.from(color.array)
  const indices:number[]=[]
  const n=new T.Vector3()
  function distance(i:number,j:number){
    const x=positions[i*3]-positions[j*3],z=positions[i*3+2]-positions[j*3+2]
    return x*x+z*z
  }
  function split(a:number,b:number,c:number,depth:number):void{
    if(depth>0&&Math.max(Math.abs(positions[3*a+2]),Math.abs(positions[3*b+2]),Math.abs(positions[3*c+2]))>1.14){
      const ab=distance(a,b),bc=distance(b,c),ca=distance(c,a)
      if(Math.max(ab,bc,ca)>.205**2){
        if(bc>ab&&bc>=ca)return divide(b,c,a,depth)
        if(ca>ab)return divide(c,a,b,depth)
        return divide(a,b,c,depth)
      }
    }
    indices.push(a,b,c)
  }
  function divide(a:number,b:number,c:number,depth:number){
    const m=positions.length/3
    for(let i=0;i<3;i++){
      positions.push((positions[a*3+i]+positions[b*3+i])*.5)
      colors.push(colors[a*3+i])
      n.setComponent(i,normals[a*3+i]+normals[b*3+i])
    }
    n.normalize()
    normals.push(n.x,n.y,n.z)
    split(a,m,c,depth-1)
    split(m,b,c,depth-1)
  }
  for(let i=0;i<position.count;i+=3)split(i,i+1,i+2,6)
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
}

// The longitudinal rails shorten first. The unsupported top skin buckles
// behind the lamp housings while the valance drops away from the beam.
function offset(x:number,y:number,z:number,side:number,out:T.Vector3){
  const end=Math.abs(z)
  const weight=smoothstep(x*side,-.84,.84)
  const depth=smoothstep(end,1.08,2.2)*weight*(1-smoothstep(y,.98,1.38))
  const t=end+side*x*.087
  const crease=Math.exp(-(((t-1.621)/.103)**2))-.43*Math.exp(-(((t-1.816)/.09)**2))
  const skin=smoothstep(y,.44,.77)
  const low=1-smoothstep(y,.2,.495)
  const buckle=crease*weight*smoothstep(end,1.18,1.52)
  const lip=smoothstep(Math.abs(x),.63,.93)
  return out.set(
    -x*.108*depth+side*.074*lip*buckle,
    .194*skin*buckle+depth*(.072*skin-.119*low+.023*Math.sin(13*x)),
    -Math.sign(z)*(.475*depth+.037*buckle-.044*low*depth))
}

// Differentiate the same deformation at each vertex to rotate the normals.
// This preserves the stamped curvature and gives folded metal a moving glint.
export function crumple(mesh:T.Mesh){
  const g=mesh.geometry,base=g.attributes.position,normal=g.attributes.normal
  const delta=new T.Vector3(),dx=new T.Vector3(),dy=new T.Vector3(),dz=new T.Vector3()
  const n=new T.Vector3(),bent=new T.Vector3(),cross=new T.Vector3()
  g.morphTargetsRelative=true
  g.morphAttributes.position=[]
  g.morphAttributes.normal=[]
  for(let zone=0;zone<4;zone++){
    const side=zone%2?1:-1
    const shifts=new T.BufferAttribute(new Float32Array(base.count*3),3)
    const turns=new T.BufferAttribute(new Float32Array(base.count*3),3)
    for(let i=0;i<base.count;i++){
      const x=base.getX(i),y=base.getY(i),z=base.getZ(i)
      if((zone<2)!==(z<0)||Math.abs(z)<1.07||y>1.39)continue
      offset(x,y,z,side,delta)
      shifts.setXYZ(i,delta.x,delta.y,delta.z)
      if(!mesh.material||mesh.material instanceof T.MeshBasicMaterial)continue
      const e=.002
      offset(x+e,y,z,side,dx).sub(delta).divideScalar(e);dx.x++
      offset(x,y+e,z,side,dy).sub(delta).divideScalar(e);dy.y++
      offset(x,y,z+e,side,dz).sub(delta).divideScalar(e);dz.z++
      n.fromBufferAttribute(normal,i)
      bent.crossVectors(dy,dz).multiplyScalar(n.x)
        .addScaledVector(cross.crossVectors(dz,dx),n.y)
        .addScaledVector(cross.crossVectors(dx,dy),n.z).normalize().sub(n)
      turns.setXYZ(i,bent.x,bent.y,bent.z)
    }
    g.morphAttributes.position.push(shifts)
    g.morphAttributes.normal.push(turns)
  }
  mesh.updateMorphTargets()
  return (amount:number,zones?:Crush)=>{
    const weights=mesh.morphTargetInfluences!
    for(let i=0;i<weights.length;i++)weights[i]=zones?.[i]??amount
  }
}
