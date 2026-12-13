// Axis convention shared by both assets is Y up, looking along -Z. All dimensions in metres.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {writeFileSync} from 'node:fs'

export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function pivot(parent,name,x=0,y=0,z=0) {
  const part = new T.Group()
  part.name=name
  part.position.set(x,y,z)
  parent.add(part)
  return part
}
export function batch(name,props={}) {
  const mat = new T.MeshStandardMaterial({name,vertexColors:true,...props})
  const all=[]
  function append(g,color,at=[0,0,0],rot=[0,0,0]) {
    if(!g.index)g=mergeVertices(g,1e-6)
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
    g.translate(...at)
    const p=g.attributes.position
    const rgb = new Uint8Array(p.count*3)
    const vector=vec(), flat=typeof color!=='function'
    const tint=flat?new T.Color(color):null
    for(let i=0;i<p.count;i++) {
      const col=flat?tint:color(vector.fromBufferAttribute(p,i),i)
      rgb[3*i]=Math.min(255,Math.round(col.r*255))
      rgb[3*i+1]=Math.min(255,Math.round(col.g*255))
      rgb[3*i+2]=Math.min(255,Math.round(col.b*255))
    }
    g.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true))
    g.deleteAttribute('uv')
    all.push(g)
    return g
  }
  function geometry() {
    const g=mergeGeometries(all)
    g.computeBoundingSphere()
    return g
  }
  return {
    all,append,geometry,mat,
    mesh(parent) {
      const m = new T.Mesh(geometry(),mat)
      m.name=name
      parent.add(m)
      return m
    },
    box(c,dims,at,r=0,rot) {
      return append(r?new RoundedBoxGeometry(...dims,1,r):new T.BoxGeometry(...dims),c,at,rot)
    },
    tube(c,r,points,n=6,smooth=false) {
      const pts=points.map(p=>vec(...p))
      const path=smooth?new T.CatmullRomCurve3(pts):new T.CurvePath()
      if(!smooth)for(let i=1;i<pts.length;i++)path.add(new T.LineCurve3(pts[i-1],pts[i]))
      return append(new T.TubeGeometry(path,Math.max(1,(points.length-1)*(smooth?3:1)),r,n),c)
    },
    ellipse(c,radii,at,rot,n=12,r=8) {
      return append(new T.SphereGeometry(1,n,r).scale(...radii),c,at,rot)
    },
    cylinder(c,r,h,at,rot,n=12) {
      return append(new T.CylinderGeometry(r,r,h,n),c,at,rot)
    }
  }
}

// Rings run counterclockwise in front elevation for a surface growing toward +Z.
// 'vertical' uses XZ rings advancing up instead, reversing the triangle winding.
export function loft(rings,vertical=false) {
  const g=new T.BufferGeometry(),indices=[],n=rings[0].length
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n
    indices.push(a,b,b+n,a,b+n,a+n)
  }
  if(vertical)indices.reverse()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(rings.flat(2),3))
  g.computeVertexNormals()
  return g
}

export function rounded(w,h,r,n=5) {
  const path=[]
  for(let k=0;k<4;k++)for(let i=0;i<=n;i++){
    const angle=(k+i/n)*Math.PI/2
    path.push([(k===0||k===3?1:-1)*(w/2-r)+r*Math.cos(angle),
      (k<2?1:-1)*(h/2-r)+r*Math.sin(angle)])
  }
  return path
}

globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
export async function exportScene(object,file,animations=[]){
  object.updateMatrixWorld(true)
  const data = await new GLTFExporter().parseAsync(object,{binary:true,animations,trs:true})
  writeFileSync('public/models/'+file+'.glb',Buffer.from(data))
}
