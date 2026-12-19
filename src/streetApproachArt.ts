import * as T from 'three'
import {imperia,tileKey} from './imperia'
import {frontage} from './landmarkArt'
import {carliX,gardenWall,shops,cafeTables} from './streetApproaches'
import {pavementHeight} from './streetPaving'
import type {Plant} from './rivieraLandscape'

const ground=(x:number,z:number)=>pavementHeight(imperia,x,z)
const iron=0x323532,limestone=0xd5c8b3

export function villaApproach(group:T.Group,key:number,plants:Plant[],wall:T.MeshStandardMaterial,stone:T.MeshStandardMaterial,evening:{value:number}){
  if(key!==tileKey(2754,657))return
  // Stone on the garden side, capped render and a
  // continuous utility pipe opposite. The walls stop before Via Casale.
  for(const s of [-1,1]){
    const grade=ground(2758,657)
    const run=frontage(group,2758,657,0,grade)
    for(let z=587;z<726;z+=2){
      if(!gardenWall(s,z))continue
      const dx=carliX(z+1)-carliX(z-1),x=carliX(z-1)+dx/2+s*3.36
      const y=ground(x,z),high=s>0?1.84:.91
      const start=ground(x-dx/2,z-1),end=ground(x+dx/2,z+1)
      // Shear each strip to join the next section at the same grade.
      function strip(offset:number,above:number,w:number,h:number,color:number){
        const g=new T.BoxGeometry(w,h,2.01),p=g.attributes.position
        for(let i=0;i<p.count;i++){
          const t=p.getZ(i)/2
          p.setX(i,p.getX(i)+dx*t)
          p.setY(i,p.getY(i)+(end-start)*t)
        }
        g.computeVertexNormals()
        run.append(g,color,x-2758+offset,(start+end)/2-grade+above,z-657)
      }
      strip(0,high/2-.23,.37,high+.46,s>0?0x918d81:0x958c7c)
      strip(0,high,.46,.115,0xb7aa95)
      if(s<0){
        strip(.23,.71,.055,.055,0xd5cebb)
        run.box(0x714f38,.047,1.26,.047,x-2758,y-grade+1.49,z-657)
        for(const h of [1.24,2.01])strip(0,h,.045,.045,0x714f38)
      }
      const seed=Math.sin(z*1.72)
      plants.push([x+s*.79,y+high-.35,z,.51,1.05+seed*.16,'shrub'])
      if(z%10===7){
        const a=x+s*(3.25+seed)
        if(!imperia.blocked(a,z))plants.push([a,ground(a,z),z,2.6,1.85+seed*.34,z%30===7?'cypress':'pine'])
      }
    }
    run.finish(s>0?stone:wall,evening)
  }
  // Keep the walk to the pond open between two planted borders.
  for(const side of [-1,1])for(let i=0;i<11;i++){
    const x=2761+i*1.72,z=658.4+Math.min(i,5)*.24+side*2.85
    plants.push([x,ground(x,z),z,.23,.7+.08*Math.sin(i),'shrub'])
    plants.push([x,ground(x,z)+.45,z,.17,.56,'flowers'])
  }
  const f=frontage(group,2758,657.6,-1.42,ground(2758,657.6))
  for(const side of [-1,1]){
    const u=side*2.39
    f.box(0xd8af80,.66,3.46,.75,u,1.45,0)
    for(const y of [.24,2.77,3.14])f.box(limestone,.83,.17,.89,u,y,0)
    f.drum(u,3.34,0,.21,.33,iron)
    f.oval(limestone,.22,.29,.22,u,3.63,0)
    // Open iron leaves fold into the garden.
    for(let k=0;k<14;k++)f.box(iron,.034,2.32,.034,side*2.1,1.2,-.22-k*.14)
    for(const y of [.27,1.95,2.21])f.box(iron,.066,.06,2.05,side*2.1,y,-1.12)
  }
  f.box(iron,4.76,.49,.15,0,2.92,0)
  f.lettering('VILLA GROCK',0,2.93,.083,3.42,.38,'#f3db9d')
  f.finish(wall,evening)
}

