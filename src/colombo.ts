import {relief} from './imperiaSurvey'
import * as T from 'three'
import {batch} from './bikes'
import {photograph} from './imperiaPhotos'
import {paint} from './surfaces'

import {colomboYaw} from './colomboRoad'
export function colombo(scene:T.Scene){
  const root=new T.Group()
  root.position.set(-242.4,1.2,3313.2)
  root.rotation.y=colomboYaw
  const trim=batch()
  trim.box(0xb5805b,62,1.05,.34,31,.48,6.46)
  trim.box(0xc2b39e,62,.13,.43,31,1.05,6.46)
  trim.box(0xc6bba6,62,.1,.16,31,.056,3.98)
  for(const x of [2,21,40,59]){
    trim.rail(0xf2eee3,.079,new T.Vector3(x,0,6.22),new T.Vector3(x,5.63,6.22))
    trim.box(0x696b65,.19,.28,.19,x,.18,6.22)
    trim.box(0x656861,.062,.047,1.72,x,5.37,5.63)
    trim.oval(0x394244,.16,.072,.29,x,5.35,4.87)
    trim.rail(0x656861,.016,new T.Vector3(x,5.59,6.22),new T.Vector3(x,5.38,4.94))
  }
  trim.add(root,.81,.055)
  const paving=paint(1024,512,g=>{
    g.fillStyle='#874a3b';g.fillRect(0,0,1024,512)
    for(let i=0;i<32;i++)for(let j=0;j<9;j++){
      g.fillStyle='hsl(20 39% '+(51+4*Math.sin(i*81+j*5))+'%)'
      g.fillRect(i*32,j*64-i%2*32,31,63)
    }
  })
  paving.wrapS=T.RepeatWrapping;paving.repeat.x=12
  const strip=new T.Mesh(new T.PlaneGeometry(62,2.38).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:paving}))
  strip.position.set(31,.088,5.17);strip.receiveShadow=true;root.add(strip)
  const cycle=paint(2048,256,g=>{
    g.fillStyle='#774538';g.fillRect(0,0,2048,256)
    g.fillStyle='#ece3cd';g.fillRect(0,0,2048,9)
    g.strokeStyle='#eee6d4';g.lineWidth=7
    for(const x of [954,1094]){
      g.beginPath();g.arc(x,153,41,0,2*Math.PI);g.stroke()
    }
    g.beginPath()
    for(const [x,y] of [[954,153],[1028,153],[1080,99],[992,99],[954,153],[992,99],[1028,153],[978,77],[961,77]])g.lineTo(x,y)
    g.moveTo(1094,153);g.lineTo(1074,68);g.lineTo(1100,68);g.stroke()
  })
  cycle.wrapS=T.RepeatWrapping;cycle.repeat.x=4
  const path=new T.Mesh(new T.PlaneGeometry(62,2.1).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:cycle,roughness:.93}))
  path.position.set(31,.062,2.89);path.receiveShadow=true;root.add(path)
  scene.add(root)
}

// Rectify the upper stories of the yellow house in frame ee2ba5bd.
// Exclude cars, pedestrians and sky. The lower plinth is modeled separately.
export function colomboFront(group:T.Group,a:T.Vector2,b:T.Vector2,y:number,h:number){
  const width=a.distanceTo(b),wall=new T.Group()
  wall.position.set(b.x,y,b.y);wall.rotation.y=-Math.atan2(a.y-b.y,a.x-b.x)
  const details=batch()
  details.box(0xb5aa92,width,5.1,.16,width/2,.83,0)
  for(let i=0;i<8;i++){
    const u=(i+.5)*width/8
    const door=i%4===0
    details.box(0x383430,1.21,door?2.72:1.75,.11,u,door?1.34:1.83,.1)
    if(door){
      for(const side of [-1,1]){
        details.box(0x604536,.55,2.54,.06,u+side*.29,1.32,.19)
        for(let j=0;j<3;j++)details.box(0x382519,.44,.69,.053,u+side*.29,.52+j*.8,.237)
        details.box(0xc9a05d,.043,.24,.065,u+side*.091,1.32,.29)
      }
    }else{
      details.box(0x586365,1.11,1.61,.045,u,1.83,.173)
      for(let j=-4;j<=4;j++)details.box(0x242527,.029,1.74,.026,u+j*.127,1.83,.222)
      details.box(0xe4d5b9,1.42,.14,.31,u,.91,.14)
    }
    details.box(0xe4d5b9,1.46,.17,.22,u,2.75,.12)
  }
  const span=width*.5
  for(let i=0;i<2;i++){
    const geo=new T.PlaneGeometry(span,h-3.32,32,32)
    const uv=geo.attributes.uv
    for(let j=0;j<uv.count;j++){
      const u=uv.getX(j),v=uv.getY(j)
      const t=u/(1.95-.95*u)
      const x=(151+85*t)*(1-v)+(136+99*t)*v
      const row=(284+21*t)*(1-v)+(12+143*t)*v
      geo.attributes.position.setZ(j,relief.plaster[j]/1000)
      uv.setXY(j,x/800,1-row/600)
    }
    geo.computeVertexNormals()
    const panel=new T.Mesh(geo,photograph('colombo'))
    panel.position.set((i+.5)*span,3.32+(h-3.32)/2,.034)
    panel.receiveShadow=true;wall.add(panel)
    const mid=span*(i+.58)
    details.box(0xccc1aa,span*.48,.18,1.04,mid,3.43,.5)
    details.box(0x283335,span*.48,.055,.05,mid,4.39,.97)
    for(let k=0;k<=24;k++)details.box(0x313533,.025,.94,.033,mid+span*.48*(k/24-.5),3.93,.97)
  }
  details.add(wall,.89,.06)
  // Cell disposal owns meshes directly. Bake the frame into each mesh.
  wall.updateMatrix()
  for(const mesh of [...wall.children]){mesh.applyMatrix4(wall.matrix);mesh.userData.ownMaterial=true;group.add(mesh)}
}
