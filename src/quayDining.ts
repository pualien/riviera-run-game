import {CourierFocus} from './courierFocus'
import * as T from 'three'
import {batch} from './bikes'
import {courierMotion} from './courier'
import {furnish} from './quayShops'
import {lighting} from './rivieraLight'
import {paint} from './surfaces'
import {venues,type Venue} from './quayMenu'
import type {loadPeople} from './models'
import type {State} from './types'

const brass=0xcb9e51,walnut=0x613523,linen=0xffefcf,night=0x22302f
function dish(id:string){
  const b=batch()
  b.append(new T.CylinderGeometry(.205,.172,.021,32),linen,0,.012,0)
  if(id==='water'){
    b.append(new T.CylinderGeometry(.058,.048,.161,16),0x92ced1,0,.103,0)
    b.append(new T.TorusGeometry(.058,.004,6,16).rotateX(Math.PI/2),linen,0,.185,0)
  }else if(id==='olive'||id==='focaccia'){
    b.box(0xd58d3b,.269,.062,.197,0,.054,0,.018)
    for(let i=0;i<12;i++)b.oval(id==='olive'?0x392c1b:0xf9c875,.014,.006,.012,(i%4-1.5)*.058,.084,(Math.floor(i/4)-1)*.056)
  }else{
    for(let i=0;i<34;i++){
      const radius=.133*Math.sqrt(i/34)
      b.append(new T.CylinderGeometry(.012,.009,.067,6).rotateZ(1.33).rotateY(i*5),
        i%4===0?0xffd791:id==='trofie'?0x799142:0xad3920,radius*Math.sin(i*2.4),.088-radius*.32,radius*Math.cos(i*2.4))
    }
  }
  return b
}

