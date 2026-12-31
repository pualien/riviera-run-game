import type {Staging} from './terraceScans'
import * as T from 'three'
import {batch} from './bikes'
import {photograph} from './imperiaPhotos'
import type {Lighting} from './rivieraLight'

// The bakery and trattoria occupy a single mapped edge. Leave the upper
// storeys and collision polygon in place when opening its ground floor.
export function shopEdge(a:T.Vector2,b:T.Vector2){
  const west=a.x<b.x?a:b,east=a.x<b.x?b:a
  return west.x===2610.3&&west.y===1366.9&&east.x===2633.2&&east.y===1366.4
}

export function portGlass(lights:Lighting){
  const mat=photograph('oneglia-port')
  mat.transparent=true
  mat.depthWrite=false
  mat.side=T.FrontSide
  mat.roughness=.13
  mat.onBeforeCompile=s=>{
    s.uniforms.evening=lights.late
    s.fragmentShader='uniform float evening;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 reflected=transformDirectionByInverseViewMatrix(reflect(-eye,normalize(vNormal)),viewMatrix);
      vec3 harbour=texture2D(map,vec2(.5+reflected.x*.44,.5+.47*reflected.y)).rgb;
      float rim=pow(1.-clamp(dot(eye,normalize(vNormal)),0.,1.),4.);
      diffuseColor=vec4(.012,.026,.03,.19+.53*rim);
      totalEmissiveRadiance=harbour*(.72-.59*evening);
    `)
  }
  return mat
}

const timber=0x613720,brass=0xc28b47,ivory=0xffefcf,black=0x232422
// Local z points towards the water. Each room extends 3.2 m into the
// existing footprint. Bake the rigid fittings into one draw per business.
export function furnish(parent:T.Object3D,frame:T.Matrix4,width:number,count:number,bakery:boolean,lights:Lighting,goods?:Staging){
  const p=batch(),span=width/count
  const jar=(x:number,y:number,z:number,i:number)=>{
    const tall=i%3!==0,h=tall?.22:.14,r=tall?.044:.064
    p.append(new T.CylinderGeometry(r*.89,r,h,8),[0x31543a,0x714029,0x522623,0x9c7228][i%4],x,y+h/2,z)
    p.append(new T.CylinderGeometry(r*1.01,r*1.01,h*.33,8),ivory,x,y+h*.46,z)
    if(tall)p.append(new T.CylinderGeometry(.017,.027,.093,7),0x35402a,x,y+h+.046,z)
    p.append(new T.CylinderGeometry(tall?.019:r,tall?.019:r,.023,7),brass,x,y+h+(tall?.092:0),z)
  }
  p.box(bakery?0xd4a468:0x9d513b,width,3.98,.12,width/2,2,-3.04)
  p.box(0x503428,width,1.05,.08,width/2,.53,-2.945)
  p.box(0x7d5743,width,.06,3.28,width/2,.025,-1.45)
  p.box(0xa98258,width,.12,3.28,width/2,3.24,-1.45)
  p.box(0x50352a,width,.82,.16,width/2,3.61,.11)
  for(const a of [.07,width-.07])p.box(0xad7951,.14,3.3,3.25,a,1.65,-1.43)
  for(let i=0;i<count;i++){
    const u=(i+.5)*span
    p.box(timber,.156,.25,3.3,i*span+.09,3.06,-1.46)
    p.box(timber,.14,3.04,.15,i*span+.09,1.52,-2.68)
    // Pendant with an open shade and a warm diffuser.
    p.box(black,.018,.92,.018,u,2.73,-1.24)
    p.append(new T.CylinderGeometry(.072,.253,.164,16,1,true),bakery?0x315248:0x9b5438,u,2.26,-1.24)
    p.append(new T.CylinderGeometry(.238,.22,.036,16),ivory,u,2.17,-1.24)
    if(bakery&&i===1){
      // A brick oven with a recessed arched opening and projecting hearth.
      p.box(0xb7663b,2.44,2.84,.68,u,1.44,-2.5)
      p.box(black,1.18,.32,.06,u,1.16,-2.14)
      p.append(new T.CircleGeometry(.59,20,0,Math.PI),black,u,1.31,-2.105)
      for(let j=0;j<13;j++){
        const a=Math.PI*(j+.5)/13
        p.append(new T.BoxGeometry(.204,.15,.18).rotateZ(a),j%2?0xefaf73:0xc98656,u+.69*Math.cos(a),1.31+.69*Math.sin(a),-2.1)
      }
      p.box(0xe4c194,1.98,.108,.54,u,1,-2.04)
    }else{
      p.box(bakery?0x603a27:0x243b35,span-.54,1.74,.07,u,1.72,-2.9)
      for(let j=0;j<3;j++){
        const y=1.08+j*.45
        p.box(timber,span-.45,.068,.36,u,y,-2.71)
        p.box(brass,span-.45,.018,.018,u,y+.016,-2.524)
        for(let k=0;k<8;k++)jar(u+(k-3.5)*.257,y+.034,-2.68,k+j*7+i)
      }
    }
    // The middle bay is the unobstructed aisle to the sliding doors.
    if(i===Math.floor(count/2))continue
    if(bakery){
      p.box(timber,span-.08,.91,.62,u,.49,-.77)
      for(let k=-8;k<=8;k++)p.box(0x996342,.112,.72,.034,u+k*.18,.52,-.45)
      p.box(ivory,span-.04,.085,.74,u,.98,-.77)
      for(let k=-1;k<=1;k++){
        const x=u+k*.94
        p.box(black,.88,.036,.54,x,1.04,-.73)
        for(let n=-1;n<=1;n++){
          if(goods){
            const id=k===0?'3DBread011':k<0?'3DPastry001':'3DBread001'
            const count=k===0?2:5
            for(let j=0;j<count;j++){
              const offset=(j-(count-1)/2)*(.82/count)
              goods.place(id,x+offset,1.058,-.73+n*.155,.09*Math.sin(j+u+n),k===0?2.36:1.16,1.27,frame)
            }
            continue
          }
          const loaf=new T.SphereGeometry(1,10,5).scale(.32,.078,.082).rotateY(.12)
          p.append(loaf,n===0?0xd48c39:0xe6b55f,x,1.115,-.73+n*.155)
        }
      }
      for(const side of [-1,1])p.box(brass,.035,.43,.035,u+side*1.55,1.23,-.47)
      p.box(brass,span-.05,.04,.045,u,1.44,-.47)
    }else{
      p.box(0x56352a,1.38,.092,.86,u,.79,-1.34)
      p.box(0xffe3b9,1.41,.2,.9,u,.76,-1.34)
      p.box(0x8c3324,.38,.012,.91,u,.867,-1.34)
      jar(u,.873,-1.39,i+1)
      for(const side of [-1,1]){
        const x=u+side*.82
        p.box(timber,.44,.07,.45,x,.48,-1.34)
        for(const z of [-1.52,-1.16])p.box(timber,.04,1,.04,x+side*.2,.54,z)
        for(const h of [.72,.88,1.04])p.box(timber,.045,.086,.43,x+side*.2,h,-1.34)
        p.append(new T.CylinderGeometry(.151,.117,.037,16),ivory,u+side*.46,.883,-1.34)
        p.box(black,.07,.78,.07,u+side*.53,.41,-1.31)
      }
    }
  }
  const mesh=p.add(parent,.74,.04)
  mesh.name=bakery?'Focacceria':'Trattoria'
  mesh.applyMatrix4(frame)
  mesh.castShadow=false
  mesh.material.onBeforeCompile=s=>{
    s.uniforms.evening=lights.late
    s.uniforms.bayWidth={value:span}
    s.vertexShader='varying vec3 roomPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      roomPoint=position;`)
    s.fragmentShader='varying vec3 roomPoint; uniform float evening,bayWidth;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      vec3 delta=vec3(mod(roomPoint.x,bayWidth)-bayWidth*.5,roomPoint.y-2.17,roomPoint.z+1.24);
      float lamp=1./(.31+dot(delta,delta));
      float bulb=step(length(delta.xz),.24)*step(abs(delta.y),.02);
      totalEmissiveRadiance+=vec3(1.,.61,.29)*(bulb*3.4+diffuseColor.rgb*(.18+lamp*(1.15+evening*1.8)));
    `)
  }
  return mesh
}

// Two glazed leaves slide behind the fixed sidelights.
export function shopDoor(parent:T.Group,frame:T.Matrix4,u:number,glass:T.Material){
  const pair=new T.Group()
  pair.position.x=u
  pair.applyMatrix4(frame)
  const leaf=batch()
  for(const x of [-.32,.32])leaf.box(timber,.046,2.4,.066,x,1.26,.105)
  for(const y of [.12,.42,2.42])leaf.box(timber,.64,.084,.066,0,y,.105)
  leaf.box(brass,.036,.42,.045,-.259,1.21,.16)
  const panel=leaf.add(pair,.53,.17)
  const pane=new T.Mesh(new T.PlaneGeometry(.61,2.28),glass)
  pane.position.set(0,1.26,.105)
  panel.add(pane)
  const other=panel.clone()
  other.scale.x=-1
  pair.add(other)
  parent.add(pair)
  return (amount:number)=>{
    panel.position.x=.344+amount*.704
    other.position.x=-panel.position.x
  }
}
