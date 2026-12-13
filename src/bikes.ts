import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {ground} from './roads'
import {angle,clamp} from './motion'
import type {loadModels} from './models'
import type {State} from './types'

type Models=Awaited<ReturnType<typeof loadModels>>
const sides=[-1,1]
const rubber=0x202126,alloy=0x9c9b8e,trim=0x383435,glass=0x263e48
const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

// Bake paint, trim and fixtures into one indexed-color draw per rigid part.
export function batch(){
  const parts:T.BufferGeometry[]=[]
  function append(source:T.BufferGeometry,c:number,x=0,y=0,z=0){
    const g=source.index?source.toNonIndexed():source
    g.translate(x,y,z)
    g.deleteAttribute('uv')
    const color=new T.Color(c)
    const rgb=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(g)
  }
  function box(c:number,w:number,h:number,d:number,x:number,y:number,z:number,r=0,pitch=0){
    append((r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)).rotateX(pitch),c,x,y,z)
  }
  function oval(c:number,w:number,h:number,d:number,x:number,y:number,z:number){
    append(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z)
  }
  function rail(c:number,r:number,a:T.Vector3,b:T.Vector3){
    const mid=a.clone().lerp(b,.5),dir=b.clone().sub(a)
    const rotation=new T.Quaternion().setFromUnitVectors(vector(0,1,0),dir.clone().normalize())
    append(new T.CylinderGeometry(r,r,dir.length(),8).applyQuaternion(rotation),c,mid.x,mid.y,mid.z)
  }
  function add(parent:T.Object3D,roughness=.38,metalness=.28){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness,metalness}))
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  const vertexCount=()=>parts.reduce((n,g)=>n+g.attributes.position.count,0)
  return {append,box,oval,rail,add,vertexCount}
}

export function wheel(bike:boolean){
  const b=batch(),r=bike?.268:.315,w=bike?.116:.201
  b.append(new T.TorusGeometry(r-w*.5,w*.5,9,24).rotateY(Math.PI/2),rubber)
  b.rail(alloy,r-w*.85,vector(-w*.54),vector(w*.54))
  for(const s of sides){
    const x=s*w*.54
    b.rail(trim,r-w*.98,vector(x),vector(x+s*.005))
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      b.rail(alloy,bike?.014:.023,vector(x,0,0),vector(x,Math.sin(a)*(r-w*.93),Math.cos(a)*(r-w*.93)))
    }
  }
  b.rail(alloy,.049,vector(-w*.61),vector(w*.61))
  const root=new T.Group()
  b.add(root,.56)
  return root
}

