import {imperiaView} from './imperiaView'
import {albaView} from './albaView'
import {ironwork} from './wear'
import {headlights} from './headlights'
import {indirect} from './indirect'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {finish} from './finish'
import {loadModels} from './models'
import {handoff} from './handoff'
import {screening} from './cast'
import {ground,halfWidth,nearest} from './roads'
import {town} from './town'
import {coastline} from './coast'
import {marina} from './marina'
import {roadFleet} from './bikes'
import {oaks} from './oaks'
import {riders} from './riders'
import {busyRide} from './rides'
import {spray} from './spray'
import {shower} from './weather'
import {parcels} from './props'
import type {Preview} from './activities'
import {cargoTrike} from './trike'
import {has,marketOpen,marquee,helped,project,fabrics} from './life'
import {venues} from './venues'
import {locals} from './locals'
import {promenade} from './promenade'
import {atmosphere,paint,paving,surfaces} from './surfaces'
import {stamps,type Simulation,type State,type Pose} from './sim'
import type {Profile} from './save'
import {angle,inside,local} from './motion'

function sole(x:number,z:number){
  const n=nearest(x,z)
  const raised=z>190||z< -184?0:clamp((n.distance-halfWidth(n.road))*5,0,1)*clamp(Math.abs(z+160)-1.5,0,1)
  return ground(x,z)+.043*raised
}
const mix=T.MathUtils.lerp
const approach=(a:number,b:number,t:number)=>a+angle(b-a)*t
const clamp=T.MathUtils.clamp
type Look = {x:number,y:number,center:boolean}

