import * as T from 'three'
import {batch} from './bikes'
import {photograph} from './imperiaPhotos'
import {relief} from './imperiaSurvey'

// Local origin at the south corner of the annex. X runs southeast, -Z northeast.
// The annex comes from the two-view solve. Nave and campanile are approximations.
export function sanctuary(parent:T.Group,ground:number){
  const [h,rise,band]=relief.annex
  const root=new T.Group()
  root.position.set(-1726.7,ground,-1325.7)
  root.rotation.y=-Math.PI/4
  const parts=batch()
  const stone=0xd4bf9e,cap=0xb3a38b,tile=0x8c7664,shade=0x524a41
  const width=5.374,depth=4.243
  const wall=(name:string,w:number,height:number,x:number,y:number,z:number,angle:number,
    corners:number[],iw:number,ih:number,offsets?:number[])=>{
    const segments=offsets?22:8
    const g=new T.PlaneGeometry(w,height,segments,segments)
    const {position,uv}=g.attributes
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      const pixel=(k:number)=>(corners[k]*(1-u)+corners[k+2]*u)*(1-v)+(corners[k+4]*(1-u)+corners[k+6]*u)*v
      uv.setXY(i,pixel(0)/iw,1-pixel(1)/ih)
      if(offsets)position.setZ(i,offsets[i]/1000)
    }
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,photograph(name))
    mesh.position.set(x,y,z);mesh.rotation.y=angle
    mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh)
  }
  parts.box(stone,width,3,depth,-width/2,-1.5,-depth/2)
  parts.box(stone,.16,h,depth,-width+.08,h/2,-depth/2)
  wall('santuario-west',width,h,-width/2,h/2,0,0,[182,455,444,494,194,215,432,138],660,495,relief.gable)
  wall('santuario-east',depth,h,0,h/2,-depth/2,Math.PI/2,[170,645,291,582,180,270,292,359],495,660)
  const pediment=new T.BufferGeometry()
  pediment.setAttribute('position',new T.Float32BufferAttribute([-width,h,0,0,h,0,-width/2,rise,0],3))
  pediment.setAttribute('uv',new T.Float32BufferAttribute([194/660,1-215/495,432/660,1-138/495,290/660,1-89/495],2))
  pediment.computeVertexNormals()
  const tympanum=new T.Mesh(pediment,photograph('santuario-west'))
  tympanum.receiveShadow=true;root.add(tympanum)
  for(const s of [-1,1]){
    const pitch=-s*Math.atan2(rise-h,width/2)
    parts.append(new T.BoxGeometry(Math.hypot(width/2,rise-h)+.18,.15,depth+.29).rotateZ(pitch),
      tile,-width/2+s*width/4,(h+rise)/2,-depth/2)
  }
  const [rose,...window]=relief.marks
  parts.append(new T.TorusGeometry(.49,.072,8,36),cap,rose[0],-rose[1],.06)
  parts.append(new T.CircleGeometry(.455,36),shade,rose[0],-rose[1],.04)
  const middle=-window.reduce((n,p)=>n+p[2],0)/4
  parts.box(cap,.26,.12,.76,.03,-window[2][1],middle)
  parts.box(cap,width+.08,band,.14,-width/2,band/2,.014)
  parts.box(stone,25.5,10,14.4,-12.75,2,-11.65)
  parts.box(stone,25.5,3.8,6.6,-12.75,8.65,-11.65)
  for(const s of [-1,1]){
    parts.box(tile,26,.22,4.2,-12.75,7.26,-11.65+s*5.31,0,s*.14)
    parts.box(tile,26,.23,3.73,-12.75,10.94,-11.65+s*1.72,0,s*.24)
    parts.box(cap,25.72,.23,.37,-12.75,6.61,-11.65+s*7.23)
  }
  for(const z of [-7,-11.65,-16.3]){
    const height=z===-11.65?9:6.5
    parts.append(new T.CylinderGeometry(2.36,2.38,height+3,28),stone,0,(height-3)/2,z)
    parts.append(new T.CylinderGeometry(2.52,2.52,.23,28),cap,0,height,z)
    parts.append(new T.ConeGeometry(2.59,1.08,28),tile,0,height+.63,z)
    const curve=new T.CylinderGeometry(2.396,2.413,height+1,32,1,true,0,Math.PI)
    const uv=curve.attributes.uv
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      uv.setXY(i,(232+201*u)/495,1-(642-(379+61*u)*v)/660)
    }
    const apse=new T.Mesh(curve,photograph('santuario-apse'))
    apse.position.set(0,(height-1)/2,z);apse.receiveShadow=true;root.add(apse)
  }
  for(let i=0;i<3;i++){
    wall('campanile',6.72,6.78,-22.14+i*6.72,3.38,-4.43,0,[6,619,142,619,6,397,142,397],495,660)
  }
  // Chapel alongside the road, including the end gable facing the portico.
  parts.box(stone,12.58,10,5.97,-16.5,2.5,-25.1)
  wall('santuario-road',12.62,6.03,-16.5,4.49,-28.11,Math.PI,[242,396,624,390,242,208,610,184],660,495)
  wall('santuario-road',5.99,6.05,-10.19,4.49,-25.1,Math.PI/2,[239,391,419,390,239,210,423,194],660,495)
  wall('santuario-chapel',6,6.04,-22.81,4.49,-25.1,-Math.PI/2,[24,543,440,528,45,115,412,177],495,660)
  for(const s of [-1,1]){
    parts.box(tile,12.98,.17,3.37,-16.5,8.05,-25.1+s*1.52,0,s*.34)
    parts.box(cap,13,.18,.27,-16.5,7.44,-25.1+s*3)
  }
  for(const end of [-22.8,-10.2]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([end,7.48,-28.1,end,7.48,-22.1,end,8.58,-25.1],3))
    g.setAttribute('uv',new T.Float32BufferAttribute([45/495,1-115/660,412/495,1-177/660,243/495,1-77/660],2))
    g.computeVertexNormals()
    const face=new T.Mesh(g,photograph('santuario-chapel'))
    face.receiveShadow=true;root.add(face)
  }
  for(let i=0;i<3;i++)parts.box(cap,.43,.18,2.68+i*.37,-22.97-i*.36,1.51-i*.17,-25.1)
  // Portico, bell shaft and paired cornices.
  for(const z of [-9.1,-15.1]){
    parts.box(stone,.71,10,.71,-30.65,2,z)
    parts.box(cap,.96,.46,.96,-30.65,6.35,z)
  }
  parts.box(stone,5.7,1.23,6.8,-28.3,7.14,-12.1)
  parts.box(tile,5.96,.21,7.05,-28.3,7.81,-12.1)
  parts.box(shade,.12,4,2.52,-25.5,2,-12.1)
  parts.box(stone,5.9,11,5.89,-13.3,2.5,-19.22)
  parts.box(stone,3.93,12.46,3.93,-13.3,14.2,-19.22)
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    wall('campanile',3.95,12.4,-13.3+Math.sin(a)*1.99,14.2,-19.22+Math.cos(a)*1.99,a,
      [192,387,284,387,199,116,280,116],495,660)
  }
  for(const y of [8,11,13.7,20.44])parts.box(cap,4.21,.19,4.21,-13.3,y,-19.22)
  parts.append(new T.ConeGeometry(1.33,2.96,8),tile,-13.3,21.94,-19.22)
  parts.add(root,.91,.03)
  // Flatten for the district chunk's geometry and material disposal pass.
  root.updateMatrix()
  for(const child of [...root.children]){
    child.applyMatrix4(root.matrix);child.userData.ownMaterial=true;parent.add(child)
  }
}
