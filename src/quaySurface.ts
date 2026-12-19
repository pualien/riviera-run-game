import * as T from 'three'
import {blocks,lip,parking} from './calata'
import {apronHeight,covers} from './surfaceWeather'
import {coverGeometry} from './wear'

export function quaySurface(parent:T.Group){
  const caps=new T.InstancedMesh(coverGeometry(),new T.MeshStandardMaterial({
    vertexColors:true,metalness:.48,roughness:.65
  }),covers.length)
  const pose=new T.Object3D()
  covers.forEach(([u,d],i)=>{
    const x=2465+u
    pose.position.set(x,apronHeight(u,d)+.003,lip(x)-d)
    pose.rotation.y=i*1.72
    pose.updateMatrix()
    caps.setMatrixAt(i,pose.matrix)
  })
  caps.receiveShadow=true
  parent.add(caps)

  // Linear data texture. Red is warm spill, green is grime and occlusion,
  // blue is remade tarmac. Paint once in world metres, never per frame.
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=256
  const g=canvas.getContext('2d')!
  g.fillStyle='black';g.fillRect(0,0,canvas.width,canvas.height)
  g.scale(canvas.width/308,canvas.height/32)
  g.globalCompositeOperation='lighter'
  function pool(x:number,z:number,w:number,h:number,r:number,dirt:number){
    g.save()
    g.translate(x-2464,lip(x)-z);g.scale(w,h)
    const gradient=g.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0,`rgb(${r},${dirt},0)`)
    gradient.addColorStop(1,'rgba(0,0,0,0)')
    g.fillStyle=gradient;g.fillRect(-1,-1,2,2)
    g.restore()
  }
  for(const [id,[x,z,u,v]] of blocks.entries()){
    const n=Math.max(1,Math.round(Math.hypot(u-x,v-z)/3.5))
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,a=x+(u-x)*t,b=z+(v-z)*t
      pool(a,b+1.6,2.4,6.2,110+(id*47+j*23)%118,0)
      pool(a-(u-x)/n*.5,b+1,.99,1.9,0,220)
    }
  }
  for(const a of parking){
    pool(a.x,a.z,a.kind==='scooter'?.47:1.75,.65,0,123)
    pool(a.x+a.s*.46,a.z-a.c*.46,.43,.32,0,105)
  }
  covers.forEach(([u,d],i)=>{
    const x=2465+u
    pool(x,lip(x)-d,.63,.63,0,230)
    if(i%3===0)return
    g.save()
    g.translate(u+1,d);g.rotate(.06*Math.sin(i*7))
    const w=1.1+(i%4)*.36,h=1.02+(i%3)*.25
    g.fillStyle='rgb(0,0,164)';g.fillRect(-w*.54,-h*.5,w,h)
    g.strokeStyle='rgb(0,170,0)';g.lineWidth=.09;g.strokeRect(-w*.54,-h*.5,w,h)
    g.restore()
  })
  const field=new T.CanvasTexture(canvas)
  field.flipY=false
  return field
}
