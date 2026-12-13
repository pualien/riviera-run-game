import * as T from 'three'
import {ground} from './roads'
import {paint} from './surfaces'
import {buoys,cablePoint,cones,gates,launchAt,launchLeg,shore,shuttleAt,stations} from './shore'
import {swell} from './tide'
import {wake} from './wake'
import type {State,Obstacle} from './types'

const {sin,cos,PI}=Math
const plaster=0xe6d4ad,navy=0x143540,copper=0xc36338,iron=0x263336,steel=0x8c9794,
  teal=0x28726c,gold=0xf2ac37,wood=0x865337,rust=0xa23d23,dark=0x29251f,cream=0xfff0cc
const up=new T.Vector3(0,1,0)
const shapes={
  block:new T.BoxGeometry(),pole:new T.CylinderGeometry(.5,.5,1,10),
  cone:new T.CylinderGeometry(.1,.5,1,12),rock:new T.IcosahedronGeometry(.5,1),
  hull:new T.BoxGeometry(1,1,1,1,1,16),
  ring:new T.TorusGeometry(.396,.103,6,14),ball:new T.SphereGeometry(.5,9,6)
}
// Cut both bows from a single set of sections. The two helms let the launch
// reverse at the landing without turning across the ferry berth.
const sections=shapes.hull.attributes.position
for(let i=0;i<sections.count;i++){
  const z=sections.getZ(i)*2
  sections.setX(i,sections.getX(i)*(1-.84*z**6))
}
shapes.hull.computeVertexNormals()
const facets=shapes.rock.attributes.position
for(let i=0;i<facets.count;i++){
  const x=facets.getX(i),y=facets.getY(i),z=facets.getZ(i)
  const r=1+sin(x*14+y*7-z*12)*.172
  facets.setXYZ(i,x*r,Math.min(.39,y*r),z*r)
}
shapes.rock.computeVertexNormals()

function breakwater(){
  const material=new T.MeshStandardMaterial({roughness:.85})
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 coastPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      coastPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `)
    s.fragmentShader='varying vec3 coastPos;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float stain=sin(coastPos.x*3.1+coastPos.z*5.4)*.07+sin(coastPos.x*16.-coastPos.z*18.)*.032;
        float wet=1.-smoothstep(-1.16,-.76,coastPos.y+stain);
        diffuseColor.rgb*=mix(vec3(1.+stain),vec3(.31,.43,.38),wet);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.24,wet);
      `)
  }
  return material
}
type Shape=keyof typeof shapes
type XYZ=[number,number,number]

// Each batch is independently visible (shutters, power, cabin, etc.) and
// contains just one instanced draw per primitive, including the fittings.
function batch(parent:T.Object3D,emissive=false){
  const root=new T.Group()
  parent.add(root)
  const mat=emissive?new T.MeshBasicMaterial({color:new T.Color(3.2,2.1,1.3)}):
    new T.MeshStandardMaterial({roughness:.72,metalness:.061})
  const buckets=new Map<Shape,{m:T.Matrix4,tint:number}[]>()
  const transform=new T.Object3D(),direction=new T.Vector3()
  function emit(shape:Shape,tint:number){
    transform.updateMatrix()
    if(!buckets.has(shape))buckets.set(shape,[])
    buckets.get(shape)!.push({m:transform.matrix.clone(),tint})
  }
  function part(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,shape:Shape='block',rx=0,ry=0,rz=0){
    transform.position.set(x,y,z);transform.scale.set(w,h,d)
    transform.rotation.set(rx,ry,rz,'YXZ')
    emit(shape,tint)
  }
  function pipe(a:XYZ,b:XYZ,width:number,tint:number){
    direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    transform.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
    transform.scale.set(width,direction.length(),width)
    transform.quaternion.setFromUnitVectors(up,direction.normalize())
    emit('pole',tint)
  }
  function build(){
    const color=new T.Color()
    for(const [shape,items] of buckets){
      const mesh=new T.InstancedMesh(shapes[shape],shape==='rock'?breakwater():mat,items.length)
      items.forEach(({m,tint},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setHex(tint))})
      mesh.castShadow=mesh.receiveShadow=!emissive
      root.add(mesh)
    }
    buckets.clear()
  }
  return {root,part,pipe,build}
}

