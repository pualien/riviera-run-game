import * as T from 'three'

// A stamped panel with rolled edges and a shallow crown. Subdivide the flat
// span too: otherwise the centre of the sheet remains a single flat mirror.
export function coachPanel(width:number,height:number,depth:number,radius:number,rise:number,bow:number){
  const half=new T.Vector3(width,height,depth).multiplyScalar(.5)
  const core=half.clone().addScalar(-radius)
  const g=new T.BoxGeometry(width,height,depth,16,6,12)
  const {position,normal}=g.attributes
  const p=new T.Vector3(),q=new T.Vector3(),n=new T.Vector3()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    // Concentrate the outer two rows at the bends.
    for(const axis of ['x','y','z'] as const){
      const t=p[axis]/half[axis],steps=axis==='x'?8:axis==='y'?3:6
      const u=Math.abs(t)*steps
      q[axis]=Math.sign(t)*(u<=steps-2?core[axis]*u/(steps-2):core[axis]+radius*(u-steps+2)*.5)
      p[axis]=T.MathUtils.clamp(q[axis],-core[axis],core[axis])
    }
    n.subVectors(q,p).normalize()
    p.addScaledVector(n,radius)
    const x=p.x/half.x,y=p.y/half.y,z=p.z/half.z
    const cross=1-x*x
    const crown=rise*cross*(1-z*z)
    const front=bow*cross*(1-y*y)
    // Transport the normal through the two bends.
    const ny=n.y+2*bow*cross*y*n.z/half.y
    const nz=n.z+2*rise*cross*z*n.y/half.z
    n.set(n.x+2*x*(rise*(1-z*z)*n.y+bow*(1-y*y)*n.z)/half.x,ny,nz).normalize()
    position.setXYZ(i,p.x,p.y+crown,p.z+front)
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  return g
}
