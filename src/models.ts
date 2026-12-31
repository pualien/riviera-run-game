import {opticalCoordinates,opticsFragment,cornealReflection,groom} from './portraitOptics'
import {faceRelief,residentFinish} from './streetPortrait'
import {anglerMaterial,weatheredAngler} from './angler'
import {tailor,courierSurface,courierTargets} from './courier'
import {residents,residentHair,gait,type Resident} from './residents'
import {scan,perturb} from './surfaces'
import {cast,headwear,type Name} from './cast'
import * as T from 'three'
import {GLTFLoader, type GLTF} from 'three/addons/loaders/GLTFLoader.js'
import {clone as cloneSkin} from 'three/addons/utils/SkeletonUtils.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type Prop='case'|'board'|'handcart'|'mooring'
type Ground=(x:number,z:number)=>number
type Style='courier'|'walker'|'crew'|'vendor'|'angler'|Name|Resident
type Action='idle'|'carry'|'seated'|'enter'|'exit'|'handoff'|'signal'|'lift'
const clamp=T.MathUtils.clamp
const TAU=Math.PI*2

function part(parent:T.Object3D,name:string){
  const child=parent.getObjectByName(name)
  if(!child)throw Error('Missing model socket '+name)
  return child
}

export function showLettering(visible:boolean,pixels:number){
  return visible?pixels>=8:pixels>12
}

// Sculta exports individual materials. Bake static part colors into a shared
// indexed mesh so repeated fittings and cart details cost one draw per prop.
function batch(model:T.Group,omit?:string){
  const all:T.BufferGeometry[]=[]
  model.updateMatrixWorld(true)
  model.traverse(o=>{
    if(!(o instanceof T.Mesh)||o.name===omit)return
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
    const rgb=o.material.color as T.Color
    const color=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<color.length;i+=3)rgb.toArray(color,i)
    g.setAttribute('color',new T.BufferAttribute(color,3))
    all.push(g)
  })
  const merged=mergeGeometries(all)
  if(!merged)throw Error('Invalid prop geometry')
  const mesh=new T.Mesh(merged,new T.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:.1}))
  mesh.castShadow=mesh.receiveShadow=true
  const root=new T.Group()
  root.add(mesh)
  return root
}

function lettering(){
  const c=document.createElement('canvas')
  c.width=512;c.height=158
  const g=c.getContext('2d')!
  g.fillStyle='#edd8a5';g.fillRect(0,0,c.width,c.height)
  g.fillStyle='#483927';g.font='italic 52px Georgia, serif';g.textAlign='center'
  g.fillText('Island cinema',256,62);g.fillText('· final reel ·',256,130)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const label=new T.Mesh(new T.PlaneGeometry(.21,.065),new T.MeshStandardMaterial({map,roughness:.91}))
  label.position.set(.051,-.239,0)
  label.rotation.set(-.12,Math.PI/2,0)
  return label
}

// Enamelled island registration. Built once per vehicle, with a different
// registration on each traffic actor. Canvas stays attached to the plate UVs.
function registration(index:number){
  const c=document.createElement('canvas')
  c.width=512;c.height=124
  const g=c.getContext('2d')!
  const gradient=g.createLinearGradient(0,0,0,124)
  gradient.addColorStop(0,'#a89675')
  gradient.addColorStop(.24,'#eddfb6')
  gradient.addColorStop(.86,'#e1d5b9')
  gradient.addColorStop(1,'#917f67')
  g.fillStyle=gradient;g.fillRect(0,0,512,124)
  g.fillStyle='#194958';g.fillRect(5,5,45,114)
  g.fillStyle='#eddfb6';g.font='bold 22px Arial';g.textAlign='center'
  g.fillText('IS',28,86)
  g.beginPath();g.arc(28,36,10,0,TAU);g.fill()
  g.strokeStyle='#313c3b';g.lineWidth=4
  g.beginPath();g.roundRect(4,4,504,116,8);g.stroke()
  g.font='900 100px Arial, sans-serif'
  g.fillStyle='#13242d'
  g.shadowColor='#fff4d5';g.shadowOffsetX=1;g.shadowOffsetY=3
  g.fillText(['IL 478 C','IS 139 V','IL 562 P'][index%3],270,99,385)
  g.shadowOffsetY=0
  let seed=412+index
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  g.fillStyle='#634527'
  for(let i=0;i<2700;i++){
    const x=rand()*512,y=rand()*124
    g.globalAlpha=(.28+.5*Math.abs(y-62)/62)*rand()
    g.fillRect(x,y,rand()*4,rand()*3)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const plate=new T.Mesh(new T.PlaneGeometry(.516,.125),
    new T.MeshStandardMaterial({roughness:.52,metalness:.1,map}))
  plate.receiveShadow=true
  return plate
}

// The Fresnel lens has a bright center, a dark stepped return and a row of
// small horizontal prisms. The map multiplies emission as the brake changes.
function lampLens(){
  const c=document.createElement('canvas')
  c.width=128;c.height=128
  const ctx=c.getContext('2d')!
  const pixels=ctx.createImageData(128,128)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const dx=(x-64)/64,dy=(y-64)/64
    const radius=Math.hypot(dx,dy)
    const ring=.075*Math.cos(radius*33)+.064*Math.sin(.82*y)
    const prism=.08*Math.sin(1.11*x)+.028*Math.cos(.32*y)
    const intensity=clamp(.19+.74*Math.exp(-1.9*radius*radius)+ring+prism,.03,1)
    pixels.data.set([intensity*255,intensity*255,intensity*255,255],(128*y+x)*4)
  }
  ctx.putImageData(pixels,0,0)
  return new T.CanvasTexture(c)
}