function lettering(parent:T.Group,rows=8){
  const labels:{text:string,hue:string}[]=[],pos:number[]=[],uv:number[]=[],ids:number[]=[]
  return {sign(x:number,y:number,z:number,w:number,text:string,yaw=0,hue='#123844'){
    const idx=labels.length,u=idx%4/4,v=1-Math.floor(idx/4)/rows
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      const dx=(a-.5)*w
      pos.push(x+dx*cos(yaw),y+(b-.5)*w*.25,z-dx*sin(yaw));uv.push(u+.25*a,v-(1-b)/rows)
    }
    const n=idx*4
    ids.push(n,n+1,n+2,n,n+2,n+3)
    labels.push({text,hue})
  },build(){
    const map=paint(1024,64*rows,c=>{
      labels.forEach(({text,hue},i)=>{
        const x=i%4*256,y=Math.floor(i/4)*64
        c.fillStyle=hue;c.fillRect(x,y,256,64)
        c.lineWidth=2;c.strokeStyle='#e2b663';c.strokeRect(x+4,y+4,248,56)
        c.fillStyle='#ffefd2';c.font='bold 33px Arial';c.textAlign='center'
        c.fillText(text,x+128,y+44,233)
      })
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ids)
    parent.add(new T.Mesh(g,new T.MeshBasicMaterial({map})))
  }}
}

function paving(parent:T.Group){
  const grain=paint(512,512,c=>{
    c.fillStyle='#ddd0b7';c.fillRect(0,0,512,512)
    let seed=3965
    const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    for(let i=0;i<22000;i++){
      c.fillStyle=roll()>.5?'#4933223a':'#fff5db7c'
      c.fillRect(roll()*512,roll()*512,roll()*3.8,roll()*2.9)
    }
  })
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  const material=new T.MeshStandardMaterial({vertexColors:true,map:grain,bumpMap:grain,bumpScale:.012,roughness:.94})
  function lay(x0:number,x1:number,z0:number,z1:number){
    const g=new T.PlaneGeometry(x1-x0,z1-z0,x1-x0,z1-z0)
    g.rotateX(-PI*.5).translate((x0+x1)/2,0,(z0+z1)/2)
    const p=g.attributes.position,rgb:number[]=[],color=new T.Color()
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=ground(x,z)
      // The boardwalk is laid above the beach. Keep sand and water below
      // its planks rather than raising the terrain up the sides.
      p.setY(i,(x>=-93&&x<=-91&&z>30?ground(-90,z):y)+.017)
      g.attributes.uv.setXY(i,x/5,z/5)
      color.set(z>16?0xf9dfae:x> -82?0xb7af9d:0x87887f)
      const damp=1-.48*T.MathUtils.smoothstep(z,37,42)
      color.multiplyScalar((.89+.084*sin(x*.83+z*.44)+.056*sin(x*2+z*2.7))*damp).toArray(rgb,rgb.length)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals()
    const feet=new T.Mesh(g,material);feet.receiveShadow=true;parent.add(feet)
  }
  lay(-82,-47,-2,10);lay(-143,-82,-36,53)
}

function cinema(parent:T.Group){
  // Three original captioned stills. The world clock owns the projection
  // so pausing or restoring cannot advance the film independently.
  const frames=['The harbor falls quiet','A small light crosses the bay','The last boat comes home']
  const map=paint(512,288,()=>{})
  const c=map.image.getContext('2d')!
  const screen=new T.Mesh(new T.PlaneGeometry(10.24,5.76),new T.MeshBasicMaterial({map}))
  screen.position.set(-86.16,4.14,26);screen.rotation.y=-PI/2
  parent.add(screen)
  let previous=-1
  return (ticks:number,show:boolean)=>{
    screen.visible=show
    const frame=Math.floor(ticks/240)%3
    if(!show||frame===previous)return
    previous=frame
    const sky=c.createLinearGradient(0,0,0,161)
    sky.addColorStop(0,['#055d71','#503c70','#101b45'][frame])
    sky.addColorStop(1,['#f6b562','#bf5c65','#394775'][frame])
    c.fillStyle=sky;c.fillRect(0,0,512,288)
    c.fillStyle='#ffdb81';c.beginPath();c.arc(343,97+frame*33,33,0,PI*2);c.fill()
    c.fillStyle='#113845';c.fillRect(0,161,512,127)
    for(let i=0;i<85;i++){
      c.fillStyle=i%3?'#1e5763':'#955e53'
      c.fillRect((93*i)%512,162+i*23%79,(i%7)*7,2)
    }
    c.fillStyle='#0c2435'
    for(let i=0;i<9;i++)c.fillRect(i*20,112+i*7%34,21,81)
    c.fillRect(85,68,16,70)
    const x=31+frame*174
    c.fillStyle='#eac78b';c.fillRect(x,165,83,17);c.fillRect(x+17,150,44,15)
    c.fillStyle='#fc7235';c.fillRect(x+25,134,11,16)
    c.fillStyle='#fffdba';c.fillRect(x+58,152,8,7)
    c.fillStyle='#061521';c.fillRect(0,239,512,50)
    c.font='bold 24px Arial';c.textAlign='center';c.fillStyle='#fff5d5'
    c.fillText(frames[frame],256,272,490);map.needsUpdate=true
  }
}