function scooter(root:T.Group,models:Models,second:boolean){
  const b=batch(),paint=second?0x9e392b:0x5ca39a
  const rider=models.person(second?'vendor':'walker')
  rider.root.position.set(0,.348,.175)
  rider.update(0,0,'seated')
  const joint=(name:string)=>rider.root.getObjectByName(name)!
  joint('Spine').rotation.set(-.12,0,0)
  joint('Head').rotation.set(.08,0,0)
  for(const s of sides){
    const n=s>0?'R':'L'
    joint('Thigh'+n).rotation.set(1.525,0,s*.125)
    joint('Shin'+n).rotation.x=-1.49
    joint('Boot'+n).rotation.x=-.035
    joint('Arm'+n).rotation.set(.99,0,.065*s)
    joint('Forearm'+n).rotation.x=.64
    b.rail(alloy,.024,vector(s*.09,.27,-.674),vector(s*.09,1,-.478))
    b.rail(alloy,.009,vector(s*.225,1.05,-.412),vector(s*.323,1.223,-.425))
    b.oval(trim,.067,.042,.022,s*.323,1.223,-.425)
    b.oval(alloy,.059,.034,.014,s*.323,1.223,-.413)
    b.rail(rubber,.022,vector(s*.18,1.05,-.412),vector(s*.347,1.05,-.412))
    b.rail(alloy,.016,vector(s*.12,.3,.654),vector(s*.17,.56,.211))
    b.rail(trim,.016,vector(s*.092,.872,-.529),vector(s*.158,.872,-.631))
    b.oval(0xf4a238,.033,.031,.023,s*.158,.872,-.633)
  }
  const helmet=batch()
  helmet.oval(second?0x283a4c:0xe1d7bc,.135,.149,.158,0,.112,-.004)
  helmet.oval(glass,.129,.072,.118,0,.085,-.067)
  helmet.box(trim,.193,.042,.09,0,.021,-.088,.019)
  for(const s of sides){
    helmet.rail(alloy,.018,vector(s*.12,.092,-.041),vector(s*.139,.092,-.041))
    helmet.rail(rubber,.007,vector(s*.132,.093,-.055),vector(s*.142,.093,-.055))
    helmet.rail(trim,.007,vector(s*.054,.242,-.041),vector(s*.054,.245,.031))
  }
  helmet.box(0xebe4cb,.059,.022,.005,0,.083,.15,.002)
  helmet.add(joint('Head'),.17)
  root.add(rider.root)
  b.box(rubber,.429,.073,.681,0,.247,-.059,.028)
  b.oval(paint,.227,.232,.428,0,.558,.396)
  b.oval(trim,.194,.082,.393,0,.719,.317)
  b.oval(paint,.204,.414,.139,0,.673,-.503)
  b.box(0xd7d3c4,.078,.22,.031,0,.714,-.629,.013)
  for(let i=0;i<5;i++)b.box(trim,.053,.012,.013,0,.682+i*.024,-.645)
  b.box(0x304b58,.065,.037,.021,0,.821,-.624,.008)
  b.oval(paint,.112,.104,.331,0,.511,-.683)
  b.rail(alloy,.026,vector(-.273,1.046,-.412),vector(.273,1.046,-.412))
  b.oval(paint,.152,.113,.132,0,1.025,-.467)
  b.append(new T.TorusGeometry(.093,.011,7,24),alloy,0,1.028,-.574)
  b.oval(0xffe6ae,.091,.087,.047,0,1.028,-.566)
  for(const s of sides){
    // Rear grab rail, brake levers and ventilation slots in the side fairings.
    b.rail(alloy,.014,vector(s*.163,.714,.398),vector(s*.161,.737,.721))
    b.rail(alloy,.008,vector(s*.205,1.049,-.432),vector(s*.31,1.038,-.467))
    for(let i=0;i<4;i++)b.box(trim,.015,.009,.101,s*.218,.506+i*.024,.431,0,-.083)
    b.oval(0xd47d2b,.035,.036,.027,s*.122,.618,.786)
  }
  b.rail(alloy,.015,vector(-.161,.737,.721),vector(.161,.737,.721))
  b.box(trim,.169,.174,.02,0,.471,.891,.008,-.22)
  b.box(0xdac99d,.155,.095,.012,0,.481,.906,0,-.22)
  b.rail(trim,.059,vector(.179,.31,.294),vector(.182,.382,.882))
  b.rail(alloy,.044,vector(.182,.382,.882),vector(.182,.39,.933))
  b.add(root,.31)
  const thigh=joint('ThighL'),shin=joint('ShinL'),boot=joint('BootL')
  const spine=joint('Spine'),head=joint('Head')
  return (speed:number,bank:number)=>{
    // Plant the near boot at a light and counterbalance the leaning chassis.
    const support=1-T.MathUtils.smoothstep(speed,.03,1.6)
    thigh.rotation.set(1.525-.856*support,0,-.125-.31*support)
    shin.rotation.x=-1.49+.67*support
    boot.rotation.set(-.035+.18*support,0,.38*support)
    spine.rotation.z=bank*.18
    head.rotation.z=-bank*.74
  }
}

