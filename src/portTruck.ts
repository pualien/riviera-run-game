import {coachPanel} from './coachPanel'
import * as T from 'three'
import {batch} from './bikes'
import {runningGear,lenses} from './motorpool'

const ivory=0xe6d6b7,edge=0xb3a88f,rust=0x87512c,seal=0x25282b,steel=0x807d72
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// The cab, bed and cargo share a draw, independent of the four rolling tyres.
export function portTruck(){
  const root=new T.Group(),body=new T.Group()
  root.name='Porto'
  const p=batch(),windows=batch(),lamps=batch(),wheels=runningGear(true,false,'steel')
  root.add(body,wheels.mesh)
  function pane(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3){
    const glass=new T.BufferGeometry().setFromPoints([a,b,d,b,c,d])
    glass.computeVertexNormals()
    windows.append(glass,0x446274)
    for(const [u,w] of [[a,b],[b,c],[c,d],[d,a]])p.rail(seal,.021,u,w)
  }
  // Forward control cab. The seat sits above the front axle.
  p.box(seal,1.34,.23,3.98,0,.427,0)
  p.append(coachPanel(1.79,.435,1.658,.098,0,-.021),ivory,0,.994,-1.222)
  p.box(ivory,1.742,.547,.284,0,.736,-1.912,.043)
  p.box(ivory,1.747,.51,.359,0,.71,-.587,.04)
  p.append(coachPanel(1.666,.108,1.26,.051,.041,0),ivory,0,1.988,-1.01)
  p.box(seal,1.636,.119,.32,0,1.202,-1.841,.034)
  p.box(seal,1.548,.085,.93,0,1.172,-1.02)
  p.box(ivory,1.68,.78,.073,0,1.58,-.428,.03)
  const base=(s:number)=>v(s*.851,1.207,-2.015)
  const top=(s:number)=>v(s*.782,1.952,-1.607)
  pane(base(-1),base(1),top(1),top(-1))
  p.append(coachPanel(1.81,.232,.185,.075,0,-.006),seal,0,.449,-2.025)
  p.box(seal,.645,.084,.026,0,.316,-2.083,.011)
  p.box(seal,1.56,.087,.108,0,.298,-2.014,.02)
  for(let i=0;i<3;i++)p.box(seal,.815,.029,.028,0,.71+i*.058,-2.058)
  p.append(new T.TorusGeometry(.164,.017,6,24).rotateX(-.52),seal,-.38,1.291,-1.595)
  p.rail(seal,.039,v(-.38,1.291,-1.595),v(-.38,1.186,-1.87))
  // Crossmembers, drop sides and a rack behind the cab.
  p.box(steel,1.833,.104,2.411,0,.84,.859)
  p.box(seal,1.67,.114,.125,0,.342,1.996,.021)
  for(const z of [-.298,2.027]){
    p.box(ivory,1.804,.427,.051,0,1.099,z)
    for(const h of [.913,1.035,1.168,1.302])p.box(edge,1.81,.024,.077,0,h,z)
  }
  for(const h of [1.435,1.672,1.91])p.box(edge,1.743,.034,.041,0,h,-.33)
  for(const s of [-1,1]){
    const rear=v(s*.851,1.207,-.528),upper=v(s*.782,1.952,-.505)
    pane(base(s),rear,upper,top(s))
    p.rail(ivory,.052,base(s),top(s))
    p.rail(ivory,.071,rear,upper)
    p.rail(ivory,.036,top(s),upper)
    p.box(steel,.009,.012,1.15,s*.896,.947,-1.194)
    p.box(edge,.019,.016,1.17,s*.897,.968,-1.194)
    p.box(seal,.024,.067,.196,s*.891,1.105,-.711,.01)
    p.box(edge,.012,.648,.012,s*.896,.865,-.526)
    p.box(edge,.012,.31,.013,s*.896,1.025,-1.773)
    p.rail(seal,.017,v(s*.834,1.217,-1.762),v(s*.978,1.336,-1.75))
    p.box(seal,.137,.283,.085,s*.975,1.437,-1.752,.035)
    p.box(steel,.109,.244,.019,s*.975,1.44,-1.706,.009)
    p.rail(seal,.012,v(s*.404,1.219,-2.032),v(s*.404+.213,1.349,-1.96))
    p.rail(seal,.016,v(s*.404-.147,1.302,-1.988),v(s*.404+.339,1.365,-1.955))
    p.box(seal,.426,.229,.04,s*.625,.787,-2.056,.018)
    lamps.box(0xff0000,.251,.158,.039,s*.566,.787,-2.084,.019)
    for(const line of [-1,1]){
      p.box(steel,.262,.009,.017,s*.566,.787+line*.084,-2.092)
      p.box(steel,.009,.164,.017,s*(.566+line*.13),.787,-2.092)
    }
    p.box(0xd68228,.076,.175,.038,s*.781,.787,-2.085,.012)
    p.box(seal,.134,.474,.108,s*.581,.575,1.976)
    p.box(steel,.348,.061,.14,s*.648,.758,1.992)
    p.box(seal,.39,.172,.072,s*.648,.653,2.028,.018)
    lamps.box(0x00ff00,.214,.118,.032,s*.596,.653,2.078,.011)
    p.box(0x691413,.006,.114,.008,s*.596,.653,2.096)
    p.box(0xe4dfc9,.042,.105,.028,s*.456,.653,2.076,.007)
    p.box(0xe98e37,.086,.117,.024,s*.761,.653,2.074,.008)
    p.box(seal,.386,.267,.588,s*.633,.505,.148,.031)
    for(const z of [-1.31,1.31]){
      // A rolled half arch extruded along the axle, clear of the tyre.
      const arch=new T.Shape()
      arch.absarc(0,0,.437,0,Math.PI,false)
      arch.absarc(0,0,.391,Math.PI,0,true)
      arch.closePath()
      const guard=new T.ExtrudeGeometry(arch,{depth:.165,curveSegments:12,
        bevelSegments:1,bevelSize:.006,bevelThickness:.006})
      p.append(guard.rotateY(Math.PI/2),ivory,s*.816-.0825,.36,z)
      p.box(seal,.245,.238,.026,s*.772,.266,z+.416)
    }
    p.box(ivory,.055,.42,2.351,s*.883,1.101,.865)
    for(const h of [.913,1.035,1.168,1.302])p.box(edge,.077,.022,2.365,s*.883,h,.865)
    p.box(edge,.048,1.061,.045,s*.857,1.455,-.33)
    for(const z of [-.286,.447,1.245,2.02]){
      p.box(steel,.035,.43,.036,s*.924,1.105,z)
      p.box(rust,.043,.048,.118,s*.922,.926,z)
      p.box(edge,.043,.041,.093,s*.927,1.278,z)
    }
  }
  // Nestable crates with reinforced lips, ribs and recessed handles.
  for(let row=0;row<3;row++)for(const side of [-1,1]){
    const x=side*.382,z=.118+row*.721
    for(let n=0;n<(row===2?1:2);n++){
      const y=1.073+n*.343
      p.box(row===1?0x19547b:0x155180,.721,.356,.662,x,y,z)
      p.box(0x08283e,.638,.014,.584,x,y+.18,z)
      for(const h of [.099,.173])p.box(0x26668e,.751,.022,.686,x,y+h,z)
      for(const s of [-1,1]){
        p.box(0x092b3c,.023,.042,.192,x+s*.357,y+.136,z)
        for(const offset of [-.26,0,.26])p.box(0x21618c,.028,.242,.029,x+s*.362,y-.031,z+offset)
      }
    }
  }
  for(const z of [.118,.839]){
    p.box(0xc39650,1.537,.013,.047,0,1.61,z)
    for(const s of [-1,1]){
      const corner=v(s*.94,1.333,z+.073)
      p.rail(0xc39650,.018,v(s*.765,1.61,z),corner)
      p.rail(0xc39650,.018,corner,v(s*.94,.929,z+.18))
      p.box(steel,.043,.071,.053,s*.94,1.088,z+.138)
    }
  }
  for(const x of [-.732,-.326,.326,.732]){
    p.box(steel,.114,.05,.05,x,.919,2.081)
    p.box(rust,.037,.086,.038,x,1.26,2.068)
  }
  p.box(seal,.55,.146,.119,0,.824,2.055)
  for(const s of [-1,1])p.box(0xfaf5e5,.514,.122,.023,0,s<0?.421:.824,s*2.114)
  const shell=p.add(body,.48,.18),glass=windows.add(body,.15,.23)
  shell.name='Coachwork'
  glass.name='Glazing'
  glass.castShadow=false
  Object.assign(glass.material,{side:T.DoubleSide,transparent:true,opacity:.61,depthWrite:false,forceSinglePass:true})
  const signal=lenses(body,lamps)
  function update(travel:number,steer:number,braking:boolean,lights:boolean,tick:number){
    wheels.roll(travel,steer)
    signal(lights,braking,tick,false,0)
  }
  update(0,0,false,false,0)
  return {root,update}
}