function vehicle(root:T.Group,index:number){
  const body=part(root,'Body'),seat=part(root,'Seat'),shelf=part(root,'Shelf')
  const left=part(root,'LeftDoor'),right=part(root,'RightDoor')
  part(root,'Plate').add(registration(index))
  const original=part(root,'Wheel')
  // Cloned pivots share the original tire and hub geometry.
  const wheels=[original,original.clone(),original.clone(),original.clone()]
  for(let i=0;i<4;i++){
    const wheel=wheels[i]
    wheel.name='Wheel'+i
    wheel.position.set(i%2?.809:-.809,.325,i<2?-1.35:1.35)
    if(i>0)root.add(wheel)
  }
  const lamp=part(root,'Stop') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  const brake=lamp.material=lamp.material.clone()
  brake.emissive.set('#ff1905')
  const lens=part(root,'Lens') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  const headlamp=lens.material=lens.material.clone()
  headlamp.emissive.set('#ffe6bd')
  headlamp.onBeforeCompile=s=>{
    s.vertexShader='varying float beam;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      beam=step(position.z,-2.03)*step(abs(position.x),.843);
    `)
    s.fragmentShader='varying float beam;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=beam;
    `)
  }
  headlamp.emissiveIntensity=0
  const local=new T.Vector3()
  function update(travel:number,steer:number,braking:boolean,roll=0,pitch=0,heave=0,leftOpen=0,rightOpen=0,ground?:Ground,lights=false){
    body.rotation.set(pitch,0,roll)
    body.position.y=heave
    left.rotation.y=-1.145*leftOpen
    right.rotation.y=1.145*rightOpen
    brake.emissiveIntensity=braking?3.5:lights?.39:.027
    headlamp.emissiveIntensity=lights?3.7:0
    for(const wheel of wheels){
      const p=wheel.position
      wheel.rotation.set(-travel/.325,p.z<0?-steer:0,0,'YXZ')
      if(ground){
        local.set(p.x,0,p.z).applyQuaternion(root.quaternion).add(root.position)
        p.y=.325+ground(local.x,local.z)-root.position.y
      }
    }
  }
  // Never tint the shared GLB material in place. Traffic actors reuse it.
  const panels:{material:T.MeshStandardMaterial,base:T.Color}[]=[]
  const enamel=new T.Color('#4c707b')
  let paintCode=''
  function paint(hex:string){
    if(paintCode===hex)return
    paintCode=hex
    if(!panels.length)root.traverse(o=>{
      if(o instanceof T.Mesh&&['Door','Patina'].includes(o.material.name)){
        const painted=o.material as T.MeshStandardMaterial
        const material=o.material=painted.clone()
        material.onBeforeCompile=painted.onBeforeCompile
        panels.push({material,base:material.color.clone()})
      }
    })
    const tint=hex?new T.Color(hex):null
    for(const {material,base} of panels){
      material.color.copy(base)
      if(tint)material.color.multiply(new T.Color(tint.r/enamel.r,tint.g/enamel.g,tint.b/enamel.b))
    }
  }
  return {root,seat,shelf,update,paint}
}

