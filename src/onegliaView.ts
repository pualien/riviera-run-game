import {gustGLSL} from './mediterranean'
import {palmStand} from './piazzaPalms'
import {danteGlass,panes} from './danteGlass'
import * as T from 'three'
import {batch} from './bikes'
import {imperia,type XY} from './imperia'
import {pavementHeight} from './streetPaving'
import {bays,planting,stop} from './onegliaRoute'
import {makeCar} from './motorpool'
import {paint} from './surfaces'
import type {districtBounce} from './districtBounce'

const layers:{geometry:T.BufferGeometry,map:T.Texture}[]=[]
export async function prepareIsland(){
  if(layers.length)return
  const loader=new T.TextureLoader()
  const [data,...maps]=await Promise.all([
    new T.FileLoader().setResponseType('arraybuffer').loadAsync('./materials/island.bin'),
    ...[0,1,2].map(i=>loader.loadAsync('./materials/island-'+i+'.webp'))
  ])
  const bytes=data as ArrayBuffer
  let offset=0
  for(const map of maps){
    const header=new DataView(bytes,offset),n=header.getUint32(0,true),m=header.getUint32(4,true)
    const v=new Int16Array(bytes,offset+8,n*5)
    const p=new Float32Array(n*3),uv=new Float32Array(n*2)
    for(let i=0;i<n;i++){
      for(let j=0;j<3;j++)p[i*3+j]=v[i*5+j]/4096
      for(let j=0;j<2;j++)uv[i*2+j]=v[i*5+3+j]/2048
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(p,3))
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes,offset+8+10*n,m),1))
    geometry.computeVertexNormals()
    offset+=8+n*10+m*2
    map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.wrapS=map.wrapT=T.RepeatWrapping
    layers.push({geometry,map})
  }
}

