import {selected} from './fleet'
import {damage} from './imperiaCareer'
import {makeCar,makeLampo} from './motorpool'
import * as T from 'three'
import {paint} from './surfaces'
import type {loadPeople} from './models'
import type {Visit} from './imperia'

/** Both workshops use the same compact service bay and its own indoor camera. */
export function officina(models:Awaited<ReturnType<typeof loadPeople>>,footprint:T.Texture,environment:T.Texture){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.05,30)
  scene.environment=environment;scene.environmentIntensity=.34
  scene.background=new T.Color(0x182b34)
  const cube=new T.BoxGeometry(),mats=new Map<number,T.MeshStandardMaterial>()
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number){
    if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color}))
    const part=new T.Mesh(cube,mats.get(color))
    part.position.set(x,y,z);part.scale.set(w,h,d);scene.add(part)
  }
  const blue=0x165461,cream=0xeedfbf,red=0xb24128,steel=0x39464d
  // Keep the walkable service aisle clear. The west bay is outside the
  // room's movement limits and shows the active car and its saved damage during repair.
  const lampo=makeLampo()
  let bayCar:ReturnType<typeof makeCar>|undefined
  let bayVehicle=''
  const shadow=new T.Mesh(new T.PlaneGeometry(3.2,5.4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:footprint,transparent:true,depthWrite:false}))
  shadow.position.y=-.014
  const bayMount=new T.Group()
  bayMount.position.set(-5.04,.17,.34)
  bayMount.rotation.y=Math.PI-.18
  bayMount.add(lampo.root,shadow)
  scene.add(bayMount)
  box(-5.04,.075,.34,2.52,.15,4.87,steel)
  for(const x of [-6.25,-3.83])box(x,.16,.34,.062,.032,4.87,0xffbc47)
  box(-5.04,3.54,.34,1.94,.08,.56,cream)
  const bayLight=new T.PointLight(0xfff4df,26,6)
  bayLight.position.set(-4.74,3.39,.5)
  scene.add(bayLight)
  box(-.8,-.08,0,11.6,.16,10,0x737572)
  for(let i=-4;i<=4;i++){
    box(i,.002,0,.016,.005,10,steel)
    box(0,.002,i,10,.005,.016,steel)
  }
  for(const s of [-1,1]){
    box(s<0?-6.5:4.6,2,0,.18,5,10,cream)
    box(s<0?-6.4:4.5,.7,0,.08,1.4,10,blue)
    box(s*2.7,.009,1,.085,.01,6,0xe8b852)
    for(let i=0;i<4;i++){
      box(3.25*s,.42+i*.72,-3.36,2,.09,.85,steel)
      for(let j=0;j<4;j++)box(s*(2.6+j*.4),.7+i*.72,-3.36,.32,.49,.5,[blue,red,cream,0xe7a53f][(i+j)%4])
    }
  }
  box(-.95,2,-4,11.2,5,.18,cream)
  box(-.95,1,-3.88,11.2,2,.1,blue)
  box(0,.5,-2,3.8,1,.65,red)
  box(0,1,-2,4,.09,.8,steel)
  for(let n=0;n<6;n++)box(-1.3,.15+n*.144,-1.66,.74,.055,.05,steel)
  box(1.2,1.25,-2,.54,.42,.12,steel)
  box(1.2,1.25,-1.93,.48,.35,.02,blue)
  const sign=paint(1024,180,g=>{
    g.fillStyle='#153c46';g.fillRect(0,0,1024,180)
    g.fillStyle='#ffcb70';g.font='bold 110px sans-serif';g.textAlign='center'
    g.fillText('OFFICINA   •   01',512,130)
  })
  const panel=new T.Mesh(new T.PlaneGeometry(4,.7),new T.MeshBasicMaterial({map:sign}))
  panel.position.set(0,2.7,-3.84);scene.add(panel)
  const emi=models.person('Emi'),player=models.person('courier')
  emi.root.position.set(0,0,-2.8);emi.root.rotation.y=Math.PI
  scene.add(emi.root,player.root,new T.HemisphereLight(0xfff4dd,0xabcdef,1.85))
  const lamp=new T.PointLight(0xffe6c5,38,12)
  lamp.position.set(1,3.65,0);scene.add(lamp)
  return {scene,camera,update(v:Visit,dt:number,aspect:number){
    const room=v.career!.room!
    const f=selected(v)
    const id=f?.category==='Cars'?f.id:'lampo'
    if(id!==bayVehicle){
      bayVehicle=id
      if(bayCar){
        bayCar.root.removeFromParent()
        bayCar.root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}})
        bayCar=undefined
      }
      if(id!=='lampo'&&f){
        bayCar=makeCar(f.id==='trail'?'pickup':f.id==='rosso'?'coupe':'sedan',f.color)
        if(f.id==='mini')bayCar.root.scale.set(.87,1,.71)
        bayMount.add(bayCar.root)
      }
      lampo.root.visible=id==='lampo'
    }
    const wear=damage(v)/100
    if(bayCar)bayCar.update(0,0,false,wear,false,v.tick)
    else lampo.update(0,0,false,wear,false,v.tick)
    player.root.position.set(room.x,0,room.z);player.root.rotation.y=-v.foot.heading
    player.update(dt,v.foot.speed);emi.update(dt,0)
    camera.aspect=aspect;camera.fov=aspect<.9?68:52;camera.updateProjectionMatrix()
    camera.position.set(room.x*.8,2.55,room.z+4.2)
    camera.lookAt(room.x*(room.x<0?1.12:.65),1,room.z-1.6)
  },dispose(){
    lampo.root.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();m.material.dispose()}})
    bayCar?.root.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();m.material.dispose()}})
    cube.dispose();mats.forEach(m=>m.dispose());sign.dispose();panel.geometry.dispose();panel.material.dispose()}}
}