const fascias=[0x39584e,0x854537,0x3c474e,0x593e32,0x63594b]
const signs=['LIBRERIA','FORNO','OTTICA','PANETTERIA','CAFFÈ CAVOUR','GELATERIA','BOTTEGA','FOTO','FIORI','TESSUTI','CARTOLERIA']
export function cascioneShops(group:T.Group,key:number,plants:Plant[],wall:T.MeshStandardMaterial,evening:{value:number},light:T.Texture){
  for(const [i,[a,b,c,d]] of shops.entries()){
    if(tileKey(a,b)!==key)continue
    const length=Math.hypot(c-a,d-b),count=Math.round(length/4.15),bay=length/count
    const x=(a+c)/2,z=(b+d)/2,y=ground(x,z)
    const f=frontage(group,x,z,Math.atan2(d-b,a-c),y)
    for(let k=0;k<count;k++){
      const u=(k+.5)*bay-length/2,p=f.world(u,0,0),h=ground(p.x,p.z)-y
      const id=i*7+k,tint=fascias[id%5],w=bay-.65
      const plaster=[0xdcb98a,0xb97058,0xdfc9a5,0xc59572][i%4]
      f.box(plaster,bay+.01,4.08,.14,u,h+1.38,.074)
      f.box(limestone,bay,.17,.32,u,h+3.38,.16)
      f.box(0x655f57,bay,.85,.23,u,h-.09,.12)
      f.box(tint,w+.23,3.04,.24,u,h+1.45,.18)
      f.box(0x33474d,w,2.56,.055,u,h+1.39,.33)
      for(const side of [-1,1]){
        f.box(limestone,.14,3.02,.37,u+side*(w/2+.11),h+1.47,.24)
        f.box(tint,.062,2.6,.083,u+side*w*.17,h+1.41,.4)
      }
      f.box(tint,w,.085,.085,u,h+2.21,.4)
      f.box(0xd8b37c,.034,.36,.078,u+w*.13,h+1.09,.46)
      f.box(0xb4a897,w,.21,.52,u,h+.002,.28)
      const signed=k===Math.floor(count/2)
      if(id%5===3&&!signed){
        for(let j=0;j<23;j++)f.box(0x827b70,w,.108,.076,u,h+.16+j*.111,.46)
      }else{
        // Alternate hanging garments, still-life displays and books.

        for(const side of [-1,1]){
          const center=u+side*w*.334
          f.box(tint,w*.31,.42,.085,center,h+.31,.39)
          const kind=signed?([1,3,4,5,6].includes(i)?1:i===9?2:0):id%3
          if(kind===2){
            f.box(0xb89658,w*.29,.034,.044,center,h+1.91,.436)
            for(let j=-1;j<=1;j++){
              const at=center+j*w*.085
              f.box(0xc9a566,.021,.18,.032,at,h+1.83,.44)
              f.box([0xe5b652,0xbc4e35,0x478383,0xf5dfb2][(j+id+1)%4],w*.082,.85+.09*j,.09,at,h+1.34,.455)
            }
            continue
          }
          if(kind===1){
            for(const shelf of [.65,1.06]){
              f.box(0x926038,w*.30,.054,.23,center,h+shelf,.45)
              for(let j=-2;j<=2;j++){
                const at=center+w*.055*j
                f.drum(at,h+shelf+.135,.46,.069,.212,j%2?0x47604b:0x8e482d,.056,7)
                f.drum(at,h+shelf+.146,.46,.07,.092,0xecc78f,.07,7)
                f.drum(at,h+shelf+.27,.46,.03,.072,0xb08245,.03,7)
              }
            }
            continue
          }
          const items=[0xbf8d56,0x9e5143,0xcdba92,0x658583,0x75463b]
          for(let row=0;row<(id%3===0?3:1);row++){
            const shelf=h+.57+row*.43
            f.box(0x9d7954,w*.3,.044,.12,center,shelf,.41)
            for(let j=0;j<5;j++){
              const v=id+j+row*3+side+1
              const height=.15+.036*(v%5)
              f.box(items[v%5],w*.043,height,.055,center+(j-2)*w*.053,shelf+height/2,.407)
            }
          }
        }
      }
      if((id%3===1&&!signed&&id%5!==3)||((i===4||i===5)&&!signed)){
        f.box(tint,w+.2,.095,1.37,u,h+2.92,.94,0,.25)
        f.box(tint,w+.2,.2,.08,u,h+2.68,1.59)
        for(let j=-4;j<=4;j++)f.box(0xe4d5b9,w/19,.032,1.37,u+j*w/9,h+2.98,.94,0,.25)
      }
      if(signed){
        f.box(tint,w+.2,.55,.18,u,h+2.96,.5)
        f.lettering(signs[i%signs.length],u,h+2.96,.6,w*.84,.34,'#f5e4bd')
        const pot=f.world(u+bay*.46,0,.79),base=ground(pot.x,pot.z)
        f.drum(u+bay*.46,base-y+.24,.79,.19,.5,0xa85337,.3)
        plants.push([pot.x,base+.43,pot.z,.16,.43,'shrub'])
      }
    }
    // Two small café terraces on the broad pavement opposite the theatre.
    for(const [j,u] of cafeTables(i).entries()){
      const at=f.world(u,0,2.12),h=ground(at.x,at.z)-y
      f.drum(u,h+.73,2.12,.42,.055,limestone)
      f.drum(u,h+.37,2.12,.045,.7,iron)
      f.drum(u,h+.04,2.12,.24,.055,iron)
      f.drum(u,h+.856,2.12,.051,.192,0x28514f,.036,8)
      for(const side of [-1,1]){
        if((i+j)%3!==0){
          f.drum(u+.25*side,h+.77,2.12-.12*side,.091,.022,0xf3e7cf,.091,10)
          f.drum(u+.25*side,h+.823,2.12-.12*side,.041,.086,0xfff1d3,.053,10)
          f.drum(u+.25*side,h+.868,2.12-.12*side,.043,.005,0x4d3025,.043,10)
        }
        const seat=u+.72*side
        for(const d of [1.94,2.3])for(const offset of [-.18,.18])
          f.box(iron,.035,.61,.035,seat+offset,h+.15,d)
        f.box(0x8e5736,.45,.05,.44,seat,h+.46,2.12)
        for(const d of [1.94,2.3])f.box(iron,.034,.45,.035,seat+.2*side,h+.67,d)
        for(const top of [.73,.85])f.box(0x8e5736,.05,.089,.45,seat+.2*side,h+top,2.12)
      }
    }
    f.finish(wall,evening,light)
  }
}