function deckCap(angler=false){
  // Soft tapered crown, sewn band and sun visor merged into one draw.
  const crown=new T.SphereGeometry(1,20,10,0,TAU,0,Math.PI*.56)
    .scale(.123,.14,.145).translate(0,.122,.017)
  const band=new T.CylinderGeometry(.123,.125,.032,20)
    .scale(1,1,1.16).translate(0,.125,.017)
  const brim=new T.SphereGeometry(1,18,6)
    .scale(.12,.008,.102).rotateX(-.13).translate(0,.108,-.106)
  const piping=new T.TorusGeometry(.124,.0025,5,20)
    .rotateX(Math.PI/2).scale(1,1,1.16).translate(0,.139,.017)
  const emblem=new T.CylinderGeometry(.026,.026,.008,12)
    .rotateX(Math.PI/2).translate(0,.171,-.12)
  const sections=angler?[crown,band,brim,piping]:[crown,band,brim,piping,emblem]
  if(angler){
    brim.translate(0,-.108,.106).scale(.91,1,.76).rotateX(.1).translate(0,.111,-.105)
    crown.scale(1.02,1,1.015)
  }
  const colors=angler?['#293346','#19202a','#293444','#927656']:['#1b3646','#132636','#153147','#ce9e52','#ce9e52']
  sections.forEach((g,i)=>{
    const col=new T.Color(colors[i])
    const buffer=new Float32Array(g.attributes.position.count*3)
    for(let j=0;j<buffer.length;j+=3)col.toArray(buffer,j)
    g.setAttribute('color',new T.BufferAttribute(buffer,3))
  })
  const mesh=new T.Mesh(mergeGeometries(sections),new T.MeshStandardMaterial({vertexColors:true,roughness:.88}))
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

// The shoulder strap and pouch belong to the courier. Leave skin indices
// intact because facial targets and the simplified crowd share these vertices.
function withoutHarness(index:T.BufferAttribute,range:number[]){
  const [start,end]=range
  const keep=[]
  for(let n=0;n<index.count;n+=3){
    const a=index.getX(n),b=index.getX(n+1),c=index.getX(n+2)
    if((a<start||a>=end)&&(b<start||b>=end)&&(c<start||c>=end))keep.push(a,b,c)
  }
  return new T.Uint16BufferAttribute(keep,1)
}

function dye(mesh:T.SkinnedMesh,identity:Style){
  if(identity==='courier')return
  const local=residents[identity as Resident]
  const named=identity in cast?cast[identity as Name]:local
  const style=named?.base??identity as 'walker'|'vendor'|'crew'
  const garment=new T.Color(named?.coat??{walker:'#2e6572',vendor:'#8c5440',crew:'#da9029'}[style])
  const cloth=new T.Color('#914522')
  const g=mesh.geometry=mesh.geometry.clone()
  if((local||style==='crew')&&mesh.userData.harness&&g.index){
    g.setIndex(withoutHarness(g.index,mesh.userData.harness))
  }
  const {color,position,uv}=g.attributes
  const tone={walker:[.62,.49,.42],vendor:[1.18,1.05,1],crew:[.92,.88,.84]}[style]
  const grey=new T.Color('#888378'),hair=new T.Color(local?.hair??0)
  const denim=style==='walker'?[.36,.63,1.18]:style==='crew'?[.17,.29,.62]:[1.18,1.17,1.21]
  for(let i=0;i<color.count;i++){
    const y=position.getY(i),r=color.getX(i)
    const region=uv.getY(i)
    if(region<0){
      const x=position.getX(i),z=position.getZ(i)
      // Reshape the jaw and temples with the adjacent eyes, hair and ears.
      if(y>1.54){
        const jaw=1-T.MathUtils.smoothstep(y,1.584,1.655)
        const width=style==='walker'?.95-.066*jaw:style==='vendor'?1.053+.066*jaw:1+.043*jaw
        position.setX(i,x*width*(1+((named?.jaw??1)-1)*jaw))
        if(style==='walker')position.setY(i,y+.009*T.MathUtils.smoothstep(y,1.55,1.69))
      }
      if(region===-3){
        if(local){
          const k=clamp(r*17,.31,1.42)
          color.setXYZ(i,hair.r*k,hair.g*k,hair.b*k)
        }else if(style==='walker'){
          // Crop the swept locks to a closer cut, keeping roots on the scalp.
          position.setY(i,y-.016*T.MathUtils.smoothstep(y,1.67,1.79))
          position.setZ(i,z*.966)
          color.setXYZ(i,r*.43,color.getY(i)*.56,color.getZ(i)*.72)
        }else if(style==='vendor'){
          const salt=.22+.47*T.MathUtils.smoothstep(Math.abs(x),.059,.09)
          const light=clamp(r*16,.22,1.24)
          color.setXYZ(i,T.MathUtils.lerp(r,grey.r*light,salt),
            T.MathUtils.lerp(color.getY(i),grey.g*light,salt),T.MathUtils.lerp(color.getZ(i),grey.b*light,salt))
        }
      }else if(region===-1){
        // Apply the same complexion to the face, neck, wrists and fingers.
        const smooth=(identity==='Lina'||identity==='Emi'||local?.cut==='bob'||local?.cut==='tail')&&
          y>1.54&&z<-.018&&Math.abs(x)<.079&&
          (y<1.588+.031*(x/.077)**2||Math.abs(y-1.606)<.007&&Math.abs(x)<.032)
        color.setXYZ(i,Math.min(1,(smooth?.44:r)*tone[0]),Math.min(1,(smooth?.19:color.getY(i))*tone[1]),
          Math.min(1,(smooth?.086:color.getZ(i))*tone[2]))
      }
      continue
    }
    if(local&&y>.94&&y<1.46){
      const looseness=local.cut==='bob'?.11:local.cut==='short'?-.055:.035
      const hem=1-T.MathUtils.smoothstep(y,1.02,1.36)
      const fold=.043*hem*Math.sin(74*y+13*position.getX(i)+local.jaw*9)
      position.setZ(i,position.getZ(i)*(1+looseness*hem+fold))
      position.setX(i,position.getX(i)*(1+.45*looseness*hem))
    }
    if(y>.2&&y<.932){
      color.setXYZ(i,Math.min(1,r*denim[0]),Math.min(1,color.getY(i)*denim[1]),Math.min(1,color.getZ(i)*denim[2]))
    }
    if(y<.94||y>1.536||r<.062||r<color.getY(i)*2.77)continue
    // The exported RGB attribute is normalized uint8. Keep the brightest
    // reflective threads in gamut or green wraps and flashes magenta.
    const shade=Math.min(1.28,1/Math.max(garment.r,garment.g,garment.b),r/cloth.r)
    if(style==='crew'&&(Math.abs(y-1.39)<.021||Math.abs(y-1.069)<.016)){
      color.setXYZ(i,.73*shade,.78*shade,.66*shade)
    }else if((identity==='marine'||identity==='linen')&&y>1.13&&y<1.38&&Math.floor(y*29)%2===0){
      color.setXYZ(i,.72*shade,.67*shade,.53*shade)
    }else color.setXYZ(i,garment.r*shade,garment.g*shade,garment.b*shade)
  }
}

// Work on the rest mesh once per wardrobe entry. Keep the existing scalp,
// eyelids and lip seam continuous when shaping a smile or lifting the fringe.
function portrait(g:T.BufferGeometry,style:Style,field?:Uint8Array){
  const {color,position,uv}=g.attributes
  const smile=style==='Lina'?.0045:style==='Emi'?.003:style==='Teo'?.002:.001
  const identity=Object.keys(residents).indexOf(style)
  const profile=identity<0?0:Math.sin(identity*4.3+1)
  const parting=identity>=0?.034*Math.cos(identity*2.7):style==='Emi'?-.038:.033
  const smooth=T.MathUtils.smoothstep
  for(let i=0;i<position.count;i++){
    const y=position.getY(i)
    if(y<1.54)continue
    const x=position.getX(i),z=position.getZ(i),u=uv.getY(i)
    const r=color.getX(i),green=color.getY(i),b=color.getZ(i)
    if(u===-3){
      // Swept ridge and a darker parting. Keep roots against the temples.
      const crown=smooth(y,1.67,1.78)
      const split=1-smooth(Math.abs(x-parting-.24*z),.002,.016)
      const lift=crown*(1-split)*(style==='courier'?.011:.005)
      position.setXYZ(i,x-lift*.64,y+lift,z+lift*.28)
      const lock=identity<0?1:.95+.12*Math.sin(720*(x-.24*z)+18*crown)
      const sheen=lock*(.72+.57*crown)*(1-.39*split*crown)
      color.setXYZ(i,r*sheen,green*sheen,b*sheen)
    }else if(u===-1&&z<-.054){
      const a=Math.abs(x)
      const corner=smooth(a,.004,.024)*(1-smooth(a,.024,.044))*(1-smooth(Math.abs(y-1.595),.004,.016))
      position.setY(i,y+smile*corner*(x<0?.85:1))
      const cheek=(1-smooth(Math.abs(a-.044),.006,.032))*(1-smooth(Math.abs(y-1.631),.003,.018))
      const orbit=(1-smooth(Math.abs(a-.031),.009,.029))*(1-smooth(Math.abs(y-1.656),.005,.014))
      const bridge=(1-smooth(a,.004,.021))*(1-smooth(Math.abs(y-1.63),.004,.026))
      const chin=(1-smooth(a,.008,.046))*(1-smooth(Math.abs(y-1.571),.003,.021))
      const relief=field?faceRelief(field,x,y,z)*(.53+.21*profile):0
      position.setZ(i,z+relief-profile*(.008*bridge-.004*cheek+.005*chin))
      const shade=1-.23*orbit-.18*smooth(y,1.681,1.724)
      color.setXYZ(i,r*shade*(1+.11*cheek),green*shade*(1-.09*cheek),b*shade)
    }
  }
}

// Teo's open hand closes progressively around the same 26 mm grip as
// the courier's right hand. Match the four tapered finger rings authored
// in scripts/courier.mjs, preserving each cross section as it turns.
function receivingHand(mesh:T.SkinnedMesh){
  const g=mesh.geometry,{position,skinIndex}=g.attributes
  const hand=mesh.skeleton.bones.findIndex(b=>b.name==='HandL')
  const delta=new T.BufferAttribute(new Float32Array(position.count*3),3)
  const rings=[
    [.746,.273,.804,.274,Math.PI],
    [.748,.278,.791,.274,2.7],
    [.758,.292,.782,.283,1.84],
    [.776,.301,.785,.304,.63]
  ]
  const stagger=[.009,0,.005,.017]
  for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==hand||position.getY(i)>.794)continue
    const finger=Math.round((position.getZ(i)+.033)/.02)
    const y=position.getY(i),x=position.getX(i)
    const ring=rings.find(([h])=>Math.abs(h+stagger[finger]-y)<.00001)
    if(!ring)continue
    const [,cx,ty,tx,angle]=ring
    const offset=x+cx
    delta.setXYZ(i,-tx+offset*Math.cos(angle)-x,ty+offset*Math.sin(angle)-y,0)
  }
  delta.name='Close grip'
  g.morphTargetsRelative=true
  g.morphAttributes.position=[delta]
}

