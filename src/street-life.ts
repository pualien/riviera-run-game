import * as T from 'three'
import {batch} from './bikes'
import {paint} from './surfaces'
import {shelters} from './shelters'
import {ground} from './roads'
import {cartCenter} from './motion'
import type {State,Obstacle} from './types'
import type {loadModels} from './models'

const teal=0x1a5150,brass=0xc89952,cream=0xf5dfb1,iron=0x364046
type Cast=Awaited<ReturnType<typeof loadModels>>

export function arcades(scene:T.Scene,obstacles:Obstacle[]){
  // Cantilevered roofs keep the whole footpath clear for opposing walkers.
  const awning=batch()
  for(const z of [-1.52,1.52]){
    awning.box(teal,.084,3.18,.084,-1.23,1.07,z)
    awning.box(brass,.128,.09,.121,-1.23,.57,z)
    awning.box(teal,2.38,.09,.082,-.08,2.49,z)
    awning.rail(iron,.034,new T.Vector3(-1.23,1.91,z),new T.Vector3(-.26,2.49,z))
  }
  for(let i=0;i<15;i++){
    const color=i%2?teal:cream,z=(i-7)*.25
    awning.box(color,2.55,.059,.25,-.086,2.689,z)
    awning.box(color,.057,.178,.25,1.158,2.58,z)
  }
  awning.box(teal,2.59,.073,3.81,-.086,2.62,0)
  const source=awning.add(new T.Group(),.82,.05)
  for(const p of shelters){
    // At the market courtyard there is already a striped fabric roof.
    if(p.court)continue
    const roof=source.clone()
    roof.name='Sheltered footpath'
    roof.position.set(p.x,p.y,p.z)
    roof.rotation.y=-p.heading
    scene.add(roof)
    for(const z of [-1.52,1.52]){
      const post=roof.localToWorld(new T.Vector3(-1.23,1.1,z))
      obstacles.push({x:post.x,y:post.y,z:post.z,w:.099,d:.099,h:2.55})
    }
  }
}

// Rim, brass ferrules and striped panels catch the light independently.
export function umbrella(color=teal){
  const b=batch()
  b.rail(iron,.009,new T.Vector3(0,-.116,0),new T.Vector3(0,.847,0))
  for(let i=0;i<10;i++){
    b.append(new T.ConeGeometry(.568,.229,3,1,true,i*Math.PI/5,Math.PI/5),i%2?color:cream,0,.718,0)
  }
  b.oval(brass,.022,.037,.022,0,.847,0)
  const mesh=b.add(new T.Group(),.69,.06)
  mesh.material.side=T.DoubleSide
  return mesh
}

export function streetPorter(scene:T.Scene,models:Cast,contact:T.Material){
  const porter=models.person('crew'),body=porter.root
  porter.jacket('#466069')
  const cart=new T.Group(),frame=batch()
  frame.box(0x935027,.684,.085,.848,0,.418,0)
  for(const s of [-1,1]){
    frame.box(teal,.044,.243,.858,s*.322,.538,0)
    frame.box(brass,.048,.048,.869,s*.322,.67,0)
    frame.rail(teal,.022,new T.Vector3(s*.271,.399,.22),new T.Vector3(s*.271,.976,.63))
    frame.box(iron,.052,.054,.21,s*.271,.976,.687)
  }
  frame.box(teal,.648,.25,.043,0,.526,-.406)
  frame.add(cart,.66,.2)
  const tire=batch()
  tire.append(new T.TorusGeometry(.144,.032,6,24).rotateY(Math.PI/2),0x241e1b)
  tire.rail(brass,.039,new T.Vector3(-.038,0,0),new T.Vector3(.038,0,0))
  for(let j=0;j<4;j++)tire.append(new T.BoxGeometry(.035,.283,.014).rotateX(j*Math.PI/4),cream)
  const wheel=tire.add(cart)
  const wheels=[wheel,wheel.clone(),wheel.clone(),wheel.clone()]
  wheels.forEach((w,i)=>{
    w.position.set(i%2?.313:-.313,.177,i<2?.297:-.297)
    cart.add(w)
  })
  const load=batch()
  for(let j=0;j<3;j++){
    for(let i=0;i<5;i++)load.box(i%2?cream:0xc05333,.584,.024,.72,0,.012+.024*i+.129*j,0)
    load.box(0xc8934f,.603,.133,.036,0,.065+.129*j,0)
  }
  const stacks=load.add(cart,.88,.04)
  stacks.position.y=.461
  const label=paint(512,256,c=>{
    c.fillStyle='#ffde9a';c.fillRect(0,0,512,256)
    c.fillStyle='#963821';c.fillRect(7,7,498,242)
    c.fillStyle='#ffe2ad';c.textAlign='center'
    c.font='bold 69px Georgia';c.fillText('PROGRAMS',256,100,464)
    c.font='italic 73px Georgia';c.fillText('Caffè Stella',256,200,468)
  })
  const board=new T.Mesh(new T.PlaneGeometry(.605,.302),
    new T.MeshStandardMaterial({map:label,roughness:.72}))
  board.rotation.y=Math.PI;board.position.set(0,.562,-.439)
  cart.add(board)
  const sides=[-1,1].map(s=>{
    const panel=board.clone()
    panel.position.set(s*.351,.571,0)
    panel.rotation.y=s*Math.PI/2
    cart.add(panel)
    const suffix=s<0?'L':'R'
    return {arm:body.getObjectByName('Arm'+suffix)!,elbow:body.getObjectByName('Forearm'+suffix)!}
  })
  const head=body.getObjectByName('Head')!
  const patch=new T.Mesh(new T.PlaneGeometry(1.14,1.47).rotateX(-Math.PI/2),contact)
  const shadow=patch.clone()
  body.visible=cart.visible=patch.visible=shadow.visible=false
  scene.add(body,cart,patch,shadow)
  return (s:State,eye:T.Vector3,dt:number)=>{
    const p=s.programs
    const visible=!!p&&s.phase==='explore'&&Math.hypot(p.x-eye.x,p.z-eye.z)<96
    body.visible=cart.visible=patch.visible=shadow.visible=visible
    if(!visible||!p)return
    const q=cartCenter(p)
    const step=p.x< -10?.008:.045
    body.position.set(p.x,p.y+step,p.z)
    cart.position.set(q.x,ground(q.x,q.z)+step,q.z)
    cart.rotation.y=body.rotation.y=shadow.rotation.y=-p.heading
    patch.position.copy(body.position);shadow.position.copy(cart.position)
    for(const w of wheels)w.rotation.x=-p.travel/.177
    const work=p.loading/60,reach=work>0?.5+.5*Math.cos(work*3.1):0
    stacks.visible=!p.delivered
    stacks.scale.y=1-.39*work/40
    porter.update(dt,p.speed)
    head.rotation.x=-.26*reach
    for(const {arm,elbow} of sides){
      arm.rotation.set(.19+reach*.57,0,0)
      elbow.rotation.set(.92+reach*.23,0,0)
    }
  }
}
