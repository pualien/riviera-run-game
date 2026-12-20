import {hullPose,type Level} from './boatMotion'
import * as T from 'three'
import {roads,side} from './roads'
import type {State} from './types'
import {wake} from './wake'

type Point=[number,number,number]
const sea=-1.24, pi=Math.PI
const enamel=0xe6e1d3, white=0xf9f4e3, steel=0x9daaaa, chrome=0xced3c9, rubber=0x191f21
const ink=0x152832, copper=0xad6840, teak=0xb48454, orange=0xf56b18, rope=0x907865
const both=[-1,1]
const cube=new T.BoxGeometry()
const pipe=new T.CylinderGeometry(.5,.5,1,7)
const egg=new T.SphereGeometry(.5,10,7)
const ring=new T.TorusGeometry(.425,.075,6,16)
const up=new T.Vector3(0,1,0)

/** Bake local fittings into indexed, vertex-coloured geometry once. A berth
 * or vessel needs one opaque draw regardless of the number of stays. */
class Yard {
  private boats:{root:T.LOD,y:number,phase:number,secondary:number}[]=[]
  private positions:number[]=[]
  private normals:number[]=[]
  private colors:number[]=[]
  private indices:number[]=[]
  private distant:number[]=[]
  private base=new T.Matrix4()
  private matrix=new T.Matrix4()
  private normal=new T.Matrix3()
  private p=new T.Vector3()
  private q=new T.Quaternion()
  private color=new T.Color()
  private scale=new T.Vector3()
  private anchors:number[]=[]
  private alphas:number[]=[]
  private shadows:number[]=[]
  private paint=new T.MeshStandardMaterial({vertexColors:true,metalness:.12,roughness:.52,side:T.DoubleSide})
  private shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
  constructor(private scene:T.Object3D) {
    this.paint.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 yard; varying float height;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        yard=position;
        height=(modelMatrix*vec4(position,1.)).y+1.24;
      `)
      s.fragmentShader='varying vec3 yard; varying float height;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          // Vertical runoff and a softened salt deposit follow the local
          // coordinates of the craft as it moves through the water.
          float p=dot(yard.xz,vec2(34.15,32.71));
          float streak=sin(p*.19+sin(p*3.1)*.43)+sin(p*1.12);
          float brine=1.-smoothstep(.07,.49,height+streak*.041);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.55,.49),brine);
          diffuseColor.rgb*=1.-.076*abs(streak)*exp(-height*.86);
        `).replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          float glass=(1.-smoothstep(.023,.081,vColor.r))*step(vColor.r+.012,vColor.b);
          roughnessFactor=mix(.47,.128,glass);
        `).replace('#include <opaque_fragment>',`
          // Soft, cool bounce beneath the gunwale and the cabin's overhangs.
          vec3 yardNormal=vec3(vec4(normal,0.)*viewMatrix);
          float bounce=clamp(.65-yardNormal.y,0.,1.);
          outgoingLight+=diffuseColor.rgb*vec3(.023,.118,.123)*bounce*
            smoothstep(.1,.73,height)*(1.-smoothstep(.7,3.8,height))*smoothstep(.7,5.,directionalLights[0].color.r);
          #include <opaque_fragment>
        `)
    }
  }
  pivot(x=0,z=0,yaw=0,s=1,level=sea) {
    this.base.makeRotationY(yaw).scale(this.scale.setScalar(s)).setPosition(x,level,z)
  }
  emit(g:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,tint:number,q:T.Quaternion) {
    const off=this.positions.length/3, p=this.p
    this.matrix.compose(p.set(x,y,z),q,this.scale.set(w,h,d)).premultiply(this.base)
    this.normal.getNormalMatrix(this.matrix)
    const {r,g:green,b}=this.color.setHex(tint)
    for (let i=0;i<g.attributes.position.count;i++) {
      p.fromBufferAttribute(g.attributes.position,i).applyMatrix4(this.matrix)
      this.positions.push(p.x,p.y,p.z)
      p.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(this.normal)
      this.normals.push(p.x,p.y,p.z)
      this.colors.push(r,green,b)
    }
    const idx=g.index!
    // Keep mast, spar, cabin and deck silhouettes. Rail fittings, cleats,
    // wire stays and window trims fall below a pixel first.
    const silhouette=Math.max(w,h,d)>1.87 && Math.min(w,h,d)>.092
    for(let i=0;i<idx.count;i++){
      const next=off+idx.getX(i)
      this.indices.push(next)
      if(silhouette)this.distant.push(next)
    }
  }
  part(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,shape:T.BufferGeometry=cube,rx=0,ry=0,rz=0){
    this.emit(shape,x,y,z,w,h,d,tint,this.q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
  }
  tube(a:Point,b:Point,width:number,tint:number,round=false){
    const dir=this.p.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=dir.length()
    if(len<.001)return
    this.emit(round?pipe:cube,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,len,width,tint,
      this.q.setFromUnitVectors(up,dir.normalize()))
  }
  panel(a:Point,b:Point,c:Point,d:Point,tint:number) {
    const offset=this.positions.length/3
    const n=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a))
      .cross(this.p.set(...d).sub(new T.Vector3(...a))).transformDirection(this.base)
    const {r,g,b:blue}=this.color.setHex(tint)
    for(const pt of [a,b,c,d]){
      const p=this.p.set(...pt).applyMatrix4(this.base)
      this.positions.push(p.x,p.y,p.z)
      this.normals.push(n.x,n.y,n.z)
      this.colors.push(r,g,blue)
    }
    this.indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3)
    this.distant.push(offset,offset+1,offset+2,offset,offset+2,offset+3)
  }
  contact(x:number,z:number,w:number,d:number){
    const centre=this.anchors.length/3
    for(let i=0;i<=24;i++){
      const angle=i*pi/12
      for(const size of [.42,.78,1]){
        const v=this.p.set(x+w*size*Math.cos(angle),.014,z+d*size*Math.sin(angle)).applyMatrix4(this.base)
        this.anchors.push(v.x,v.y,v.z)
        this.alphas.push(.002,.012,.014,size===1?0:size<.7?.81:.39)
      }
      if(i)for(let k=0;k<2;k++){
        const j=centre+3*i+k
        this.shadows.push(j-3,j,j+1,j+1,j-2,j-3)
      }
    }
  }
  finish(name:string, afloat=false,detailRange=48) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.setIndex(this.indices)
    geo.computeBoundingSphere()
    const levels=new T.LOD()
    levels.name=name
    if(afloat){
      // Rotate the rigid craft about the waterline, not the mast's midpoint.
      levels.position.setFromMatrixPosition(this.base)
      const {x,y,z}=levels.position
      this.boats.push({root:levels,y,phase:x*.16+z*.32,secondary:x*.025-z*.18})
    }else levels.position.copy(geo.boundingSphere!.center)
    const radius=geo.boundingSphere!.radius
    geo.translate(-levels.position.x,-levels.position.y,-levels.position.z)
    // Both levels reference the same vertex buffers. Only the index list
    // changes. The extra radius prevents a long berth switching too early.
    const far=new T.BufferGeometry()
    for(const key of ['position','normal','color'])far.setAttribute(key,geo.getAttribute(key))
    far.setIndex(this.distant)
    const body=new T.Mesh(geo,this.paint)
    body.receiveShadow=true
    levels.addLevel(body,0)
    levels.addLevel(new T.Mesh(far,this.paint),radius+detailRange,.08)
    this.scene.add(levels)
    this.positions=[];this.normals=[];this.colors=[];this.indices=[];this.distant=[]
    return levels
  }
  animate(time:number,level?:Level){
    for(const {root,y,phase,secondary} of this.boats){
      if(level){
        const pose=hullPose(level,root.position.x,root.position.z,0,time,2.4,2.4)
        root.position.y=y+pose.y
        root.rotation.set(pose.pitch,0,pose.roll)
        continue
      }
      // Two crossing trains of small waves, in world space. Keep the
      // contact mask under the hull, even at full swell.
      const a=time*1.52+phase,b=time*1.08+secondary
      root.position.y=y+.037*Math.sin(a)+.016*Math.sin(b)
      root.rotation.x=.007*Math.cos(a)-.003*Math.cos(b)
      root.rotation.z=-.004*Math.cos(a)+.009*Math.cos(b)
    }
  }
  waterline(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.anchors,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.alphas,4))
    geo.setIndex(this.shadows)
    const ao=new T.Mesh(geo,this.shade)
    ao.name='Hull contact'
    this.scene.add(ao)
    this.anchors=[];this.alphas=[];this.shadows=[]
  }
}

// Stations run from the sloping stem to the transom. Each sheer line has
// separate boot topping, topsides, rubbing strake and teak cap.
function yacht(y:Yard,tint:number,canvas:number,motor=false,underWay=false) {
  const part=y.part.bind(y), tube=y.tube.bind(y)
  const stations=[[-6.3,.04,1.56],[-5.45,.63,1.44],[-4.3,1.22,1.3],[-3,1.64,1.17],
    [-1.4,1.93,1.11],[.4,2.02,1.08],[2.5,1.96,1.09],[4.2,1.8,1.14],[5.53,1.51,1.18]]
  const section=(i:number,sign:number,k:number):Point=>{
    const [z,w,h]=stations[i]
    const height=[-.34,.06,.15,h-.27,h-.18,h-.08,h][k]
    const taper=[.75,.87,.91,.995,1,1.015,1][k]
    return [w*taper*sign,height,z+Math.max(0,-z-2)*Math.max(0,h-height)*.16]
  }
  const bands=[ink,steel,tint,canvas,white,teak]
  y.contact(0,.35,3.8,7.2)
  for(const s of both){
    for(let i=1;i<stations.length;i++){
      for(let k=0;k<6;k++)y.panel(section(i-1,s,k),section(i,s,k),section(i,s,k+1),section(i-1,s,k+1),bands[k])
      const [x,h,z]=section(i,s,6),[a,b,c]=section(i-1,s,6)
      const top:Point=[x*.96,h+.68,z]
      tube([x,h,z],top,.041,chrome)
      tube([a*.96,b+.68,c],top,.038,steel)
      tube([a*.98,b+.35,c],[x*.98,h+.35,z],.021,steel)
    }
    // Framed hull lights, a capped winch and cleats on each side deck.
    for(const z of [-2.52,-1.62,-.72,.18,1.08]){
      const x=s*(1.987-.092*Math.max(0,-z-1.4))
      part(x,.66,z,.116,.208,.424,steel,egg)
      part(x+s*.034,.66,z,.091,.159,.35,ink,egg)
    }
    part(s*1.49,1.29,3.54,.198,.257,.198,steel,pipe)
    part(s*1.49,1.445,3.54,.245,.068,.245,chrome,pipe)
    for(const z of [-3.23,4.35]){
      part(s*1.375,1.245,z,.092,.121,.156,steel)
      part(s*1.375,1.32,z,.087,.067,.41,chrome)
    }
    // Side windows set into a cambered coach roof.
    for(let j=0;j<4;j++)part(s*1.03,1.51,-1.47+j*.82,.06,.26,.68,ink,cube,0,0,s*.48)
    if(!underWay)for(let j=0;j<3;j++){
      const z=j*1.47-.95
      tube([s*1.94,1.7,z],[s*2.08,.94,z],.025,rope)
      part(s*2.08,.71,z,.23,.57,.23,white,pipe)
      part(s*2.08,1.02,z,.18,.11,.18,canvas,pipe)
    }
  }
  for(let i=1;i<stations.length;i++)y.panel(section(i-1,-1,6),section(i-1,1,6),section(i,1,6),section(i,-1,6),enamel)
  y.panel(section(8,-1,0),section(8,1,0),section(8,1,6),section(8,-1,6),tint)
  part(0,.51,5.75,2.85,.13,.61,teak)
  // Solid rear transom, polished swim ladder and stowed orange lifebuoy.
  part(0,.95,5.55,2.85,.081,.05,canvas)
  for(const s of both)tube([.79+s*.19,.22,6.03],[.79+s*.19,1.26,5.51],.067,steel)
  for(let i=0;i<4;i++)part(.79,.33+i*.255,5.98-i*.128,.43,.045,.089,teak)
  part(-.84,1.42,5.58,.72,.72,.87,orange,ring)
  for(const s of both){
    part(-.84+s*.301,1.42,5.58,.113,.103,.154,enamel)
    part(-.84,1.42+s*.301,5.58,.102,.107,.15,enamel)
  }
  part(0,1.25,-.2,2.41,.4,4.27,white)
  for(const s of both){
    part(s*1.38,1.36,3.68,.37,.48,2.33,white)
    part(s*1.38,1.639,3.68,.37,.12,2.33,teak)
    part(s*1.19,1.76,2.67,.18,.2,.18,steel,pipe)
  }
  // Trapezoidal cabin with a sloped windshield.
  y.panel([-1.18,1.39,-2.36],[1.18,1.39,-2.36],[.93,1.79,-1.81],[-.93,1.79,-1.81],ink)
  part(0,1.56,.14,1.96,.4,3.91,enamel)
  part(0,1.79,.15,2.04,.12,4.17,white)
  part(0,1.63,2.1,1.04,.89,.075,ink)
  part(0,1.89,-1.04,.89,.08,.82,steel)
  part(0,1.94,-1.04,.74,.05,.69,ink)
  part(0,1.49,4.12,.14,.81,.14,chrome,pipe)
  part(0,1.92,4.05,.84,.84,.5,chrome,ring,-.2)
  if(motor){
    part(0,1.94,-.04,2.48,.46,4.97,white)
    part(0,2.58,.48,2.2,.9,3.85,ink)
    part(0,3.13,.53,2.63,.19,4.55,enamel)
    part(0,3.24,.33,2.44,.05,4.11,canvas)
    part(0,2.58,-1.47,2.11,.76,.072,0x293f4a,cube,-.23)
    part(0,2.57,-1.51,.086,.89,.075,enamel,cube,-.23)
    part(0,2.52,2.43,.97,.99,.094,enamel)
    part(0,2.58,2.49,.78,.71,.041,ink)
    for(const s of both)for(const z of [-1.4,.15,1.56,2.42])
      tube([s*1.12,2.15,z],[s*1.11,3.11,z+.19],.105,white)
    part(0,3.56,1.63,.14,.8,.14,chrome,pipe)
    part(0,4.03,1.63,.76,.22,.76,white,pipe)
    tube([.83,3.1,1.98],[.85,5.32,2.31],.041,steel)
  } else {
    // Round wire stays avoid glints from a single long flat face. A satin
    // finish keeps the smallest stays readable against the light haze.
    const wire=0x657376
    tube([0,1,-.7],[0,16.33,-.46],.13,steel,true)
    tube([0,16.14,-.46],[0,1.63,-6.14],.052,steel)
    tube([0,16.14,-.46],[0,1.49,5.55],.036,wire,true)
    for(const s of both){
      tube([0,16.14,-.46],[s*1.63,8.35,-.3],.034,wire,true)
      tube([s*1.63,8.35,-.3],[s*1.86,1.12,-.11],.034,wire,true)
      tube([0,8.35,-.53],[s*1.63,8.35,-.3],.069,chrome)
      tube([0,8.26,-.53],[s*1.77,1.15,.85],.032,steel,true)
    }
    tube([0,3.11,-.66],[0,3.12,4.49],.117,chrome,true)
    if(underWay) {
      // Triangular, subtly cambered gores. Mast and standing rigging stay 3D.
      for(const dir of both){
        const sail=(u:number,v:number):Point=>[
          .93*Math.sin(pi*u)*(1-v), (dir===1?3.23:1.88)*(1-v)+v*15.54,
          -.61+dir*(.12+u*5.01)*(1-v)]
        for(let i=0;i<6;i++)for(let j=0;j<10;j++)y.panel(sail(i/6,j/10),sail((i+1)/6,j/10),sail((i+1)/6,(j+1)/10),sail(i/6,(j+1)/10),j===1||j===8?canvas:white)
      }
    } else {
      part(0,3.32,1.97,.41,5.07,.42,canvas,pipe,pi/2)
      for(let j=0;j<5;j++)part(0,3.32,-.17+j*1.04,.43,.075,.43,white,pipe,pi/2)
      tube([0,2.02,-6.03],[0,15.87,-.57],.108,canvas,true)
      tube([0,2.07,-.56],[0,3.07,2.28],.059,steel)
      tube([0,13.19,-.52],[0,3.21,4.43],.032,steel,true)
    }
    part(0,16.4,-.46,.11,.24,.11,white,pipe)
    y.panel([0,14.4,-.48],[0,14.91,-.48],[.2,14.77,.44],[.2,14.24,.44],0xbe3824)
  }
}

function float(y:Yard,x:number,z:number,yaw:number,length:number){
  y.pivot(x,z,yaw)
  const part=y.part.bind(y)
  part(0,.13,0,1.83,.43,length,0x353330)
  part(0,.37,0,1.89,.09,length,0x907357)
  for(let i=0;i<length/.68;i++)part(0,.424,-length*.5+i*.68,1.86,.015,.013,0x4f4136)
  for(let i=-1;i<=1;i++){
    const p=i*(length*.5-.35)
    part(.7,.19,p,.36,2.44,.36,0x443f34,pipe)
    part(.7,1.39,p,.37,.27,.37,white,pipe)
    for(const dir of both)part(dir*.78,.52,p+.52,.16,.22,.18,steel,pipe)
  }
  y.contact(0,0,2.15,length*.72)
}

export function marina(scene:T.Scene) {
  const y=new Yard(scene)
  const covers=[0x213f5b,0x6a2d24,0x345f66,0x19304b,0x294638]
  const moored=(x:number,z:number,yaw:number,index:number,scale:number,motor=false)=>{
    y.pivot(x,z,yaw,scale)
    yacht(y,index%4===1?0x274258:enamel,covers[index%5],motor)
  }
  // Fore-and-aft lines to the floating jetty just outside the workshop.
  float(y,11.86,165,0,77)
  y.finish('Workshop pontoon')
  for (const [i,z] of [194,176,160,144,131].entries()){
    const s=[1.11,.87,1.18,.74,.96][i]
    moored(13.13+2.03*s,z,0,i,s,i===1||i===3)
    for(const dir of both)y.tube([-1.41,1.2,dir*4.85],[-2.65,.45,dir*6.41],.053,rope)
    y.finish('Workshop berth',true)
  }
  const road=roads.waterfront
  for(const [i,t] of [.08,.17,.23,.32,.4,.49,.59,.63,.74,.84,.93].entries()){
    const p=road[Math.floor(t*road.length)]
    const {x,z}=side(p,i%2?26:19)
    moored(x,z,-p.heading+.23,i,.78+(i%4)*.13,i%3===1)
    y.finish('Outer mooring',true)
  }
  for (const [i,p] of [[85,129,-1.14],[187,38,-.94],[182,-76,.57],[132,-151,.89],[86,-194,.3]].entries()){
    y.pivot(p[0],p[1],p[2],.93+.13*(i%3))
    yacht(y,enamel,covers[i],false,true)
    y.finish('Offshore yacht',true)
  }
  float(y,18.55,-166,0,44)
  y.finish('Office pontoon')
  for(const [i,z] of [-151,-166,-180].entries()){
    moored(22.14,z,.045,i,.87+.11*i,i===0)
    y.finish('Office berth',true)
  }
  service(y)
  y.waterline()
  const castOff=ferry(scene)
  return (state:State|number)=>{
    const time=typeof state==='number'?state:state.worldTick/60
    y.animate(time)
    const elapsed=typeof state==='number'||!state.departure?0:Math.max(0,time-state.departAt/60)
    castOff(time,elapsed,typeof state!=='number'&&state.dusk)
  }
}

// A sheltered outer berth lies beyond the mouth of the inlet. The ship
// releases its lines, pushes off and accelerates before settling there.
export function ferryAt(elapsed:number){
  const ramp=T.MathUtils.smoothstep(elapsed,.12,2.4)
  const line=1-T.MathUtils.smoothstep(elapsed,0,1.8)
  const t=T.MathUtils.clamp((elapsed-2.4)/24,0,1)
  return {ramp,line,x:112*t*t*(3-2*t),z:-7*T.MathUtils.smoothstep(elapsed,2.4,10),speed:t*(1-t)*4}
}

function fittings(y:Yard){
  const part=y.part.bind(y)
  function rail(from:number,to:number,h:number,z:number) {
    for(let i=0;i<3;i++)part((from+to)/2,h+.16+i*.39,z,to-from,.047,.05,i===2?teak:chrome)
    const count=Math.ceil((to-from)/1.8)
    for(let i=0;i<=count;i++)part(from+i*(to-from)/count,h+.47,z,.057,.96,.057,enamel)
  }
  function belt(x:number,h:number,z:number){
    part(x,h,z,.91,.91,.64,orange,ring)
    for(const s of both){
      part(x+s*.38,h,z,.14,.12,.11,white)
      part(x,h+s*.38,z,.12,.14,.11,white)
    }
  }
  return {rail,belt}
}

function ferry(scene:T.Scene) {
  const ship=new T.Group()
  ship.name='Island ferry'
  scene.add(ship)
  const y=new Yard(ship)
  y.pivot(0,-230)
  y.contact(3,0,78,23)
  y.waterline()
  y.pivot(0,-230,0,1,0)
  const part=y.part.bind(y),tube=y.tube.bind(y)
  // Keep the hull, glazing, upper works and deck fittings in one local frame.
  part(3,-.6,0,111,6.9,31,0x143957)
  part(3,3.28,0,109,1.55,30,0xc34c31)
  for(let i=0;i<4;i++){
    const len=107-i*13
    part(3,5.55+i*3.1,0,len,3.05,29-i,white)
    part(3,7+i*3.1,0,len+1.5,.35,30-i,enamel)
    for(let x=-len/2+3;x<len/2-1;x+=2.8)part(x+3,5.74+i*3.1,14.57-i*.5,1.96,1.24,.15,ink)
  }
  part(24,22,0,12,16,10,orange,pipe,0,0,-.12)
  part(25,30,0,12.1,2.7,10.1,rubber,pipe,0,0,-.12)
  for(const dx of [-3,0,3])part(25+dx,31,0,2.18,4,2.18,rubber,pipe)
  part(-17,21,8,.55,14,.55,enamel)
  for(let i=0;i<4;i++)part(-17,19+i*2.5,8,11-i*2,.24,.24,enamel)
  for(let i=0;i<7;i++){
    part(-34+i*11,10,15.8,8.37,2.14,2.28,orange,egg)
    part(-34+i*11,10.69,15.6,7.13,1.13,2.25,enamel,egg)
  }
  part(0,2,15.63,12,4.5,.23,ink)
  for(const dir of both){
    part(dir*5.9,2.21,15.83,.23,4.5,.18,0xedc678)
    part(dir*5.05,1.98,15.84,.112,3.64,.15,steel)
  }
  for(const h of [2.4,2.86,3.32,3.78])part(0,h,15.83,10.05,.29,.12,0x313236)
  for(const x of [-4,0,4])part(x,3.89,16,1.21,.12,.17,white)
  const {rail,belt}=fittings(y)
  // Extend the rectangular car deck with a flared, multi-chine bow.
  const hull=[[58.5,15.5],[63,14.4],[67,12.4],[71,9.4],[75,5.1],[78.4,.08]]
  for(const s of both){
    const point=(i:number,j:number):Point=>[
      hull[i][0]-[5,3.8,1.8,1.4,.3,0][j]*i/5,
      [-1.52,-.72,2.52,2.79,4.01,4.32][j],s*hull[i][1]*[.91,.96,1,1,1,1][j]]
    for(let i=1;i<hull.length;i++){
      const stripes=[0x1d282c,0x163657,0x182b39,0xbe4a32,enamel]
      for(let j=0;j<5;j++)y.panel(point(i-1,j),point(i,j),point(i,j+1),point(i-1,j+1),stripes[j])
      const [x,h,z]=point(i,5),[a,b,c]=point(i-1,5)
      y.panel([x,h,z],[a,b,c],[a,b,0],[x,h,0],steel)
      tube([x,h,z],[x,h+1,z],.081,white)
      tube([x,h+1,z],[a,b+1,c],.087,chrome)
    }
  }
  part(3,-.84,15.54,111,.32,.13,0x151f26)
  part(3,2.48,15.58,111,.24,.21,0x0d2935)
  for(const s of both){
    const cx=s*27.9+3
    for(let j=0;j<12;j++){
      const x=cx+j*3.35-18.5
      if(Math.abs(x)<8)continue
      part(x,1.33,15.56,.62,.62,.11,steel,ring)
      part(x,1.33,15.55,.47,.1,.47,ink,pipe,pi/2)
    }
    for(const d of [0,1.63])part(s*(25+d),1.37,15.7,1.24,.72,.21,rubber,ring)
    for(const x of [7.28,12,32,49]){
      part(x*s,.72,15.72,.91,3.84,.49,rubber,cube,0,0,-.055*s)
      for(let k=0;k<4;k++)part(x*s,.16+k*.53,15.99,.89,.34,.084,0x374043)
    }
  }
  for(let i=0;i<4;i++){
    const len=107-i*13,z=15-i*.5,h=7+i*3.1
    const left=3-len/2,right=3+len/2
    part(3,h-.21,z,len+.8,.22,.21,0x465558)
    part(3,h+.16,z+.035,len+1.55,.073,.12,chrome)
    rail(left,right,h+.17,z+.06)
    // Recesses, sun visors and vertical mullions for the existing windows.
    for(let x=left+3;x<right-1;x+=2.8){
      part(x,h-.63,z-.181,2.12,.084,.55,white)
      part(x,h-1.92,z-.24,2.14,.102,.41,steel)
      part(x,h-1.26,z-.31,.069,1.25,.069,chrome)
      part(x,h-1.71,z-.30,1.94,.13,.057,0x3c5961)
    }
    for(const side of both){
      const x=side<0?left:right
      for(let n=0;n<8;n++)part(x+.04*side,h-1.23,-10+n*2.85,.12,1.17,1.96,ink)
      for(let j=0;j<3;j++){
        const edge=x-side*(.55+j*.12)
        part(edge,h-1.51,z-.22,.127,2.97,.196,j===1?steel:enamel)
      }
      if(i<3)belt(x-side*.86,h+.71,z+.17)
    }
  }
  // Rescue boats hang beneath paired davits, between guide lines.
  for(let i=0;i<7;i++){
    const x=-34+i*11
    part(x,10.05,16.98,7.36,.14,.16,0xba3b14)
    part(x,10.79,16.91,5.76,.49,.19,enamel)
    for(let j=0;j<6;j++)part(x-2.27+j*.9,10.8,17.04,.65,.34,.04,ink)
    for(const s of both){
      const u=x+s*3.16
      tube([u,11.31,13.89],[u,12.63,17.22],.19,enamel)
      tube([u,12.44,14.28],[u,12.63,17.22],.12,steel)
      tube([u,9.71,16.94],[u,12.67,17.21],.046,ink)
      part(u,12.6,17.21,.19,.4,.4,ink,pipe,0,0,pi/2)
      part(u,10.11,16.78,.11,1.01,.24,chrome)
    }
  }
  // The wheelhouse is wider than its roof access. Angled glass frames the bridge.
  part(-14.6,17.65,5.6,21.8,2.33,13.7,enamel)
  part(-14.6,18.87,5.6,22.64,.25,14.58,white)
  for(let i=0;i<12;i++){
    const x=-24.34+i*1.78
    part(x,17.99,12.59,1.72,1.35,.20,0x20323a,cube,.21)
    part(x,18.43,12.784,1.68,.22,.035,0x586365,cube,.21)
  }
  for(const x of [-27,-8,3,13]){
    part(x,17,1,1.39,1.03,1.39,steel,pipe)
    part(x,18,1,2.4,2.33,2.4,white,egg)
    tube([x,16.4,3],[x,21.83,3],.073,white)
  }
  for(const s of both){
    tube([-17,27.23,8],[-17+s*11.7,16.51,7],.063,steel)
    tube([-17,25.8,8],[-17+s*8.83,16.51,11.75],.049,steel)
    for(let i=0;i<4;i++){
      const x=-17+s*(5.32-i),h=19+i*2.5
      tube([x,h,8],[x,h+1.05,8],.066,ink)
      part(x,h+1.11,8,.21,.3,.21,orange,pipe)
    }
  }
  for(let j=0;j<9;j++)part(24.68,25.28+j*.324,4.9,4.39,.163,.41,0xa54425,cube,0,0,.115)
  for(let j=0;j<4;j++)part(19.8+j*.66,18.02,3,.44,3.02,1.36,steel)
  y.finish('Passenger deck')

  // The heel of the ramp stays at the side door while its free end lifts.
  y.pivot(0,0,0,1,0)
  part(0,-.23,3.55,11.86,.42,7.36,0x686b68)
  for(let j=0;j<13;j++){
    const z=.31+j*.55
    part(0,.016,z,10.49,.045,.099,0x4c4945)
    for(const dir of both){
      part(dir*5.2,.044,z,.32,.049,.52,j%2?0xe9a530:0x2f2c22)
      if(j%3===0)part(dir*5.66,.61,z,.1,1.21,.1,ink)
    }
  }
  for(const dir of both){
    part(dir*5.66,1.22,3.55,.09,.09,7.1,0xe6c37c)
    part(dir*5.66,.54,3.55,.08,.08,7.1,ink)
  }
  const ramp=y.finish('Boarding ramp')
  const hinge=new T.Group()
  hinge.position.z=-214.18
  ship.add(hinge);hinge.add(ramp)
  const quay=new Yard(scene)
  quay.pivot(0,-230,0,1,0)
  const ropes=both.map(s=>{
    quay.part(s*10.67,.17,23.05,.51,.5,.5,rubber,pipe)
    quay.part(s*10.67,.45,23.05,.62,.09,.63,0xe29b38,pipe)
    for(const d of [0,1.63]){
      tube([s*d,0,0],[s*(d-10.8),-1.12,3.03],.14,rope,true)
      tube([s*(d-10.8),-1.12,3.03],[-s*14.33,-1.13,7.33],.14,rope,true)
    }
    const chock=new T.Group()
    chock.position.set(s*25,1.37,-214.28)
    ship.add(chock);chock.add(y.finish('Spring lines'))
    return chock
  })
  quay.finish('Dock bollards')
  const wash=wake(scene,'Ferry wash',14,8)
  return (time:number,elapsed:number,dusk:boolean)=>{
    const p=ferryAt(elapsed)
    ship.position.set(p.x,0,p.z)
    hinge.rotation.x=-p.ramp*1.38
    for(const lines of ropes){
      lines.visible=p.line>.001
      lines.scale.setScalar(Math.max(.001,p.line))
    }
    wash(time,dusk,i=>{
      if(elapsed<=2.4||elapsed>35)return
      const a=ferryAt(elapsed-i*.32)
      return {x:a.x-52,z:a.z-230,heading:pi/2,speed:a.speed}
    })
  }
}

function service(y:Yard){
  const part=y.part.bind(y),tube=y.tube.bind(y)
  const {rail,belt}=fittings(y)
  // Service launch, moored broadside inside the bend.
  y.pivot(33,38,-.16)
  y.contact(0,0,23,8)
  y.pivot(33,38,-.16,1,0)
  for(const s of both){
    rail(-16.5,16.5,2.47,s*5.03)
    rail(-15.91,11.68,5.59,s*4.85)
    rail(-1.77,9.83,8.08,s*4.33)
    part(-2,5.27,s*4.85,27.48,.21,.25,0x644832)
    for(let j=0;j<7;j++){
      const x=-14+j*4.56
      tube([x,2.37,s*5],[x,1.57,s*5.96],.054,rope)
      part(x,1.06,s*5.98,1.26,1.26,2.1,rubber,ring)
      if(j%2===0)belt(x,3.04,s*5.13)
    }
    for(let j=0;j<3;j++)tube([5,12+j*2,0],[5+s*(2.88-j*.37),13+j*2,0],.062,steel)
    tube([5,16.95,0],[5+s*5.2,8.11,3.45],.041,ink)
    tube([5,16.95,0],[5+s*5.2,8.11,-3.45],.041,ink)
  }
  for(let j=0;j<5;j++)part(9.54,6.84,-3.4+j*1.7,.15,1.29,1.44,ink)
  part(3.92,7.51,4.45,11.16,.11,.44,ink)
  part(-.13,8.44,1,.75,.73,.75,steel,pipe)
  part(-.13,9.11,1,1.12,1.3,1.12,enamel,egg)
  // Wrap the tapered stack in painted bands, vents and ladder rails. Large
  // features persist at the fork, where the boat is seen in silhouette.
  for(const h of [6.26,8.94,9.23,13.8]){
    part(-7-(h-10)*.143,h,0,6.42,.19,5.25,h<9?ink:enamel,pipe,0,0,.143)
  }
  for(let j=0;j<7;j++){
    const h=11.4+j*.272
    part(-7-(h-10)*.143,h,2.534,2.61,.135,.194,0x692d1a,cube,0,0,.143)
  }
  for(const s of both){
    const x=-9.96+s*.28
    tube([x+.41,5.53,.81],[x-.91,14.49,.81],.084,steel)
  }
  for(let j=0;j<20;j++)part(-9.57-j*.068,5.79+j*.45,.81,.62,.053,.08,white)
  for(const x of [-9,-7])part(x,16.98,0,1.41,.242,1.41,rubber,pipe)
  for(let j=0;j<4;j++){
    const x=-13.6+j*2.39
    part(x,5.92,3.34,.96,1.71,.96,white,pipe,0,0,pi/2)
    for(const s of both)part(x+s*.43,5.92,3.34,1.02,.105,1.02,rubber,pipe,0,0,pi/2)
  }
  part(6.78,10.45,.14,4.04,.23,.27,0xd3c397)
  tube([6.42,10.44,.14],[6.42,11.38,.14],.17,steel)
  part(6.42,11.44,.14,2.27,.33,.41,enamel)
  y.panel([5.1,14.31,.1],[5.1,15.77,.1],[7.28,15.23,.73],[7.28,13.76,.73],0x275666)
  y.panel([7.28,13.76,.73],[7.28,15.23,.73],[8.46,15.39,.38],[8.46,13.92,.38],0xf1c878)
  // Keep the railings, bridge windows and deck fittings through the fork.
  y.finish('Harbor service',false,104)
}

// Share the harbor hulls and rigging across Imperia's moorings.
export function berthFleet(scene:T.Scene,berths:number[][],level:Level){
  const yard=new Yard(scene)
  const fleet=[0x235061,0x904137,0x205d61,0x2a455c].map((cover,i)=>{
    yard.pivot(0,0,0,1,0)
    yacht(yard,i===0?0x263e57:enamel,cover,i===2)
    const hull=yard.finish('Imperia berth',true)
    scene.remove(hull)
    return hull
  })
  const craft=berths.map(([x,y,z,yaw],i)=>{
    const boat=fleet[i%4].clone()
    boat.position.set(x,y,z);boat.rotation.y=yaw
    boat.scale.setScalar(.78+i%5*.08)
    scene.add(boat)
    return boat
  })
  return (time:number)=>{
    for(let i=0;i<craft.length;i++){
      const b=craft[i]
      const [x,y,z,yaw]=berths[i]
      const pose=hullPose(level,x,z,-yaw,time,3.8*b.scale.x,1.3*b.scale.x)
      b.position.y=y+pose.y
      b.rotation.set(pose.pitch,yaw,pose.roll,'YXZ')
    }
  }
}

// Broad-sterned working boats moored parallel to the Calata Cuneo quay.
// Local bow points along -Z. The yard bakes this rotation into the vertices.
const fishingYaw=-Math.PI/2+.069
type Line={boat:T.LOD,post:T.Vector3,cleat:T.Vector3,length:number}
function moorings(parent:T.Group,lines:Line[]){
  const steps=10
  const mesh=new T.InstancedMesh(pipe,new T.MeshStandardMaterial({color:0xb39a76,roughness:.93}),lines.length*steps)
  mesh.name='Fishing hawsers'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  const segment=new T.Object3D(),tip=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3()
  function update(){
    let i=0
    for(const {boat,post,cleat,length} of lines){
      tip.copy(cleat).applyQuaternion(boat.quaternion).add(boat.position)
      // Shallow parabolic sag from spare line length. Tension flattens
      // the line as the deck drops away from the bollard.
      const slack=Math.max(0,length-tip.distanceTo(post))
      // Limit sag at the coping. The first 0.30 m runs above stone.
      const edge=.30/(tip.z-post.z+.069*(tip.x-post.x))
      const clearance=post.y+(tip.y-post.y)*edge-1.255
      const sag=Math.min(Math.sqrt(.375*length*slack),Math.max(0,clearance/(4*edge*(1-edge))))
      a.copy(post)
      for(let j=1;j<=steps;j++){
        const t=j/steps
        b.lerpVectors(post,tip,t)
        b.y-=4*t*(1-t)*sag
        dir.subVectors(b,a)
        segment.position.lerpVectors(a,b,.5)
        segment.scale.set(.047,dir.length()+.002,.047)
        segment.quaternion.setFromUnitVectors(up,dir.normalize())
        segment.updateMatrix()
        mesh.setMatrixAt(i++,segment.matrix)
        a.copy(b)
      }
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  update()
  mesh.computeBoundingSphere()
  mesh.boundingSphere!.radius+=1
  return update
}

export function fishingBerths(parent:T.Group,lip:(x:number)=>number,level:Level){
  const yard=new Yard(parent),lines:Line[]=[],boats:T.LOD[]=[]
  for(const [i,x] of [2495,2513,2551,2571,2607,2623,2643,2663,2699,2718].entries()){
    const color=[0x287d86,0x944333,0x1d4b68,0x33765c][i%4]
    const z=lip(x)+3.6
    yard.pivot(x,z,fishingYaw,1,0)
    const stations=[[-5.7,.04,1.51],[-4.7,1,1.38],[-3.4,1.55,1.21],[-1,1.76,1.05],[2.5,1.72,.97],[4.9,1.41,.94]]
    const edge=(i:number,side:number,k:number):Point=>{
      const [a,b,c]=stations[i]
      return [side*b*(k===0?.73:1),[-.52,.18,c-.3,c-.11,c][k],a]
    }
    const cleats:Point[]=[[-1.28,1.05,4.14],[-1.02,1.42,-4.23]]
    for(const [a,h,b] of cleats){
      yard.part(a,h-.09,b,.13,.24,.13,steel,pipe)
      yard.part(a,h+.035,b,.1,.07,.39,steel)
    }
    for(const side of both){
      for(let j=1;j<stations.length;j++){
        for(let k=0;k<4;k++)yard.panel(edge(j-1,side,k),edge(j,side,k),edge(j,side,k+1),edge(j-1,side,k+1),[0x823b29,color,enamel,rubber][k])
        if(side===1)yard.panel(edge(j-1,-1,4),edge(j-1,1,4),edge(j,1,4),edge(j,-1,4),0xaf997a)
      }
      // Follow the rising sheer with a stainless pulpit and a painted rubbing strip.
      for(let j=1;j<stations.length;j++){
        const [z0,w0,h0]=stations[j-1],[z1,w1,h1]=stations[j]
        yard.tube([side*w0,h0-.26,z0],[side*w1,h1-.26,z1],.058,i%2?0xd49b46:0x398694)
        if(j>2)continue
        yard.tube([side*w1,h1,z1],[side*w1,h1+.63,z1],.046,steel,true)
        for(const dh of [.28,.63])yard.tube([side*w0,h0+dh,z0],[side*w1,h1+dh,z1],.042,enamel,true)
      }
      yard.tube([side*1.55,1.84,-3.4],[side*1.49,1.14,-2.8],.044,steel,true)
      yard.part(side*1.12,2.4,-1.47,.05,.69,1.93,0x263e48)
      yard.part(side*1.147,2.59,-1.47,.012,.27,1.91,0x526771)
      for(const d of [-2.4,-1.45,-.5])yard.part(side*1.17,2.4,d,.09,.75,.08,enamel)
      for(const d of [.85,2.86])yard.part(side*1.14,1.1,d,.05,.29,.05,steel)
      yard.tube([side*1.14,1.21,.85],[side*1.14,1.21,2.86],.045,rope,true)
      for(const d of [-2.5,0,2.5]){
        yard.tube([side*1.63,d<0?1.13:1,d],[side*1.86,.86,d],.045,rope)
        yard.part(side*1.83,.56,d,.77,.77,.32,rubber,ring,0,Math.PI/2)
      }
      yard.tube([side*1.51,1.06,2.6],[side*1.28,4.2,3.8],.105,color)
      yard.tube([0,5.7,-1.3],[side*1.28,4.2,3.8],.034,steel)
      yard.tube([0,5.7,-1.3],[side*.64,6.1,-1.3],.038,steel)
      yard.part(side*.53,2.44,-2.61,.91,.7,.07,0x263e48)
      yard.part(side*.53,2.62,-2.65,.88,.26,.009,0x526771)
      for(let k=0;k<6;k++)yard.part(side*1.14,1.22,1+k*.34,.29,.34,.29,k%2?orange:white,egg)
    }
    yard.panel(edge(5,-1,0),edge(5,-1,4),edge(5,1,4),edge(5,1,0),color)
    yard.part(0,1.99,-1.47,2.23,1.91,2.23,enamel)
    yard.part(0,3,-1.47,2.55,.18,2.6,color)
    yard.part(0,4.53,-1.3,.12,3,.12,white,pipe)
    yard.part(0,3.45,-.72,.51,.5,.5,white,egg)
    // Navigation lights, mast ladder and paired rope drums on the gantry.
    for(const side of both){
      yard.part(side*1.16,3.19,-1.98,.146,.19,.146,side<0?0xbc3722:0x148956,pipe)
      yard.part(side*1.16,3.31,-1.98,.19,.044,.19,steel,pipe)
      yard.part(side*.17,4.41,-1.25,.04,2.84,.04,steel,pipe)
      yard.part(side*.78,3.83,3.8,.57,.33,.57,rope,pipe,0,0,Math.PI/2)
      for(const end of [-1,1]){
        yard.part(side*.78+end*.175,3.83,3.8,.684,.063,.684,color,pipe,0,0,Math.PI/2)
        yard.tube([side*.78+end*.17,3.82,3.8],[side*.78+end*.17,4.18,3.8],.062,steel)
      }
      yard.tube([side*.78,3.85,3.52],[side*.49,1.41,2.78],.037,rope,true)
    }
    for(let n=0;n<9;n++)yard.part(0,3.19+.3*n,-1.25,.38,.034,.041,steel)
    yard.part(0,4.2,3.8,2.87,.14,.15,color)
    // Bound rolls of netting with staggered cork floats along the upper edge.
    for(let k=0;k<3;k++){
      const x=.16*k,y=1.12+.2*k,w=1.74-.21*k
      yard.part(x,y,2.4,w,.24,2.4,k%2?0x28594d:0x426e57,egg)
      for(const dz of [-.61,0,.61]){
        const r=Math.sqrt(1-(dz/1.2)**2)
        yard.part(x,y,2.4+dz,w*r,.25*r,.24,0xbeaa7e,ring)
      }
    }
    for(let n=0;n<8;n++)yard.part(.24+.08*Math.sin(n),1.64,1.58+.22*n,.13,.12,.16,n%3?0xd4a365:orange,egg)
    // Cabin window gaskets, visor, paired wipers and a life ring.
    yard.part(0,2.88,-2.77,2.39,.062,.36,enamel)
    for(const side of both){
      yard.tube([side*.87,2.09,-2.66],[side*.46,2.61,-2.66],.028,rubber)
      yard.tube([side*.32,2.63,-2.66],[side*.72,2.53,-2.66],.033,rubber)
      yard.part(side*1.14,1.97,-1.47,.07,.07,2.22,color)
      yard.part(side*1.15,1.56,-.92,.76,.76,.63,orange,ring,0,Math.PI/2)
      for(const dh of [-.32,.32])yard.part(side*1.15,1.56+dh,-.92,.101,.12,.12,enamel)
    }
    yard.part(0,1.79,-5.7,.08,.72,.08,steel,pipe)
    yard.part(0,1.44,-4.05,.46,.31,.52,steel)
    yard.part(0,1.66,-4.05,.36,.19,.36,rubber,pipe)
    yard.part(0,1.78,-4.05,.47,.06,.47,steel,pipe)
    const boat=yard.finish('Oneglia fishing boat',true,68)
    // Keep silhouettes in both shadow cascades as the berth changes LOD.
    for(const {object} of boat.levels)object.castShadow=object.receiveShadow=true
    if(x===2623){
      const pickup=new T.Object3D()
      pickup.name='Catch pickup'
      pickup.position.set(-.84,1.14,.42).applyAxisAngle(up,fishingYaw)
      boat.add(pickup)
    }
    boats.push(boat)
    yard.pivot(x,z,fishingYaw,1,0)
    yard.contact(0,0,2.9,6.7)
    for(const d of [-1,1]){
      const u=x+d*6.8
      const post=new T.Vector3(u,1.42,lip(u)-1.37)
      const cleat=new T.Vector3(...cleats[d<0?0:1]).applyAxisAngle(up,fishingYaw)
      lines.push({boat,post,cleat,length:post.distanceTo(boat.position.clone().add(cleat))+.086})
      yard.pivot(u,post.z,0,1,0)
      yard.part(0,1.238,0,.53,.056,.53,steel)
      yard.part(0,1.32,0,.32,.32,.32,rubber,pipe)
      yard.part(0,1.51,0,.5,.1,.5,rubber,pipe)
      yard.part(0,1.39,0,.455,.153,.455,rope,ring,Math.PI/2)
    }
    for(const {object} of yard.finish('Quay bollards').levels)object.castShadow=true
  }
  yard.waterline()
  const updateLines=moorings(parent,lines)
  const heading=-fishingYaw,s=Math.sin(heading),c=Math.cos(heading)
  return (time:number)=>{
    for(const boat of boats){
      const {x,z}=boat.position
      const pose=hullPose(level,x,z,heading,time,4.65,1.54)
      const fore=Math.tan(pose.pitch),across=Math.tan(pose.roll)
      boat.position.y=pose.y
      boat.rotation.set(Math.atan(c*fore-s*across),0,Math.atan(s*fore+c*across))
    }
    updateLines()
  }
}
