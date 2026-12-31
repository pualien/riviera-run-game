import {CourierFocus} from './courierFocus'
import * as T from 'three'
import {batch} from './bikes'
import {courierMotion} from './courier'
import {furnish} from './quayShops'
import {lighting} from './rivieraLight'
import {terraceScans} from './terraceScans'
import {paint,perturb,type scan} from './surfaces'
import {venues,type Venue} from './quayMenu'
import type {loadPeople} from './models'
import type {State} from './types'

const brass=0xcb9e51,linen=0xffefcf,night=0x22302f
function dish(id:string){
  const b=batch()
  b.append(new T.CylinderGeometry(.205,.172,.021,32),linen,0,.012,0)
  if(id==='pistacchio'||id==='fragola'){
    b.append(new T.CylinderGeometry(.076,.049,.097,20),0xffe6c6,0,.068,0)
    for(let i=0;i<3;i++)b.oval(id==='fragola'?0xe08086:0x9cac66,.043,.045,.045,Math.cos(i*2.1)*.034,.119,Math.sin(i*2.1)*.034)
    b.box(0xd0995a,.036,.102,.008,.04,.16,0)
  }else if(id==='supplies'){
    b.box(0xb6753d,.29,.135,.225,0,.098,0,.024)
    for(let i=0;i<6;i++)b.oval(i%2?0xa33028:0xd9b94e,.043,.059,.04,(i%3-1)*.089,.179,i<3?.05:-.05)
    b.append(new T.TorusGeometry(.098,.011,7,24),0x6d4327,0,.19,0)
  }else if(id==='espresso'){
    b.append(new T.CylinderGeometry(.051,.034,.067,20),linen,0,.056,0)
    b.append(new T.CylinderGeometry(.047,.046,.006,20),0x572915,0,.089,0)
    b.append(new T.TorusGeometry(.022,.006,7,18),linen,.052,.059,0)
  }else if(id==='cornetto'){
    for(let i=-5;i<=5;i++)b.oval(i%2?0xd69448:0xb76a26,.024,.044-.005*Math.abs(i),.069-.009*Math.abs(i),.019*i,.048,.003*i*i)
  }else if(id==='water'){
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

export function diningRoom(shop:Venue,models:Awaited<ReturnType<typeof loadPeople>>,map:T.Texture,shadow:T.Material,wood:Awaited<ReturnType<typeof scan>>){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.05,30)
  scene.environment=map;scene.environmentIntensity=.29
  scene.background=new T.Color(0xe4c094)
  const venue=venues[shop],gelato=shop==='gelato',market=shop==='market',coffee=shop==='coffee',bakery=market||gelato||shop==='bakery'||coffee,accent=gelato?0x975757:coffee?0x234058:bakery?0x205249:0x903d30
  const fixtures=batch(),lights=lighting()
  lights.late.value=.35
  const goods=terraceScans(),joinery=batch()
  const rear=furnish(scene,new T.Matrix4().makeTranslation(-5.4,0,-2.92),10.8,3,bakery,lights,goods)
  const tile=bakery?0xeed6aa:0xce9572
  joinery.box(0xffffff,10.8,.12,12,0,-.065,0)
  for(let i=-9;i<9;i++)for(let j=-10;j<10;j++)
    fixtures.box((i+j)%2?tile:0xf5ddb7,.596,.018,.596,i*.6+.3,-.008,j*.6+.3)
  for(const s of [-1,1]){
    fixtures.box(tile,.16,4.6,12,s*5.31,2,0)
    fixtures.box(accent,.18,1.35,12,s*5.28,.67,0)
    joinery.box(0xffffff,.24,.085,12,s*5.24,1.35,0)
    for(const z of [-1.6,1.46]){
      const x=s*4.29
      goods.place('round_wooden_table_01',x,0,z,z*.14,1.053,.812)
      fixtures.box(accent,.44,.024,1.39,x,.82,z)
      for(const side of [-1,1]){
        fixtures.append(new T.CylinderGeometry(.19,.15,.025,20),linen,x+.39*side,.833,z)
        goods.place('painted_wooden_chair_01',x,0,z+side*.97,side===1?Math.PI:0)
        goods.place(bakery?'3DPastry001':'3DBread001',x+.39*side,.846,z,side*.4,1.23)
      }
      fixtures.append(new T.CylinderGeometry(.076,.097,.23,12),linen,x,.94,z)
      for(let j=0;j<7;j++)fixtures.oval(j%2?0xd1963b:0xb1422f,.067,.067,.067,x+Math.sin(j)*.11,1.13+.045*Math.cos(j*2),z+Math.cos(j)*.11)
    }
  }
  // Oak counter with inset painted panels, a marble top and a brass rail.
  joinery.box(0xffffff,6.6,1.01,.71,0,.51,-1.91)
  for(let j=-3;j<=3;j++){
    joinery.box(accent,.875,.73,.041,j*.93,.53,-1.54)
    fixtures.box(brass,.68,.014,.044,j*.93,.805,-1.534)
    fixtures.box(brass,.68,.014,.044,j*.93,.254,-1.534)
  }
  fixtures.box(linen,6.76,.094,.86,0,1.052,-1.91)
  fixtures.rail(brass,.026,new T.Vector3(-3.23,.158,-1.416),new T.Vector3(3.23,.158,-1.416))
  for(let i=-3;i<=3;i++)fixtures.box(brass,.038,.045,.18,i,.158,-1.49)
  for(const s of [-1,1]){
    joinery.box(0xffffff,1.48,.06,.52,s*2.32,1.13,-1.91)
    for(let i=0;i<7;i++){
      const x=s*2.32+(i-3)*.19
      if(bakery){
        goods.place('3DBread011',x,1.16,-2.01,1.48+.08*Math.sin(i),1.61)
        goods.place(s<0?'3DPastry001':'3DBread001',x,1.16,-1.765,.14*i,1.29)
      }
      else{
        fixtures.append(new T.CylinderGeometry(.069,.07,.29,10),i%2?0x294935:0x592c27,x,1.3,-1.91)
        fixtures.append(new T.CylinderGeometry(.023,.055,.12,10),0x283426,x,1.5,-1.91)
        fixtures.append(new T.CylinderGeometry(.071,.071,.104,10),linen,x,1.29,-1.91)
      }
    }
    joinery.box(0xffffff,.14,.24,10,s*2.84,3.54,-.6)
  }
  fixtures.box(tile,10.8,.14,12,0,3.75,0)
  // Framed tilework and corner shelves behind the side tables.
  for(const s of [-1,1]){
    for(const z of [-1.6,1.46]){
      joinery.box(0xffffff,.082,1.13,1.63,s*5.18,2.32,z)
      fixtures.box(linen,.09,1.04,1.54,s*5.17,2.32,z)
      for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
        fixtures.append(new T.BoxGeometry(.012,.137,.137).rotateX(Math.PI/4),
          (i+j)%2?accent:brass,s*5.113,2.32+.19*j,z+.19*i)
      }
    }
    joinery.box(0xffffff,.12,.17,11,s*5.19,3.54,0)
    joinery.box(0xffffff,.16,.13,11,s*5.18,.067,0)
  }
  for(const x of [-2.81,2.81]){
    fixtures.box(night,.02,.69,.02,x,3.37,-1.58)
    fixtures.append(new T.CylinderGeometry(.076,.302,.19,24),accent,x,3.01,-1.58)
    fixtures.append(new T.CylinderGeometry(.298,.298,.035,24),linen,x,2.9,-1.58)
  }
  if(gelato||market){
    for(let i=0;i<6;i++){
      const x=-2.95+i*.41
      fixtures.box(market?0xb87a43:0x9ba5a0,.394,.12,.43,x,1.21,-1.92,.025)
      for(let j=0;j<12;j++)fixtures.oval((market?[0xb9412d,0xc0ad32,0xc58638]:[0xe9b2b4,0xa9b67c,0x684031])[i%3],.056,.059,.05,x+.083*(j%4-1.5),1.29,-1.92+.113*(Math.floor(j/4)-1))
    }
  }
  if(coffee){
    fixtures.box(night,1.08,.46,.51,-1,1.42,-1.98,.058)
    fixtures.box(brass,1.15,.077,.59,-1,1.68,-1.98,.028)
    for(const x of [-1.33,-1,-.67]){
      fixtures.append(new T.CylinderGeometry(.056,.056,.06,18).rotateX(Math.PI/2),brass,x,1.53,-1.71)
      fixtures.append(new T.CylinderGeometry(.065,.043,.087,16),linen,x,1.76,-1.93)
      fixtures.rail(night,.023,new T.Vector3(x,1.35,-1.71),new T.Vector3(x+.14,1.35,-1.57))
    }
  }
  const props=goods.publish(scene)
  const timber=joinery.add(scene,.82,0)
  Object.assign(timber.material,wood)
  timber.material.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 grain=abs(normal.y)>.5?position.xz:(abs(normal.x)>.5?position.zy:position.xy);
      vMapUv=grain/vec2(1.95,1.4);
      vNormalMapUv=vMapUv;`)
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      float timberValue=texture2D(map,vMapUv).r;
      vec3 stain=mix(vec3(.124,.044,.022),vec3(1.),step(vColor.r,.96));
      float contrast=mix(.63,.28,step(vColor.r,.96));
      diffuseColor.rgb*=stain*mix(1.,clamp(.24+timberValue*15.,.26,2.4),contrast);`)
      .replace('#include <roughnessmap_fragment>',`
        vec3 surfaceNR=texture2D(normalMap,vNormalMapUv).rgb;
        float roughnessFactor=clamp(surfaceNR.b,.32,.89);`)
      .replace('#include <normal_fragment_maps>',perturb)
  }
  const room=fixtures.add(scene,.72,.05)
  const sign=paint(1024,160,g=>{
    g.fillStyle=bakery?'#174943':'#7a3025';g.fillRect(0,0,1024,160)
    g.strokeStyle='#e6b866';g.lineWidth=3;g.strokeRect(10,10,1004,140)
    g.fillStyle='#ffedcd';g.textAlign='center';g.font='bold 59px Georgia'
    g.fillText(venue.name.toUpperCase(),512,85,964)
    g.font='italic 31px Georgia';g.fillText(gelato?'Pistacchio   ·   Fragola':market?'Frutta fresca   ·   Dispensa':coffee?'Espresso   ·   Pasticceria':bakery?'Focaccia calda   ·   Olio di oliva':'Cucina ligure   ·   Pasta fresca',512,128)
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
  if(bakery)for(const side of [-1,1])for(let i=-3;i<=3;i++){
    const x=side*2.32+i*.19
    shade(x,1.162,-2.01,.185,.39)
    shade(x,1.162,-1.765,.228,.18)
  }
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
    for(const mesh of props.children)(mesh as T.InstancedMesh).dispose()
    for(const mesh of [timber,room,rear,board,uniform,...plates.map(a=>a.mesh)]){mesh.geometry.dispose();mesh.material.dispose()}
    sign.dispose();contact.dispose();shadeGeo.dispose()
  }}
}