export const coveTrees=[[-140,11],[-139,24],[-128,29],[-108,19],[-104,30],[-88,17],[-87,36],[-85,-18],[-139,-31]]
  .map(([x,z],i)=>[x,z,5.18+.68*sin(i*1.1)])

function launch(parent:T.Group){
  const {root,part,pipe,build}=batch(parent)
  root.name='Cove launch'
  const start=launchAt(0)
  root.position.set(start.x,-1.24,start.z)
  root.rotation.y=start.yaw
  const seat=new T.Object3D()
  seat.name='Launch seat'
  seat.position.set(-.604,1.20,-.94)
  seat.rotation.y=-PI/2
  root.add(seat)
  part(0,.15,0,2.88,1.56,9.3,teal,'hull')
  part(0,.32,0,2.9,.13,9.33,gold,'hull')
  part(0,.86,0,3.07,.23,9.49,iron,'hull')
  part(0,1.04,0,2.99,.19,9.43,cream,'hull')
  part(0,1.15,0,2.77,.04,9.21,wood,'hull')
  // Open saloon with a long canopy and a glazed wheelhouse at either end.
  part(0,3.08,0,2.78,.14,6.17,cream)
  part(0,3.19,0,2.85,.13,6.21,gold)
  part(0,3.29,0,2.55,.09,5.93,gold)
  part(0,3.66,0,.074,.74,.074,steel,'pole')
  part(0,4.04,0,.18,.26,.18,cream,'pole')
  for(const s of [-1,1]){
    part(0,1.62,s*2.35,2.36,.93,1.15,cream)
    part(0,2.51,s*2.35,2.32,.93,1.12,navy)
    part(0,2.55,s*2.96,2.29,.87,.13,0x284952,'block',-s*.17)
    part(0,2.55,s*3.03,.073,.93,.08,steel,'block',-s*.17)
    part(s*.69,1.54,0,.54,.16,2.88,wood)
    part(s*.89,1.77,0,.12,.58,2.88,teal)
    part(s*1.28,2.11,-s*.98,.75,.75,.75,0xf46223,'ring',0,PI/2)
    for(const z of [-2.95,-1.79,-.56,.56,1.79,2.95]){
      part(s*1.19,2.07,z,.077,1.91,.083,cream)
    }
    for(const side of [-1,1]){
      const x=side*1.25,z=s*3
      pipe([x,1.83,z],[x*.45,1.83,s*4.18],.064,steel)
      pipe([x*.45,1.83,s*4.18],[0,1.83,s*4.52],.064,steel)
      pipe([x*.45,1.83,s*4.18],[x*.45,1.15,s*4.18],.064,steel)
      pipe([x,1.85,z],[x,1.85,s*.56],.061,steel)
      pipe([x,1.6,s*2.3],[side*1.48,1,s*2.3],.043,dark)
      part(side*1.51,.85,s*2.3,.24,.87,.24,cream,'ball')
      part(side*1.24,3.32,s*2.88,.18,.17,.18,side*s<0?rust:teal,'pole')
    }
  }
  build()
  const wash=wake(parent,'Launch wash',1.22,3.73)
  return (s:State,time:number)=>{
    const b=launchAt(s.worldTick)
    root.position.set(b.x,-1.24+swell(b.x,b.z,time),b.z)
    const bank=.046*sin(2*(b.yaw-PI/2))
    root.rotation.set(.008*sin(1.7*time),b.yaw,.017*sin(1.3*time)+bank,'YXZ')
    wash(time,s.dusk,i=>{
      const tick=s.worldTick-i*6
      if(tick<0||Math.floor(tick/launchLeg)!==Math.floor(s.worldTick/launchLeg))return
      const a=launchAt(tick)
      return {x:a.x-4.1*sin(a.heading),z:a.z+4.1*cos(a.heading),heading:a.heading,speed:a.speed/14}
    })
  }
}

