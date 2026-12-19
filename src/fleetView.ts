import * as T from 'three'
import {batch,wheel} from './bikes'
import {makeCar} from './motorpool'
import {craft} from './aircraft'
import {damage} from './imperiaCareer'
import type {Vehicle} from './fleet'
import type {Visit} from './imperia'

const dark=0x20232b,glass=0x193446,metal=0xb6bcb9,white=0xfff3d9,wood=0x974921
const sides=[-1,1],point=(y:number,z:number,x=0)=>new T.Vector3(x,y,z)
type Parts=ReturnType<typeof batch>

function wheels(root:T.Group,p:Parts,f:Vehicle){
  const {color:c,id,pedal}=f,scooter=id==='scooter',cargo=id==='cargo'
  const radius=scooter?.268:pedal?.345:.325,front=cargo?-1.25:scooter?-.674:pedal?-.58:-.71
  const pair=sides.map(s=>{
    const w=pedal?new T.Group():wheel(true)
    if(pedal){
      const rim=batch(),t=id==='mtb'?.04:.022
      rim.append(new T.TorusGeometry(radius-t,t,8,36).rotateY(Math.PI/2),dark)
      rim.append(new T.TorusGeometry(radius-2*t,.013,6,36).rotateY(Math.PI/2),metal)
      for(let j=0;j<20;j++)rim.rail(metal,.003,point(0,0),point(Math.cos(j*Math.PI/10)*(radius-2*t),Math.sin(j*Math.PI/10)*(radius-2*t)))
      rim.add(w)
    }else w.scale.setScalar(radius/.268)
    w.position.set(0,radius,s<0?front:pedal?.51:.65)
    root.add(w)
    return w
  })
  const fork=point(.92,-.38),seat=point(pedal?.91:.76,.15),crank=point(.32,.03)
  const tube=pedal?.025:.041
  for(const s of sides){
    const axle=pair[1].position.clone()
    axle.x=s*(pedal?.052:.115)
    p.rail(c,tube*.7,axle,seat)
    p.rail(metal,tube*.7,axle,crank)
    const hub=pair[0].position.clone()
    hub.x=axle.x
    p.rail(metal,tube*.8,hub,cargo?point(.75,-1.2):fork)
    p.rail(dark,.022,point(1.05,-.4,s*.18),point(1.05,-.4,s*.34))
  }
  p.rail(c,tube,crank,fork)
  p.rail(c,tube,crank,seat)
  p.rail(metal,.022,fork,point(1.05,-.4))
  p.rail(metal,.019,point(1.05,-.4,-.23),point(1.05,-.4,.23))
  p.oval(id==='cafe'||id==='town'?wood:dark,pedal?.09:.17,.055,pedal?.15:.34,0,seat.y,.16)
  if(pedal){
    p.rail(c,tube,id==='town'?crank:point(.79,.12),point(.87,-.38))
    p.rail(metal,.09,point(.32,.03,.044),point(.32,.03,.055))
    if(cargo||id==='town'){
      p.box(wood,cargo?.57:.36,.29,cargo?.64:.29,0,cargo?.6:.97,cargo?-.79:-.64,.04)
      p.box(0x482c18,cargo?.51:.31,.02,cargo?.58:.24,0,cargo?.74:1.11,cargo?-.79:-.64)
    }
    if(id==='mtb')p.rail(dark,.055,point(.45,.05),point(.78,-.29))
    if(id==='road')for(const s of sides)p.append(new T.TorusGeometry(.09,.016,8,16,Math.PI).rotateY(Math.PI/2).rotateX(-Math.PI/2),dark,.26*s,.96,-.41)
  }else{
    p.oval(c,.22,.21,.38,0,.57,.39)
    p.oval(c,.21,scooter?.38:.19,scooter?.12:.35,0,.71,scooter?-.52:-.24)
    p.oval(white,.102,.087,.07,0,.96,-.55)
    p.box(0xde3122,.18,.07,.07,0,.64,.77,.02)
    p.rail(metal,.061,point(.29,.1,.2),point(.44,.9,.2))
    if(!scooter)p.box(id==='sport'?c:dark,.36,.33,.45,0,.44,0,.07)
    if(id==='sport'||id==='rally')p.oval(glass,.216,.22,.13,0,1.02,-.52)
    if(id==='rally')for(const s of sides)p.box(white,.23,.35,.47,s*.29,.61,.49,.04)
  }
  return (v:Pick<Visit,'steer'|'travel'>)=>{
    pair[0].rotation.y=-v.steer
    for(const w of pair)w.rotation.x=-v.travel/radius
  }
}

