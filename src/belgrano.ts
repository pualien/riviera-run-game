import profiles from './belgrano-survey.json'
import type {Vector2} from 'three'

type Fixture=(x:number,y:number,z:number,yaw:number,w:number,h:number,d:number,tint:number)=>void

// Atlas reads left to right from the road. These three polygon edges run
// right to left in the district snapshot. The last two share one corner.
export function belgranoEdge(a:Vector2,b:Vector2){
  if(a.x===2415.5&&a.y===1300.6&&b.x===2410&&b.y===1278.1)return 0
  if(a.x===2421.6&&a.y===1323&&b.x===2416&&b.y===1301.6)return 1
  if(a.x===2452.7&&a.y===1320.2&&b.x===2421.6&&b.y===1323)return 2
  if(a.x===2407.4&&a.y===1307.2&&b.x===2412.1&&b.y===1324.1)return 3
  return -1
}

export function belgranoFront(id:number,left:Vector2,right:Vector2,floor:number,grade:number,roof:number,
  vertices:number[],uv:number[],put:Fixture){
  const profile=profiles[id],{top,base,columns,rows,points}=profile
  const length=left.distanceTo(right),dx=(right.x-left.x)/length,dz=(right.y-left.y)/length
  const yaw=-Math.atan2(dz,dx),bottom=grade+(id===0?3.14:3.88)
  const scale=(roof-bottom)/(top-base)
  const box=(x:number,y:number,d:number,w:number,h:number,depth:number,color:number)=>
    put(left.x+x*dx-dz*d,y,left.y+x*dz+dx*d,yaw,w,h,depth,color)
  const cream=0xefd7ad,iron=0x423e38
  // The storefront batch covers the yellow building. Retain the masonry
  // plinth and barred openings on both sides of the public building.
  box(length/2,(bottom+floor)/2,-.12,length,bottom-floor,.24,id===0?0xaf895d:0xb1845b)
  box(length/2,bottom-.09,.06,length,.2,.29,cream)
  box(length/2,roof-.13,.06,length,.26,.41,cream)
  if(id!==0){
    for(let i=1;i<10;i++)box(length/2,bottom-.32-i*.37,.004,length,.018,.02,0x936b47)
    for(const [i,x] of columns.entries()){
      const door=id===2&&(i===1||i===3)||id===3&&(i===0||i===2)
      box(x,bottom-(door?2.56:1.75),.03,door?1.88:1.34,door?3.52:1.86,.08,door?0x493729:0x303638)
      if(!door)for(let k=-3;k<=3;k++)box(x+k*.17,bottom-1.75,.11,.035,1.86,.052,iron)
      box(x,bottom-.81,.09,door?2.07:1.55,.105,.25,cream)
    }
  }
  // Sample the continuous mapped wall. Keep unobserved bays planar.
  const depth=(x:number,y:number)=>{
    let d=0
    for(const [,u,v,z] of points){
      const w=Math.max(0,1-Math.abs(x-u)/1.52)*Math.max(0,1-Math.abs(y+v)/1.78)
      d-=Math.max(-.10,Math.min(.10,z))*w
    }
    return d
  }
  const cols=64,levels=36
  const point=(i:number,j:number)=>{
    const x=i*length/cols,y=base+(top-base)*j/levels,d=depth(x,y)
    vertices.push(left.x+x*dx-dz*d,bottom+(y-base)*scale,left.y+x*dz+dx*d)
    uv.push(.004+.992*Math.max(0,Math.min(1,(x-.24)/(length-.48))),1-(id+.008+.984*(1-j/levels))/profiles.length)
  }
  for(let i=0;i<cols;i++)for(let j=0;j<levels;j++){
    point(i,j);point(i+1,j);point(i+1,j+1)
    point(i,j);point(i+1,j+1);point(i,j+1)
  }
  for(const [j,row] of rows.entries())for(const [i,col] of columns.entries()){
    const mark=points.find(p=>p[0]===j*columns.length+i)
    const x=mark?.[1]??col,y=bottom+((mark?-mark[2]:row)-base)*scale
    const h=(j===2&&id!==0?1.48:2.44)*scale
    box(x,y-h/2,.08,1.78,.104,.32,cream)
    // Set the glazing behind raised timber stiles at each surveyed opening.
    const paneH=h*.86
    box(x,y,.059,1.04,paneH,.094,0x394244)
    box(x,y,.129,.054,paneH,.053,cream)
    box(x,y+paneH*.18,.131,1.08,.054,.052,cream)
    for(const side of [-1,1])box(x+side*.56,y,.103,.08,paneH+.06,.106,0x87674b)
    if(!j&&id!==0){
      box(x,y+h/2+.1,.07,1.85,.14,.26,cream)
      box(x,y+h/2+.23,.08,1.47,.12,.19,0xe5bd8c)
    }
    if(id===3&&j===1&&(i===0||i===2)){
      const lip=y-h/2
      box(x,lip,.49,2.52,.17,1.08,cream)
      box(x,lip+1,.99,2.44,.05,.05,iron)
      for(let k=-7;k<=7;k++)box(x+k*.17,lip+.52,.99,.032,.94,.032,iron)
      for(const side of [-1,1])box(x+side*1.2,lip+1,.5,.04,.05,1,iron)
    }
    if(id===0&&!j&&i>=3){
      box(x,y-h/2+.17,.29,1.88,.21,.23,0x813e32)
      for(let k=-4;k<=4;k++)box(x+k*.19,y-h/2+.32,.26,.16,.12,.15,k%2?0x537343:0x395b35)
    }
  }
}