export function diningRoom(shop:Venue,models:Awaited<ReturnType<typeof loadPeople>>,map:T.Texture,shadow:T.Material){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.05,30)
  scene.environment=map;scene.environmentIntensity=.29
  scene.background=new T.Color(0xe4c094)
  const venue=venues[shop],bakery=shop==='bakery',accent=bakery?0x205249:0x903d30
  const fixtures=batch(),lights=lighting()
  lights.late.value=.35
  const rear=furnish(scene,new T.Matrix4().makeTranslation(-5.4,0,-2.92),10.8,3,bakery,lights)
  const tile=bakery?0xeed6aa:0xce9572
  fixtures.box(walnut,10.8,.12,12,0,-.065,0)
  for(let i=-9;i<9;i++)for(let j=-10;j<10;j++)
    fixtures.box((i+j)%2?tile:0xf5ddb7,.596,.018,.596,i*.6+.3,-.008,j*.6+.3)
  for(const s of [-1,1]){
    fixtures.box(tile,.16,4.6,12,s*5.31,2,0)
    fixtures.box(accent,.18,1.35,12,s*5.28,.67,0)
    fixtures.box(walnut,.24,.085,12,s*5.24,1.35,0)
    for(const z of [-1.6,1.46]){
      const x=s*4.29
      fixtures.append(new T.CylinderGeometry(.737,.737,.09,32),walnut,x,.77,z)
      fixtures.append(new T.CylinderGeometry(.111,.16,.75,12),night,x,.38,z)
      fixtures.box(accent,.44,.024,1.39,x,.82,z)
      for(const side of [-1,1]){
        fixtures.append(new T.CylinderGeometry(.19,.15,.025,20),linen,x+.39*side,.833,z)
        fixtures.box(walnut,.49,.09,.46,x,.47,z+side*.97)
        fixtures.box(accent,.49,.61,.082,x,.77,z+side*1.16)
        for(const k of [-1,1])fixtures.box(walnut,.058,.49,.37,x+k*.193,.23,z+side*.97)
      }
      fixtures.append(new T.CylinderGeometry(.076,.097,.23,12),linen,x,.94,z)
      for(let j=0;j<7;j++)fixtures.oval(j%2?0xd1963b:0xb1422f,.067,.067,.067,x+Math.sin(j)*.11,1.13+.045*Math.cos(j*2),z+Math.cos(j)*.11)
    }
  }
  // Oak counter with inset painted panels, a marble top and a brass rail.
  fixtures.box(walnut,6.6,1.01,.71,0,.51,-1.91)
  for(let j=-3;j<=3;j++){
    fixtures.box(accent,.875,.73,.041,j*.93,.53,-1.54)
    fixtures.box(brass,.68,.014,.044,j*.93,.805,-1.534)
    fixtures.box(brass,.68,.014,.044,j*.93,.254,-1.534)
  }
  fixtures.box(linen,6.76,.094,.86,0,1.052,-1.91)
  fixtures.rail(brass,.026,new T.Vector3(-3.23,.158,-1.416),new T.Vector3(3.23,.158,-1.416))
  for(let i=-3;i<=3;i++)fixtures.box(brass,.038,.045,.18,i,.158,-1.49)
  for(const s of [-1,1]){
    fixtures.box(walnut,1.48,.06,.52,s*2.32,1.13,-1.91)
    for(let i=0;i<7;i++){
      const x=s*2.32+(i-3)*.19
      if(bakery)fixtures.oval(i%2?0xd98936:0xe6b660,.092,.084,.219,x,1.24,-1.91)
      else{
        fixtures.append(new T.CylinderGeometry(.069,.07,.29,10),i%2?0x294935:0x592c27,x,1.3,-1.91)
        fixtures.append(new T.CylinderGeometry(.023,.055,.12,10),0x283426,x,1.5,-1.91)
        fixtures.append(new T.CylinderGeometry(.071,.071,.104,10),linen,x,1.29,-1.91)
      }
    }
    fixtures.box(walnut,.14,.24,10,s*2.84,3.54,-.6)
  }
  fixtures.box(tile,10.8,.14,12,0,3.75,0)
  // Framed tilework and corner shelves behind the side tables.
  for(const s of [-1,1]){
    for(const z of [-1.6,1.46]){
      fixtures.box(walnut,.082,1.13,1.63,s*5.18,2.32,z)
      fixtures.box(linen,.09,1.04,1.54,s*5.17,2.32,z)
      for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
        fixtures.append(new T.BoxGeometry(.012,.137,.137).rotateX(Math.PI/4),
          (i+j)%2?accent:brass,s*5.113,2.32+.19*j,z+.19*i)
      }
    }
    fixtures.box(walnut,.12,.17,11,s*5.19,3.54,0)
    fixtures.box(walnut,.16,.13,11,s*5.18,.067,0)
  }
  for(const x of [-2.81,2.81]){
    fixtures.box(night,.02,.69,.02,x,3.37,-1.58)
    fixtures.append(new T.CylinderGeometry(.076,.302,.19,24),accent,x,3.01,-1.58)
    fixtures.append(new T.CylinderGeometry(.298,.298,.035,24),linen,x,2.9,-1.58)
  }
  const room=fixtures.add(scene,.72,.05)
  const sign=paint(1024,160,g=>{
    g.fillStyle=bakery?'#174943':'#7a3025';g.fillRect(0,0,1024,160)
    g.strokeStyle='#e6b866';g.lineWidth=3;g.strokeRect(10,10,1004,140)
    g.fillStyle='#ffedcd';g.textAlign='center';g.font='bold 59px Georgia'
    g.fillText(venue.name.toUpperCase(),512,85,964)
    g.font='italic 31px Georgia';g.fillText(bakery?'Focaccia calda   ·   Olio di oliva':'Cucina ligure   ·   Pasta fresca',512,128)
  })
  const board=new T.Mesh(new T.PlaneGeometry(4.5,.704),new T.MeshBasicMaterial({map:sign}))
  board.position.set(0,2.926,-2.68);scene.add(board)
  const shadeGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  function shade(x:number,y:number,z:number,w:number,d:number){
    const patch=new T.Mesh(shadeGeo,shadow)
    patch.position.set(x,y,z);patch.scale.set(w,1,d);scene.add(patch)
    return patch
  }
  for(const s of [-1,1]){
    for(const z of [-1.6,1.46])shade(s*4.29,.005,z,2.38,3.95)
    shade(s*2.32,1.104,-1.91,2.28,.97)
  }
  for(let i=-3;i<=3;i++)shade(i,.004,-1.8,2.63,1.88)
  const plateShade=shade(.57,1.105,-1.75,.65,.56)
  const server=models.person(bakery?'linen':'marine'),player=models.person('courier')
  const apron=batch()
  apron.box(accent,.349,.519,.03,0,.026,-.175,.012)
  for(const sign of [-1,1]){
    apron.box(accent,.045,.112,.027,.107*sign,.322,-.157,.006)
    apron.box(brass,.014,.014,.012,.107*sign,.258,-.195)
  }
  apron.box(linen,.108,.042,.013,-.064,.19,-.197,.003)
  const uniform=apron.add(server.root.getObjectByName('Spine')!,.87,0)
  const motion=courierMotion(player.root),focus=new CourierFocus()
  scene.add(server.root,player.root,new T.HemisphereLight(0xffecc8,0xc3a891,1.6))
  const contact=new T.PlaneGeometry(1.06,.82).rotateX(-Math.PI/2)
  for(const person of [server,player]){
    const feet=new T.Mesh(contact,shadow)
    feet.position.y=.008;person.root.add(feet)
  }
  server.root.position.set(.66,0,-2.63)
  for(const x of [-2.4,0,2.4]){
    const lamp=new T.PointLight(0xffdda3,13,7)
    lamp.position.set(x,2.84,-1.58);scene.add(lamp)
  }
  const fill=new T.DirectionalLight(0xfff6e3,1.27)
  fill.position.set(-2,4,4);scene.add(fill)
  const plates=venue.menu.map(item=>{
    const mesh=dish(item.id).add(scene,.58,.05)
    mesh.position.set(.57,1.103,-1.75)
    return {mesh,id:item.id}
  })
  let served:string|undefined,placed=0,lastTime=-Infinity
  return {scene,camera,update(s:State,dt:number,aspect:number,reduced:boolean){
    const v=s.imperia!,r=v.career!.room!,t=v.tick/60
    if(served!==r.served){served=r.served;placed=t}
    const handoff=reduced?1:T.MathUtils.smoothstep(t-placed,0,.72)
    plateShade.visible=!!served
    plateShade.position.z=-2.06+.33*handoff
    for(const {mesh,id} of plates){
      mesh.visible=id===served
      mesh.position.z=-2.06+.33*handoff
    }
    server.root.rotation.y=Math.PI+Math.atan2(r.x-.66,r.z+2.63)*.63
    server.update(reduced?0:dt,0,served&&handoff<1?'handoff':'idle',handoff)
    player.root.position.set(r.x,.006,r.z)
    const cut=t<lastTime||t-lastTime>.35
    lastTime=t
    motion.face(dt,v.foot.heading,cut||reduced)
    player.jacket(s.life.outfit==='marine'?'#225d7b':s.life.outfit==='lemon'?'#e6ab32':'')
    motion.reset()
    player.update(dt,v.foot.speed)
    focus.begin({x:r.x,z:r.z,heading:v.foot.heading})
    focus.notice(0,server.root.position,'greeting')
    if(served&&t-placed<1.6)focus.notice(1,plateShade.position,'plate',1.12)
    motion.update(t,dt,v.foot.speed,v.foot.heading,0,player.phase(),0,false,false,reduced,cut,focus)
    camera.aspect=aspect;camera.fov=aspect<.9?68:53;camera.updateProjectionMatrix()
    camera.position.set(r.x*.81+1.16,2.61,r.z+3.31)
    camera.lookAt(r.x*.75+.13,1.21,r.z-1.93)
  },dispose(){
    for(const mesh of [room,rear,board,uniform,...plates.map(a=>a.mesh)]){mesh.geometry.dispose();mesh.material.dispose()}
    sign.dispose();contact.dispose();shadeGeo.dispose()
  }}
}
