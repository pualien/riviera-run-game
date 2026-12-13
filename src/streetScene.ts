import * as T from 'three'

type Point={x:number,z:number}
type Moving=Point & {heading:number,speed:number}
type Resident=Moving & {route:number,progress:number,direction:number}
type Car=Resident & {
  travel:number,kind:'sedan'|'coupe'|'pickup',damage:number,stoppedUntil:number
}
type Walker=Resident & {panic:number,lane:number}
type Prop=Point & {
  kind:'fruit'|'barricade'|'post',yaw:number,brokenAt:number,force:number,angle:number
}
export type Street={cars:Car[],people:Walker[],props:Prop[],broken:number}

const quarterTurn=Math.PI/2
function circuit(x:number,z:number,half:number,radius:number){
  const straight=2*(half-radius)
  const side=straight+quarterTurn*radius
  return {x,z,half,radius,straight,side,length:4*side}
}
const blocks=[[-36,36],[36,36],[36,-36],[-36,-36]]
const lanes=blocks.map(([x,z])=>circuit(x,z,36-2.35,5))
lanes.push(circuit(0,0,72+2.35,6))
// The southwest promenade curves behind the boxing club, away from the
// ringside camera and the two sign posts. Keep both walking lanes clear.
const sidewalks=blocks.map(([x,z],i)=>circuit(x,z,36-8.05,i===0?5.5:1.3))

// Arc length avoids sudden speed changes at corners. Rotate a straight and a
// quarter circle around each block. The outer lane runs the opposite way.
function place(a:Resident,path:ReturnType<typeof circuit>){
  const side=Math.floor(a.progress/path.side)
  const s=a.progress-side*path.side
  const turn=Math.max(0,s-path.straight)/path.radius
  const x=Math.min(s,path.straight)-path.straight/2+path.radius*Math.sin(turn)
  const z=-path.half+path.radius*(1-Math.cos(turn))
  a.x=path.x+[x,-z,-x,z][side]
  a.z=path.z+[z,x,-z,-x][side]
  a.heading=(side+1)*quarterTurn+turn+(a.direction<0?Math.PI:0)
}
function advance(a:Resident,path:ReturnType<typeof circuit>){
  a.progress=(a.progress+path.length+a.direction*a.speed/60)%path.length
  place(a,path)
}
export function freshStreet():Street{
  const cars:Car[]=[],people:Walker[]=[],props:Prop[]=[]
  for(let i=0;i<8;i++){
    const route=Math.min(i,4),path=lanes[route]
    // Stagger the first two arrivals, leaving the garage and clinic bays visible.
    const fraction=i<4?[.31,.37,.16,.68][i]:(i-4+.22)/4
    const car:Car={x:0,z:0,heading:0,route,progress:path.length*fraction,direction:i<4?1:-1,
      speed:6,travel:0,kind:(['sedan','coupe','pickup'] as const)[i%3],damage:0,stoppedUntil:0}
    place(car,path)
    cars.push(car)
  }
  for(const [route,path] of sidewalks.entries())for(let j=0;j<3;j++){
    const walker:Walker={x:0,z:0,heading:0,speed:1.2,route,direction:j===1?-1:1,panic:0,lane:0,
      progress:path.length*((j/3+.15*route+.75)%1)}
    place(walker,path)
    people.push(walker)
  }
  for(const horizontal of [false,true])for(const axis of [-72,0,72]){
    for(const sign of [-1,1])for(const start of [-72,0]){
      const central=axis===0&&!horizontal
      for(const delta of central?(start<0?[25,56]:[14,29]):[19,45]){
        const across=axis+sign*6.65,along=start+delta
        const x=horizontal?along:across,z=horizontal?across:along
        props.push({x,z,kind:(['fruit','post','barricade'] as const)[props.length%3],
          yaw:horizontal?0:quarterTurn,brokenAt:-1,force:0,angle:0})
      }
    }
  }
  return {cars,people,props,broken:0}
}

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
function flee(a:Walker,x:number,z:number){
  if((x-a.x)*Math.sin(a.heading)-(z-a.z)*Math.cos(a.heading)>0){
    a.direction*=-1
    a.heading+=Math.PI
  }
  a.panic=180
}

// Limit the approach speed by the free space in front of this bumper.
function speedLimit(car:Car,obstacle:Moving,vehicle:boolean){
  const dx=obstacle.x-car.x,dz=obstacle.z-car.z
  if(Math.abs(dx)>20||Math.abs(dz)>20)return Infinity
  const forward=dx*Math.sin(car.heading)-dz*Math.cos(car.heading)
  if(forward<=0)return Infinity
  const lateral=dx*Math.cos(car.heading)+dz*Math.sin(car.heading)
  const sin=Math.abs(Math.sin(obstacle.heading-car.heading))
  const cos=Math.abs(Math.cos(obstacle.heading-car.heading))
  const width=vehicle?cos+2.2*sin:.55
  if(Math.abs(lateral)>1.12+width)return Infinity
  const length=vehicle?sin+2.2*cos:.55
  const gap=forward-length-2.8
  return gap<.15?0:gap*1.3
}

