import * as T from 'three'
import {imperia,person,type Visit} from './imperia'
import {frames} from './sunday'
import {paint} from './surfaces'
import {distance} from './motion'

export function sundayView(scene:T.Scene){
  const root=new T.Group()
  scene.add(root)
  const gold=new T.MeshBasicMaterial({color:0xffbd4a})
  const iron=new T.MeshStandardMaterial({color:0x344354,roughness:.36,metalness:.5})
  const disc=new T.CylinderGeometry(.24,.24,.105,32)
  const label=new T.CylinderGeometry(.21,.21,.012,32)
  const hole=new T.CylinderGeometry(.039,.039,.015,12)
  const tins=frames.map(q=>{
    const tin=new T.Group(),lid=new T.Mesh(label,gold)
    lid.position.y=.056
    tin.add(new T.Mesh(disc,iron),lid)
    for(let i=0;i<5;i++){
      const cut=new T.Mesh(hole,iron)
      cut.position.set(.13*Math.sin(i*1.257),.06,.13*Math.cos(i*1.257))
      tin.add(cut)
    }
    tin.position.set(q.x,imperia.height(q.x,q.z)+.68,q.z)
    root.add(tin)
    return tin
  })
  const ring=new T.Mesh(new T.TorusGeometry(1,.035,6,48),gold)
  ring.rotation.x=Math.PI/2;root.add(ring)
  const screen=new T.Group()
  const poster=paint(1024,512,g=>{
    g.fillStyle='#ffcb74';g.fillRect(0,0,1024,512)
    g.fillStyle='#f47850';g.beginPath();g.arc(810,266,155,0,Math.PI*2);g.fill()
    g.fillStyle='#163345';g.font='bold 119px Georgia';g.fillText('The Sunday',58,165);g.fillText('Reel',58,280)
    g.fillRect(0,380,1024,132)
    g.beginPath();g.moveTo(700,348);g.lineTo(785,207);g.lineTo(785,348);g.fill()
    g.beginPath();g.moveTo(675,357);g.lineTo(879,357);g.lineTo(845,396);g.lineTo(711,396);g.fill()
    g.fillStyle='#fff0cc';g.font='bold 34px sans-serif';g.fillText('IMPERIA    /    LINA   +   TEO   +   EMI',60,457)
  })
  const placard=new T.Mesh(new T.PlaneGeometry(5,2.5),new T.MeshBasicMaterial({map:poster,side:T.DoubleSide}))
  placard.position.y=2.3;screen.add(placard)
  const pole=new T.BoxGeometry(.09,3.55,.09)
  for(const x of [-2.4,2.4]){
    const leg=new T.Mesh(pole,iron)
    leg.position.set(x,1.76,-.065);screen.add(leg)
  }
  root.add(screen)
  return {update(v:Visit,reduced:boolean){
    const a=v.career?.album,p=person(v)
    tins.forEach((tin,i)=>{
      tin.visible=!a?.found.includes(i)&&distance(p,frames[i])<42
      if(!tin.visible)return
      tin.rotation.set(1.16,Math.atan2(p.x-tin.position.x,p.z-tin.position.z),0,'YXZ')
      tin.position.y=imperia.height(tin.position.x,tin.position.z)+.68+(reduced?0:Math.sin(v.tick*.04)*.09)
    })
    ring.visible=!!a?.trial&&!!v.goal
    if(a?.trial&&v.goal){
      const boat=a.trial.course==='boat'
      ring.scale.setScalar(boat?14:2.7)
      ring.position.set(v.goal.x,boat?.52:imperia.height(v.goal.x,v.goal.z)+.18,v.goal.z)
    }
    screen.visible=!!a?.ending
    if(a?.ending){
      const theatre=a.ending==='theatre',x=theatre?350:2627,z=theatre?2619:1373
      screen.position.set(x,imperia.height(x,z),z)
      screen.rotation.y=theatre?-2.45:1.28
    }
  },dispose(){
    scene.remove(root)
    for(const obj of [gold,iron,disc,label,hole,ring.geometry,poster,placard.geometry,placard.material,pole])obj.dispose()
  }}
}
