import * as T from 'three'

type Fixture=(x:number,y:number,z:number,yaw:number,w:number,h:number,d:number,tint:number)=>void
type Wall={panes?:number[],solid:number[],colors:number[],shutters:number[],uv:number[],put:Fixture}
export function buildingUse(tag:string){
  switch(tag){
    case 'church':case 'chapel':return 'church'
    case 'garage':case 'garages':case 'service':case 'shed':return 'garage'
    case 'warehouse':case 'industrial':case 'hangar':return 'factory'
    case 'greenhouse':return 'glass'
    case 'carport':case 'roof':return 'cover'
    default:return undefined
  }
}

// Work in the wall's local frame. Panels use the existing cell batches, so
// a row of factory bays or a nave doesn't need individual draw calls.
export function specialWall(use:NonNullable<ReturnType<typeof buildingUse>>,a:T.Vector2,b:T.Vector2,
  sign:number,roof:number,floor:number,grade:number,entry:boolean,w:Wall){
  const length=a.distanceTo(b)
  if(length<.01)return
  const dx=(b.x-a.x)/length,dz=(b.y-a.y)/length,yaw=-Math.atan2(dz,dx)
  const x=(u:number,d:number)=>a.x+u*dx-sign*dz*d
  const z=(u:number,d:number)=>a.y+u*dz+sign*dx*d
  const beam=(u:number,y:number,d:number,width:number,h:number,depth:number,color:number)=>
    w.put(x(u,d),y,z(u,d),yaw,width,h,depth,color)
  const color=new T.Color()
  function triangle(u:number,y:number,v:number,t:number,k:number,h:number,d:number,tint:number){
    w.solid.push(x(u,d),y,z(u,d),x(v,d),t,z(v,d),x(k,d),h,z(k,d))
    color.setHex(tint)
    for(let i=0;i<3;i++)w.colors.push(color.r,color.g,color.b)
  }
  function panel(l:number,r:number,y:number,h:number,d:number,tint:number){
    triangle(l,y,r,y,r,h,d,tint)
    triangle(l,y,r,h,l,h,d,tint)
  }
  const span=roof-grade,church=use==='church',glass=use==='glass',factory=use==='factory'
  const stone=0xe7d6b9,metal=0x66706c,ink=0x273333
  if(use!=='cover')panel(0,length,floor,roof,0,church?0xd9ae7a:glass?0x879e99:0xc2bdb2)
  const count=Math.max(1,Math.min(18,Math.round(length/(glass?2.3:church?5.8:5))))
  const bay=length/count
  beam(length/2,roof-.13,0,length,.26,.33,church?stone:metal)
  if(church&&span>7){
    beam(length/2,roof-.55,0,length,.14,.49,stone)
    beam(length/2,roof-.76,0,length,.085,.38,0xc79967)
    beam(length/2,grade+.28,0,length,.56,.45,0xa99a85)
    for(const edge of [0,length]){
      beam(edge,(roof+floor)/2,0,.49,roof-floor,.37,stone)
      for(const y of [grade+.96,roof-1.08])beam(edge,y,0,.71,.29,.58,stone)
    }
  }
  for(let i=0;i<count;i++){
    const u=(i+.5)*bay
    beam(i*bay,(roof+floor)/2,0,glass?.072:.246,roof-floor,glass?.1:.27,church?stone:metal)
    if(use==='cover'||bay<1.6||span<1.7)continue
    if(glass){
      beam(u,grade+span*.49,.04,bay,.071,.092,0xcacfc4)
      const l=u-bay*.465,r=u+bay*.465
      for(const [a,b] of [[floor,grade+span*.49],[grade+span*.49,roof-.24]]){
        for(const [s,y] of [[l,a],[r,a],[r,b],[l,a],[r,b],[l,b]])
          w.panes?.push(x(s,.026),y,z(s,.026))
      }
      beam(u,roof-.52,.044,bay,.047,.093,0xabb9ae)
      beam(u,grade+.14,.042,bay,.19,.109,0x707b71)
    }else if(church){
      const door=entry&&i===Math.floor(count/2)
      const r=Math.min(bay*.28,door?1.32:.76,span*.16),spring=grade+Math.min(span*.72,door?3.15:7.7)
      const bottom=door?floor:spring-Math.min(2.4,span*.32)
      const tint=door?0x54352a:ink
      panel(u-r,u+r,bottom,spring,.045,tint)
      for(let j=0;j<12;j++){
        const point=(k:number,radius:number)=>[u+radius*Math.cos(k*Math.PI/12),spring+radius*Math.sin(k*Math.PI/12)] as const
        triangle(u,spring,...point(j,r+.16),...point(j+1,r+.16),.035,stone)
        triangle(u,spring,...point(j,r),...point(j+1,r),.045,tint)
      }
      for(const s of [-1,1])beam(u+s*(r+.08),(bottom+spring)/2,.09,.16,spring-bottom,.23,stone)
      beam(u,(bottom+spring)/2,.077,.063,spring-bottom,.065,door?ink:stone)
      beam(u,spring,.072,2*r+.48,.152,.236,stone)
      if(!door)beam(u,bottom,.108,r*2+.48,.18,.38,stone)
      if(door&&span>7.5){
        // Recessed oculus with a ring of limestone voussoirs and radial glazing.
        const cy=(spring+r+roof-.8)*.5,rad=Math.min(bay*.215,(roof-cy)*.58,1.31)
        const ring=(j:number,t:number)=>[u+rad*t*Math.cos(j*Math.PI/12),cy+rad*t*Math.sin(j*Math.PI/12)] as const
        for(let j=0;j<24;j++){
          const tint=j%2?stone:0xd9c4a4
          triangle(...ring(j,1),...ring(j+1,1),...ring(j,.76),.105,tint)
          triangle(...ring(j,.76),...ring(j+1,1),...ring(j+1,.76),.105,tint)
          triangle(u,cy,...ring(j,.76),...ring(j+1,.76),.04,j%3?0x2a424a:0x516772)
          if(j%3===0)triangle(u,cy,...ring(j-.17,.76),...ring(j+.17,.76),.062,stone)
        }
        beam(u,spring+r+.26,.12,2*r+.86,.16,.46,stone)
        for(const side of [-1,1]){
          beam(u+side*r*.48,grade+1.28,.083,r*.78,2.38,.043,0x684433)
          beam(u+side*r*.15,grade+1.18,.13,.071,.32,.067,0xc19753)
        }
      }
    }else{
      if(factory&&span>4.5){
        panel(u-bay*.44,u+bay*.44,roof-1.72,roof-.52,.044,0x3c545d)
        for(let j=-1;j<=1;j++)beam(u+j*bay*.22,roof-1.12,.084,.053,1.22,.07,metal)
      }
      if(!factory||entry||i%4===1){
        const l=u-bay*.4,r=u+bay*.4,top=grade+Math.min(span-.34,factory?4.1:2.55)
        const height=top-floor
        for(const [s,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
          const k=s?r:l
          w.shutters.push(x(k,.05),floor+t*height,z(k,.05))
          w.uv.push(s*(r-l)/3,t*height/3)
        }
        beam(u,top,.114,r-l+.15,.197,.26,metal)
        for(const side of [l,r])beam(side,top-height/2,.095,.105,height,.166,ink)
      }
    }
  }
}
