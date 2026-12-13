import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,PI}=Math
const paint=0xf2eee3,blue=0x143348,silver=0x9ca5a7,glass=0x172b32,red=0xe55022

// Local nose points down -Z. Fuselage sections specify station, centre
// height, beam radius and vertical radius. Wing sections taper and sweep.
export function craft(floats:boolean,paintColor=paint){
  const paint=paintColor
  const parts:T.BufferGeometry[]=[]
  const color=new T.Color()
  function place(g:T.BufferGeometry,tint:number,x:number,y:number,z:number,rx=0,rz=0){
    g.rotateX(rx).rotateZ(rz).translate(x,y,z)
    g.deleteAttribute('uv')
    const rgb=new Float32Array(g.attributes.position.count*3)
    color.setHex(tint)
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(g)
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,rx=0,rz=0){
    place(new T.BoxGeometry(w,h,d),tint,x,y,z,rx,rz)
  }
  function body(x:number,stations:number[][],bottom:number){
    const pos:number[]=[],idx:number[]=[],rgb:number[]=[]
    for(let i=0;i<stations.length;i++){
      const [z,y,w,h]=stations[i]
      for(let j=0;j<20;j++){
        const a=PI*j/10,n=pos.length/3,m=20*i+(j+1)%20
        pos.push(x+w*cos(a),y+h*sin(a),z)
        color.setHex(sin(a)<-.28?bottom:paint).toArray(rgb,rgb.length)
        if(i)idx.push(n-20,m-20,n,n,m-20,m)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setIndex(idx)
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.computeVertexNormals()
    parts.push(geo)
  }
  const span=floats?7.2:13.6
  const root=floats?.69:1.04
  const accent=floats?red:blue
  if(floats){
    body(0,[[-5,0,.03,.03],[-4.5,0,.55,.55],[-3,0,.65,.64],[-1.86,.03,.69,.79],
      [.2,.016,.73,.77],[1.8,-.012,.62,.56],[5,.32,.11,.14],[5.41,.4,.01,.01]],red)
    box(0,.39,-2.61,1.27,.55,.31,glass,.89)
    box(0,.39,-2.72,.077,.63,.24,paint,.89)
    box(0,1.03,4.52,.17,2.38,1.16,red,.41)
  }else{
    body(0,[[-12.6,-.35,.04,.04],[-12.21,-.29,.74,.5],[-11.26,-.1,1.19,.97],[-10,0,1.3,1.28],
      [6,0,1.31,1.28],[9,.22,.85,.93],[12.4,.89,.23,.27],[13,.94,.06,.04]],blue)
    box(0,.46,-11.27,1.86,.71,.89,glass,.89)
    box(0,.46,-11.53,.1,.79,.69,paint,.89)
    box(0,2.44,10.43,.37,4.91,2.51,blue,.58)
    box(0,3.54,11.02,.413,.59,2.62,red,.58)
    box(0,4.59,11.74,.474,.53,2.34,blue)
  }
  for(const s of [-1,1]){
    const length=floats?1.92:3.98
    const wing=new T.BoxGeometry(span,.31,length,1,1,1)
    const p=wing.attributes.position
    for(let j=0;j<p.count;j++){
      const far=p.getX(j)*s>0
      if(far)p.setXYZ(j,p.getX(j),p.getY(j)*.41+.42,p.getZ(j)*.48+length*.31)
    }
    wing.computeVertexNormals()
    place(wing,paint,span*.5*s,root,-.81)
    box(s*(span-.37),root+.42,length*.31-.81,.74,.15,length*.51,accent)
    box(s*(span-.08),root+.59,length*.31-.76,.117,.52,length*.46,accent,0,-s*.23)
    box(s*span,root+.6,length*.31-1.11,.126,.15,.25,s>0?0x148b5e:red)
    if(floats){
      box(s*.704,.23,-1.62,.043,.62,1.118,glass)
      box(s*.73,.24,-.58,.031,.61,.754,glass)
      box(s*.684,.24,.31,.053,.54,.73,glass)
      box(s*1.27,.37,4.53,2.62,.132,1.09,paint)
      box(s*2.35,.39,4.53,.51,.143,1.11,red)
      box(s*2.12,.09,-.46,.11,3.69,.13,silver,0,-s*1.16)
      const x=s*1.18
      body(x,[[-4.61,-1.49,.02,.02],[-3.4,-1.64,.35,.32],[.41,-1.71,.41,.42],[3.71,-1.51,.19,.19],[4.05,-1.47,.05,.05]],blue)
      for(const z of [-2,.94])box(s*.82,-.99,z,.11,1.49,.12,silver,0,s*.49)
    }else{
      for(let i=0;i<16;i++)box(s*1.308,.29,-8.86+i*.97,.042,.46,.39,glass)
      box(s*1.286,-.13,-1.21,.084,.162,17.42,red)
      box(s*2.35,4.58,11.93,4.71,.224,1.86,paint)
      box(s*4.44,4.58,11.93,.62,.241,1.91,blue)
      place(new T.CylinderGeometry(.76,.67,5.25,12),blue,s*4.45,.31,-1.46,PI*.5)
    }
  }
  const engines=floats?[0]:[-4.45,4.45]
  const z=floats?-4.89:-4.13,y=floats?0:.31
  for(const x of engines){
    place(new T.CylinderGeometry(.041,.44,1.17,12),silver,x,y,z-.31,-PI*.5)
  }
  const rootMesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.27}))
  rootMesh.name=floats?'Lagoon floatplane':'Island commuter'
  rootMesh.visible=false
  const rotors=engines.map(x=>{
    const blade=new T.Mesh(new T.BoxGeometry(floats?2.77:4.15,.152,.073),new T.MeshStandardMaterial({color:0x25231e}))
    const disk=new T.Mesh(new T.CircleGeometry(floats?1.39:2.08,24),
      new T.MeshBasicMaterial({transparent:true,opacity:.155,depthWrite:false,side:T.DoubleSide,color:0x352f22}))
    disk.position.set(x,y,z-.21)
    disk.add(blade);rootMesh.add(disk)
    return blade
  })
  return {root:rootMesh,rotors}
}

/** Two independent circuits with a shallow climb above the outer ridge.
 * Use the path tangent for yaw and pitch, lateral acceleration for bank. */
export function aircraft(scene:T.Scene){
  const flights=[craft(false),craft(true)]
  for(const f of flights)scene.add(f.root)
  return (time:number)=>{
    for(let j=0;j<2;j++){
      const {root,rotors}=flights[j]
      const radius=j?281:657,speed=j?-31:53,climb=j?51:224
      const angle=(time*speed+(j?291:22))/radius
      const x=(j?149:0)+radius*sin(angle),z=(j?212:575)-radius*cos(angle)
      const altitude=(j?51:52)+climb*(1-cos(angle))
      const pitch=Math.atan(Math.sign(speed)*sin(angle)*climb/radius)
      const bank=-Math.atan(speed*Math.abs(speed)/(9.81*radius))
      root.position.set(x,altitude,z)
      root.rotation.set(pitch,-angle-Math.sign(speed)*PI*.5,bank,'YXZ')
      root.visible=true
      rotors.forEach(blade=>blade.rotation.z=time*(j?193:137))
    }
  }
}
