import * as T from 'three'
import {meetings} from './quayPeople'
export {meetings} from './quayPeople'
import {blocks} from './calata'
import {reach} from './residents'
import {batch} from './bikes'
import {umbrella} from './street-life'

const exchanges=[
  ['Andiamo al mercato?', 'Prima passiamo dal forno.', 'Allora prendo la focaccia!'],
  ['Hai visto le barche?', 'Sono appena rientrate.', 'Andiamo a vedere il pescato.']
]
const turnSeconds=4.5,slot=60*turnSeconds
const dialoguePhase=(group:number,tick:number)=>(tick+group*slot)%(slot*12)
export function activeSpeaker(group:number,tick:number){
  const phase=dialoguePhase(group,tick)
  const speaker=Math.floor(phase/slot)
  return speaker<3&&phase%slot>=37&&phase%slot<210?speaker:-1
}
export function quayLine(group:number,tick:number,last:number){
  const elapsed=tick-last
  if(elapsed<=0||elapsed>=60)return
  const phase=dialoguePhase(group,tick)
  const speaker=Math.floor(phase/slot)
  const age=phase%slot-37
  if(speaker<3&&age>=0&&age<elapsed)
    return {speaker,text:exchanges[group][speaker],point:meetings[group][speaker]}
}

// The centre bays face slightly different directions. Walk normal to each
// threshold, then turn on the clear strip behind the café chairs.
const entrances=[10,11].map(id=>{
  const [a,b,c,d]=blocks[id]
  const angle=Math.atan2(d-b,c-a)
  const point=(depth:number)=>({x:(a+c)/2-Math.sin(angle)*depth,z:(b+d)/2+Math.cos(angle)*depth})
  return {angle,inside:point(-1.18),outside:point(2.43)}
})
const ease=T.MathUtils.smoothstep
const mix=T.MathUtils.lerp
// The runner picks up a paper sack inside the bakery and hands it off
// inside the trattoria. Keep the handle pinned to the hand, the bag vertical.
export function bakeryRun(actor:{root:T.Group,hand:T.Object3D}){
  const paper=batch()
  paper.box(0xb27b43,.244,.269,.145,0,-.249,0,.012)
  paper.box(0x714125,.243,.012,.144,0,-.112,0)
  paper.box(0xdbc291,.251,.032,.15,0,-.138,0)
  for(const side of [-1,1]){
    paper.rail(0x78532f,.005,new T.Vector3(),new T.Vector3(side*.081,-.12,.045))
    paper.rail(0x78532f,.005,new T.Vector3(),new T.Vector3(side*.081,-.12,-.045))
    paper.oval(0xd19138,.039,.127,.039,side*.046,-.091,0)
  }
  const sack=paper.add(actor.hand,.93,0)
  const spine=actor.root.getObjectByName('Spine')!
  return (weight:number,time:number,reduced:boolean)=>{
    sack.visible=weight>0
    if(!sack.visible)return
    sack.scale.setScalar(weight)
    spine.rotation.z=.048*weight
    actor.hand.getWorldQuaternion(sack.quaternion).invert()
    if(!reduced)sack.rotateX(.075*Math.sin(time*5.1)*weight)
  }
}

export function shopVisit(seconds:number){
  const from=Math.floor(seconds/28)%2,t=seconds%28
  const a=entrances[from],b=entrances[1-from]
  const exit=t<9,enter=t>=20
  const start=exit?a.inside:enter?b.outside:a.outside
  const end=exit?a.outside:enter?b.inside:b.outside
  const duration=exit||enter?4:11
  const u=T.MathUtils.clamp(t-(exit?4:enter?21:9),0,duration)
  const ramp=Math.min(u,duration-u,1)
  const progress=(u<1?u*u/2:u>duration-1?duration-1-ramp*ramp/2:u-.5)/(duration-1)
  const x=mix(start.x,end.x,progress),z=mix(start.z,end.z,progress)
  const along=Math.atan2(b.outside.x-a.outside.x,a.outside.z-b.outside.z)
  const outward=a.angle+(from?-Math.PI:Math.PI)
  const heading=t<8?mix(a.angle,outward,ease(t,2,4)):
    t<20?mix(outward,along,ease(t,8,9)):mix(along,b.angle,ease(t,20,21))
  const depth=exit?mix(-1.18,2.43,progress):enter?mix(2.43,-1.18,progress):2.43
  const open=1-ease(Math.abs(depth-.2),.54,1.34)
  const phase=seconds%56
  const parcel=ease(phase,.9,1.55)*(1-ease(phase,28.75,29.4))
  return {x,z,heading,depth,open,parcel,door:exit?from:1-from,speed:ramp*Math.hypot(end.x-start.x,end.z-start.z)/(duration-1)}
}

// Each speaker looks between the other two people. Listeners turn towards
// the incoming speaker before the first hand gesture.
export function chatPose(group:number,index:number,time:number,reduced:boolean){
  const points=meetings[group],p=points[index]
  const focus=(id:number)=>Math.atan2(points[id].x-p.x,p.z-points[id].z)
  const left=focus((index+1)%3),right=focus((index+2)%3)
  const delta=Math.atan2(Math.sin(right-left),Math.cos(right-left))
  const phase=(time/turnSeconds+group+3-index)%3
  const weight=reduced?0:ease(phase,0,.2)*(1-ease(phase,.78,1))
  const look=reduced?.5:phase<1?1-ease(phase,.15,.86):phase<2?ease(phase,1.81,2):1
  const beat=reduced?0:Math.sin(time*4.1+index)
  return {heading:left+delta*.5,turn:delta*(look-.5),lift:weight*(.75+.25*beat),nod:beat*(.025+.05*weight)}
}

export function chatting(root:T.Group){
  const head=root.getObjectByName('Head')!,spine=root.getObjectByName('Spine')!
  const left=reach(root,-1)
  return ({turn,lift,nod}:ReturnType<typeof chatPose>,glance:number)=>{
    head.rotation.set(-.04+nod,-turn*.77-glance,0)
    spine.rotation.set(.035*lift,-turn*.23,.03*lift)
    left(-.25-.12*lift,.82+.42*lift,-.11-.27*lift,.25+lift)
  }
}

// Share canopy geometry across visible residents. Pin the shaft to the
// palm in rig space, leaving both legs and the other arm on the walk cycle.
export function rainGear(){
  const shades=new Map<number,ReturnType<typeof umbrella>>()
  const users=new WeakMap<T.Group,{shade:ReturnType<typeof umbrella>,grip:ReturnType<typeof reach>}>()
  return (root:T.Group,id:number,time:number,rain:number,reduced:boolean)=>{
    let user=users.get(root)
    const cover=ease(rain,.04+.02*(id%4),.25+.025*(id%4))
    if(!cover){if(user)user.shade.visible=false;return}
    if(!user){
      const tint=[0x235c60,0x913531,0x30466e,0xc0822f][id%4]
      if(!shades.has(tint))shades.set(tint,umbrella(tint))
      const shade=shades.get(tint)!.clone()
      root.add(shade)
      user={shade,grip:reach(root,1)}
      users.set(root,user)
    }
    const {shade,grip}=user
    const sway=reduced?0:.018*Math.sin(time*4.5+id)
    const width=reduced?1:.12+.88*cover
    shade.visible=true
    shade.position.set(.255,1.22+sway,-.297)
    shade.scale.set(width,1.14,width)
    shade.rotation.set(.22+sway,0,.29+sway)
    grip(shade.position.x,shade.position.y,shade.position.z)
  }
}