// Authored eye patch is centred at 1.651 m. Compress the cornea behind
// the moving lid seam while leaving eyebrows and cheekbones stationary.
function blinkTarget(g:T.BufferGeometry,style:Style){
  const {position,uv}=g.attributes
  const delta=new T.BufferAttribute(new Float32Array(position.count*3),3)
  for(let i=0;i<position.count;i++){
    const x=Math.abs(position.getX(i)),y=position.getY(i),z=position.getZ(i)
    const region=uv.getY(i)
    const center=1.651+(x-.032)*.0785
    const dy=y-center-(style==='walker'?.009*T.MathUtils.smoothstep(y,1.55,1.69):0)
    if(region===-4)delta.setXYZ(i,0,-dy-.002,.004)
    else if(region===-1&&z<-.094&&x>.015&&x<.049&&Math.abs(dy)<.013){
      const weight=1-T.MathUtils.smoothstep(Math.abs(dy),.005,.013)
      delta.setXYZ(i,0,-(dy+.002)*weight,-.001*weight)
    }
  }
  delta.name='Blink'
  g.morphTargetsRelative=true
  g.morphAttributes.position=[...(g.morphAttributes.position??[]),delta]
}

export function person(original:GLTF,wardrobe:Map<Style,T.BufferGeometry>,style:Style='courier',select?:ReturnType<typeof crowdDetail>,field?:Uint8Array){
  const root=cloneSkin(original.scene) as T.Group
  const mesh=part(root,'Jacket') as T.SkinnedMesh
  if(!mesh.isSkinnedMesh||mesh.skeleton.bones.length!==18)throw Error('Invalid courier skin')
  const existing=wardrobe.get(style)
  if(existing)mesh.geometry=existing
  else{
    const originalPoints=mesh.geometry.attributes.position
    dye(mesh,style==='angler'?'crew':style)
    if(style==='courier')mesh.geometry=mesh.geometry.clone()
    const seed=Array.from(style).reduce((a,c)=>a+c.charCodeAt(0),0)%17/17
    opticalCoordinates(mesh.geometry,seed,originalPoints)
    portrait(mesh.geometry,style,field)
    if(residents[style as Resident]||field){
      const {normal,position}=mesh.geometry.attributes
      const sculpted=normal.clone()
      mesh.geometry.computeVertexNormals()
      for(let i=0;i<position.count;i++){
        const w=position.getY(i)<1.54||position.getZ(i)>-.054?0:.45
        normal.setXYZ(i,T.MathUtils.lerp(sculpted.getX(i),normal.getX(i),w),
          T.MathUtils.lerp(sculpted.getY(i),normal.getY(i),w),T.MathUtils.lerp(sculpted.getZ(i),normal.getZ(i),w))
      }
    }
    if(style==='angler')weatheredAngler(mesh)
    if(style==='courier')tailor(mesh.geometry)
    if(style==='Teo'||style==='courier')receivingHand(mesh)
    blinkTarget(mesh.geometry,residents[style as Resident]?.base??style)
    if(style==='courier')courierTargets(mesh)
    wardrobe.set(style,mesh.geometry)
  }
  mesh.updateMorphTargets()
  if(field&&style!=='angler'&&style!=='crew'&&style!=='sand'&&style!=='slate')groom(mesh,part(root,'Head'),residents[style as Resident]?.cut)
  const eyelids=mesh.morphTargetDictionary!.Blink
  const phase=Array.from(style).reduce((a,c)=>a+c.charCodeAt(0),0)*.071
  const local=residents[style as Resident]
  if(local){
    root.scale.set(local.width,local.height,local.width)
    residentHair(part(root,'Head'),style as Resident)
  }
  if(style==='crew'||style==='angler'){
    const cap=deckCap(style==='angler')
    if(style==='angler'){
      cap.scale.set(.84,.72,.92)
      cap.position.y=.038
      cap.rotation.x=.014
      cap.name='Oilskin cap'
      const uv=cap.geometry.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setXY(i,.52+.46*uv.getX(i),.52+.46*uv.getY(i))
    }
    part(root,'Head').add(cap)
  }
  if(style in cast){
    root.name=style
    headwear(part(root,'Head'),style as Name)
  }
  const hips=part(root,'Hips'),hand=part(root,'Grip'),right=part(root,'ArmR')
  if(Math.abs(hips.position.y-1.007)>.001||hand.position.z>=0)throw Error('Invalid courier scale or orientation')
  const feet=['R','L'].map(side=>({boot:part(root,'Boot'+side),shin:part(root,'Shin'+side),thigh:part(root,'Thigh'+side)}))
  const mixer=new T.AnimationMixer(root)
  const tracks:Record<string,T.AnimationAction>={}
  for(const clip of original.animations){
    const a=tracks[clip.name]=mixer.clipAction(clip)
    a.play()
    a.paused=true
  }
  const missing=['idle','walk','run','enter','exit','seated','carry','handoff'].filter(id=>!tracks[id])
  if(missing.length)console.warn('Using procedural courier fallback for',missing)
  let cycle=local?phase%1:0,seconds=0,blend=0,moving=false
  const axis=new T.Vector3(1,0,0),ankle=new T.Vector3()
  const q=new T.Quaternion(),offset=new T.Vector3(),heel=new T.Vector3(),toe=new T.Vector3()
  const spine=part(root,'Spine'),neck=part(root,'Neck'),head=part(root,'Head')
  const strokes=['R','L'].map(n=>({arm:part(root,'Arm'+n),elbow:part(root,'Forearm'+n),wrist:part(root,'Hand'+n)}))
  const strokeRotation=new T.Euler()
  const swimmingJoints=[hips,spine,neck,head,...strokes.flatMap(s=>[s.arm,s.elbow,s.wrist]),...feet.flatMap(f=>[f.thigh,f.shin,f.boot])]
  const baseRotations=swimmingJoints.map(b=>b.quaternion.clone())
  const baseHip=hips.position.clone()
  let swimming=false
  function swimPose(weight:number,speed:number){
    // At full depth the root is 1.24 m below the surface. Keep the head
    // clear as both arms scull outwards and the frog kick trails the pull.
    const phase=seconds*TAU*.67
    const pull=(1-Math.cos(phase))*.5
    const kick=((1-Math.cos(phase-1.05))*.5)**2
    const reach=clamp(speed/.86,0,1)
    const lean=.41+reach*.67
    const turn=(joint:T.Object3D,x:number,y=0,z=0)=>{
      joint.quaternion.slerp(q.setFromEuler(strokeRotation.set(x,y,z)),weight)
    }
    hips.position.y=T.MathUtils.lerp(hips.position.y,.827+reach*.147+.033*pull,weight)
    turn(hips,0)
    turn(spine,-lean+.095*pull)
    turn(neck,lean*.66)
    turn(head,lean*.28-.085*pull)
    for(let i=0;i<2;i++){
      const {arm,elbow,wrist}=strokes[i],{thigh,shin,boot}=feet[i]
      const side=i?-1:1
      turn(arm,lean+1.47-.95*pull,0,side*(.35*(1-reach)+.07+.97*Math.sin(pull*Math.PI)))
      turn(elbow,1.12*pull,0,-side*(.5+.55*pull))
      turn(wrist,.14,-side*.25)
      turn(thigh,-lean-.11+.74*kick,0,side*(.09+.38*kick))
      turn(shin,-.17-1.27*kick)
      turn(boot,-.68,side*.26)
    }
  }
  function update(dt:number,speed:number,action:Action='idle',progress=0,ground?:Ground,swim=0){
    if(mesh.morphTargetInfluences)mesh.morphTargetInfluences[0]=0
    speed=Math.abs(speed)
    seconds+=dt
    const blink=(seconds+phase+.14*Math.sin(seconds*.79+phase))%(3.35+.53*Math.cos(phase))
    mesh.morphTargetInfluences![eyelids]=T.MathUtils.smoothstep(blink,0,.065)*(1-T.MathUtils.smoothstep(blink,.09,.205))
    moving=speed>(moving?.08:.18)
    const free=action==='carry'||action==='idle'||action==='lift'||action==='signal'
    const run=clamp((speed-2.2)/1.4,0,1)
    blend=free?clamp(blend+(moving?1:-1)*dt/.16,0,1):0
    const stride=(1.41+1.08*run)*(local?.width??1)
    if(moving&&free)cycle=(cycle+dt*speed/stride)%1
    for(const id in tracks){
      const a=tracks[id]
      a.weight=id==='idle'?(free?1-blend:0):id==='walk'?blend*(1-run):id==='run'?blend*run:id===action?1:0
      a.time=id==='idle'?seconds%a.getClip().duration:
        (id==='walk'||id==='run'||id==='carry'?cycle:clamp(progress,0,.999))*a.getClip().duration
    }
    // Clear the previous frame's post-animation ground correction.
    for(const {boot} of feet)boot.position.set(0,-.455,0)
    // The animation mixer skips unchanged tracks. Undo the previous
    // stroke even if the courier climbs directly into an idle pose.
    if(swimming){
      swimmingJoints.forEach((b,i)=>b.quaternion.copy(baseRotations[i]))
      hips.position.copy(baseHip)
    }
    mixer.update(0)
    swimming=swim>0&&free
    if(swimming){
      swimmingJoints.forEach((b,i)=>baseRotations[i].copy(b.quaternion))
      baseHip.copy(hips.position)
    }
    if(action==='carry'){
      // Keep the loaded hand stable through a run without damping the free arm.
      right.rotation.set(-.208+.038*Math.cos(TAU*cycle),.037,.047)
      part(root,'ForearmR').rotation.x=.335
    }
    if(action==='signal')right.rotation.set(2.35,.17,.42+.23*Math.sin(seconds*4))
    if(action==='lift'){
      right.rotation.x=.8+.42*Math.sin(seconds*2)
      part(root,'ArmL').rotation.x=right.rotation.x
    }
    for(let i=0;i<feet.length;i++){
      const {boot,shin,thigh}=feet[i]
      const phase=(cycle+i*.5)%1
      const stance=.52-run*.20
      if(local&&blend>0&&run<1&&action==='idle')
        gait(cycle,i,blend*(1-run),thigh,shin,strokes[i].arm,strokes[i].elbow)
      if(missing.length&&free){
        const swing=.45*blend*Math.cos(TAU*phase)
        thigh.rotation.x=swing
        shin.rotation.x=-.48*blend*Math.max(0,-Math.sin(TAU*phase))
        boot.rotation.x=-thigh.rotation.x-shin.rotation.x
      }
      if(!free||swim>=1)continue
      // Sample near each ankle and follow the local slope. Preserve authored lift
      // during swing and compensate at most 12 cm below the trouser cuff.
      boot.getWorldPosition(ankle)
      const yaw=root.rotation.y
      const dx=-Math.sin(yaw),dz=-Math.cos(yaw)
      const soleDrop=.097*root.scale.y
      const y=ground?ground(ankle.x,ankle.z):root.position.y
      const pitch=ground?Math.atan((ground(ankle.x+dx*.17,ankle.z+dz*.17)-ground(ankle.x-dx*.07,ankle.z-dz*.07))/.24):0
      const lifted=moving&&phase>stance
      const lift=lifted?Math.max(0,ankle.y-root.position.y-soleDrop):0
      // During swing the toe rotates down before the ankle clears the ground.
      // Test both ends of the sole, including on an uphill step.
      let correction=y+soleDrop+lift-ankle.y
      if(lifted){
        boot.localToWorld(heel.set(0,-.097,.081))
        boot.localToWorld(toe.set(0,-.097,-.202))
        const h=ground?ground(heel.x,heel.z):root.position.y
        const t=ground?ground(toe.x,toe.z):root.position.y
        correction=Math.max(correction,h-heel.y,t-toe.y)
      }
      const delta=clamp(correction,-.12,.12)
      shin.getWorldQuaternion(q)
      offset.set(0,delta/root.scale.y,0).applyQuaternion(q.invert())
      boot.position.add(offset)
      if(!lifted)boot.quaternion.copy(q).multiply(root.quaternion).multiply(q.setFromAxisAngle(axis,pitch))
    }
    if(swim>0&&free)swimPose(clamp(swim,0,1),speed)
    if(style in cast&&action==='idle'){
      const shift=style==='Lina'?1.5:style==='Teo'?1:.86
      head.rotation.y=.23*Math.sin(seconds*.89*shift)+.067*Math.sin(seconds*2.7)
      head.rotation.x=(style==='Lina'?-.16:-.055)+.055*Math.cos(seconds*2.24*shift)
    }
    // Bring both hands around the wheel in the seated pose. Release the
    // left grip before handing control back to the walking overlay.
    if(style==='courier'){
      const seated=action==='seated'?1:action==='enter'?progress:action==='exit'?1-progress:0
      mesh.morphTargetInfluences![mesh.morphTargetDictionary!['Close grip']]=.86*T.MathUtils.smoothstep(seated,.55,.95)
    }
    // Cancel wrist rotation on the suspended case so gravity still reads.
    if(action==='carry'){
      hand.parent!.getWorldQuaternion(q)
      hand.quaternion.copy(q.invert()).multiply(root.quaternion)
      hand.rotateX(.081*Math.sin(cycle*TAU)*blend)
    }
  }
  const originalColors=mesh.geometry.attributes.color
  let jacketCode=''
  function jacket(hex:string){
    if(jacketCode===hex)return
    jacketCode=hex
    if(mesh.geometry.attributes.color===originalColors)mesh.geometry=mesh.geometry.clone()
    const {color,position,uv}=mesh.geometry.attributes
    const tint=new T.Color(hex||'#914522'),base=new T.Color('#914522')
    for(let i=0;i<color.count;i++){
      const y=position.getY(i),r=originalColors.getX(i),g=originalColors.getY(i)
      if(uv.getY(i)<0||y<.94||y>1.536||r<.062||r<g*(style==='crew'?1.67:2.77))continue
      const light=r/(style==='crew'?.701:base.r)
      if(hex)color.setXYZ(i,Math.min(1,tint.r*light),Math.min(1,tint.g*light),Math.min(1,tint.b*light))
      else color.setXYZ(i,r,g,originalColors.getZ(i))
    }
    color.needsUpdate=true
  }
  return {root,hand,update,jacket,phase:()=>cycle,detail:select?.(mesh)??(()=>{})}
}