export function onegliaView(scene:T.Scene,shade:T.Material,bounce:ReturnType<typeof districtBounce>,clock:{value:number},late:{value:number},force:{value:number},wet:{value:number}){
  const root=new T.Group(),contacts=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  scene.add(root)
  const ground=(x:number,z:number)=>pavementHeight(imperia,x,z)
  const palms=palmStand(root,ground)
  const trunk=layers.map(({geometry,map},i)=>{
    const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.86})
    function canopyWind(s:T.WebGLProgramParametersWithUniforms){
      s.uniforms.swayTime=clock
      s.uniforms.treeForce=force
      s.vertexShader=gustGLSL+'uniform float swayTime,treeForce;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 site=instanceMatrix[3].xz;
        float gust=seaBreeze(site,swayTime);
        float flutter=sin(swayTime*2.7+position.z*2.+site.y);
        transformed.xz+=vec2(.016,.007)*max(0.,position.y)*(gust+.29*flutter)*(.68+treeForce);`)
    }
    if(i===1)mat.onBeforeCompile=s=>{
      canopyWind(s)
      s.uniforms.treeWet=wet
      s.fragmentShader='uniform float treeWet;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.41,treeWet);
        diffuseColor.rgb*=1.-treeWet*.14;`)
    }
    bounce.attach(mat)
    const mesh=new T.InstancedMesh(geometry,mat,planting.length)
    if(i===1){
      mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
      mesh.customDepthMaterial.onBeforeCompile=canopyWind
    }
    mesh.castShadow=mesh.receiveShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(mesh)
    return mesh
  })
  const contact=new T.InstancedMesh(contacts,shade,planting.length)
  root.add(contact)
  const stands=planting.filter(([x])=>x!==2428.7&&x!==2437.8).map(([x,z,k])=>{
    const y=ground(x,z)
    return {x,z,tree:new T.Matrix4().makeRotationY(x).scale(new T.Vector3(k,k,k)).setPosition(x,y-.025,z),
      shade:new T.Matrix4().makeScale(2*k,1,2*k).setPosition(x,y+.036,z)}
  })
  const stopGroup=new T.Group()
  const sx=stop.x-3.85,sz=stop.z+1
  stopGroup.position.set(sx,ground(sx,sz),sz);stopGroup.rotation.y=.26
  root.add(stopGroup)
  const p=batch()
  for(const s of [-1,1]){
    p.box(0x15434b,.072,2.48,.089,-.53,1.24,s*1.4)
    p.box(0x15434b,1.29,.061,.084,0,2.46,s*1.4)
    p.box(0x193739,.41,.42,.074,-.22,.21,s*.89)
  }
  for(let i=0;i<5;i++)p.box(0x985732,.078,.048,2.48,-.41+.094*i,.46,0,.009)
  p.box(0x275659,1.48,.096,3.33,0,2.55,0,.036)
  p.box(0xe4b34c,.086,.093,3.34,.72,2.53,0)
  // Bolted footplates, tactile boarding edge and steel bin at the shelter.
  for(const side of [-1,1]){
    p.box(0x485453,.24,.046,.24,-.53,.022,side*1.4)
    for(const k of [-1,1])p.box(0xa6aca1,.027,.039,.028,-.53+.081*k,.052,side*1.4)
  }
  p.append(new T.CylinderGeometry(.184,.15,.68,16),0x28504c,-.51,.36,1.81)
  for(const y of [.078,.686])p.append(new T.TorusGeometry(.181,.016,6,16).rotateX(Math.PI/2),0x81928a,-.51,y,1.81)
  p.append(new T.CylinderGeometry(.164,.164,.02,16),0x1d2829,-.51,.704,1.81)
  const shelter=p.add(stopGroup,.49,.28)
  const glass=new T.Mesh(new T.BoxGeometry(.04,1.94,2.79),new T.MeshStandardMaterial({
    transparent:true,opacity:.37,roughness:.17,color:0x78a9ad,depthWrite:false}))
  glass.position.set(-.53,1.41,0);stopGroup.add(glass)
  const board=paint(768,128,g=>{
    g.fillStyle='#153940';g.fillRect(0,0,768,128);g.fillStyle='#f9c154';g.fillRect(0,0,120,128)
    g.font='bold 80px system-ui';g.fillStyle='#153940';g.fillText('1',34,92)
    g.font='bold 62px system-ui';g.fillStyle='white';g.fillText('VIA BELGRANO',152,88)
  })
  const sign=new T.Mesh(new T.PlaneGeometry(2.84,.47),new T.MeshBasicMaterial({map:board,side:T.DoubleSide}))
  sign.position.set(-.48,2.08,0);sign.rotation.y=Math.PI/2;stopGroup.add(sign)
  const parked=bays.map(({x,z,heading},i)=>{
    const car=makeCar(i===1?'coupe':'sedan',[0x225065,0x823923,0xdac6a0][i])
    car.root.position.set(x,ground(x,z)+.04,z);car.root.rotation.y=-heading
    const patch=new T.Mesh(contacts,shade)
    patch.scale.set(3.21,1,5.42);patch.position.y=.017;car.root.add(patch)
    root.add(car.root)
    return car.root
  })
  let shops:ReturnType<typeof shopRow>|undefined
  let lastX=Infinity,lastZ=Infinity,lastLow=false
  return {update(q:XY,low:boolean){
    root.visible=q.x>2220&&q.x<2580&&q.z>1010&&q.z<1510||stands.some(a=>Math.abs(q.x-a.x)<100&&Math.abs(q.z-a.z)<100)
    if(!root.visible||lastLow===low&&Math.hypot(lastX-q.x,lastZ-q.z)<2)return
    if(Math.hypot(q.x-2401,q.z-1262)<158)shops??=shopRow(root,bounce,late)
    palms.update(q.x,q.z)
    shops?.update(q,low)
    lastX=q.x;lastZ=q.z;lastLow=low
    let n=0
    for(const a of stands)if(Math.hypot(a.x-q.x,a.z-q.z)<(low?54:93)){
      for(const m of trunk)m.setMatrixAt(n,a.tree)
      contact.setMatrixAt(n++,a.shade)
    }
    for(const m of [...trunk,contact]){m.count=n;m.instanceMatrix.needsUpdate=true;if(n)m.computeBoundingSphere()}
    stopGroup.visible=Math.hypot(sx-q.x,sz-q.z)<87
    parked.forEach((g,i)=>g.visible=Math.hypot(q.x-bays[i].x,q.z-bays[i].z)<(low?42:77))
  },dispose(){
    palms.dispose()
    shops?.dispose()
    root.removeFromParent()
    for(const m of trunk){m.dispose();m.material.dispose();m.customDepthMaterial?.dispose()}
    contact.dispose();contacts.dispose();board.dispose()
    for(const m of [sign,glass,shelter]){m.geometry.dispose();m.material.dispose()}
    for(const g of parked)g.traverse(m=>{
      if(m instanceof T.InstancedMesh)m.dispose()
      if(m instanceof T.Mesh&&m.material!==shade){m.geometry.dispose();m.material.dispose()}
    })
  }}
}