export async function makeView(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(55,1,.085,840)
  const post=finish(renderer,camera)
  const lowTier=new URLSearchParams(location.search).get('low')==='1'
  const [m,tex,bounce]=await Promise.all([loadModels(),surfaces(),indirect()])
  const sky=atmosphere(scene,tex.clouds)
  scene.add(paving(tex.road),ironwork())
  const small=lowTier||navigator.maxTouchPoints>0
  const beams=headlights(scene,small)
  const district=town(scene,tex.wall,tex.stone)
  bounce.attach(tex.road)
  scene.traverse(obj=>{
    if(obj instanceof T.InstancedMesh&&obj.material instanceof T.MeshStandardMaterial&&!obj.material.transparent){
      bounce.attach(obj.material)
    }
  })
  const coast=coastline(scene,district.obstacles,tex.wood)
  const boats=marina(scene)
  const lights=promenade(scene)
  const extension=await import('./cove').catch(()=>undefined)
  await oaks(scene,district.obstacles,extension?.coveTrees)
  // Capture before placing actors. Parked vans must never be baked into
  // their own windows. No scene capture is needed on the driving path.
  const coastLife=extension?.cove(scene,district.obstacles)
  const shops=venues(scene,district.obstacles,m)
  let preview:Preview|undefined
  const packages=parcels(scene)
  const rain=shower(scene,small)
  const mist=spray(scene,small)
  const reflections=new Map<boolean,T.WebGLCubeRenderTarget>()
  if(!small&&renderer.extensions.has('EXT_color_buffer_float')){
    const position=new T.Vector3(1.7,1.81,120)
    const generator=new T.PMREMGenerator(renderer)
    for(const dusk of [false,true]){
      sky(0,dusk,position,false)
      lights(dusk)
      district.update(position,dusk)
      reflections.set(dusk,generator.fromScene(scene,0,.12,830,{position,size:256}))
    }
    generator.dispose()
  }else{
    const map=paint(512,256,c=>{
      // The photograph covers the upper hemisphere. Use neutral diffuse
      // ground return below it on devices without the two scene captures.
      c.drawImage(tex.clouds.image,0,0,512,128)
      c.fillStyle='#504f48';c.fillRect(0,128,512,128)
    })
    map.mapping=T.EquirectangularReflectionMapping
    scene.environment=map
  }
  const blob=paint(96,96,c=>{
    const g=c.createRadialGradient(48,48,1,48,48,48)
    g.addColorStop(0,'rgba(24,16,13,.83)')
    g.addColorStop(.57,'rgba(24,16,13,.51)')
    g.addColorStop(1,'rgba(24,16,13,0)')
    c.fillStyle=g;c.fillRect(0,0,96,96)
  })
  const contactMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:blob})
  const onlookers=locals(scene,m,district.obstacles,contactMat)
  function shade(w:number,d:number){
    const plane=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),contactMat)
    scene.add(plane)
    return (p:T.Object3D,visible=p.visible)=>{
      plane.visible=visible;plane.position.copy(p.position)
      plane.position.y+=.038
      const {x,z}=p.position
      plane.rotation.set(ground(x,z-.5)-ground(x,z+.5),0,ground(x+.5,z)-ground(x-.5,z))
      plane.rotateY(p.rotation.y)
    }
  }
  const van=m.van(),trike=cargoTrike(),courier=m.person(),porter=m.person('Teo')
  const fleet=roadFleet(scene,m,van.root)
  const audience=coastLife&&screening(scene,m)
  const launchSeat=scene.getObjectByName('Launch seat')
  const patch=new T.Mesh(new T.CylinderGeometry(.065,.065,.016,8),new T.MeshStandardMaterial({color:0xfdcf66}))
  patch.rotation.x=Math.PI/2
  patch.position.set(-.109,.145,.164)
  courier.root.getObjectByName('Spine')!.add(patch)
  const passengers=riders(scene,m,district.obstacles)
  const film=m.prop('case'),board=m.prop('board'),sign=m.sign()
  board.position.set(5,0,-198.14)
  porter.root.position.set(1,0,-203);porter.root.rotation.y=Math.PI
  const transfer=handoff(courier.root,porter.root)
  scene.add(transfer.anchor)
  sign.root.position.set(7.43,0,124)
  district.obstacles.push({x:7.43,y:1.75,z:124,w:.23,d:.23,h:3.5})
  scene.add(van.root,trike.root,courier.root,porter.root,board,sign.root)
  const humanShade=shade(.98,.89),carShade=shade(3.88,7.44)
  const porterShade=shade(1,1)
  const coils=mergeGeometries(Array.from({length:5},(_,i)=>
    new T.TorusGeometry(.44-i*.053,.026,6,36).rotateX(Math.PI/2)))
  const rope=new T.MeshStandardMaterial({color:0x96744c})
  for(const [x,z] of [[8.24,200],[8.24,189],[8.24,160],[8.24,137],[10.61,-185],[-11,-197]]){
    const bollard=m.prop('mooring')
    bollard.position.set(x,.04,z)
    scene.add(bollard)
    district.obstacles.push({x,y:.24,z,w:.6,h:.51,d:.49})
    const coil=new T.Mesh(coils,rope)
    coil.position.set(x,.08,z+1);scene.add(coil)
  }
  for(const [x,z] of [[-7.95,114],[-8,-191],[-50,29]]){
    const cart=m.prop('handcart')
    cart.position.set(x,ground(x,z)+.04,z)
    scene.add(cart)
    district.obstacles.push({x,y:ground(x,z)+.5,z,w:.8,h:1,d:1.5})
  }
  const barrier=new T.Mesh(new T.BoxGeometry(8,.19,.15),new T.MeshStandardMaterial({color:0xff753d}))
  barrier.position.set(0,1.05,-206);scene.add(barrier)
  const poster=new T.Mesh(new T.PlaneGeometry(1.5,1.85),new T.MeshStandardMaterial({roughness:.83}))
  poster.position.set(0,1.3,.113);board.add(poster)
  const record=new T.Mesh(new T.PlaneGeometry(1.36,.91),new T.MeshStandardMaterial({emissive:0xffffff,emissiveIntensity:.13}))
  record.position.set(stamps.x,2.4,stamps.z);record.rotation.y=Math.PI*.5-.25;scene.add(record)
  let lastPoster='',lastRecord=''
  function print(s:State,profile:Profile){
    const status=!s.receipt?'Awaiting reel':s.receipt.onTime?'Reel aboard':'Booked for next sailing'
    const printKey=status+!!s.receipt?.program
    if(printKey!==lastPoster){
      lastPoster=printKey
      poster.material.map?.dispose()
      poster.material.map=paint(512,640,c=>{
        c.fillStyle='#ffdb96';c.fillRect(0,0,512,640)
        c.fillStyle='#ca5031';c.fillRect(12,12,488,438)
        c.fillStyle='#ffd260';c.beginPath();c.arc(310,256,134,0,7);c.fill()
        c.fillStyle='#114658'
        for(let i=0;i<19;i++)c.fillRect(12+i*25,384-42*Math.sin(i*.22),36,110)
        c.fillRect(12,389,488,105);c.fillRect(12,12,488,118)
        c.fillStyle='#114658';c.textAlign='center';c.font='italic bold 75px Georgia'
        c.fillText('Island Cinema',256,600,432)
        c.fillStyle='#ffefbe';c.font='bold 34px Arial';c.fillText('O P E N   A I R',256,459)
        c.font='bold 45px Arial';c.fillText(status,256,89,456)
        if(s.receipt?.program){c.font='bold 36px Georgia';c.fillStyle='#fff5c8';c.fillText('Programs by Lina',256,334)}
      })
    }
    const key=JSON.stringify(profile.best)
    if(key!==lastRecord){
      lastRecord=key
      record.material.map?.dispose()
      record.material.map=paint(768,480,c=>{
        c.fillStyle='#ffedc3';c.fillRect(0,0,768,480)
        c.fillStyle='#483725';c.font='bold 48px Georgia';c.textAlign='center';c.fillText('Courier log',384,78)
        for(const [i,name] of ['Waterfront','Market'].entries()){
          const x=196+i*373,got=profile.stamps.includes(name)
          c.strokeStyle=c.fillStyle=got?'#0c504a':'#aa9275'
          c.lineWidth=7;c.beginPath();c.arc(x,266,145,0,7);c.stroke()
          c.font='bold 42px Arial';c.fillText(name,x,260)
          c.fillText(got?'✓ '+(Math.floor((profile.best[name]??0)/6)/10).toFixed(1)+'s':'○',x,320)
        }
      })
      record.material.emissiveMap=record.material.map
    }
  }
  const npcCars=[m.van(),m.van()]
  const people=[m.person('walker'),m.person('vendor'),m.person('crew')]
  const actors=[...npcCars,...people]
  const load=new T.Mesh(new T.BoxGeometry(.61,.4,.43),new T.MeshStandardMaterial({color:0xb4713d}))
  load.position.set(0,1.08,-.42);load.castShadow=true
  people[2].root.add(load)
  const stripe=new T.Mesh(new T.BoxGeometry(.071,.402,.433),new T.MeshStandardMaterial({color:0xe9bb7a}))
  load.add(stripe)
  const shadow=actors.map((actor,i)=>{
    scene.add(actor.root)
    if(i<2){
      actor.root.scale.setScalar(.91)
      npcCars[i].paint(i?'#a9532d':'#bb995e')
      return shade(3,5.9)
    }
    return shade(.94,.85)
  })
  scene.traverse(obj=>{
    if(obj instanceof T.SkinnedMesh&&obj.material instanceof T.MeshStandardMaterial)bounce.attach(obj.material)
  })
  const previous:Pose[]=[]
  function before(s:State){
    const copy=(p:Pose,i:number)=>{
      previous[i]??={...p}
      const a=previous[i]
      a.x=p.x;a.y=p.y;a.z=p.z;a.heading=p.heading
    }
    copy(s.foot,0);copy(s.van,1)
    s.actors.forEach((p,i)=>copy(p,i+2))
  }
  function place(node:T.Object3D,p:Pose,i:number,alpha:number){
    const prev=previous[i]
    if(!prev||Math.abs(prev.z-p.z)+Math.abs(prev.x-p.x)>1)alpha=1
    node.position.set(mix(prev.x,p.x,alpha),mix(prev.y,p.y,alpha),mix(prev.z,p.z,alpha))
    node.rotation.set(0,-approach(prev.heading,p.heading,alpha),0)
  }
  const aim=new T.Vector3(),arm=new T.Vector3(),focus=new T.Vector3()
  let yaw=0,tilt=0,idle=0,length=5,drive=0,scale=1,aboardLaunch=false
  function resize(level=scale){
    scale=level
    const aspect=innerWidth/innerHeight
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,aspect<1?1.56:1.35)*scale)
    renderer.setSize(innerWidth,innerHeight,false)
  }
  let island:ReturnType<typeof albaView>|undefined
  let riviera:ReturnType<typeof imperiaView>|undefined
  let coastCamera=false
  let cityCamera=false
  function reset(s:State){
    cityCamera=false
    before(s)
    yaw=s.seated?s.van.heading:s.foot.heading
    drive=+s.seated;tilt=0;idle=0;length=9
  }
  resize()
  function render(sim:Simulation,profile:Profile,dt:number,alpha:number,look:Look,reduced:boolean){
    const s=sim.state,v=s.van,f=s.foot,t=sim.transition
    if(s.imperia?.active){
      riviera??=imperiaView(camera,m,tex,contactMat,renderer,small)
      riviera.scene.environment=reflections.get(s.dusk)?.texture??scene.environment
      yaw=riviera.view(s,dt,look,small||scale<.88,!coastCamera)
      coastCamera=true;cityCamera=false
      post.render(riviera.scene,s.wet,scale>.76&&!lowTier,s.imperia.tick/60,s.dusk)
      return
    }
    if(coastCamera){coastCamera=false;camera.far=840;camera.updateProjectionMatrix();reset(s)}
    if(s.city?.active){
      island??=albaView(camera,m,tex,contactMat)
      island.scene.environment=reflections.get(s.dusk)?.texture??scene.environment
      yaw=island.view(s,dt,look,small||scale<.88,reduced,!cityCamera)
      cityCamera=true
      post.render(island.scene,false,scale>.76&&!lowTier,s.city.tick/60,s.dusk)
      return
    }
    if(cityCamera)reset(s)
    const dusk=preview?.card?.dusk??preview?.dusk??s.dusk
    const item=preview?.item
    const smallCar=item==='trike'||item==='trikePaint'||item!=='paint'&&s.life.vehicle==='trike'
    const car=smallCar?trike:van
    trike.root.visible=smallCar;van.root.visible=!smallCar
    van.paint(has(s.life,'paint')||item==='paint'?'#23baca':'')
    trike.paint(has(s.life,'trikePaint')||item==='trikePaint'?'#cd4b23':'')
    courier.jacket(fabrics[item==='marine'||item==='lemon'?item:s.life.outfit])
    patch.visible=!!s.life.patch
    patch.material.color.set(s.life.patch==='swim'?0x53d5e5:0xfdcf66)
    const stage=item==='lights'?1:item==='cinema'?2:project(s.life)
    const open=has(s.life,'boathouse')||item==='boathouse'
    coastLife?.(dusk===s.dusk?s:{...s,dusk},open,stage,s.shore.enabled!==false)
    audience?.(dusk===s.dusk?s:{...s,dusk},stage===2&&s.shore.enabled!==false,dt)
    place(car.root,v,1,alpha)
    place(courier.root,f,0,alpha)
    const sailing=s.shore.launch&&launchSeat
    if(sailing){
      sailing.getWorldPosition(courier.root.position)
      sailing.getWorldQuaternion(courier.root.quaternion)
    }
    const door=t?Math.sin(t.progress*Math.PI):0
    const r=s.ride
    const elapsed=r?s.worldTick-r.at:0
    const opening=r&&busyRide(s)?Math.sin(Math.PI*clamp((r.stage==='boarding'?r.duration-elapsed:elapsed)/56,0,1)):0
    car.update(v.travel,v.steer,v.braking,v.roll,v.pitch,v.heave,t?.side===-1?door:r?.side===-1?opening:0,t?.side===1?door:r?.side===1?opening:0,ground,s.dusk&&s.seated)
    if(t&&t.kind!=='handoff'){
      const toSeat=t.kind==='enter'?t.progress:1-t.progress
      const pos=local(v,t.side*mix(1.48,smallCar?0:.46,toSeat),mix(.81,smallCar?.624:.81,toSeat))
      const u=t.kind==='enter'?Math.min(1,t.progress*3):1
      courier.root.position.set(mix(f.x,pos.x,u),v.y+(smallCar?.418:.46)*toSeat,mix(f.z,pos.z,u))
      courier.root.rotation.y=-v.heading
    }
    if(s.seated&&!t){
      car.seat.getWorldPosition(courier.root.position)
      car.seat.getWorldQuaternion(courier.root.quaternion)
    }
    courier.root.visible=true
    courier.update(dt,f.speed,t?.kind??(s.cargo==='hand'?'carry':s.seated||sailing?'seated':s.life.job?.step?'lift':'idle'),t?.progress,sole,s.shore.swim)
    porter.root.position.set(1,0,-203);porter.root.rotation.y=Math.PI
    porter.update(dt,0,'idle')
    const socket=t?.kind==='handoff'?transfer.pose(t.progress):s.cargo==='van'?car.shelf:s.cargo==='hand'?courier.hand:porter.hand
    porterShade(porter.root)
    if(film.parent!==socket)socket.add(film)
    film.visible=s.cargo!=='delivered'||t?.kind==='handoff'
    packages(s,film,courier.root,car.shelf)
    carShade(car.root);humanShade(courier.root,(!s.seated||!!t)&&!s.shore.ride&&!s.shore.swim)
    s.actors.forEach((a,i)=>{
      if(i>=5)return
      const actor=actors[i]
      if(a.kind==='crew')load.visible=a.task==='loading'&&a.destination==='ramp'
      place(actor.root,a,i+2,alpha)
      actor.root.visible=actor.root.position.distanceToSquared(car.root.position)<145**2||actor.root.position.distanceToSquared(courier.root.position)<145**2
      if(!actor.root.visible){shadow[i](actor.root,false);return}
      if(i<2)npcCars[i].update(a.progress,0,a.speed<.2,0,0,0,0,0,ground,s.dusk)
      else people[i-2].update(dt,a.speed,a.task==='signal'?'signal':a.task==='loading'||a.task==='poster'?'lift':'idle',0,sole)
      shadow[i](actor.root)
    })
    fleet(s,dt,alpha)
    passengers(s,dt)
    barrier.visible=s.departure
    print(s,profile)
    const vertical=camera.aspect<.86
    const wantedDrive=t&&t.kind!=='handoff'?(t.kind==='enter'?t.progress:1-t.progress):+s.seated
    drive=mix(drive,wantedDrive,1-Math.exp(-dt*17))
    if(look.center){yaw=s.seated?v.heading:f.heading;tilt=0}
    if(look.x||look.y){
      idle=1.3;yaw+=look.x;tilt=clamp(tilt+look.y,-.73,.49)
    }else if(idle>0)idle-=dt
    else if(drive>.01&&(Math.abs(v.speed)>.05||drive<.996)){
      yaw=approach(yaw,v.heading,1-Math.exp(-dt*6.6))
      tilt*=Math.exp(-dt*3)
    }
    const yOffset=vertical?.14:0
    aim.copy(courier.root.position).lerp(car.root.position,drive)
    const pier=clamp((-f.z-186)/6,0,1)*(1-drive)
    let shoulder=(1-drive)*.21+pier*(vertical?.28:.49)
    const offsetX=Math.cos(yaw),offsetZ=Math.sin(yaw)
    if(!s.seated&&inside(v,{x:aim.x+shoulder*offsetX,z:aim.z+shoulder*offsetZ},1.26,2.52)) shoulder=-.17
    aim.x+=shoulder*Math.cos(yaw);aim.z+=shoulder*Math.sin(yaw)
    aim.y+=mix(1.39,1.56,drive)
    const back=mix(vertical?4.7:3.15,vertical?9.5:6.64,drive)
    arm.set(-Math.sin(yaw)*back,mix(.58,1.06,drive)-tilt*back,Math.cos(yaw)*back)
    if(pier>0){
      const offset=inside(v,{x:aim.x+offsetX,z:aim.z+offsetZ},1.35,2.55)?-1:1
      arm.x+=offset*1.25*pier*offsetX
      arm.z+=offset*1.25*pier*offsetZ
    }
    let dist=sim.cameraDistance(aim.x,aim.y,aim.z,arm.x,arm.y,arm.z)
    if(!s.seated&&drive<.1&&Math.hypot(f.x-v.x,f.z-v.z)<9){
      const size=arm.length()
      for(let d=.13;d<dist;d+=.12){
        if(aim.y+arm.y*d/size<v.y+2.25&&inside(v,{x:aim.x+arm.x*d/size,z:aim.z+arm.z*d/size},1.15,2.46)){
          dist=Math.max(.24,d-.13);break
        }
      }
    }
    length=Math.min(dist,length+dt*11)
    camera.position.copy(aim).addScaledVector(arm,Math.max(.15,length)/arm.length())
    camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+.37)
    focus.set(Math.sin(yaw),0,-Math.cos(yaw)).multiplyScalar(mix(.92,5.9,drive))
    focus.add(aim)
    focus.y+=mix(-.12,-.47,drive)+tilt*mix(1,5,drive)-yOffset*back
    if(!reduced&&s.incident){
      const k=(s.worldTick-s.incident.tick)/60
      if(k<.57&&k>=0){
        const j=s.incident.severity*Math.exp(-k*7)
        camera.position.y+=Math.sin(k*41)*j*.17
        camera.position.x+=Math.cos(k*26)*j*.089
      }
    }
    camera.lookAt(focus)
    camera.fov=55+(vertical?13:0)+(reduced?0:Math.min(3,Math.abs(v.speed)*.16)*drive)
    if(s.shore.ride){
      // Frame the launch from the channel, clear of the shuttle roof.
      const bearing=f.heading+(sailing?-1.08:.61)
      if(sailing&&!aboardLaunch){yaw=bearing;idle=0}
      if(idle<=0)yaw=approach(yaw,bearing,Math.min(1,dt*1.7))
      camera.position.copy(courier.root.position).add(new T.Vector3(-Math.sin(yaw)*8,sailing?2.45:4,Math.cos(yaw)*8))
      camera.lookAt(courier.root.position)
    }
    aboardLaunch=!!sailing
    if(s.shore.swim>0){
      const blend=s.shore.swim
      camera.position.y=mix(camera.position.y,.47-tilt*1.35,blend)
      focus.y=mix(focus.y,-1.04+tilt*.66,blend)
      camera.lookAt(focus)
    }
    if(preview?.card){
      const k=preview.card
      camera.position.set(k.x,k.y,k.z)
      camera.rotation.set(k.tilt,-k.yaw,0,'YXZ')
      camera.fov=k.fov
    }else if(preview?.item){
      if(item==='marine'||item==='lemon'){
        camera.position.set(f.x+2.42,f.y+1.49,f.z+.32)
        camera.lookAt(f.x,f.y+.98,f.z)
      }else if(item==='boathouse'){
        camera.position.set(-110,5,-4);camera.lookAt(-117,2,-23)
      }else if(item==='lights'||item==='cinema'){
        if(item==='cinema'){
          camera.position.set(-106.5,3.8,24.5);camera.lookAt(-89,3.45,25.9)
        }else{
          camera.position.set(-135,2.4,8);camera.lookAt(-115,3.5,14)
        }
      }else if(item==='trike'||item==='trikePaint'){
        trike.root.position.set(-117,0,-16);trike.root.rotation.y=-Math.PI
        camera.position.set(-121,2,-13);camera.lookAt(-117,1,-16)
      }else if(preview.item==='paint'){
        camera.position.set(v.x+5,v.y+2.35,v.z+5.25)
        camera.lookAt(v.x,v.y+1,v.z)
      }else{
        camera.position.set(0,2.2,197)
        camera.lookAt(0,3.8,208)
      }
    }
    camera.updateProjectionMatrix()
    courier.root.visible=!preview?.card&&(!!sailing||length>.85&&!s.shore.ride)
    sign.update(.42*innerHeight/(2*Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(sign.root.position)))
    const climate=s.life.climate
    sky(s.worldTick/60,dusk,camera.position,scale<.88||lowTier||navigator.maxTouchPoints>0,s.life.auto?climate.cloud:0)
    rain(s,camera.position)
    shops(s.phase==='explore',dusk,preview?.item==='frame'?1:preview?.item==='letters'?2:marquee(s.life),!!helped(s.life),marketOpen(s),dt,s)
    district.update(camera.position,dusk,s.shore.enabled===false?'unavailable':s.phase==='explore'?'open':'later')
    coast(s.worldTick/60)
    boats(s)
    lights(dusk)
    onlookers(camera.position,s.worldTick/60,dt,v,s)
    if(reflections.size)scene.environment=reflections.get(dusk)!.texture
    tex.wet.value=s.wet?1:s.life.auto?climate.surface:0
    tex.pool.value=+(s.wet||s.life.auto&&climate.pool)
    mist(s,tex.wet.value)
    const auto=car.root
    beams.update(auto,smallCar,dusk&&s.seated)
    tex.driver.value.set(auto.position.x,auto.position.z,Math.cos(auto.rotation.y),-Math.sin(auto.rotation.y))
    tex.lamps.value.set(+(s.dusk&&s.seated),v.braking?1:s.dusk&&s.seated?.18:0)
    post.render(scene,tex.wet.value>.01,scale>.76&&!lowTier,s.worldTick/60,dusk)
  }
  function dispose(){
    for(const world of [scene,island?.scene,riviera?.scene])world?.traverse(o=>{
      if(o instanceof T.DirectionalLight)o.shadow.dispose()
      if(o instanceof T.Mesh){
        o.geometry.dispose()
        o.customDepthMaterial?.dispose()
        for(const mat of Array.isArray(o.material)?o.material:[o.material]){
          for(const k of Object.values(mat))if(k instanceof T.Texture)k.dispose()
          mat.dispose()
        }
        if(o instanceof T.InstancedMesh)o.dispose()
        if(o instanceof T.SkinnedMesh)o.skeleton.dispose()
      }
    })
    if(reflections.size)for(const probe of reflections.values())probe.dispose()
    else scene.environment?.dispose()
    riviera?.dispose();beams.dispose();bounce.dispose();post.dispose();renderer.dispose()
  }
  return {enabled:!!coastLife,preview(p?:Preview){preview=p},renderer,render,dispose,resize,reset,before,obstacles:district.obstacles,get yaw(){return yaw},get scale(){return scale}}
}