// Share vertex buffers across distances and one reduced index across wardrobes.
// Each actor switches independently, with a dead band for stop-and-go traffic.
export function crowdDetail(indices:Uint16Array){
  const index=new T.BufferAttribute(indices,1)
  const variants=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
  return (mesh:T.SkinnedMesh)=>{
    let near:T.BufferGeometry|undefined
    return (distance:number)=>{
      if(near){
        if(distance<18){mesh.geometry=near;near=undefined}
        return
      }
      if(distance<=22)return
      near=mesh.geometry
      let far=variants.get(near)
      if(!far){
        far=new T.BufferGeometry().setIndex(index)
        for(const [name,attr] of Object.entries(near.attributes))far.setAttribute(name,attr)
        far.morphAttributes=near.morphAttributes
        far.morphTargetsRelative=near.morphTargetsRelative
        variants.set(near,far)
      }
      mesh.geometry=far
    }
  }
}

export async function loadPeople(){
  const textures=new T.TextureLoader()
  const [courier,fabric,linenNR,far,face,profile,wear,anglerAtlas,relief,denim,dermis]=await Promise.all([
    new GLTFLoader().loadAsync('./models/courier.glb'),
    textures.loadAsync('./models/linen.webp'),textures.loadAsync('./models/linen-nr.webp'),
    new T.FileLoader().setResponseType('arraybuffer').loadAsync('./models/courier-far.bin'),
    textures.loadAsync('./models/courier-face.webp').catch(()=>null),
    textures.loadAsync('./models/courier-profile.webp').catch(()=>null),
    textures.loadAsync('./models/courier-wear.webp').catch(()=>null),
    textures.loadAsync('./models/angler.webp').catch(()=>null),
    new T.FileLoader().setResponseType('arraybuffer').loadAsync('./models/relief.bin'),
    textures.loadAsync('./materials/denim.webp'),textures.loadAsync('./models/dermis.webp')
  ])
  const jacket=part(courier.scene,'Jacket') as T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>
  fabric.colorSpace=T.SRGBColorSpace
  fabric.anisotropy=4
  // Poly Haven Rough Linen. Color is sRGB. RG stores signed OpenGL
  // normals, B stores linear roughness. Keep this single skinned draw
  // while giving skin, leather, hair and corneas their own response.
  for(const tex of [fabric,linenNR])tex.wrapS=tex.wrapT=T.RepeatWrapping
  linenNR.anisotropy=4
  jacket.material.map=fabric
  jacket.material.normalMap=linenNR
  const field=new Uint8Array(relief as ArrayBuffer)
  denim.wrapS=denim.wrapT=T.RepeatWrapping
  denim.anisotropy=4
  const quayLight={value:0}
  jacket.material.onBeforeCompile=shader=>{
    // Evaluate the harbour lights after skinning. The shared wardrobe
    // needs no extra scene lights or per-person material copies.
    shader.uniforms.quayLight=quayLight
    shader.uniforms.denimLF={value:denim}
    shader.uniforms.dermisLF={value:dermis}
    shader.vertexShader='attribute vec3 optics; varying vec3 opticalLF; uniform float quayLight; varying float spillLF; varying vec3 bindPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      bindPoint=position;opticalLF=optics;
      spillLF=0.;
      if(quayLight>.0){
        vec3 pLF=(modelMatrix*vec4(transformed,1.)).xyz;
        if(pLF.x>2464.&&pLF.x<2772.&&pLF.z>1358.&&pLF.z<1405.){
          float pole=2495.+20.*clamp(floor((pLF.x-2485.)/20.),0.,11.);
          vec3 toLamp=vec3(pole,6.04,1398.-(pole-2495.)*.064)-pLF;
          vec3 nLF=normalize(vec3(vec4(transformedNormal,0.)*viewMatrix));
          float facing=max(0.,dot(nLF,normalize(toLamp)));
          float lamp=(.21+facing)*exp(-.051*dot(toLamp,toLamp));
          float shopZ=1368.+max(0.,2610.-pLF.x)*.083-max(0.,pLF.x-2620.)*.048;
          float frontage=exp(-.051*pow(abs(pLF.z-shopZ),2.));
          spillLF=quayLight*(lamp*1.72+frontage*(.19+.57*max(0.,-nLF.z)));
        }
      }`)
    shader.fragmentShader='uniform float quayLight; varying vec3 opticalLF; uniform sampler2D dermisLF,denimLF; varying vec3 bindPoint; varying float spillLF;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(1.,.51,.19)*spillLF;
      #include <opaque_fragment>`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',opticsFragment)
      .replace('#include <lights_fragment_end>',cornealReflection)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float regionLF = -vMapUv.y;
      float clothLF = step(regionLF, 0.);
      // Neutralize the scan's blue dye in linear space for the wardrobe.
      vec3 linenLF = texture2D(map, vMapUv).rgb / vec3(.285,.411,.614);
      diffuseColor.rgb *= mix(vec3(1.), linenLF, clothLF);
      vec3 weaveLF = texture2D(normalMap, vNormalMapUv).rgb;
      if(clothLF>.5&&bindPoint.y<.965){
        vec4 jeans=texture2D(denimLF,vMapUv*1.41);
        float knee=1.-smoothstep(.0,.13,abs(bindPoint.y-.512));
        diffuseColor.rgb*=clamp(.24+2.2*jeans.a,.53,1.52)*(1.+.17*knee);
        float crease=sin(bindPoint.y*177.+bindPoint.z*41.+9.*sin(bindPoint.x*17.));
        diffuseColor.rgb*=1.+.093*knee*crease;
        weaveLF=jeans.rgb;
      }
    `).replace('#include <roughnessmap_fragment>',`
      float bodyLF = regionLF > 3.5 ? .24 : (regionLF > 2.5 ? .63 : (regionLF > 1.5 ? .49 : .52));
      float roughnessFactor = mix(bodyLF, weaveLF.b, clothLF);
      float skinLF=1.-step(.25,abs(regionLF-1.));
      float hLF=bindPoint.y;
      float axLF=abs(bindPoint.x);
      float faceLF=skinLF*smoothstep(.058,.096,-bindPoint.z)*(1.-smoothstep(.049,.067,axLF))
        *smoothstep(1.555,1.574,hLF)*(1.-smoothstep(1.68,1.705,hLF));
      faceLF*=smoothstep(.87,1.54,length(vec2((axLF-.032)/.019,(hLF-1.651)/.009)));
      vec2 uvLF=vec2(.5+bindPoint.x*6.72,hLF<1.627?.4475+(hLF-1.627)*5.35:.4475+(hLF-1.627)*6.075);
      vec4 scanLF=texture2D(dermisLF,uvLF);
      float grazingLF=1.-max(0.,dot(normalize(vViewPosition),normalize(vNormal)));
      diffuseColor.rgb*=1.+skinLF*vec3(.21,.045,.02)*grazingLF*grazingLF;
    `).replace('#include <normal_fragment_maps>',`
      vec2 xyLF = (weaveLF.rg * 2. - 1.) * clothLF;
      normal = normalize(tbn * vec3(xyLF, sqrt(max(0.,1. - dot(xyLF,xyLF)))));
      // Screen-space height gradient in metres, independent of clothing UVs.
      vec3 rxLF=cross(-dFdy(vViewPosition),normal),ryLF=cross(normal,-dFdx(vViewPosition));
      float skinDetLF=dot(-dFdx(vViewPosition),rxLF);
      vec3 gradLF=rxLF*dFdx(scanLF.a)+ryLF*dFdy(scanLF.a);
      normal=normalize(normal-faceLF*.00042*sign(skinDetLF)*gradLF/max(abs(skinDetLF),1.e-10));
    `)
  }
  courier.scene.traverse(o=>{
    if(o instanceof T.Mesh){o.castShadow=!o.material.transparent;o.receiveShadow=true}
  })
  const wardrobe=new Map<Style,T.BufferGeometry>()
  const detail=crowdDetail(new Uint16Array(far as ArrayBuffer))
  if(face)face.colorSpace=T.SRGBColorSpace
  if(profile)profile.colorSpace=T.SRGBColorSpace
  dermis.colorSpace=T.SRGBColorSpace
  const finishes=[false,true].map(walker=>({
    crowd:residentFinish(jacket.material,.88,walker),smooth:residentFinish(jacket.material,.06,walker)
  }))
  const fisher=anglerAtlas?anglerMaterial(jacket.material,anglerAtlas):null
  const player=courierSurface(jacket.material,face,profile,wear)
  return {fabric,coatWet:player.damp,quayLight,person:(style?:Style)=>{
    const actor=person(courier,wardrobe,style,detail,field)
    if(style==='angler'&&fisher){
      const cap=part(actor.root,'Oilskin cap') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
      cap.material.map=anglerAtlas
      cap.material.color.setScalar(14)
      const coat=part(actor.root,'Jacket') as T.SkinnedMesh
      coat.material=fisher
    }
    const cut=style&&residents[style as Resident]?.cut
    const {crowd,smooth}=finishes[style==='walker'||(style&&residents[style as Resident]?.base==='walker')?1:0]
    const resident=cut==='bob'||cut==='tail'?smooth:crowd
    if(style!=='angler')(part(actor.root,'Jacket') as T.SkinnedMesh).material=(!style||style==='courier')?player.mat:resident
    return actor
  }}
}

export async function loadModels(){
  const loader=new GLTFLoader()
  const props:Prop[]=['case','board','mooring','handcart']
  const load=(id:string)=>loader.loadAsync('./models/'+id+'.glb')
  const textures=new T.TextureLoader()
  const [van,people,sign,models,steel]=await Promise.all([
    load('van'),loadPeople(),load('quay'),Promise.all(props.map(load)),scan(textures,'steel')
  ])
  // Paint is a dielectric over steel. Compensate for the blue pigment of
  // the source plate in linear light so the garage finish remains tintable.
  const enamel=new T.Color('#4c707b'),blue=new T.Color('#3f737e')
  const panel=new T.Color(enamel.r/blue.r,enamel.g/blue.g,enamel.b/blue.b)
  function coat(material:T.MeshStandardMaterial){
    material.color.copy(panel)
    material.map=steel.map
    material.normalMap=steel.normalMap
    material.metalness=.055
    material.onBeforeCompile=s=>{
      s.vertexShader='varying float panelHeight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        panelHeight=position.y;
      `)
      s.fragmentShader='varying float panelHeight;\n'+s.fragmentShader
        .replace('#include <map_fragment>',`
          vec3 enamelLF=texture2D(map,vMapUv).rgb/vec3(.0222,.0482,.0742);
          float sprayLF=1.-smoothstep(.36,.88,panelHeight);
          diffuseColor.rgb*=mix(vec3(1.),enamelLF,.72);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.138,.098,.061),sprayLF*.17);
        `)
        .replace('#include <roughnessmap_fragment>',`
          vec3 surfaceNR=texture2D(normalMap,vNormalMapUv).rgb;
          float roughnessFactor=mix(surfaceNR.b,.65,sprayLF*.73);
        `)
        .replace('#include <normal_fragment_maps>',perturb)
    }
  }
  const tail=part(van.scene,'Stop') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  tail.material.emissiveMap=lampLens()
  van.scene.traverse(o=>{
    if(o instanceof T.Mesh&&['Door','Patina'].includes(o.material.name))coat(o.material)
  })
  for(const {scene} of [van,sign])scene.traverse(o=>{
    if(o instanceof T.Mesh){o.castShadow=!o.material.transparent;o.receiveShadow=true}
  })
  // Both source GLBs have identical common parts. Toggle only the raised label.
  const mast=batch(sign.scene,'label'),label=part(sign.scene,'label')
  const cache=Object.fromEntries(props.map((id,i)=>[id,batch(models[i].scene)]))
  cache.case.add(lettering())
  let fleet=0
  return {
    van:()=>vehicle(van.scene.clone(),fleet++),
    person:people.person,
    prop:(id:Prop)=>cache[id].clone(),
    sign(){
      const root=mast.clone(),letters=label.clone()
      root.add(letters)
      return {root,update(px:number){letters.visible=showLettering(letters.visible,px)}}
    }
  }
}
