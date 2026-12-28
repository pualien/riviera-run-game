import {fairing,brakeDisc} from './motorcycle'
import {finishVehicle} from './vehicleFinish'
import * as T from 'three'
import {batch,wheel} from './bikes'
import {fleetCar} from './motorpool'
import {craft} from './aircraft'
import {visibleCrush,damage} from './imperiaCareer'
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
  const bars=batch()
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
    bars.rail(dark,.019,point(0,0,s*.18),point(0,0,s*.34))
    bars.rail(metal,.019,point(0,0,s*.338),point(0,0,s*.348))
    bars.box(0x282b30,.052,.059,.073,s*.187,0,0,.013)
    bars.box(s>0?0xc8341c:0x858585,.026,.015,.013,s*.187,.026,.021,.005)
    bars.rail(metal,.007,point(.003,-.021,s*.189),point(.005,-.069,s*.238))
    bars.rail(metal,.006,point(.005,-.069,s*.238),point(.004,-.05,s*.322))
    bars.oval(metal,.009,.009,.009,s*.322,.004,-.05)
    for(let i=0;i<8;i++)bars.append(new T.TorusGeometry(.019,.0009,5,16).rotateY(Math.PI/2),0x38393b,s*(.22+i*.015),0,0)
  }
  p.rail(c,tube,crank,fork)
  p.rail(c,tube,crank,seat)
  p.rail(metal,.022,fork,point(1.05,-.4))
  bars.rail(metal,.016,point(0,0,-.23),point(0,0,.23))
  for(const s of sides){
    bars.box(dark,.031,.051,.041,s*.052,0,0,.008)
    bars.rail(metal,.007,point(.024,0,s*.052),point(.03,0,s*.052))
  }
  const handle=bars.add(root,.34,.45)
  handle.position.set(0,1.05,-.4)
  handle.name='Handlebars'
  if(pedal)p.oval(id==='town'?wood:dark,.09,.055,.15,0,seat.y,.16)
  if(pedal){
    p.rail(c,tube,id==='town'?crank:point(.79,.12),point(.87,-.38))
    p.append(new T.TorusGeometry(.088,.008,8,36).rotateY(Math.PI/2),metal,.067,.32,.03)
    for(const s of sides){
      p.rail(dark,.004,point(.32+s*.088,.03,.067),point(radius+s*.043,.51,.067))
      p.rail(metal,.013,point(.32,.03,s*.067),point(.32+s*.145,.03,s*.067))
      p.box(dark,.103,.024,.063,s*.119,.32+s*.145,.03,.006)
    }
    p.rail(metal,.043,point(radius,.51,.052),point(radius,.51,.073))
    if(cargo||id==='town'){
      p.box(wood,cargo?.57:.36,.29,cargo?.64:.29,0,cargo?.6:.97,cargo?-.79:-.64,.04)
      p.box(0x482c18,cargo?.51:.31,.02,cargo?.58:.24,0,cargo?.74:1.11,cargo?-.79:-.64)
    }
    if(id==='mtb')p.rail(dark,.055,point(.45,.05),point(.78,-.29))
    if(id==='road')for(const s of sides)p.append(new T.TorusGeometry(.09,.016,8,16,Math.PI).rotateY(Math.PI/2).rotateX(-Math.PI/2),dark,.26*s,.96,-.41)
  }else fairing(p,f,front,radius)
  for(const w of pair)brakeDisc(w,pedal)
  return (v:Pick<Visit,'steer'|'travel'|'vehicle'|'career'>)=>{
    const zones=v.career?.crush?.[id]
    for(let i=0;i<2;i++){
      const left=zones?.[i*2]??0,right=zones?.[i*2+1]??0
      const bend=Math.max(left,right)
      pair[i].position.z=(i?(pedal?.51:.65):front)+(i?-1:1)*bend*.068
      pair[i].rotation.z=(left-right)*.145+bend*.032*Math.sin(v.travel/radius)
    }
    handle.rotation.y=pair[0].rotation.y=-v.steer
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
  p.box(trim,1.94,.13,4.52,0,.873,0,.056)
  if(trim===wood){
    for(let i=-5;i<=5;i++){
      p.box(0x37221c,.004,.004,4.39,i/6,.94,0)
      for(const z of [-2.064,-.835,.72,2.064])
        p.append(new T.CylinderGeometry(.006,.006,.003,8),metal,i/6+.018,.941,z)
    }
  }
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
  // Cleats, navigation lights, rub rail and segmented seating.
  for(const s of sides){
    const lens=s<0?0xc52219:0x168958
    p.box(metal,.094,.047,.21,s*.95,.965,-2.14,.022)
    p.box(lens,.083,.051,.131,s*.963,.994,-2.16,.024)
    for(const z of [-1.76,1.88]){
      p.rail(metal,.025,point(.904,z,s*.998),point(.985,z,s*.998))
      p.rail(metal,.017,point(.985,z-.116,s*.998),point(.985,z+.116,s*.998))
    }
    for(let i=1;i<stations.length;i++){
      const a=section(stations[i-1],s),b=section(stations[i],s)
      p.rail(dark,.023,a[4],b[4])
    }
    if(!yacht)for(let j=-2;j<=2;j++)
      p.box(white,.123,.078,.426,s*.45+j*.13,1.278,.757,.034)
  }
  if(!yacht){
    // Gimballed compass, recessed dials and engine control at the helm.
    p.box(rib?dark:wood,.648,.226,.219,-.396,1.096,-.453,.046)
    for(const x of [-.581,-.404,-.227]){
      p.rail(metal,.063,point(1.121,-.362,x),point(1.121,-.336,x))
      p.rail(dark,.055,point(1.121,-.334,x),point(1.121,-.327,x))
      p.rail(white,.003,point(1.121,-.325,x),point(1.152,-.325,x+.022))
    }
    p.oval(glass,.073,.053,.073,-.399,1.224,-.439)
    p.rail(metal,.023,point(1.006,-.34,-.014),point(1.19,-.235,-.014))
    p.oval(dark,.047,.046,.071,-.014,1.193,-.222)
    p.rail(metal,.034,point(1.059,-.382,-.41),point(1.13,-.24,-.41))
  }
  const helm=batch()
  helm.append(new T.TorusGeometry(.164,.017,12,56),fishing?wood:dark)
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4
    helm.rail(metal,.011,point(0,0),point(.164*Math.sin(a),0,.164*Math.cos(a)))
  }
  helm.rail(metal,.044,point(0,-.03),point(0,.026))
  helm.rail(dark,.029,point(0,.026),point(0,.03))
  const wheel=helm.add(root,.29,.43)
  wheel.name='Helm'
  wheel.position.set(-.41,yacht?2.54:1.13,yacht?-.72:-.24)
  wheel.rotation.x=-.52
  if(yacht){
    p.box(white,.846,.423,.389,-.41,2.284,-.988,.068)
    p.box(dark,.691,.151,.093,-.41,2.483,-.83,.038)
    p.rail(metal,.035,point(2.439,-.866,-.41),point(2.54,-.72,-.41))
    root.scale.setScalar(1.78)
    p.box(white,.514,.427,.373,.265,2.284,-.988,.065)
    p.box(dark,.428,.192,.076,.209,2.478,-.813,.024,-.19)
    for(const side of sides){
      p.rail(metal,.019,point(2.162,-1.031,side*.764),point(2.71,-1.192,side*.764))
      p.rail(metal,.016,point(2.71,-1.192,side*.764),point(2.71,-1.192,0))
    }
    p.box(white,1.87,.62,3.61,0,1.16,0,.2)
    p.box(glass,1.78,.65,2.7,0,1.65,.08,.23)
    p.box(white,1.97,.16,3.13,0,2,.19,.07)
    p.oval(white,.65,.31,.89,0,2.13,.14)
    for(const side of sides){
      for(const z of [-.91,-.16,.622,1.18])p.box(white,.052,.494,.062,side*.886,1.697,z,.016)
      p.rail(metal,.025,point(2.07,-.98,side*.71),point(2.07,1.36,side*.71))
      p.box(metal,.05,.028,.218,side*.897,1.393,.717,.012)
      for(let j=0;j<3;j++){
        const z=1.97+j*.256
        p.box(white,.568,.091,.238,side*.51,1.333-j*.138,z,.025)
        p.box(wood,.529,.018,.197,side*.51,1.386-j*.138,z,.008)
      }
    }
    p.box(dark,.627,.944,.036,0,1.425,1.448,.014)
    p.box(glass,.563,.775,.046,0,1.475,1.459,.014)
    p.rail(metal,.018,point(1.32,1.499,.216),point(1.57,1.499,.216))
    p.rail(metal,.035,point(2,.7),point(2.94,.99))
  }else if(fishing){
    p.rail(wood,.06,point(.8,1.77),point(3.2,1.77))
    p.rail(wood,.04,point(2.61,1.77,-1),point(2.61,1.77,1))
    for(let i=0;i<3;i++){
      const z=1.46+i*.49
      p.box(wood,.79,.24,.46,.184,1.028,z,.018)
      for(const x of [-.133,.501])p.box(metal,.029,.25,.467,x,1.028,z,.006)
    }
  }else{
    const screen=new T.Mesh(new T.PlaneGeometry(1.59,.46),
      new T.MeshPhysicalMaterial({color:0x749eb1,roughness:.08,transparent:true,opacity:.23,
        side:T.DoubleSide,depthWrite:false,clearcoat:1}))
    screen.position.set(0,1.15,-.61);screen.rotation.x=.32
    root.add(screen)
    p.box(wood,1.61,.21,.33,0,1,-.46,.06)
    for(const s of sides){
      p.box(white,.73,.48,.14,s*.433,1.21,.97,.061,-.19)
      p.box(wood,.63,.3,.037,s*.433,1.21,1.05,.016,-.19)
      p.rail(metal,.022,point(1.38,-.54,s*.79),point(.94,-.68,s*.79))
    }
    p.rail(metal,.022,point(1.38,-.54,-.79),point(1.38,-.54,.79))
  }
  return (v:Visit)=>{wheel.rotation.z=-v.steer*1.12}
}