// Frontages follow the mapped edges. Bay proportions, trades and awning
// fabrics are artistic interpretations, individually stepped with the grade.
function shopRow(parent:T.Group,bounce:ReturnType<typeof districtBounce>,late:{value:number}){
  const glass=danteGlass(late)
  const rows:[number,number,number,number,string,number][]=[
    [2380.9,1206.4,2386.9,1229.9,'BOTTEGA • OLIO',0x37534b],
    [2395.1,1220.8,2390.2,1203.3,'FIORI',0x893e36],
    [2398.1,1231.8,2395.1,1220.8,'CARTOLERIA',0x315066],
    [2405.5,1259.2,2398.1,1231.8,'TESSUTI',0x995732],
    [2393.6,1258.3,2397.7,1272.8,'ENOTECA',0x552d33],
    [2415.5,1300.6,2410,1278.1,'SPORT',0x33494d],
    [2402.7,1286.7,2408.1,1306.2,'ALIMENTARI',0x39584c],
  ]
  const panel=paint(768,1024,g=>{
    g.fillStyle='#ffedc5';g.textAlign='center';g.font='bold 73px Georgia'
    rows.forEach((r,i)=>g.fillText(r[4],384,128*i+88,718))
  })
  const lettering=new T.MeshStandardMaterial({map:panel,alphaTest:.4,emissive:0x614121})
  const sections=rows.map(([u,v,x,z,,ink],index)=>{
    const dx=u-x,dz=v-z,len=Math.hypot(dx,dz),group=new T.Group()
    const n=Math.floor(len/4.5),step=len/n,trim=0xefe1c4,metal=0x323339
    const p=batch(),label=new T.PlaneGeometry(3.21,.56)
    const uv=label.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setY(i,1-(index+1-uv.getY(i))/8)
    const sign=new T.Mesh(label,lettering),rects:number[][]=[]
    for(let j=0;j<n;j++){
      const a=(j+.5)*step,b=pavementHeight(imperia,x+dx*a/len,z+dz*a/len)
      rects.push([a,b+1.4,.348,step-.46,2.47])
      p.box(ink,step-.12,3.23,.14,a,b+1.54,.12)
      p.box(0x293d43,step-.45,2.52,.061,a,b+1.4,.205)
      for(const s of [-1,1]){
        p.box(trim,.155,3.31,.27,a+s*(step/2-.123),b+1.6,.165)
        p.box(ink,.093,2.64,.102,a+s*.56,b+1.41,.26)
        p.box(0xb68644,.036,.47,.058,a+s*.47,b+1.21,.31)
        const center=a+s*(step/4+.16)
        for(let l=0;l<2;l++){
          p.box(0x7d5032,step/2-.86,.055,.14,center,b+.68+.6*l,.26)
          for(let k=-2;k<=2;k++){
            const cx=center+k*.19,y=b+.71+.6*l
            const h=.14+.148*Math.abs(Math.sin(k*17+index+l))
            p.box([0x95623c,0x446458,0xe3c691,0x944038][(k+j+l+index+4)%4],.156,h,.1,cx,y+h/2,.27)
            p.box(trim,.086,.057,.014,cx,y+h*.44,.33)
          }
        }
      }
      p.box(trim,step,.11,.41,a,b+.065,.19)
      p.box(0xc39657,step-.32,.036,.13,a,b+2.68,.243)
      if(j===Math.floor(n/2)){
        sign.position.set(a,b+2.92,.226)
      }else{
        for(let k=-7;k<=7;k++){
          const c=k%2?ink:trim,xx=a+k*(step-.31)/15
          p.box(c,(step-.31)/15,.044,1.42,xx,b+2.87,.88,0,.32)
          p.box(c,(step-.31)/15,.186,.035,xx,b+2.56,1.55)
        }
        for(const s of [-1,1]){
          const xx=a+s*(step*.5-.24)
          p.rail(metal,.019,new T.Vector3(xx,b+2.32,.19),new T.Vector3(xx,b+2.63,1.55))
        }
      }
    }
    const mesh=p.add(group,.45,.17)
    bounce.attach(mesh.material)
    const windows=panes(rects,glass)
    group.add(sign,windows);group.position.set(x,0,z);group.rotation.y=-Math.atan2(dz,dx)
    parent.add(group)
    return {group,mesh,label,sign,windows,x:x+dx/2,z:z+dz/2}
  })
  return {update(q:XY,low:boolean){
    for(const s of sections){
      const d=Math.hypot(s.x-q.x,s.z-q.z)
      s.group.visible=d<(low?58:86)
      s.sign.visible=d<(low?32:52)
    }
  },dispose(){
    glass.dispose()
    for(const {mesh,label,windows} of sections){windows.geometry.dispose();mesh.geometry.dispose();mesh.material.dispose();label.dispose()}
    lettering.dispose();panel.dispose()
  }}
}