function vessel(root:T.Group,p:Parts,{id,color:c}:Vehicle){
  const yacht=id==='yacht',rib=id==='rib',fishing=id==='gozzo'
  const trim=fishing||id==='speed'?wood:white
  // Loft the keel, chine, waterline stripe and gunwale through transverse
  // sections. Gozzo has a narrower stern, the planing hulls a flat transom.
  const stations=[[-3.86,.025,1.21],[-3.5,.49,1.11],[-3.05,.82,1.01],[-2.45,1.02,.92],
    [-1.6,1.17,.85],[0,1.24,.82],[1.73,1.2,.82],[2.75,fishing?.87:1.13,.83],
    [3.36,fishing?.45:1.05,.84],[3.57,fishing?.17:.98,.85]]
  const panel=(a:T.Vector3,b:T.Vector3,d:T.Vector3,e:T.Vector3,tint:number)=>{
    const g=new T.BufferGeometry().setFromPoints([a,b,d,d,b,e])
    g.computeVertexNormals()
    p.append(g,tint)
  }
  const section=([z,w,h]:number[],s:number)=>[
    point(-.54,z),point(-.19,z,s*w*.75),point(.17,z,s*w*.91),
    point(.234,z,s*w*.93),point(h-.09,z,s*w),point(h,z,s*w),point(h,z,0)
  ]
  const colors=[dark,c,white,c,metal,trim]
  for(let i=1;i<stations.length;i++){
    for(const s of sides){
      const a=section(stations[i-1],s),b=section(stations[i],s)
      const [left,right]=s>0?[b,a]:[a,b]
      for(let j=0;j<colors.length;j++)panel(left[j],right[j],left[j+1],right[j+1],colors[j])
      p.rail(white,.029,a[5],b[5])
      if(!rib)for(let k=1;k<7;k++)
        p.rail(0x71442b,.009,a[5].clone().lerp(a[6],k/7),b[5].clone().lerp(b[6],k/7))
    }
  }
  for(const s of sides){
    const row=s>0?stations.at(-1)!:stations[0],a=section(row,-s),b=section(row,s)
    for(let j=0;j<5;j++)panel(a[j],b[j],a[j+1],b[j+1],colors[j])
    p.rail(metal,.028,point(.89,2.7,s*.91),point(.89,2.99,s*.91))
    p.rail(metal,.037,point(.84,2.84,s*.91),point(.91,2.84,s*.91))
  }
  p.box(white,1.94,.13,4.52,0,.873,0,.056)
  if(!rib&&!fishing){
    p.box(wood,1.96,.11,.44,0,.28,3.73,.049)
    for(let i=-5;i<=5;i++)p.box(metal,.011,.014,.39,i*.164,.341,3.74)
    for(const s of sides){
      p.rail(metal,.032,point(.25,3.69,s*.78),point(.61,3.53,s*.78))
      p.box(metal,.22,.07,.092,s*.56,.53,3.589,.025)
    }
    p.box(dark,.5,.133,.035,0,.55,3.584)
  }
  for(const s of sides){
    if(rib)p.oval(c,.32,.32,3.29,s*1.04,.63,0)
    p.rail(metal,.023,point(1.14,-2,s*.91),point(1.14,2,s*.91))
    for(const z of [-2,0,2])p.rail(metal,.021,point(.69,z,s*.91),point(1.14,z,s*.91))
    p.box(rib?dark:trim,.77,.41,.49,s*.45,1.07,.75,.1)
    if(rib)p.box(dark,.49,.87,.61,s*.35,.7,3.25,.13)
  }
  if(yacht){
    root.scale.setScalar(1.78)
    p.box(white,1.87,.62,3.61,0,1.16,0,.2)
    p.box(glass,1.78,.65,2.7,0,1.65,.08,.23)
    p.box(white,1.97,.16,3.13,0,2,.19,.07)
    p.oval(white,.65,.31,.89,0,2.13,.14)
    p.rail(metal,.035,point(2,.7),point(2.94,.99))
  }else if(fishing){
    p.rail(wood,.06,point(.8,1.77),point(3.2,1.77))
    p.rail(wood,.04,point(2.61,1.77,-1),point(2.61,1.77,1))
    for(let i=0;i<3;i++)p.box(wood,.88,.25,.48,0,1.04+i*.25,-1,.025)
  }else{
    p.box(glass,1.64,.47,.087,0,1.15,-.61,.04,.32)
    p.box(wood,1.61,.21,.33,0,1,-.46,.06)
    p.append(new T.TorusGeometry(.164,.019,7,28).rotateX(-.52),dark,-.41,1.13,-.24)
    for(const s of sides){
      p.box(white,.73,.48,.14,s*.433,1.21,.97,.061,-.19)
      p.box(wood,.63,.3,.037,s*.433,1.21,1.05,.016,-.19)
      p.rail(metal,.022,point(1.38,-.54,s*.79),point(.94,-.68,s*.79))
    }
    p.rail(metal,.022,point(1.38,-.54,-.79),point(1.38,-.54,.79))
  }
}