function flyer(root:T.Group,p:Parts,f:Vehicle){
  const {id,color:c}=f
  if(id==='float'||id==='twin'){
    const model=craft(id==='float',c)
    const finish=finishVehicle(model.root,c)
    model.root.visible=true
    root.add(model.root)
    return (v:Visit)=>{
      finish(visibleCrush(v))
      model.rotors.forEach(r=>r.rotation.z=v.tick*.81)
    }
  }
  const rotor=new T.Group(),blades=batch()
  root.add(rotor)
  if(f.category==='Helicopters'){
    const small=id==='trainer'
    if(small)root.scale.setScalar(.78)
    if(id==='lux')root.scale.setScalar(1.14)
    // Tail rotor drive, mast bearings and turbine exhausts.
    for(const s of sides){
      p.rail(metal,.179,point(.993,.848,s*.386),point(.985,1.719,s*.386))
      p.rail(dark,.144,point(.985,1.717,s*.386),point(.985,1.734,s*.386))
      p.rail(metal,.024,point(1.201,.239,s*.236),point(1.719,.074,s*.174))
      p.box(metal,.049,.063,.323,s*1.055,-.344,-.286,.021)
      p.box(white,.083,.043,1.393,s*1.015,-.427,-.369,.019)
      p.oval(s<0?0xdb2121:0x228353,.073,.063,.091,s*1.018,.021,.424)
      for(let j=0;j<7;j++)p.box(dark,.061,.041,.039,s*.593,1.135,.121+j*.081,.007)
      p.rail(dark,.031,point(-1.43,-2,s),point(-1.29,-2.287,s))
      p.rail(metal,.024,point(-1.29,-2.287,s),point(-1.19,-2.396,s))
    }
    for(const y of [1.451,1.587,1.709])p.rail(dark,.205,point(y,0),point(y+.048,0))
    p.oval(c,1.04,1.18,2.49,0,0,-.52)
    p.oval(glass,1.01,1.01,1.63,0,.12,-1.52)
    for(let i=-6;i<6;i++){
      const frame=(a:number)=>point(.12+1.013*Math.sin(a),-1.52-1.634*Math.cos(a))
      p.rail(c,.035,frame(i*.167),frame((i+1)*.167))
    }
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
    for(let j=0;j<(small?1:2);j++){
      const a=j*Math.PI/2
      blades.append(new T.BoxGeometry(11,.052,.23).rotateY(a),dark)
      for(const side of sides){
        blades.append(new T.BoxGeometry(.257,.056,.234).translate(side*5.34,0,0).rotateY(a),0xf3bd38)
        blades.append(new T.BoxGeometry(.558,.099,.156).translate(side*.279,0,0).rotateY(a),metal)
      }
    }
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
    const sweep=jet?-s*.49:0
    p.append(new T.BoxGeometry(5.7,.16,1.53).rotateY(sweep),c,s*2.6,-.38,jet?.66:-.97)
    for(const z of [-.762,.525]){
      p.append(new T.BoxGeometry(5.68,.169,z<0?.055:.014).translate(0,0,z).rotateY(sweep),
        z<0?metal:dark,s*2.6,-.38,jet?.66:-.97)
    }
    const tip=jet?5.115:5.44
    p.oval(s<0?0xd32619:0x0b9949,.091,.082,.143,s*tip,-.364,jet?1.98:-.97)
    if(jet){
      p.rail(metal,.41,point(.36,1.56,s),point(.36,3.43,s))
      p.rail(dark,.354,point(.36,1.525,s),point(.36,1.56,s))
      p.rail(metal,.103,point(.36,1.47,s),point(.36,1.52,s))
      p.append(new T.TorusGeometry(.37,.042,10,36),metal,s,.36,1.56)
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10
        p.rail(0x57595b,.019,point(.36,1.504,s),
          point(.36+.331*Math.sin(a),1.52,s+.331*Math.cos(a)))
      }
      p.append(new T.BoxGeometry(.086,.812,.615).rotateX(.39).rotateZ(-s*.284),c,s*5.19,-.066,2.204)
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
  let cabin:ReturnType<typeof fleetCar>|undefined
  let animate:(v:Visit,dusk:boolean)=>void=()=>{}
  if(f.bike)animate=wheels(root,p,f)
  else if(f.boat)animate=vessel(root,p,f)
  else if(f.air)animate=flyer(root,p,f)
  else {
    const car=fleetCar(f.id,f.color)
    cabin=car
    body=car.body
    root.add(car.root)
    animate=(v,dusk)=>car.update(v.travel,v.steer,v.driving&&!!v.braking,damage(v)/100,dusk,v.tick,undefined,visibleCrush(v),v.car.speed)
  }
  if(p.vertexCount()){
    const mesh=p.add(root,.29)
    const finish=finishVehicle(mesh,f.color,f.boat)
    const motion=animate
    animate=(v,dusk)=>{motion(v,dusk);finish(visibleCrush(v))}
  }
  return {root,body,cabin,animate,dispose(){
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
