import * as T from 'three'
import {paint} from './surfaces'

type Put=(x:number,y:number,z:number,yaw:number,w:number,h:number,d:number,tint:number)=>void

// OSM way 225512964. Via Scarincio runs along the west wall.
// Proportions estimated from street imagery, including Mapillary 239876694557110.
export function navale(group:T.Group,points:T.Vector2[],ground:number,put:Put,panes:number[]){
  const iron=0x323d40,stone=0xc4b49e,plaster=0xe0d4bc
  for(let k=0;k<4;k++){
    const a=points[k],b=points[(k+1)%4],length=a.distanceTo(b)
    const dx=(b.x-a.x)/length,dz=(b.y-a.y)/length,yaw=-Math.atan2(dz,dx)
    const pos=(u:number,y:number,out:number)=>new T.Vector3(a.x+dx*u+dz*out,ground+y,a.y+dz*u-dx*out)
    function box(u:number,y:number,out:number,w:number,h:number,d:number,color:number){
      const p=pos(u,y,out)
      put(p.x,p.y,p.z,yaw,w,h,d,color)
    }
    const mid=length/2
    box(mid,3,-.24,length,10.8,.48,plaster)
    box(mid,.25,.02,length,.65,.1,stone)
    box(mid,8.26,.08,length,.24,.34,stone)
    box(mid,8.48,.08,length+.35,.2,.6,iron)
    const bays=k%2?12:11
    for(let i=0;i<bays;i++){
      const u=(i+.5)*length/bays
      if(k===3&&i>=9&&i<=10)continue
      const door=i%4===1
      for(const upper of [false,true]){
        const y=upper?6.26:1.55,h=upper?2.16:3.1,w=upper?1.32:1.82
        if(!upper&&!door)continue
        box(u,y,.03,w+.24,h+.22,.12,stone)
        box(u,y,.11,w,h,.12,iron)
        box(u,y,.18,w-.19,h-.22,.035,upper?0x465256:0x57534d)
        box(u,y,.21,.076,h,.055,iron)
        box(u,y+h*.23,.21,w,.08,.05,iron)
        if(upper)box(u,y-h/2,.12,w+.31,.13,.4,0xab9c89)
      }
      if(i%4===0)box(u-1.6,4.2,.1,.11,8.4,.15,0x806f5c)
    }
    if(k!==3)continue
    // Recessed entry under the framed glass stair enclosure.
    const center=length*10/bays
    box(center,1.58,.15,4,3.16,.33,iron)
    box(center,1.55,.34,3.64,2.95,.08,0x476166)
    box(center,1.55,.4,.12,3,.12,iron)
    box(center,5.97,.59,6.6,5.06,1.2,0x608086)
    for(const [u,y] of [[-3.3,3.44],[3.3,3.44],[3.3,8.52],[-3.3,3.44],[3.3,8.52],[-3.3,8.52]]){
      const p=pos(center+u,y,1.205)
      panes.push(p.x,p.y,p.z)
    }
    for(let i=-3;i<=3;i++)box(center+i*1.1,5.97,1.22,.075,5.12,.12,iron)
    for(let i=0;i<=4;i++)box(center,3.44+i*1.27,1.22,6.72,.085,.12,iron)
    box(center,3.36,.98,7,.18,2,iron)
    const map=paint(1024,128,c=>{
      c.textAlign='center';c.fillStyle='#414443';c.font='500 79px sans-serif'
      c.fillText('MUSEO NAVALE DI IMPERIA',512,94,1000)
    })
    const sign=new T.Mesh(new T.PlaneGeometry(12,1.42),new T.MeshStandardMaterial({map,alphaTest:.3}))
    sign.position.copy(pos(center-10.2,4.12,.23))
    sign.rotation.y=yaw+Math.PI
    sign.receiveShadow=true
    sign.userData.ownMaterial=true
    sign.material.addEventListener('dispose',()=>map.dispose())
    group.add(sign)
  }
}
