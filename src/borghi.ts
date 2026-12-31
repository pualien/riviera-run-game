import {foceSteps,foceFoot,landingY} from './landmarkStops'
import {pavementHeight} from './streetPaving'
import {imperia} from './imperia'
import * as T from 'three'
import {frontage} from './landmarkArt'
import {panel,stereoPanel} from './borghiPanel'

const cream=0xf2e2c6,iron=0x30423c
export function portHouse(group:T.Group,material:T.Material,stereo:T.Material,plaster:T.MeshStandardMaterial,evening:{value:number},
  a:T.Vector2,b:T.Vector2,roof:number,low:number,field:T.Texture,wet:{value:number}){
  const marina=a.x===743.1&&a.y===2619.2&&b.x===715.5
  const corner=a.x===738.6&&a.y===2610.8&&b.x===743.1
  const red=a.x===159.8&&a.y===3088.1&&b.x===153.4
  const yellow=a.x===171.6&&a.y===3086&&b.x===166.4
  const east=a.x===178.1&&a.y===3087.7&&b.x===171.6
  const portal=a.x===240.1&&a.y===3102.4&&b.x===241.2
  const shutters=a.x===242.9&&a.y===3105.3&&b.x===240.1
  if(!portal&&!shutters&&!corner&&!marina&&!red&&!yellow&&!east)return false
  const w=a.distanceTo(b),yaw=-Math.atan2(a.y-b.y,a.x-b.x)
  const f=frontage(group,(a.x+b.x)/2,(a.y+b.y)/2,yaw,0)
  const paint=marina||corner?0xe4b69c:red?0xa64634:yellow?0xefd387:0xe9c36c
  const bottom=low-1.6
  f.box(paint,w,roof-bottom,.22,0,(bottom+roof)/2,-.11)
  f.box(cream,w,.17,.34,0,roof-.11,.07)
  f.box(0x865642,w,.12,.43,0,roof-.025,.1)
  const photo=(id:number,x:number,y:number,d:number,width:number,h:number)=>
    panel(group,material,id,f.world(x,y,d),yaw,width,h)
  function bay(x:number,y:number,door:boolean){
    const h=door?2.61:1.55,d=door?1.54:1.07
    f.box(cream,d+.26,h+.25,.13,x,y,.04)
    f.box(0x293637,d,h,.1,x,y,.13)
    for(const s of [-1,1]){
      f.box(door?0x48382b:iron,d*.47,h-.09,.06,x+s*d*.25,y,.19)
      if(door){
        for(const v of [-.68,.04,.81]){
          f.box(0x302620,.57,.65,.051,x+s*.38,y+v,.238)
          f.box(0x634630,.49,.56,.052,x+s*.38,y+v,.26)
        }
        f.box(0xb68b49,.052,.25,.082,x+s*.08,y-.19,.28)
      }
      if(!door)for(let k=-5;k<=5;k++)f.box(0x486051,d*.44,.054,.047,x+s*d*.25,y+k*.117,.235)
    }
    f.box(cream,d+.34,.084,.32,x,y-h/2,.095)
  }
  const floor=(x:number)=>{
    const p=f.world(x,0,.2)
    return imperia.height(p.x,p.z)
  }
  if(portal||shutters){
    const base=floor(0)-.02,top=roof-.23
    stereoPanel(group,stereo,portal?0:1,f.world(0,(base+top)/2,.068),yaw,w,top-base)
    f.box(0x644d3e,w,.1,.34,0,top,.16)
    f.box(0x71655a,w,.18,.18,0,base+.04,.08)
    if(portal){
      f.drum(w*.436,(base+top)/2,.154,.064,top-base,0x645346)
      f.box(0x523e32,w*.52,.085,.29,-.06,base+.11,.14)
    }else{
      for(const [u,v] of [[.217,.254],[.841,.29],[.514,.681]])
        f.box(0x625448,w*.26,.059,.19,w*(u-.5),top-(top-base)*v,.118)
    }
    f.finish(plaster,evening,field,{width:w,wet})
    return true
  }
  function shopWindow(x:number,y:number,width:number,blind:number){
    f.box(0x33474d,width,2.4,.08,x,y+1.4,.205)
    f.box(iron,width,.19,.055,x,y+.31,.265)
    f.box(iron,width,.042,.055,x,y+2.18,.265)
    f.box(iron,.033,2.26,.051,x,y+1.38,.256)
    for(let i=0;i<blind;i++)f.box(0xa1947b,width,.062,.047,x,y+2.56-i*.073,.26,0,.36)
    // Etched glass bands below the eye line.
    for(const dy of [.92,1.02])f.box(0x9da699,width,.036,.009,x,y+dy,.25)
  }
  // Return wall on the sea side of Casa Lamboglia. Keep the canopy
  // overhead and the pavement clear even at the uphill end.
  if(corner){
    const y=floor(0)
    for(const x of [-w*.32,0,w*.32]){
      if(x>0)for(let top=roof-1.6;top>y+3.4;top-=3.03)bay(x,top,false)
      f.box(0x514b42,2.88,2.9,.13,x,y+1.25,.04)
      for(const side of [-1,1]){
        shopWindow(x+side*.69,y,1.31,x<0?4:8)
        f.box(cream,1.33,.16,.12,x+side*.69,y+.19,.19)
      }
      f.rail(iron,.031,new T.Vector3(x,y+2.55,.18),new T.Vector3(x,y+2.84,1.65))
    }
    f.box(0xe4ddca,w-.14,.065,1.91,0,y+3.1,.94,0,.29)
    f.box(0xdacdb1,w-.14,.22,.07,0,y+2.73,1.84)
    const top=roof-.21,base=y+3.1
    stereoPanel(group,stereo,2,f.world(-w*.165,(base+top)/2,.074),yaw,w*.67,top-base)
    // Slender metal brackets under the projecting balcony.
    for(const u of [.31,.59,.85]){
      const x=w*(u*.67-.5),h=top-.38*(top-base)
      f.rail(iron,.035,new T.Vector3(x,h-.41,.06),new T.Vector3(x,h,.67))
    }
    for(const x of [-w*.32,0,w*.32]){
      const hood=new T.CylinderGeometry(.66,.66,1.58,20,1,false,-Math.PI/2,Math.PI).rotateX(-Math.PI/2)
      f.append(hood,0x89302f,x,y+2.69,1.09)
    }
    f.finish(plaster,evening,field,{width:w,wet})
    return true
  }
  const count=marina?8:2,span=w/count
  for(let i=0;i<count;i++){
    const x=(i+.5)*span-w/2,y=floor(x)
    f.box(0x877d70,span,y-bottom+.68,.09,x,(bottom+y+.68)/2,.028)
    const door=!!(i%2)
    if(yellow||east){
      const size=span-.48
      f.box(cream,size+.16,2.89,.16,x,y+1.31,.05)
      f.box(iron,size,2.76,.12,x,y+1.31,.15)
      for(const side of [-1,1])shopWindow(x+side*size*.24,y,size*.45,east?7:3)
      if(east)f.box(0x965e2c,size+.22,.27,.11,x,y+2.74,.19)
      f.box(iron,size,.075,.09,x,y+2.18,.25)
      f.box(0xa48655,.045,.36,.065,x+.11,y+1.14,.28)
    }else{
      bay(x,y+(door?1.28:1.74),door)
      if(!door&&(red||marina))for(let j=-3;j<=3;j++)f.box(iron,.023,1.63,.036,x+j*.145,y+1.74,.292)
      if(door)f.box(0xa69b87,1.86,.19,.53,x,y+.015,.23)
    }
    if(!marina||i>=4)continue
    for(let top=roof-1.7;top>y+3.45;top-=3.06)bay(x,top,false)
  }
  if(marina){
    f.box(cream,w,.15,.24,0,floor(w*.36)+3.12,.071)
    for(let i=0;i<36;i++){
      const u=w*((i+.5)/36-.5)
      f.box(i%3?0x777777:0x85817c,w/36-.012,1.04,.12,u,floor(u)+.34,.06)
    }
    const end=w/2-.62,signY=floor(end)+3.27
    f.box(cream,1.2,.39,.09,end,signY,.27)
    f.box(0x204c92,1.14,.33,.06,end,signY,.329)
    f.box(cream,.83,.082,.021,end-.045,signY,.369)
    for(const sign of [-1,1])f.rail(cream,.032,new T.Vector3(end+.4,signY,.37),new T.Vector3(end+.21,signY+sign*.116,.37))
    // Iron clothesline brackets and the hanging service cable.
    for(const x of [1.32,5.91,10.9,14.4]){
      const y=roof-2.64
      f.rail(iron,.025,new T.Vector3(x,y,.06),new T.Vector3(x,y+.13,.93))
      f.rail(iron,.018,new T.Vector3(x,y-.31,.06),new T.Vector3(x,y+.09,.66))
    }
    for(let i=0;i<20;i++){
      const point=(t:number)=>new T.Vector3(w*(t-.5),roof-.42-.36*Math.sin(2*Math.PI*t)**2,.18)
      f.rail(iron,.021,point(i/20),point((i+1)/20))
    }
    const h=roof-floor(w*.36)-3.37
    photo(3,w*.25,roof-.24-h/2,.032,w*.5,h)
    const x=w*.375,y=floor(x)+1.98
    f.box(cream,.86,.69,.095,x,y,.08)
    photo(4,x,y,.132,.84,.67)
    for(const dx of [-.38,.38])for(const dy of [-.29,.29])f.box(iron,.042,.042,.037,x+dx,y+dy,.148)
    // Control points on the rectified Casa Lamboglia panel. Two
    // groundward sill edges fall outside the crop and stay unmodelled.
    for(const [u,v] of [[92,90],[192,86],[298,82],[420,78],[292,230],[420,216]]){
      f.box(cream,1.31,.083,.32,w*u/960,roof-.24-h*v/240,.12)
    }
    for(const u of [-.47,.262,.479])f.drum(u*w,(roof+floor(u*w))*.5,.135,.062,roof-floor(u*w),0x6a5145)
  }else{
    const y=floor(0)+3.18,h=Math.min(3.55,roof-y-.35)
    if(h>0){
      photo(red?5:yellow?6:7,0,y+h/2,.06,w*.97,h)
      f.box(cream,w,.074,.11,0,y+h,.045)
      f.drum(w*.464,(bottom+roof)/2,.106,.064,roof-bottom,0x775c49)
      for(let j=0;j<3;j++)f.box(iron,.174,.046,.16,w*.464,y+.5+j*2.15,.106)
      const width=w*.59
      f.box(cream,width,.16,1.02,.29,y+.12,.51)
      for(let j=0;j<=15;j++)f.box(iron,.035,.94,.037,.29+width*(j/15-.5),y+.65,.98)
      f.box(iron,width,.058,.06,.29,y+1.12,.98)
      for(const s of [-1,1])f.box(iron,.05,.05,.98,.29+s*width*.5,y+1.12,.5)
      for(const side of [-1,1]){
        const x=.29+side*width*.38
        f.rail(cream,.092,new T.Vector3(x,y-.34,.06),new T.Vector3(x,y+.06,.84))
      }
      if(yellow){
        // Airing laundry follows the front rail with a corrugated hem.
        for(const [u,tint,len] of [[-.94,0x964351,1.14],[.34,0x345487,.68],[.94,0x293d61,.64]]){
          const cloth=new T.PlaneGeometry(.61,len,14,5)
          const pos=cloth.attributes.position
          for(let k=0;k<pos.count;k++){
            const x=pos.getX(k),drop=len/2-pos.getY(k)
            pos.setXYZ(k,x,1.15-drop+.032*Math.sin(9*x)*drop,1.04+drop*(.081+.064*Math.sin(47*x)))
          }
          cloth.computeVertexNormals()
          f.append(cloth,tint,.29+u,y,0)
          for(const d of [-.23,.23])f.box(0xc5ac78,.032,.1,.062,.29+u+d,y+1.138,1.042)
        }
      }
      if(red){
        const center=.18
        f.box(0x985032,.91,.2,.26,center,y+1.05,1.095)
        for(let i=0;i<11;i++){
          const x=center+i*.081-.407
          f.oval(i%2?0x54632d:0x344825,.125,.11,.14,x,y+1.19+.052*Math.sin(i*2),1.095)
          f.oval(i%3?0xbc345a:0xf8d9bd,.066,.055,.07,x,y+1.28+.061*Math.cos(i),1.14)
        }
      }
      const floors=Math.floor((roof-y-h)/2.3)
      for(let j=0;j<floors;j++)for(const side of [-1,1])
        bay(side*w*.239,y+h+(j+.5)*(roof-y-h)/floors,false)
    }
    if(yellow){
      f.pediment(roof-.24,w,.98,.01,paint)
      // Spring the arch from the two mapped corners, leaving the
      // street below open. The rise is estimated from the Foce view.
      const ax=159.8,az=3088.1,bx=166.4,bz=3084.5
      const bridge=frontage(group,(ax+bx)/2,(az+bz)/2,-Math.atan2(bz-az,bx-ax),1.63)
      const r=Math.hypot(ax-bx,az-bz)/2
      const shape=new T.Shape()
      shape.moveTo(-r,2.77)
      shape.quadraticCurveTo(0,6.17,r,2.77)
      shape.lineTo(r,5.25);shape.lineTo(-r,5.25);shape.closePath()
      bridge.append(new T.ExtrudeGeometry(shape,{depth:1.04,bevelEnabled:false}),0xdeab66,0,0,-.96)
      bridge.box(cream,2*r,.13,1.16,0,5.28,-.43)
      for(let i=0;i<20;i++){
        const a=i/10-1,b=a+.1
        bridge.rail(cream,.072,new T.Vector3(a*r,4.47-1.7*a*a,.08),new T.Vector3(b*r,4.47-1.7*b*b,.08))
      }
      const {width,run,count}=foceSteps
      const u=r-width/2
      const base=pavementHeight(imperia,foceFoot.x,foceFoot.z)+.008-1.63
      const step=run/count,rise=(landingY-1.63-base)/count
      for(let i=0;i<count;i++){
        const d=(i+.5)*step,h=5.34-i*rise
        bridge.box(0xc88748,width,h-base+.38,step,u,(h+base-.38)/2,d)
        bridge.box(cream,width+.043,.055,step+.026,u,h,d)
        if(i%2===0)bridge.box(iron,.032,.94,.032,r-width+.04,h+.47,d)
      }
      const rail=(d:number)=>new T.Vector3(r-width+.04,6.35-d*rise/step,d)
      bridge.rail(iron,.033,rail(0),rail(run))
      // Stone plinth at the foot of the stair, and a rail on the landing.
      bridge.box(0x978c79,.066,.58,run-.42,r-width-.018,base+.14,run/2-.21)
      bridge.box(iron,2*r-width,.052,.054,-width/2,6.31,.04)
      for(let i=0;i<=22;i++)bridge.box(iron,.029,.99,.029,-r+i*(2*r-width)/22,5.81,.04)
      bridge.box(cream,2*r,.055,1.04,0,5.34,-.48)
      bridge.box(iron,2*r,.052,.054,0,6.31,-.94)
      for(let j=0;j<=25;j++)bridge.box(iron,.029,.99,.029,-r+j*2*r/25,5.81,-.94)
      const outer=(d:number)=>new T.Vector3(r-.04,6.35-d*rise/step,d)
      bridge.rail(iron,.033,outer(0),outer(run))
      for(let j=0;j<count;j+=2)bridge.box(iron,.032,.94,.032,r-.04,5.81-j*rise,(j+.5)*step)
      bridge.box(iron,.13,.48,.12,0,4.18,-.43)
      bridge.box(0xffe6ae,.29,.26,.29,0,3.94,-.43)
      bridge.box(iron,.4,.065,.4,0,4.09,-.43)
      bridge.finish(plaster,evening)
    }
  }
  f.finish(plaster,evening,field,{width:w,wet})
  return true
}
