import * as T from 'three'
import type {Visit} from './imperia'

// A short ballistic burst in world space. Keep the point of contact fixed
// as the car recoils. No persistent objects or simulation on quiet frames.
export function impactFragments(scene:T.Scene,height:(x:number,z:number)=>number){
  const mesh=new T.InstancedMesh(new T.TetrahedronGeometry(1),new T.MeshStandardMaterial({
    roughness:.25,metalness:.44}),24)
  mesh.visible=false
  mesh.frustumCulled=false
  const pose=new T.Object3D()
  scene.add(mesh)
  for(let i=0;i<24;i++)mesh.setColorAt(i,new T.Color([0x343539,0xd3e7e7,0x231e21,0x9ca8a7][i%4]))
  function update(v:Visit,bike:boolean,reduced:boolean){
    const t=(v.tick-(v.impact??-180))/60,h=v.hit
    mesh.visible=false
    if(reduced||!h||h.force<.24||t<0||t>=1.55)return
    mesh.visible=true
    const s=Math.sin(h.heading),c=Math.cos(h.heading),nose=h.direction*(bike?.87:1.97)
    const y=height(h.x,h.z)+.58
    mesh.count=Math.ceil(h.force*24)
    for(let i=0;i<mesh.count;i++){
      const a=i*2.4,speed=(1+i%6)*h.force
      // After the first bounce kinetic friction arrests the shards.
      const vy=(i%7)*.58*h.force
      const first=(vy+Math.sqrt(vy*vy+19.62*.565))/9.81
      const glide=Math.min(t,first)+.13*(1-Math.exp(-4*Math.max(0,t-first)))
      const lateral=(bike?.12:.66)*(h.side||Math.sin(a))+glide*Math.sin(a)*speed
      const forward=nose+glide*Math.cos(a)*speed*.6
      const x=h.x+s*forward+c*lateral,z=h.z-c*forward+s*lateral
      const floor=height(x,z)+.015
      const land=(vy+Math.sqrt(vy*vy+19.62*Math.max(0,y-floor)))/9.81
      const after=t-land
      const up=after>0?floor+Math.max(0,after*(1.15-4.905*after)):y+t*(vy-4.905*t)
      pose.position.set(x,Math.max(floor,up),z)
      pose.rotation.set(a+Math.min(t,land)*14,a,7*Math.min(t,land))
      pose.scale.set(.045,.013,.024).multiplyScalar(Math.min(1,(1.55-t)*3))
      pose.updateMatrix()
      mesh.setMatrixAt(i,pose.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  return {update,dispose(){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}}
}
