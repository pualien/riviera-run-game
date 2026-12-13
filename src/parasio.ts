import {pavementHeight} from './streetPaving'
import type {Lighting} from './rivieraLight'
import * as T from 'three'
import {frontage} from './landmarkArt'
import {imperia} from './imperia'
import type {Plant} from './rivieraLandscape'

// Mapped edges ordered left to right from the street. Colours, windows,
// drying racks and balconies are interpretations of the residential block.
const rows=[
  [386.5,2896,398.3,2889.7,0xd78d6a,0x354e45,1],
  [398.3,2889.7,408.5,2884.8,0xe5bd78,0x24463f,2],
  [408.5,2884.8,411.7,2882.7,0xf2dab3,0x4c4335,0],
  [411.4,2882.2,414.3,2880.7,0xc68066,0x294843,0],
  [414.3,2880.7,420.7,2878.2,0xe7a78a,0x42594e,1],
  [420.7,2878.2,429.9,2875.5,0xdeb887,0x35484a,2],
  [433.8,2874.2,455,2874.7,0xf0cd91,0x314d46,1],
  [445.1,2891.8,431.4,2896,0xe49e77,0x374940,2],
  [431.4,2896,437.5,2906.4,0xe49e77,0x374940,0],
  [383.5,2935.1,377,2925.2,0xc98269,0x324947,1],
  [396.9,2925.9,383.5,2935.1,0xe5be8c,0x305048,2],
  [404.4,2920.7,396.9,2925.9,0xedc4a4,0x453e39,1]
]
export const houses=rows.map(([x,z,u,v,paint,wood,balcony],id)=>{
  const width=Math.hypot(u-x,v-z)
  return {x,z,u,v,paint,wood,balcony,id,width,count:Math.max(1,Math.round(width/3.18))}
})
type House=typeof houses[number]
export function parasioWall(a:T.Vector2,b:T.Vector2){
  if(a.x<376||a.x>456||a.y<2874||a.y>2936)return
  return houses.find(({x,z,u,v})=>a.x===x&&a.y===z&&b.x===u&&b.y===v||b.x===x&&b.y===z&&a.x===u&&a.y===v)
}

const stone=0xd6c6ab,trim=0xffecd0,iron=0x323734,glass=0x33474d
type Front=ReturnType<typeof frontage>
function rack(f:Front,x:number,y:number,width:number,id:number){
  const point=(t:number)=>new T.Vector3(x+(t-.5)*width,y-.52*t*(1-t),1.04)
  for(const t of [0,1]){
    const p=point(t)
    f.box(iron,.046,.054,1.08,p.x,y,.54)
    f.rail(iron,.019,new T.Vector3(p.x,y-.48,.02),p)
  }
  for(let i=0;i<10;i++)f.rail(iron,.012,point(i/10),point((i+1)/10))
  for(let j=0;j<4;j++){
    const cloth=new T.PlaneGeometry(1,1,12,5),pos=cloth.attributes.position
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i)+.5,d=.5-pos.getY(i),p=point((j+.098+.804*u)/4)
      const wave=Math.sin(18*u+j)+.48*Math.sin(32*u+d*2)
      pos.setXYZ(i,p.x+.028*wave*d,p.y+.02-d*(.54+.11*((id+j)%5)+.028*wave),p.z+.029*wave+d*(.13+.042*wave))
    }
    cloth.computeVertexNormals()
    f.append(cloth,[0xf7eed5,0x83a6ae,0xbc634c,0xfff8ef][(j+id)%4])
    for(const s of [.13,.87]){
      const p=point((j+s)/4)
      f.box(0xb38956,.034,.093,.068,p.x,p.y+.02,p.z)
    }
  }
}

function shopShade(f:Front,c:number,y:number,color:number){
  for(let i=-5;i<=5;i++){
    const cloth=i%2?color:0xf9eacb
    f.append(new T.PlaneGeometry(.193,1.08).rotateX(-1.17),cloth,c+i*.192,y-.21,.56)
    f.append(new T.PlaneGeometry(.193,1.08).rotateX(Math.PI-1.17),cloth,c+i*.192,y-.21,.56)
    f.append(new T.PlaneGeometry(.193,.15),cloth,c+i*.192,y-.49,1.056)
  }
  for(const s of [-1,1])f.rail(iron,.021,new T.Vector3(c+s*.97,y-.88,.07),new T.Vector3(c+s*.97,y-.43,1.04))
}