function flyer(root:T.Group,p:Parts,f:Vehicle){
  const {id,color:c}=f
  if(id==='float'||id==='twin'){
    const model=craft(id==='float',c)
    model.root.visible=true
    root.add(model.root)
    return (v:Visit)=>model.rotors.forEach(r=>r.rotation.z=v.tick*.81)
  }
  const rotor=new T.Group(),blades=batch()
  root.add(rotor)
  if(f.category==='Helicopters'){
    const small=id==='trainer'
    if(small)root.scale.setScalar(.78)
    if(id==='lux')root.scale.setScalar(1.14)
    p.oval(c,1.04,1.18,2.49,0,0,-.52)
    p.oval(glass,1.01,1.01,1.63,0,.12,-1.52)
    p.oval(c,.71,.55,1.56,0,.89,.16)
    p.rail(c,.22,point(0,1),point(.62,6))
    p.box(c,.16,1.94,.67,0,1.05,5.85,.075,.29)
    p.box(white,2.13,.12,.51,0,.6,4.49,.045)
    for(const s of sides){
      p.rail(white,.055,point(-1.43,-2,s),point(-1.43,1.48,s))
      for(const z of [-1.12,.64])p.rail(metal,.054,point(-.49,z,s*.57),point(-1.43,z,s))
      if(!small)p.box(glass,.09,.75,1.15,s*.99,.17,-.27,.042)
    }
    p.rail(metal,.093,point(1,0),point(1.78,0))
    rotor.position.y=1.77
    for(let j=0;j<(small?1:2);j++)blades.append(new T.BoxGeometry(11,.052,.23).rotateY(j*Math.PI/2),dark)
    const tail=new T.Mesh(new T.BoxGeometry(.06,1.84,.12),new T.MeshStandardMaterial({color:white}))
    tail.position.set(.26,1,5.85);root.add(tail)
    blades.add(rotor)
    return (v:Visit)=>{rotor.rotation.y=v.tick*.48;tail.rotation.x=v.tick*.96}
  }
  const jet=id==='jet'
  if(jet)root.scale.setScalar(1.52)
  p.oval(c,.83,.83,4.97,0,0,0)
  p.oval(glass,.63,.52,1.16,0,.38,jet?-3.04:-1)
  p.box(c,.16,2.25,1.4,0,1.02,3.95,.07,.43)
  p.box(white,4.46,.13,1.14,0,jet?2:.21,4,.059)
  for(const s of sides){
    p.append(new T.BoxGeometry(5.7,.16,1.53).rotateY(jet?-s*.49:0),c,s*2.6,-.38,jet?.66:-.97)
    if(jet){
      p.rail(metal,.41,point(.36,1.56,s),point(.36,3.43,s))
      p.rail(dark,.33,point(.36,3.43,s),point(.36,3.48,s))
      for(let i=0;i<6;i++)p.oval(glass,.09,.14,.12,s*.79,.12,i*.51-1.6)
    }else{
      p.box(white,5.4,.14,1.51,s*2.7,1.44,-1,.06)
      for(const z of [-1.46,-.57])p.rail(metal,.045,point(-.38,z,s*4),point(1.44,z,s*4))
    }
  }
  if(!jet){
    blades.box(wood,.15,3.42,.09,0,0,0,.04)
    blades.add(rotor);rotor.position.z=-4.89
  }
  return (v:Visit)=>{rotor.rotation.z=v.tick*.68}
}

export function streetScooter(f:Vehicle){
  const root=new T.Group(),parts=batch()
  const animate=wheels(root,parts,f)
  parts.add(root,.29)
  return {root,animate}
}

export function buildRide(f:Vehicle){
  const root=new T.Group(),p=batch()
  root.name=f.name
  let body:T.Group|undefined
  let animate:(v:Visit,dusk:boolean)=>void=()=>{}
  if(f.bike)animate=wheels(root,p,f)
  else if(f.boat)vessel(root,p,f)
  else if(f.air)animate=flyer(root,p,f)
  else {
    const car=makeCar(f.id==='trail'?'pickup':f.id==='rosso'?'coupe':'sedan',f.color)
    body=car.body
    root.add(car.root)
    if(f.id==='rosso'){
      // Rear valance, diffuser vanes and a louvred engine cover.
      p.box(dark,1.44,.137,.16,0,.24,2.067,.03)
      for(let j=-3;j<=3;j++)p.box(0x36393b,.021,.144,.27,j*.126,.191,2.046,.009,-.15)
      for(const s of sides){
        p.box(dark,.062,.105,1.75,s*.907,.228,0,.025)
        p.box(dark,.093,.132,.276,s*.785,.954,1.867,.024)
        for(let i=0;i<5;i++)p.box(dark,.32,.018,.024,s*.46,.872,1.68+i*.036)
      }
    }
    if(f.id==='mini')root.scale.set(.87,1,.71)
    if(f.id==='trail'||f.id==='estate'){
      const h=f.id==='trail'?1.72:1.45
      p.box(glass,1.56,h-.91,1.38,0,(h+.91)/2,1.15,.12)
      p.box(f.color,1.66,.1,1.72,0,h,1,.045)
      for(const s of sides)p.box(f.color,.1,h-.9,.14,s*.76,(h+.9)/2,1.74,.04)
    }
    animate=(v,dusk)=>car.update(v.travel,v.steer,v.car.speed<0,damage(v)/100,dusk,v.tick)
  }
  if(!['mini','float','twin'].includes(f.id))p.add(body??root,.29)
  return {root,body,animate,dispose(){
    root.removeFromParent()
    root.traverse(o=>{
      if(o instanceof T.InstancedMesh)o.dispose()
      if(o instanceof T.Mesh){
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }}
}
