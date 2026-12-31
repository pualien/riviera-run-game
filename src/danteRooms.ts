import {danteGlass,panes} from './danteGlass'
import * as T from 'three'
import {batch} from './bikes'
import {paint} from './surfaces'
import {terraceScans} from './terraceScans'
import type {loadPeople} from './models'
import type {State} from './types'

export function danteRoom(home:boolean,models:Awaited<ReturnType<typeof loadPeople>>,map:T.Texture,shadow:T.Material){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.04,24)
  scene.environment=map;scene.environmentIntensity=.38
  const p=batch(),goods=terraceScans(),walnut=0x663c28,cream=0xffecc8,green=0x22504d,gold=0xd4a059
  const late={value:0}
  const windows=home?panes([-1,1].map(side=>[side*1.71,1.82,-3.84,1.52,2.7]),danteGlass(late,true)):undefined
  if(windows)scene.add(windows)
  const books=[0x633437,0xb59561,0xe6d6ad,0x405964,0x854136,0x4b624d]
  p.box(cream,10,4.7,.21,0,2,-4.43)
  p.box(cream,10,.23,13,0,4.28,.6)
  for(let i=-8;i<8;i++)for(let j=-7;j<11;j++)
    p.box((i+j)%2?0xa36948:0xb77b5c,.614,.08,.614,(i+.5)*.62,-.043,(j+.5)*.62)
  for(const s of [-1,1]){
    p.box(cream,.2,5,13,s*4.85,2,.8)
    p.box(green,.19,1.22,13,s*4.78,.6,.8)
    for(const y of [.09,1.23,3.98])p.box(walnut,.16,.095,13,s*4.67,y,.8)
    for(const x of [1.71,3.45]){
      const u=x*s
      p.box(walnut,1.73,3.26,.39,u,1.68,-4.1)
      if(home&&x===1.71){
        p.box(cream,1.68,.085,.33,u,.48,-3.69)
        for(const y of [.54,1.8,3.1])p.box(cream,1.6,.062,.18,u,y,-3.77)
        p.box(cream,.072,2.71,.18,u,1.8,-3.77)
        for(const side of [-1,1])for(let n=0;n<6;n++)
          p.box(0xe4b980,.08,3.18,.13,u+side*(.57+n*.053),1.81,-3.63+.04*Math.sin(n*3),.03)
        continue
      }
      for(let j=0;j<7;j++){
        const y=.18+.441*j
        p.box(0x98603f,1.7,.044,.48,u,y,-3.89)
        for(let i=0;i<17;i++){
          const h=.242+.122*Math.sin(i*37+x+j)**2,xx=u+(i-8)*.092
          p.box(books[(i*7+j*3+Math.floor(x))%6],.085,h,.23,xx,y+.024+h/2,-3.8)
          p.box(gold,.071,.015,.013,xx,y+.078,-3.679)
        }
      }
    }
    const tx=s*3.99
    goods.place('round_wooden_table_01',tx,0,.7,0,.78,.85)
    goods.place('painted_wooden_chair_01',tx,0,1.56,Math.PI)
    p.append(new T.CylinderGeometry(.062,.12,.32,20),green,tx,1.02,.7)
    for(let i=0;i<9;i++)p.oval(0xb54438,.069,.08,.081,tx+.13*Math.cos(i*2.4),1.31+.07*Math.sin(i),.7+.13*Math.sin(i*2.4))
  }
  if(home){
    p.box(green,3.34,.41,1.02,0,.23,-3.66,.1)
    p.box(green,3.34,.82,.22,0,.72,-4.08,.1)
    for(let i=-1;i<=1;i++)p.box(0x3c6961,1.03,.21,.76,i*1.04,.49,-3.61,.086)
    for(const s of [-1,1])p.box(0xd79853,.61,.56,.18,s*1.14,.81,-3.87,.08,-.24)

    for(let i=-10;i<=10;i++)for(const z of [-2.13,.96])
      p.append(new T.BoxGeometry(.128,.012,.128).rotateY(.785),cream,i*.224,.014,z)
  }else{
    p.box(green,6.81,1.09,.86,0,.54,-1.91)
    p.box(walnut,7,.096,.99,0,1.109,-1.91,.034)
    for(let i=-3;i<=3;i++)p.box(gold,.035,.94,.06,i*1.032,.53,-1.46)
    for(const s of [-1,1])for(let i=0;i<6;i++)p.append(new T.BoxGeometry(.46,.057,.37).rotateY(.11*i),books[i],s*2.41,1.19+i*.057,-1.85)
  }
  const rug=new T.Mesh(new T.BoxGeometry(4.9,.012,3.46),new T.MeshStandardMaterial({roughness:.98}))
  rug.position.set(0,.005,-.59);if(home)scene.add(rug)
  const furniture=p.add(scene,.71,.04),props=goods.publish(scene)
  const plaque=paint(768,220,g=>{
    g.fillStyle='#153831';g.fillRect(0,0,768,220);g.strokeStyle='#dfa964';g.lineWidth=6;g.strokeRect(12,12,744,196)
    g.fillStyle='#ffe2a8';g.textAlign='center';g.font='bold 92px Georgia';g.fillText(home?'ONEGLIA':'LIBRERIA',384,118)
    g.font='italic 44px Georgia';g.fillText(home?'Riviera dei Fiori':'Libri e cartografia',384,177)
  })
  const sign=new T.Mesh(new T.PlaneGeometry(1.59,.48),new T.MeshStandardMaterial({map:plaque}))
  sign.position.set(0,2.7,-4.22);scene.add(sign)
  const player=models.person('courier'),owner=home?undefined:models.person('sand')
  if(owner){owner.root.position.set(.56,0,-2.69);scene.add(owner.root)}
  const purchase=new T.Mesh(new T.BoxGeometry(.33,.041,.44),new T.MeshStandardMaterial({color:0xb3783b}))
  purchase.position.set(.56,1.18,-1.78);scene.add(purchase)
  const shade=new T.Mesh(new T.PlaneGeometry(1,.8).rotateX(-Math.PI/2),shadow)
  shade.position.y=.018;player.root.add(shade);scene.add(player.root)
  scene.add(new T.HemisphereLight(0xffefdb,0xd19c7a,1.1))
  const lamp=new T.PointLight(0xffd49a,24,9);lamp.position.set(.4,3.52,-1.56);scene.add(lamp)
  const key=new T.DirectionalLight(0xffefcf,2.1);key.position.set(4,4,1);scene.add(key)
  return {scene,camera,update(s:State,dt:number,aspect:number,reduced:boolean){
    const v=s.imperia!,r=v.career!.room!
    if(home){
      const style=v.town?.decor??0
      rug.material.color.setHex([0x993c31,0x236481,0x57633c][style])
      lamp.color.setHex([0xffd49a,0xffeee0,0xffc981][style])
    }
    late.value=s.dusk?1:s.wet?.45:0
    player.root.position.set(r.x,.016,r.z);player.root.rotation.y=-v.foot.heading
    player.update(dt,v.foot.speed)
    if(owner){owner.root.rotation.y=Math.PI+Math.atan2(r.x-.56,r.z+2.69);owner.update(reduced?0:dt,0)}
    purchase.visible=!!r.served
    camera.aspect=aspect;camera.fov=aspect<.9?68:54;camera.updateProjectionMatrix()
    camera.position.set(r.x*.81+.94,2.48,r.z+3.26);camera.lookAt(r.x*.8,1.24,r.z-1.6)
  },dispose(){
    for(const m of props.children)(m as T.InstancedMesh).dispose()
    for(const m of [sign,furniture,purchase,rug]){m.geometry.dispose();m.material.dispose()}
    windows?.geometry.dispose();windows?.material.dispose()
    shade.geometry.dispose();plaque.dispose()
  }}
}
