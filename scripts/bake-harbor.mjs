// node --import tsx scripts/bake-harbor.mjs
// Diffuse transport for static masonry, awnings, paving and fixtures at the fork.
// The two hemispheres are integrated separately. Direct sunlight and all moving
// objects stay out of the bake. No browser, client-side ray tracing or GPU needed.
import * as T from 'three'
import {gzipSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import {town} from '../src/town.ts'
import {ground,nearest,halfWidth} from '../src/roads.ts'
import {grid} from '../src/bake-grid.ts'
const [X,Y,Z]=grid.size,[x0,y0,z0]=grid.origin,h=grid.spacing/2
const W=X*2,H=Y*2,D=Z*2
// Preserve the surface colour at y=0, below the first voxel centre.
const floor=new Uint32Array(W*D)
const cells=new Uint32Array(W*H*D)
const index=(x,y,z)=>x+W*(y+H*z)
const byte=v=>Math.min(255,Math.round(v*255))
const pack=(r,g,b)=>byte(r)|(byte(g)<<8)|(byte(b)<<16)
const center=(i,offset)=>offset+(i+.5)*h
for(let z=0;z<D;z++)for(let x=0;x<W;x++){
  const u=center(x,x0),v=center(z,z0),n=nearest(u,v),d=n.distance-halfWidth(n.road)
  const colour=d<0?pack(.112,.111,.108):d<3.8?pack(.21,.17,.12):pack(.045,.065,.067)
  floor[x+W*z]=colour
  for(let y=0;y<ground(u,v)/h;y++)cells[index(x,y,z)]=colour
}
// Skip font and label rasterisation. Only instance transforms and pigments enter the bake.
const noop=()=>{},gradient=()=>({addColorStop:noop})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??noop})
globalThis.document={createElement:()=>({getContext:()=>context})}
const scene=new T.Scene()
town(scene,new T.MeshStandardMaterial(),new T.MeshStandardMaterial())
const camera=new T.OrthographicCamera(-27,27,39,-39,.1,70)
camera.position.set(0,24,110);camera.rotation.x=-Math.PI/2
camera.updateMatrixWorld();scene.updateMatrixWorld()
scene.onBeforeRender(null,scene,camera)
const m=new T.Matrix4(),inverse=new T.Matrix4(),box=new T.Box3()
const p=new T.Vector3(),rgb=new T.Color(),s=new T.Vector3(),padding=new T.Vector3()
let count=0
scene.traverseVisible(mesh=>{
  if(!mesh.isInstancedMesh||mesh.material.transparent)return
  const kind=mesh.name.split(' ')[1]
  if(!['box','wall','stone','linen','valance','clay','round','oak','canopy'].includes(kind))return
  const bounds=mesh.geometry.boundingBox
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m)
    s.setFromMatrixScale(m)
    if(s.x*s.y+s.y*s.z+s.x*s.z<.15)continue
    box.copy(bounds).applyMatrix4(m).expandByScalar(h*.44)
    const lo=box.min,hi=box.max
    if(hi.x<x0||hi.z<z0||hi.y<.13||lo.x>x0+W*h||lo.z>z0+D*h||lo.y>Y*2*h)continue
    count++
    mesh.getColorAt(i,rgb)
    rgb.multiplyScalar(kind==='wall'||kind==='stone'?.62:.87)
    const color=Math.max(1,pack(rgb.r,rgb.g,rgb.b))
    inverse.copy(m).invert()
    padding.setScalar(h*.41).divide(s)
    const padded=bounds.clone().expandByVector(padding)
    for(let z=Math.max(0,Math.floor((lo.z-z0)/h));z<D&&z<=(hi.z-z0)/h;z++)
    for(let y=Math.max(0,Math.floor((lo.y-y0)/h));y<H&&y<=(hi.y-y0)/h;y++)
    for(let x=Math.max(0,Math.floor((lo.x-x0)/h));x<W&&x<=(hi.x-x0)/h;x++){
      p.set(center(x,x0),center(y,y0),center(z,z0)).applyMatrix4(inverse)
      if(padded.containsPoint(p))cells[index(x,y,z)]=color
    }
  }
})
// Fibonacci directions, represent each ray as a list of visited voxel offsets.
// Translate that list to every cell, accumulating sky visibility and first-hit colour.
const rays=64
const paths=Array.from({length:rays},(_,i)=>{
  const y=1-2*(i+.5)/rays,r=Math.sqrt(1-y*y),a=2.39996323*i
  const x=r*Math.cos(a),z=r*Math.sin(a),steps=[]
  let last
  for(let t=.8;t<56;t+=.76){
    const dx=Math.floor(x*t),dy=Math.floor(y*t),dz=Math.floor(z*t)
    const offset=index(dx,dy,dz)
    if(offset!==last)steps.push(dx,dy,dz,offset)
    last=offset
  }
  return Int32Array.from(steps)
})
const countProbes=X*Y*Z,bake=new Uint8Array(countProbes*4)
const sky=new Float32Array(countProbes)
for(let pass=0;pass<2;pass++){
  let n=0
  for(let z=1;z<D;z+=2)for(let y=1;y<H;y+=2)for(let x=1;x<W;x+=2,n++){
    const start=index(x,y,z)
    let visible=0,r=0,g=0,b=0
    for(let i=0;i<(pass?rays:rays/2);i++){
      const path=paths[i]
      let hit=0,light=0
      for(let j=0;j<path.length;j+=4){
        const u=x+path[j],v=y+path[j+1],w=z+path[j+2]
        if(u<0||u>=W||w<0||w>=D||v>=H)break
        hit=v<0?floor[u+W*w]:cells[start+path[j+3]]
        if(hit){
          if(pass){
            // Evaluate incoming skylight one voxel in front of the hit surface.
            const prev=Math.max(0,j-4)
            const ix=(x+path[prev])>>1,iy=Math.max(0,y+path[prev+1])>>1,iz=(z+path[prev+2])>>1
            light=.08+.92*sky[ix+X*(iy+Y*iz)]
          }
          break
        }
      }
      if(!hit)visible++
      else if(pass){
        r+=light*(hit&255);g+=light*((hit>>8)&255);b+=light*((hit>>16)&255)
      }
    }
    if(!pass)sky[n]=visible*2/rays
    else bake.set([r,g,b].map(v=>Math.min(255,Math.round(v*4/rays))).concat(byte(sky[n])),4*n)
  }
}
if(!count||!sky.some(v=>v===1)||!sky.some(v=>v<.2))throw Error('Missing open or sheltered probes')
// Quantise diffuse transport before compression. The trilinear sampler blends
// neighbouring probes. Store each channel contiguously for the compressor.
const packed=new Uint8Array(bake.length)
for(let i=0;i<countProbes;i++)for(let c=0;c<4;c++){
  packed[i+c*countProbes]=Math.min(255,Math.round(bake[4*i+c]/8)*8)
}
const compressed=gzipSync(packed,{level:9})
writeFileSync('public/materials/fork.bin',compressed)
console.log({count,countProbes,rays,bytes:compressed.length})