export function tickStreet(street:Street,tick:number,player:Moving,driving:boolean,alarm:boolean,parked:Moving[]=[]){
  for(const [i,car] of street.cars.entries()){
    const path=lanes[car.route]
    const s=car.progress%path.side
    const corner=s>path.straight-6||s<6
    let target=corner?4.7:7.6+i%3
    for(const other of street.cars){
      if(car===other||car.route!==other.route)continue
      const gap=(path.length+(other.progress-car.progress)*car.direction)%path.length
      target=Math.min(target,Math.max(0,(gap-5)*.8))
    }
    let limit=speedLimit(car,player,driving)
    for(const obstacle of parked)if(obstacle!==player)limit=Math.min(limit,speedLimit(car,obstacle,true))
    target=Math.min(target,limit)
    if(alarm&&distance(car,player)<18)target=Math.min(target,3)
    car.speed+=Math.max(-.18,Math.min(.045,target-car.speed))
    if(tick<car.stoppedUntil||limit===0)car.speed=0
    car.travel+=car.speed/60
    advance(car,path)
  }
  for(const [i,a] of street.people.entries()){
    const d=distance(a,player)
    if(a.panic>0)a.panic--
    if((alarm&&d<20)||(driving&&d<3+Math.min(5,Math.abs(player.speed)*.38))||d<.68)
      flee(a,player.x,player.z)
    const pause=(tick+i*157)%930<96
    let target=a.panic?4.1:pause?0:1.15+.12*(i%4)
    const path=sidewalks[a.route]
    for(const other of street.people){
      if(other===a||other.route!==a.route||other.direction!==a.direction)continue
      const gap=(path.length+(other.progress-a.progress)*a.direction)%path.length
      if(gap<1.8)target=Math.min(target,Math.max(0,(gap-.8)*2))
    }
    a.speed+=Math.max(-.1,Math.min(.12,target-a.speed))
    advance(a,path)
    // Keep opposite flows on different sides of the pavement, including after a U-turn.
    a.lane+=Math.max(-.035,Math.min(.035,a.direction*.39-a.lane))
    a.x+=Math.cos(a.heading)*a.direction*a.lane
    a.z+=Math.sin(a.heading)*a.direction*a.lane
  }
}

export function hitStreet(street:Street,x:number,z:number,radius:number,speed:number,tick:number):'traffic'|'prop'|'person'|''{
  const at={x,z},v=Math.abs(speed)
  for(const a of street.people)if(distance(a,at)<radius+.33){
    flee(a,x,z)
    return 'person'
  }
  for(const car of street.cars){
    const dx=x-car.x,dz=z-car.z
    const along=Math.abs(dx*Math.sin(car.heading)-dz*Math.cos(car.heading))
    const across=Math.abs(dx*Math.cos(car.heading)+dz*Math.sin(car.heading))
    if(Math.hypot(Math.max(0,along-2.08),Math.max(0,across-.95))>=radius)continue
    if(tick>=car.stoppedUntil){
      car.damage=Math.min(1,car.damage+v/32)
      car.stoppedUntil=tick+70
      car.speed=0
      if(v>2)for(const a of street.people)if(distance(a,at)<13)flee(a,x,z)
    }
    return 'traffic'
  }
  for(const p of street.props){
    if(p.brokenAt>=0)continue
    const dx=p.x-x,dz=p.z-z
    const width=p.kind==='barricade'?.83:p.kind==='fruit'?.47:.18
    const depth=p.kind==='fruit'?.35:.18
    if(Math.hypot(Math.max(0,Math.abs(p.yaw?dz:dx)-width),Math.max(0,Math.abs(p.yaw?dx:dz)-depth))>=radius)continue
    p.brokenAt=tick
    p.angle=Math.atan2(dx,dz)
    p.force=Math.min(1,.17+v/16)
    street.broken++
    for(const a of street.people)if(distance(a,at)<10)flee(a,x,z)
    return 'prop'
  }
  return ''
}