export function cove(scene:T.Scene,obstacles:Obstacle[]){
  const root=new T.Group();root.name='Cove and west promenade';scene.add(root)
  const stone=batch(root),closed=batch(root),fixed=batch(root),light=batch(root,true),
    cabin=batch(root),bird=batch(root),screenSeats=batch(root)
  const {part,pipe}=stone,{part:coach}=cabin
  const labels=lettering(root),{sign}=labels
  function block(x:number,y:number,z:number,w:number,h:number,d:number,tint:number){
    part(x,y,z,w,h,d,tint)
    obstacles.push({x,y,z,w,h,d})
  }
  paving(root)
  // Terraced retaining walls carry both uphill neighbourhoods to sea level.
  // Leave the ramp entrance open below the Market cable stop.
  for(let i=9;i<115;i++){
    const z=-225+i*4
    const x=Math.abs(z-4)<10?-53:z< -145?-94:z>109?-75:-62+3*sin(.07*z)
    const y=z< -106||z>88?-.25:ground(-49,z)-.35
    part((x-8)/2,y/2-1.6,z,-8-x,y+3.2,4.12,0x927c61)
    part(x,y-.13,z,.44,.28,4.16,plaster)
    if(Math.abs(z-4)>11){
      for(let j=0;j<3;j++){
        const w=2.2+sin(i+4*j)
        part(x-1-j, -.85+sin(i)*.27,z+j-1,w*1.72,w*1.38,w*1.91,j?0x8a7863:0x9d8c75,'rock',i*.43,j*.94)
      }
    }
  }
  // Keep the west channel clear astern of the ferry and below the cable.
  part(-54,-1.44,-191,80,2.72,.41,0x927c61)
  for(const [x,z,title] of [[-12.14,-196.4,'LAUNCH  →  COVE'],[-143.31,-28,'LAUNCH  →  PIER']] as const){
    for(const dir of [-1,1])part(x,-.06,z+dir*1.25,.17,5.91,.17,wood,'pole')
    part(x,2.54,z,.19,.88,3.17,navy)
    sign(x+.1,2.54,z,3.12,title,PI/2)
  }
  // Both landings sit level with the launch deck at mean water height.
  for(let i=0;i<30;i++)part(-12.2-i*.43,-.11,-196.19,.41,.19,2.34,wood)
  for(let i=0;i<24;i++)part(-144.68,-.11,-32.95+i*.43,3.31,.19,.41,wood)
  for(const n of [-1,0,1]){
    part(-18+n*6,-1.31,-197,.23,3.13,.23,teal,'pole')
    part(-146,-1.31,-28+n*4.74,.23,3.13,.23,teal,'pole')
  }
  const sail=launch(root)
  // Supported ramp down from the Market hairpin. Continuous collision uses
  // the same elevation function as the paving, tyres and feet.
  for(const z of [-1.89,9.89])for(let x=-82;x< -49;x++){
    const a=ground(x,z),b=ground(x+1,z)
    part(x+.5,(a+b)*.25-1,z,1.06,2+(a+b)*.5,.36,wood)
    if(z<0&&x>=-56&&x< -52)continue
    pipe([x,a+1,z],[x+1,b+1,z],.081,teal)
    pipe([x,a+.58,z],[x+1,b+.58,z],.044,iron)
    if(x%3===0)part(x,a+.53,z,.18,1.07,.21,wood)
  }
  for(const x of [-56,-52,-49])part(x,ground(x,-1.89)+.53,-1.89,.18,1.07,.21,wood)
  for(const z of [-1.55,9.55])part(-59,ground(-59,z)+2.71,z,.26,5.51,.27,teal)
  part(-59,11.27,4,.34,1.52,11.44,navy)
  sign(-58.81,11.27,4,6.17,'COVE   ·   BOATHOUSE',PI/2)
  sign(-59.19,11.27,4,6.17,'MARKET   ·   FERRY',-PI/2)
  for(const z of [-36,15.92]){
    for(let k=0;k<15;k++)part(-141+k*4.05,-1.13,z,4.09,2.18,.27,wood)
  }
  for(const x of [-142.89,-82.09]){
    for(let z=-35;z<16;z+=2)part(x,-1.18,z,.3,2.26,2,wood)
  }
  for(let i=0;i<18;i++){
    const x=-137+i*3.1
    part(x,.032,-29,.093,.019,9.31,plaster)
    part(x,.036,-34,.141,.02,.57,cream)
  }

  // Twin-bay boat workshop, both interiors accessible after reopening.
  block(-115.5,2.63,-34,23.5,5.26,.34,teal)
  for(const x of [-127,-104])block(x,2.63,-28,.31,5.26,12,teal)
  for(const x of [-127,-115.5,-104])block(x,2.66,-22,.48,5.32,.53,wood)
  for(const z of [-32,-28,-24])for(const x of [-126.71,-104.29]){
    part(x,2.74,z,.183,2.52,2.89,navy)
    for(let i=-1;i<=1;i++)part(x,2.76,z+i*.81,.24,2.7,.043,cream)
  }
  for(let i=0;i<2;i++){
    const x=-121.24+i*11.48
    closed.part(x,2.21,-22,11.08,4.46,.17,0x73432a)
    for(let k=-13;k<=13;k++){
      closed.part(x+k*.4,2.2,-21.89,.36,4.4,.091,k%3?0x76513a:0x936348)
    }
    for(const dir of [-1,1]){
      closed.part(x,2.19,-21.805,11.54,.172,.105,dark,'block',0,0,dir*.31)
      fixed.part(x+dir*4.98,2.15,-21.81,1.06,4.31,.24,teal)
      for(let j=0;j<15;j++)fixed.part(x+dir*4.98,.17+j*.28,-21.656,1.02,.16,.11,navy)
    }
    for(const z of [-32,-28,-24]){
      part(x,4.57,z,10.94,.27,.25,wood)
      fixed.part(x,4.38,z,4.74,.082,.23,cream)
    }
    part(x,2.2,-33.5,6.88,2.49,.12,wood)
    for(let k=0;k<12;k++){
      part(x-2.95+k*.53,2.76,-33.36,.117,1.15,.095,steel)
      part(x-2.95+k*.53,2.11,-33.35,.17,.42,.125,k%2?rust:navy)
    }
    block(x,.55,-32.85,7.36,1.1,1.33,navy)
    part(x,1.21,-32.85,7.47,.125,1.47,wood)
    for(let k=-3;k<=3;k++){
      part(x+k*.99,.69,-32.14,.91,.72,.106,teal)
      part(x+k*.99,.82,-32.05,.44,.061,.116,steel)
    }
  }
  part(-115.5,4.96,-22,23.41,1.11,.38,navy)
  for(const dir of [-1,1]){
    part(-115.5,6.02,-28+dir*3.28,24.51,.28,6.99,rust,'block',dir*.244)
    for(let k=0;k<52;k++)part(-127.48+k*.47,6.16,-28+dir*3.28,.074,.114,7.06,copper,'block',dir*.244)
  }
  part(-115.5,6.98,-28,24.73,.27,.27,copper)
  part(-115.5,5.44,-21.02,12.76,2.22,.31,navy)
  sign(-115.5,5.45,-20.836,8.52,'OLD BOATHOUSE')
  for(const x of [-111,-124])part(x,3.98,-21.46,3.96,1.05,.21,navy)
  sign(-111,3.98,-21.31,3.81,'GARAGE')
  sign(-124,3.98,-21.31,3.81,'OFFICE')
  block(-124,.54,-20.56,3.9,1.09,1.11,wood)
  part(-124,1.126,-20.56,4.06,.12,1.31,plaster)
  part(-124.73,1.27,-20.78,.53,.21,.4,navy)
  part(-122.72,1.225,-20.39,.45,.071,.51,cream)
  for(const x of [-103.41,-100.59])block(x,1.41,-20.5,.19,2.84,.22,wood)
  block(-102,1.52,-20.49,2.91,2.02,.151,teal)
  part(-102,2.74,-20.49,3.5,.13,.98,copper,'block',.137)
  sign(-102,2.2,-20.398,2.62,'PUBLIC JOBS')
  for(let i=0;i<3;i++){
    part(-102.84+i*.84,1.31,-20.38,.69,.88,.041,cream,'block',0,0,(i-1)*.063)
    sign(-102.84+i*.84,1.61,-20.337,.62,['CHAIRS','PROJECTOR','CIRCUIT'][i],0,'#a13e25')
    for(let k=1;k<5;k++)part(-102.89+i*.84,1.61-k*.131,-20.34,.41+.11*sin(k+i),.026,.021,wood)
  }

  // A public kiosk and a sheltered sandy shore.
  block(-118,.54,25.32,6.12,1.08,1.09,teal)
  part(-118,1.14,25.32,6.45,.14,1.48,wood)
  for(const x of [-121,-115])for(const z of [25,28.92])block(x,1.56,z,.14,3.12,.14,wood)
  block(-118,1.34,28.93,6,2.68,.17,navy)
  part(-118,3.1,26.99,6.92,.17,5.66,wood)
  for(let i=0;i<15;i++)part(-121.23+i*.46,2.89,24.22,.465,.52,.133,i%2?gold:cream)
  sign(-118,2.42,24.081,4.11,'COVE KIOSK',PI)
  for(let i=0;i<7;i++)part(-120.2+i*.71,1.46,25.57,.48,.52,.48,i%2?gold:rust,'pole')
  for(const [x,z] of [[-126,32],[-107,33],[-103,36],[-131,27]]){
    const y=ground(x,z)
    block(x,1.21+y,z,.098,2.42,.098,wood)
    part(x,2.31+y,z,4.11,.98,4.11,x%2?rust:teal,'cone')
    part(x,2.43+y,z,3.27,.79,3.27,cream,'cone')
    part(x,2.56+y,z,2.2,.56,2.2,x%2?rust:teal,'cone')
    part(x+1,y+.075,z,1.04,.031,2.36,x%2?cream:copper,'block',.077)
  }
  for(const dir of [-1,1]){
    for(let i=0;i<65;i++){
      const x=-112.5+dir*(27.6+1.4*sin(i*1.67)),z=23+i*.82
      const size=2.72+sin(i*1.29)
      const rock=[0x89745f,0x9e8e78,0x6b6660,0x998474,0x7d695b][i%5]
      part(x,-1.04+sin(i)*.45,z,size*(1.4+.22*cos(i)),size*(1.12+.31*sin(i*.7)),size*1.57,rock,'rock',i*.43,i*1.03)
    }
    for(let j=0;j<10;j++)part(-112+dir*24,-1.21,44+j*2.94,.36,.33,.36,j%2?cream:rust,'ball')
    part(-92+dir*.56,-1.16,48,.083,3.97,.083,steel,'pole')
    part(-92+dir*.56,.795,47.41,.083,.083,1.27,steel)
  }
  for(let i=0;i<10;i++)part(-92,.151-i*.282,48,1.18,.061,.103,teal)
  block(-90.93,.36,47.22,.096,2.18,.096,wood)
  sign(-91.89,1.32,47.24,2.1,'EXIT',0)
  for(let j=0;j<7;j++){
    const z=34.81+1.91*j
    part(-92,-.127,z,2.19,.25,1.881,wood)
    for(const s of [-1,1])part(-92+s*.92,-1.15,z,.14,2.66,.14,wood,'pole')
  }
  for(let k=0;k<17;k++)part(-136+k*3,-1.217,71.62,.39,.39,.39,k%2?cream:rust,'ball')
  const markers=buoys.map(({x,z},i)=>{
    const b=batch(root),label=lettering(b.root,1)
    b.root.name='Swim buoy '+(i+1)
    b.root.position.set(x,-1.24,z)
    b.part(0,.35,0,1.29,1.42,1.29,i?gold:rust,'ball')
    b.part(0,.56,0,1.27,.19,1.27,cream,'pole')
    b.part(0,1.41,0,.12,1.36,.12,navy,'pole')
    for(const a of [0,PI])label.sign(0,1.92,.075*cos(a),1.72,'BUOY '+(i+1),a)
    b.build();label.build()
    return b.root
  })
  const trail=wake(root,'Swim trail',.34,1.3)
  block(-135,ground(-135,37)+.81,38,2.06,1.62,.24,wood)
  sign(-135,ground(-135,37)+1.21,37.87,2.02,'TERN POINT',PI)
  // Outdoor picture house with reversible power and restoration changes.
  block(-86,4.08,26,.29,6.18,10.63,dark)
  for(const z of [20.86,31.14])block(-86,3.62,z,.34,7.24,.34,teal)
  for(let i=0;i<2;i++)for(let j=0;j<4;j++){
    const z=21.9+j*2+(j>=2?2:0),x=-97.4+i*4
    // Leave the shins clear of the leading edge and the boots on the sand.
    // Cedar slats, two steel brackets and a pair of brass rivets per slat.
    for(let n=0;n<4;n++){
      const y=.50+n*.148,tint=n%2?copper:wood
      screenSeats.part(x-.286+n*.128,.387,z,.121,.068,1.51,tint)
      screenSeats.part(x-.41,y,z,.082,.135,1.51,tint)
      for(const k of [-.64,.64])screenSeats.part(x-.365,y,z+k,.009,.019,.019,gold)
    }
    for(const k of [-.64,.64]){
      screenSeats.part(x-.107,.328,z+k,.56,.056,.054,iron)
      screenSeats.part(x-.413,.497,z+k,.062,.987,.051,iron)
      screenSeats.part(x+.073,.169,z+k,.054,.336,.054,iron)
    }
  }
  sign(-86.19,7.34,26,4.07,'CINEMA DEL MARE',-PI/2)
  const project=cinema(root)
  // The cutout foliage and branching trunks share the street tree material.
  for(const [x,z] of coveTrees){
    const y=ground(x,z)
    obstacles.push({x,y:y+1.6,z,w:.55,h:3.2,d:.55})
    part(x,y+.21,z,1.52,.41,1.52,wood,'pole')
    part(x,y+.39,z,1.62,.11,1.62,copper,'pole')
    part(x,y+.451,z,1.46,.06,1.46,dark,'pole')
  }
  for(const x of [-139,-127,-115,-103,-91]){
    block(x,2.52,13.61,.16,5.04,.16,iron)
    part(x,5.04,13.61,.83,.31,.83,teal,'cone')
    light.part(x,4.83,13.61,.45,.48,.45,cream,'ball')
    if(x> -139)for(let k=0;k<4;k++){
      const z=13.61,a=k/4,b=a+.25
      pipe([x-12*a,4.78-.71*sin(a*PI),z],[x-12*b,4.78-.71*sin(b*PI),z],.037,iron)
      light.part(x-12*a,4.62-.71*sin(a*PI),z,.19,.3,.19,gold,'ball')
    }
  }
  // Alternate gate markers and a marked start line in the public yard.
  for(const {x,z} of cones){
    part(x,.053,z,.69,.081,.69,dark)
    part(x,.42,z,.54,.79,.54,rust,'cone')
    part(x,.46,z,.306,.16,.306,cream,'cone')
  }
  for(const [i,{x,z}] of gates.entries()){
    const yaw=i===0?PI:i<=2?PI/2:0
    const p=cones[i*2+1]
    part(p.x,.71,p.z,.069,1.44,.069,iron)
    sign(p.x,1.46,p.z,1.84,'GATE '+(i+1),yaw)
    for(let j=-3;j<=3;j++)part(x+j*cos(yaw),.035,z-j*sin(yaw),.52,.012,.14,plaster,'block',0,yaw)
  }
  part(shore.practice.x,.035,shore.practice.z,7.37,.011,.14,gold)
  // Cable-operated town shuttle, with three permanent, accessible stations.
  for(const [i,stop] of stations.entries()){
    const x=stop.xCar,z=stop.zCar,h=ground(stop.x,stop.z)
    part(x,h-.16,z,3.68,.32,3.74,teal)
    part(x,h*.5-1.11,z,1.59,h+1.86,1.78,steel,'pole')
    for(const a of [-1,1]){
      part(x+1.58*a,h+1.74,z-1.55,.14,3.48,.14,teal)
      sign(x,h+3.36,z+a*1.765,3.61,'FREE SHUTTLE',a>0?0:PI)
    }
    part(x,h+3.26,z,3.86,.19,3.38,cream)
    part(x,h+3.36,z,3.96,.79,3.51,navy)
    part(x,h+3.776,z,4.11,.064,3.67,teal)
    sign(x+1.995,h+3.36,z,3.25,'FREE SHUTTLE',PI/2)
    const fractions=[0,.103,...Array.from({length:11},(_,k)=>.103+.794*(k+1)/12),.897,1]
    for(const [j,f] of fractions.entries()){
      const p=cablePoint(i,f)
      if(j>0){
        const q=cablePoint(i,fractions[j-1])
        pipe([p.x,p.y+3.78,p.z],[q.x,q.y+3.78,q.z],.059,iron)
      }
      if(f===.103||f===.897){
        part(p.x+2,p.y/2,p.z,.56,p.y+8,.56,steel,'pole')
        part(p.x+1,p.y+3.94,p.z,4.63,.32,.49,teal)
      }
    }
  }
  coach(0,.41,0,2.49,.81,2.55,copper)
  coach(0,1.51,0,2.36,1.39,2.46,0x20404b)
  coach(0,2.25,0,2.61,.17,2.64,cream)
  coach(0,2.94,0,.189,1.76,.188,iron)
  coach(0,3.74,0,1.74,.178,.43,steel)
  coach(0,.014,0,2.27,.138,2.32,iron)
  coach(0,.49,1.294,1.26,.31,.098,teal)
  for(let j=-4;j<=4;j++)coach(j*.14,.47,1.354,.081,.217,.045,steel)
  for(const s of [-1,1]){
    coach(0,.83,s*1.275,2.52,.11,.081,cream)
    coach(0,1.99,s*1.253,2.52,.11,.081,teal)
    coach(0,1.46,s*1.256,.063,1.25,.076,steel)
    coach(0,1.78,s*1.253,2.32,.031,.051,steel)
    coach(s*1.23,.38,s*1.278,.147,.122,.073,gold)
    coach(s*1.204,1.72,0,.079,.041,2.45,steel)
    coach(s*1.221,.45,0,.096,.76,1.13,teal)
    coach(s*1.266,.52,0,.075,.29,.057,steel)
    for(const n of [-1,1]){
      coach(s*1.208,1.13,.596*n,.114,2.11,.062,steel)
      coach(s*.928,.47,s*1.31,.24,.191,.144,cream,'pole',PI/2)
      coach(s*.66,2.396,n*.756,.45,.133,.46,steel)
      coach(s*.84,3.77,n*.21,.19,.33,.33,dark,'pole',0,0,PI/2)
    }
    coach(0,.18,s*1.29,2.41,.156,.06,teal)
    coach(s*1.23,.81,0,.11,.12,2.56,cream)
    for(const n of [-1,0,1])coach(s*1.17,1.46,n*1.18,.101,1.48,.12,cream)
  }
  // Terns shelter on the western breakwater and lift as the cabin arrives.
  for(let i=0;i<12;i++){
    const x=sin(i*1.25)*1.33,z=i*.754
    part(-140+x,.39,39+z,2.17,1.84,1.91,i%3?0x867865:0x7d695b,'rock',0,i)
    part(-140+x,1.212,39+z,.34,.291,.34,wood,'ring',PI/2)
    bird.part(x,0,z,.16,.17,.42,cream,'ball')
    bird.part(x,.072,z-.186,.139,.111,.14,navy,'ball')
    bird.part(x,.057,z-.253,.042,.034,.148,rust)
  }
  const wing=new T.InstancedMesh(new T.BoxGeometry(.37,.036,.097),new T.MeshStandardMaterial({color:cream}),24)
  const hinge=new T.Object3D()
  wing.instanceMatrix.setUsage(T.DynamicDrawUsage)
  wing.frustumCulled=false
  bird.root.add(wing)
  for(const b of [stone,closed,fixed,light,cabin,bird,screenSeats])b.build()
  labels.build()
  return (s:State,open:boolean,stage:number,enabled=true)=>{
    root.visible=enabled
    if(!enabled)return
    closed.root.visible=!open
    fixed.root.visible=open
    light.root.visible=stage>0&&s.dusk
    screenSeats.root.visible=stage>1
    project(s.worldTick,stage>1&&s.dusk)
    const car=shuttleAt(s.worldTick)
    cabin.root.position.set(car.x,car.y,car.z)
    const t=s.worldTick/60
    sail(s,t)
    markers.forEach((g,i)=>{
      const {x,z}=buoys[i]
      g.position.set(x,-1.24+swell(x,z,t),z)
      g.rotation.x=.066*sin(t*1.61+i)
      g.rotation.z=.041*cos(t*1.34+i)
    })
    trail(t,s.dusk,i=>s.shore.swim>0?s.shore.trail?.[i]:undefined)
    bird.root.visible=s.foot.x< -16
    if(!bird.root.visible)return
    const lift=.5+.5*cos(Math.min(1,Math.abs(t%72-48)/9)*PI)
    bird.root.position.set(-140+6*sin(PI*lift),1.31+lift*(6+.22*sin(t*4.4)),39+lift*18)
    bird.root.rotation.y=lift*PI*2
    for(let i=0;i<12;i++){
      const angle=.13+Math.min(1,lift*8)*(.24+.78*sin(t*17+i*2.39))
      for(const side of [-1,1]){
        hinge.position.set(sin(i*1.25)*1.33+side*.178*cos(angle),.061+.178*sin(angle),i*.754)
        hinge.rotation.set(0,side*.14,side*angle)
        hinge.updateMatrix()
        wing.setMatrixAt(i*2+(side===1?1:0),hinge.matrix)
      }
    }
    wing.instanceMatrix.needsUpdate=true
  }
}
