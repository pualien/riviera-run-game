import * as T from 'three'
import {angle,door,local} from './motion'
import {paint} from './surfaces'
import {stopPosition,stops,walkFraction} from './rides'
import {batch} from './bikes'
import type {State,Obstacle} from './types'
import type {loadModels} from './models'

export function riders(scene:T.Scene,m:Awaited<ReturnType<typeof loadModels>>,obstacles:Obstacle[]){
  const waiting=stops.map((stop,i)=>{
    const actor=m.person(i?'Nico':'Emi')
    const post=new T.Mesh(new T.CylinderGeometry(.038,.048,2.88,10),new T.MeshStandardMaterial({color:0x33515a}))
    const label=paint(512,256,c=>{
      c.fillStyle='#ffcb6e';c.fillRect(0,0,512,256)
      c.fillStyle='#0c3544';c.fillRect(7,7,498,242)
      c.textAlign='center';c.fillStyle='#ffc45d';c.font='bold 54px Arial';c.fillText('PICK UP',256,80)
      c.fillStyle='#f9eed8';c.font='bold 80px Arial';c.fillText(stop.name,256,186)
    })
    const sign=new T.Mesh(new T.BoxGeometry(1.48,.74,.075),new T.MeshStandardMaterial({map:label,roughness:.65}))
    post.position.set(stop.x+.45,1.44,stop.z-1)
    sign.position.copy(post.position);sign.position.y=2.61
    sign.rotation.y=-.28
    const back=new T.Mesh(new T.PlaneGeometry(1.48,.74),sign.material)
    back.rotation.y=Math.PI;back.position.z=-.039;sign.add(back)
    obstacles.push({x:post.position.x,y:1.41,z:post.position.z,w:.13,d:.13,h:2.82})
    scene.add(actor.root,sign,post)
    // Keep the loaded hand down. Only the free arm waves to passing cars.
    const bag=batch()
    bag.box(i?0x694d3d:0x326252,.167,.296,.386,.033,-.223,0,.033)
    bag.box(0x302620,.172,.028,.391,.033,-.129,0,.012)
    for(const side of [-1,1]){
      bag.box(0x47372b,.173,.299,.024,.033,-.223,.134*side,.009)
      bag.box(0xb39465,.021,.036,.034,.116,-.14,.134*side,.004)
      bag.rail(0x47372b,.011,new T.Vector3(0,-.076,.071*side),new T.Vector3(0,0,.061*side))
    }
    bag.rail(0x33231e,.013,new T.Vector3(0,0,-.061),new T.Vector3(0,0,.061))
    const arms=['L','R'].map(side=>({arm:actor.root.getObjectByName('Arm'+side)!,
      elbow:actor.root.getObjectByName('Forearm'+side)!}))
    return {...actor,bag:bag.add(actor.hand,.74,.08),arms,head:actor.root.getObjectByName('Head')!}
  })
  return (s:State,dt:number)=>{
    const r=s.ride
    waiting.forEach((p,i)=>{
      const home=stops[i],active=r?.from===i
      const end=active&&(r.stage==='leaving'||r.stage==='done')?stopPosition(1-i,true):home
      const root=p.root
      root.visible=Math.hypot(s.foot.x-end.x,s.foot.z-end.z)<115||active
      if(!root.visible)return
      const q=door(s.van,r?.side??1,1.48)
      const ticks=r?s.worldTick-r.at:0
      const entering=active&&r.stage!=='done'?(r.stage==='leaving'?r.duration-ticks:ticks):0
      const seated=active&&r.stage==='aboard'
      const walkTicks=Math.max(1,(r?.duration??0)-42)
      const progress=active?walkFraction(r,s.worldTick):0
      const seat=seated?1:T.MathUtils.smoothstep(entering,walkTicks,walkTicks+42)
      const pos=local(s.van,.45,.81)
      root.position.set(T.MathUtils.lerp(T.MathUtils.lerp(end.x,q.x,progress),pos.x,seat),.045+seat*(s.van.y+.435+s.van.heave),T.MathUtils.lerp(T.MathUtils.lerp(end.z,q.z,progress),pos.z,seat))
      const direction=Math.atan2(q.x-end.x,end.z-q.z)+(end===home?0:Math.PI)
      const heading=-Math.PI/2+angle(direction+Math.PI/2)*T.MathUtils.smoothstep(progress,0,.24)
      const turn=angle(s.van.heading-heading)
      root.rotation.y=-heading-turn*T.MathUtils.smoothstep(seat,0,.68)
      const walking=progress>0&&progress<1
      p.bag.visible=seat<.28
      p.update(dt,walking?2.45:0,seat>.92?'seated':seat>0?'enter':'carry',seat)
      if(seated){
        p.head.rotation.y=.12*Math.sin(s.worldTick/94)+.175
        for(const {arm,elbow} of p.arms){
          arm.rotation.set(.05,0,0)
          elbow.rotation.set(1.13,0,0)
        }
      }else if(!active&&!r){
        const wave=s.worldTick/60+i*2.35
        const greeting=.5+.5*Math.cos(wave*1.17)
        p.head.rotation.y=T.MathUtils.clamp(Math.atan2(s.van.z-home.z,home.x-s.van.x),-.81,.81)
        p.head.rotation.x=i?.15*Math.sin(wave*2):.056*Math.cos(wave*2.1)
        p.arms[0].arm.rotation.set(.16+greeting*(i?.86:1.41),-.17,-.13-.71*greeting)
        p.arms[0].elbow.rotation.set(.21+greeting*(i?1.72:1.12),.14,greeting*(-.38+.35*Math.sin(wave*4.3)))
      }
    })
  }
}