type Piece={
  shape:'box'|'round'|'orange',color:number,x:number,y:number,z:number,w:number,h:number,d:number
}
function parts(kind:Prop['kind']){
  const pieces:Piece[]=[]
  function part(color:number,x:number,y:number,z:number,w:number,h:number,d:number,shape:Piece['shape']='box'){
    pieces.push({shape,color,x,y,z,w,h,d})
  }
  const ochre=0xae6035,wood=0xdf9952,white=0xf5ebca,red=0xe05434,rubber=0x323838
  if(kind==='fruit'){
    part(ochre,0,.12,0,.88,.13,.61)
    for(const sign of [-1,1]){
      for(const y of [.23,.4]){
        part(wood,0,y,.31*sign,.95,.138,.05)
        part(ochre,.44*sign,y,0,.055,.138,.6)
      }
      for(const side of [-1,1])part(wood,.384*side,.267,.25*sign,.067,.45,.067)
    }
    for(let i=0;i<8;i++)part(i%3?0xff940e:0xf9bd29,(i%4-1.5)*.198,.455+(i%3)*.035,i<4?.113:-.113,.2,.195,.2,'orange')
  }else if(kind==='barricade'){
    for(const side of [-1,1]){
      part(rubber,side*.6,.105,0,.205,.152,.44)
      part(ochre,side*.6,.58,0,.083,1,.083)
      part(0xf7b72d,side*.6,1.135,0,.132,.135,.132,'round')
    }
    for(const y of [.42,.855])for(let i=-3;i<=3;i++)
      part(i%2?red:white,i*.238,y,0,.238,.205,.108)
  }else{
    part(rubber,0,.1,0,.365,.155,.365,'round')
    part(0x27484b,0,.42,0,.223,.6,.223,'round')
    part(0xffb121,0,.82,0,.23,.2,.23,'round')
    part(white,0,.947,0,.23,.048,.23,'round')
    part(0x27484b,0,1.021,0,.24,.1,.24,'round')
  }
  return pieces
}

// Use the same pieces for the intact prop, the impact and the scattered wreckage.
// One launch per break, reconstructed from the saved tick and direction on reload.
export function streetView(scene:T.Scene){
  const models={fruit:parts('fruit'),post:parts('post'),barricade:parts('barricade')}
  const material=new T.MeshStandardMaterial({roughness:.83})
  const base=freshStreet().props
  function group(shape:Piece['shape'],geometry:T.BufferGeometry){
    const count=base.reduce((total,p)=>total+models[p.kind].filter(q=>q.shape===shape).length,0)
    const mesh=new T.InstancedMesh(geometry,material,count)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  }
  const meshes={
    box:group('box',new T.BoxGeometry()),
    round:group('round',new T.CylinderGeometry(.5,.5,1,10)),
    orange:group('orange',new T.IcosahedronGeometry(.5,0))
  }
  const temp=new T.Object3D(),color=new T.Color()
  let previous:Street|undefined,broken=-1,lastTick=-1,until=-1
  return (street:Street,tick:number)=>{
    if(previous===street&&broken===street.broken&&lastTick>=until&&tick>=lastTick)return
    const reset=previous!==street
    const index={box:0,round:0,orange:0}
    until=-1
    for(const [i,p] of street.props.entries()){
      const age=p.brokenAt<0?0:Math.min(1.7,Math.max(0,(tick-p.brokenAt)/60))
      if(p.brokenAt>=0)until=Math.max(until,p.brokenAt+102)
      const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
      for(const [j,q] of models[p.kind].entries()){
        const mesh=meshes[q.shape],id=index[q.shape]++
        if(reset)mesh.setColorAt(id,color.setHex(q.color))
        temp.position.set(p.x+cos*q.x+sin*q.z,q.y,p.z-sin*q.x+cos*q.z)
        temp.scale.set(q.w,q.h,q.d)
        temp.rotation.set(0,p.yaw,0,'YXZ')
        if(age>0){
          const seed=i*17+j*31
          const spin=Math.sin(seed*1.1),a=p.angle+spin*1.56
          const v=(.72+Math.cos(seed)*.55)*p.force
          const up=1+3*v
          const long=q.h>q.w
          const floor=.025+(long?q.w:Math.min(q.h,q.d))*.5
          const flight=(up+Math.sqrt(up*up+19.62*Math.max(0,q.y-floor)))/9.81
          const bounceTime=Math.max(0,age-flight)
          const bounce=.28*(9.81*flight-up)
          const offset=(1-Math.exp(-age*3))*v*2.9
          temp.position.x+=Math.sin(a)*offset
          temp.position.z+=Math.cos(a)*offset
          temp.position.y=age<flight?q.y+up*age-4.905*age*age:
            floor+Math.max(0,bounce*bounceTime-4.905*bounceTime*bounceTime)
          const t=Math.min(1,age/flight)
          temp.rotation.y+=spin*t*4
          if(long)temp.rotation.z=quarterTurn*t
          else if(q.d<q.h)temp.rotation.x=quarterTurn*t
        }
        temp.updateMatrix()
        mesh.setMatrixAt(id,temp.matrix)
      }
    }
    for(const mesh of Object.values(meshes)){
      mesh.instanceMatrix.needsUpdate=true
      if(reset&&mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    previous=street
    lastTick=tick
    broken=street.broken
  }
}