function compact(root:T.Group,second:boolean){
  const b=batch(),windows=batch(),paint=second?0x952b22:0xd9ceac
  const rear=second?1.175:.87
  b.box(trim,1.62,.29,3.8,0,.38,0,.121)
  b.box(paint,1.775,.594,3.983,0,.696,0,.168)
  b.box(paint,1.736,.231,3.87,0,.898,-.013,.105)
  b.box(paint,1.473,.115,rear+.536,0,1.394,(rear-.536)/2,.057)
  // Sloped screen and tapered pillars join the curved hood to the roof.
  const wind=(a:number,y:number,z:number,x:number)=>vector(x*a,y,z)
  for(const s of sides){
    for(const z of [-1.235,1.235]){
      b.append(new T.TorusGeometry(.343,.022,6,20,Math.PI).rotateY(Math.PI/2),trim,s*.895,.326,z)
    }
    b.rail(paint,.053,wind(s,.97,-1.171,.811),wind(s,1.408,-.491,.689))
    b.rail(paint,.077,wind(s,.973,1.577,.788),wind(s,1.4,rear-.056,.677))
    b.rail(trim,.042,wind(s,.976,.218,.818),wind(s,1.399,.218,.705))
    b.box(trim,.059,.135,1.77,s*.869,.395,0,.025)
    b.box(trim,.027,.039,3.48,s*.89,.721,0)
    b.box(alloy,.018,.018,2.669,s*.826,.991,.178)
    b.box(0x50403a,.01,.546,.009,s*.889,.684,.211)
    b.rail(trim,.01,vector(s*.477,1.016,-1.092),vector(s*.148,1.085,-.982))
    b.box(trim,.475,.014,.017,s*.381,1.095,-.971)
    b.box(0x7d695b,.011,.008,1.056,s*.677,1.015,-1.394)
    for(const z of [.05,1.029])b.box(alloy,.04,.034,.19,s*.88,.881,z,.013)
    b.box(trim,.202,.119,.149,s*.914,1.025,-.85,.049)
    b.box(0xffeed4,.416,.148,.074,s*.576,.798,-1.972,.034)
    b.box(0xc18031,.091,.142,.074,s*.79,.797,-1.941,.033)
    for(let j=0;j<5;j++)b.box(0xbaa98c,.005,.117,.009,s*(.474+j*.048),.799,-2.009)
    b.box(0x63493f,.026,.034,.16,s*.886,.761,-1.576)
    b.box(0xd6882f,.027,.024,.126,s*.89,.761,-1.576)
  }
  const section=[
    [-1.18,.949,.804],[-.48,1.392,.681],[rear-.056,1.393,.672],[1.584,.942,.79]
  ]
  const vertices:number[]=[]
  for(const [z,y,w] of section)vertices.push(-.823,.918,z,-w,y,z,w,y,z,.823,.918,z)
  const cabin=new T.BufferGeometry()
  cabin.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const triangles=[]
  for(let i=0;i<12;i++){
    if(i%4===3)continue
    triangles.push(i,i+4,i+1,i+1,i+4,i+5)
  }
  cabin.setIndex(triangles);cabin.computeVertexNormals()
  windows.append(cabin,glass)
  windows.add(root,.107,.54)
  b.box(trim,.693,.193,.061,0,.782,-1.985,.025)
  b.box(0x61635f,.078,.026,.012,0,.792,-2.029)
  b.box(trim,1.463,.032,.039,0,.997,1.946,.013)
  b.rail(alloy,.015,vector(.482,.947,1.731),vector(.487,1.449,1.864))
  b.rail(trim,.047,vector(.467,.303,1.763),vector(.467,.302,2.038))
  b.rail(alloy,.048,vector(.467,.301,1.973),vector(.467,.301,2.035))
  for(let i=0;i<3;i++)b.box(alloy,.645,.009,.023,0,.729+i*.046,-2.019)
  for(const s of sides){
    b.box(trim,1.765,.138,.136,0,.477,1.95*s,.064)
    b.box(0xdacdad,.441,.112,.017,0,.498,2.025*s)
    for(let j=0;j<6;j++)b.box(trim,.025,.054,.021,j*.049-.116,.497,2.031*s)
  }
  b.add(root,.29)
}

function buildVehicle(scene:T.Scene,models:Models,bike:boolean,second:boolean){
  const root=new T.Group()
  const poseRider=bike?scooter(root,models,second):null
  if(!bike)compact(root,second)
  const tire=wheel(bike)
  const wheels:T.Group[]=[]
  for(const z of sides)for(const x of bike?[0]:sides){
    const w=tire.clone()
    w.position.set(x*.794,bike?.268:.315,z*(bike?.67:1.235))
    root.add(w);wheels.push(w)
  }
  const lamps=batch()
  if(bike)lamps.box(0xa21710,.183,.072,.095,0,.62,.81,.029)
  else for(const s of sides)lamps.box(0x921710,.416,.145,.076,s*.576,.787,1.972,.031)
  const stop=lamps.add(root,.2)
  stop.material.emissive.set(0xff2103)
  scene.add(root)
  return {root,wheels,stop,bike,poseRider,heading:NaN,bank:0,travel:0}
}

