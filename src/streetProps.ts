import * as T from 'three'
import {imperia,person,type Visit,type XY} from './imperia'
import {distance} from './motion'
import {town} from './neighbourhood'
import {batch} from './bikes'

export type Cone=XY&{vx:number,vz:number,y:number,vy:number,spin:number,broken:boolean}
const sites=[[808,2599.7],[811,2599.7],[2391,1163],[2630,1381],[2646,1377]]
export function props(v:Visit){
  const t=town(v)
  return t.cones??=sites.map(([x,z])=>({x,z,vx:0,vz:0,y:0,vy:0,spin:0,broken:false}))
}
export function conePrompt(v:Visit){
  if(v.driving||v.career?.room||v.swimming||v.jump||v.climb||v.encounter?.weapon)return ''
  if(v.town?.held!==undefined)return 'Throw cone'
  return v.town?.cones?.some(q=>!q.broken&&distance(q,v.foot)<1.5)?'Pick up cone':''
}
export function handleCone(v:Visit){
  const t=town(v),all=props(v)
  if(t.held===undefined){
    const id=all.findIndex(q=>!q.broken&&distance(q,v.foot)<1.5)
    if(id>=0)t.held=id
  }else{
    const c=all[t.held]
    c.vx=5*Math.sin(v.foot.heading);c.vz=-5*Math.cos(v.foot.heading);c.vy=2.6
    delete t.held
  }
}
export function rollProps(v:Visit){
  const t=town(v),p=person(v)
  const cones=props(v)
  for(const [index,c] of cones.entries()){
    if(c.broken)continue
    if(t.held===index){
      if(v.driving||v.encounter?.weapon||v.swimming||t.transit){delete t.held;continue}
      c.x=p.x+.41*Math.cos(p.heading);c.z=p.z+.41*Math.sin(p.heading);c.y=.62;c.spin=0
      c.vx=c.vy=c.vz=0
      continue
    }
    const speed=Math.abs(p.speed)
    if(v.driving&&speed>1&&distance(c,p)<2.1&&!v.altitude){
      if(speed>13){c.broken=true;continue}
      c.vx=1.22*p.speed*Math.sin(p.heading);c.vz=-1.22*p.speed*Math.cos(p.heading);c.vy=1.4
    }
    if(!c.y&&!c.vx&&!c.vz&&!c.vy)continue
    c.vy-=9.81/60
    const x=c.x+c.vx/60,z=c.z+c.vz/60
    if(imperia.blocked(x,z)){c.vx*=-.42;c.vz*=-.42}
    else {c.x=x;c.z=z}
    c.y+=c.vy/60
    c.spin+=Math.hypot(c.vx,c.vz)/25
    if(c.y<=0){
      c.y=0;c.vy=Math.abs(c.vy)<.42?0:-.34*c.vy
      c.vx*=.82;c.vz*=.82
      if(Math.hypot(c.vx,c.vz)<.05)c.vx=c.vz=0
      c.spin=1.35
    }
  }
}
export function coneView(){
  const p=batch(),root=new T.Group()
  p.box(0x28272b,.32,.035,.32,0,.018,0,.01)
  for(let i=0;i<5;i++){
    p.append(new T.CylinderGeometry(.13-(i+1)*.021,.13-i*.021,.088,14),i===2||i===4?0xfff8de:0xd8460a,0,.078+i*.088,0)
  }
  const master=p.add(root,.65)
  const pieces=sites.map((_,i)=>{const a=i?master.clone():master;root.add(a);return a})
  return {root,update(v:Visit){
    const p=person(v)
    pieces.forEach((m,i)=>{
      const q=v.town?.cones?.[i]
      m.visible=!!q&&distance(q,p)<56
      if(!m.visible||!q)return
      m.position.set(q.x,imperia.height(q.x,q.z)+.045+q.y+(q.spin&&!q.y?.12:0),q.z)
      m.rotation.z=q.broken?0:q.spin
      m.scale.y=q.broken?.09:1
    })
  }}
}