function entrance(f:Front,c:number,b:number,h:number,wood:number){
  f.box(0x342d23,1.57,h,.12,c,b+h/2,.12)
  for(const side of [-1,1]){
    f.box(stone,.21,h,.27,c+side*.85,b+h/2,.16)
    f.box(wood,.719,h-.13,.081,c+side*.37,b+h/2,.19)
    for(const k of [.25,.71]){
      f.box(0x25251e,.602,h*.39,.04,c+side*.37,b+h*k,.24)
      f.box(wood,.521,h*.35,.05,c+side*.37,b+h*k,.27)
    }
    f.box(0xbe995a,.044,.23,.074,c+side*.09,b+1.12,.316)
  }
  f.box(trim,2.1,.19,.38,c,b+h,.174)
  f.box(stone,2.24,.088,.48,c,b+h+.12,.217)
}

export function parasioHouse(group:T.Group,a:House,roof:number,plaster:T.MeshStandardMaterial,
  lights:Lighting,field:T.Texture,small:boolean,pots:Plant[]){
  const {x,z,u,v,paint,wood,balcony,id,width,count}=a
  const mx=(x+u)/2,mz=(z+v)/2,grade=pavementHeight(imperia,mx,mz)
  const f=frontage(group,mx,mz,-Math.atan2(v-z,u-x),grade)
  const height=roof-grade,bay=width/count,floors=Math.max(2,Math.round(height/3.25)),rise=height/floors
  const details:(()=>void)[]=[]
  const door=id%2?Math.floor(count/2):0
  const half=width/2
  f.box(paint,width,rise+3,.3,0,(rise-3)/2,-.15)
  f.box(trim,width,.12,.19,0,rise,.055)
  f.box(stone,width,.16,.28,0,height-.32,.06)
  f.box(trim,width,.2,.44,0,height-.15,.12)
  f.box(0x87523b,width,.095,.57,0,height,.18)
  for(let i=0;i<count;i++){
    const c=bay*(i+.5)-half,p=f.world(c,0,.2)
    const b=pavementHeight(imperia,p.x,p.z)-grade
    f.box(0xa99984,bay,1.45,.09,c,b-.38,.025)
    f.box(stone,bay,.105,.15,c,b+.37,.05)
    if(i===door){
      const h=Math.min(3.08,rise-b-.11)
      if(id%3===0||id===5)f.opening(c,b+.06,.106,1.62,h,true)
      else entrance(f,c,b,Math.min(2.64,h-.14),wood)
      f.box(0x7e7769,2.12,.18,.43,c,b-.037,.21)
      f.box(0x9b8654,.14,.29,.04,c+.86,b+1.39,.33)
      details.push(()=>{for(let j=0;j<3;j++)f.box(0xf3dcad,.08,.033,.016,c+.86,b+1.33+.061*j,.36)})
    }else if(id===1||id===6||id===9){
      const h=Math.min(1.91,rise-b-.86)
      f.opening(c,b+.7,.04,1.24,h)
      for(let j=-3;j<=3;j++)f.box(iron,.031,1.46,.047,c+j*.165,b+1.42,.19)
      f.box(iron,1.37,.055,.07,c,b+1.64,.2)
    }else{
      const sill=b+.72,h=Math.min(1.82,rise-sill-.27)
      f.box(stone,1.68,h+.27,.14,c,sill+h*.5,.063)
      f.box(glass,1.43,h,.08,c,sill+h*.5,.142)
      f.box(trim,1.81,.14,.4,c,sill-.04,.159)
      f.box(wood,.067,h,.077,c,sill+h*.5,.209)
      for(const side of [-1,1]){
        const closed=(i+id)%4===0
        const at=c+side*(closed?.365:1.04)
        f.box(wood,.69,h,.099,at,sill+h*.5,.226)
        details.push(()=>{
          for(let l=0;l<9;l++)f.append(new T.PlaneGeometry(.574,.085).rotateX(-.36),0x1e312a,at,sill+.16+(h-.32)*l/8,.29)
        })
      }
      if(id===0||id===7)shopShade(f,c,sill+h+.145,id===0?0x486658:0x9b4838)
    }
    for(let floor=1;floor<floors;floor++){
      const y=floor*rise,terrace=floor===balcony&&i===Math.floor(count/2)
      const sill=y+(terrace?.16:.68),lintel=y+rise-.68,h=lintel-sill
      // Reveal the wall thickness through the actual masonry opening.
      for(const side of [-1,1]){
        const w=(bay-1.22)/2
        f.box(paint,w,rise,.34,c+side*(.61+w/2),y+rise/2,-.17)
        f.box(trim,.112,h+.12,.105,c+side*.66,sill+h/2,.016)
      }
      f.box(paint,1.22,sill-y,.34,c,(sill+y)/2,-.17)
      f.box(paint,1.22,.68,.34,c,lintel+.34,-.17)
      f.box(glass,1.23,h,.046,c,sill+h/2,-.144)
      f.box(trim,1.6,.126,.31,c,sill-.06,.063)
      f.box(trim,1.55,.14,.18,c,lintel+.065,.033)
      f.box(stone,.06,h,.083,c,sill+h/2,-.084)
      f.box(stone,1.22,.052,.082,c,sill+h*.68,-.08)
      for(const side of [-1,1]){
        const closed=!terrace&&(i*5+floor*7+id+(side>0?1:0))%6<2
        const at=c+side*(closed?.31:1.021)
        f.box(wood,.60,h,.084,at,sill+h/2,.116)
        details.push(()=>{
          for(const y of [.06,h*.5,h-.06])f.box(0x263933,.59,.071,.04,at,sill+y,.173)
          if(!small)for(let k=0;k<11;k++)
            f.append(new T.PlaneGeometry(.51,.058).rotateX(-.42),0x1e332e,at,sill+(k+.5)*h/11,.167)
        })
      }
      if(terrace){
        f.box(stone,2.52,.17,1.06,c,sill-.1,.5)
        for(const s of [-1,1]){
          f.box(trim,.18,.19,.91,c+s*.83,sill-.29,.38,0,.31)
          f.box(iron,.045,.045,1.01,c+s*1.21,sill+.98,.51)
          for(let k=1;k<7;k++)f.box(iron,.032,1,.032,c+s*1.21,sill+.48,k/6)
        }
        for(const dh of [.08,.95,1.02])f.box(iron,2.46,.042,.044,c,sill+dh,.99)
        for(let k=-8;k<=8;k++)f.box(iron,.033,1,.034,c+k*.15,sill+.49,.99)
        f.box(0xa95637,.91,.217,.3,c+.55,sill+.91,1.145)
        const pot=f.world(c+.55,sill+1,1.145)
        pots.push([pot.x,pot.y,pot.z,.21,.34,'flowers'])
      }
    }
  }
  if([1,5,10].includes(id))details.push(()=>rack(f,0,(balcony===2?1:2)*rise+2.28,3.55,id))
  if(id===1){
    const at=-half+bay,above=2.28
    f.box(stone,1.24,.39,.066,at,above,.045)
    f.box(0xf4ebd0,1.16,.314,.043,at,above,.081)
    f.lettering('VIA PARASIO',at,above,.111,1.09,.202)
  }
  const pipe=half-.117
  f.drum(pipe,height/2-.4,.17,.058,height+.42,0x665c4c)
  for(let i=0;i<floors;i++)f.box(iron,.165,.062,.21,pipe,i*rise+.56,.115)
  // Keep the main wall and its openings in the same draw at both distances.
  const coarse=f.vertexCount()
  for(const draw of details)draw()
  const mesh=f.finish(plaster,lights.late,field,{width,wet:lights.wet})
  const full=mesh.geometry.attributes.position.count
  return (px:number,pz:number)=>{
    const range=(small?38:65)+(mesh.geometry.drawRange.count===full?6:0)
    mesh.geometry.setDrawRange(0,(px-mx)**2+(pz-mz)**2<range*range?full:coarse)
  }
}