// Twenty-four small glass and gravel chips are reused for every collision.
// Their ballistic trajectories are derived from simulation time, including on restore.
function impactView(scene:T.Scene,van:T.Object3D){
  const debris=new T.InstancedMesh(new T.IcosahedronGeometry(.021),new T.MeshStandardMaterial({color:0xb6aca0}),24)
  debris.frustumCulled=false
  scene.add(debris)
  const temp=new T.Object3D()
  const trim=van.getObjectByName('Trim') as T.Mesh
  const original=trim.geometry
  let previous:State['incident']
  return (s:State)=>{
    const event=s.incident
    const age=event?(s.worldTick-event.tick)/60:Infinity
    debris.visible=age>=0&&age<1
    if(event!==previous){
      previous=event
      // Only the player's bumper is displaced. The fleet shares the original geometry.
      if(trim.geometry!==original)trim.geometry.dispose()
      trim.geometry=original
      if(event&&event.vehicle!=='trike'){
        const g=trim.geometry=original.clone()
        const p=g.attributes.position
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),z=p.getZ(i)
          if(-z*event.direction<1.85||p.getY(i)>.545)continue
          const amount=event.damage*Math.exp(-((x-event.side*.77)**2)/.148)
          p.setZ(i,z+event.direction*amount*.128)
          p.setY(i,p.getY(i)-amount*.047)
        }
        g.computeVertexNormals()
      }
    }
    if(!event||!debris.visible)return
    for(let i=0;i<debris.count;i++){
      const v=.65+(i%7)*.53*event.severity
      temp.position.set(event.x+age*v*Math.sin(i*2.39),event.y+v*age-4.9*age*age,event.z+age*v*Math.cos(i*2.39))
      temp.scale.set(1.42,.41,.76)
      temp.rotation.set(i+age*7,i*age,.68)
      temp.updateMatrix()
      debris.setMatrixAt(i,temp.matrix)
    }
    debris.instanceMatrix.needsUpdate=true
  }
}

export function roadFleet(scene:T.Scene,models:Models,van:T.Object3D){
  const vehicles=[0,1,2,3].map(i=>buildVehicle(scene,models,i<2,i%2===1))
  const impact=impactView(scene,van)
  return (s:State,dt:number,alpha:number)=>{
    impact(s)
    for(const [i,v] of vehicles.entries()){
      const a=s.actors[i+5]
      const {root,bike}=v
      root.visible=!!a&&a.kind==='car'&&Math.hypot(a.x-s.foot.x,a.z-s.foot.z)<155
      if(!root.visible){v.heading=NaN;continue}
      // The lane samples change tangent in discrete steps. Smooth the angular
      // velocity before estimating lean from centripetal acceleration.
      if(!Number.isFinite(v.heading)||dt>.5){
        v.heading=a.heading
        v.bank=0
      }
      const turn=clamp(angle(a.heading-v.heading)/.19,-1.8,1.8)
      v.heading+=angle(a.heading-v.heading)*(1-Math.exp(-dt/.19))
      v.travel+=a.speed*dt
      const bank=clamp(-Math.atan(turn*a.speed/9.81),-.37,.37)
      v.bank+=(bank-v.bank)*(1-Math.exp(-dt*7))
      v.poseRider?.(a.speed,v.bank)
      const sin=Math.sin(a.heading),cos=Math.cos(a.heading),offset=a.speed*(alpha-1)/60
      const x=a.x+sin*offset,z=a.z-cos*offset
      root.position.set(x,ground(x,z),z)
      root.rotation.set(Math.atan((ground(x+sin,z-cos)-ground(x-sin,z+cos))*.5),-a.heading,v.bank*(bike?1:.13),'YXZ')
      for(const wheel of v.wheels)wheel.rotation.set(-v.travel/(bike?.268:.315),wheel.position.z<0?clamp(-turn*.19,-.38,.38):0,0,'YXZ')
      v.stop.material.emissiveIntensity=a.speed<.17||a.targetSpeed<a.speed?2.5:s.dusk?.5:.045
    }
  }
}
