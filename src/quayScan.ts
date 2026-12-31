import * as T from 'three'
import type {Lighting} from './rivieraLight'

export function scanGeometry(data:ArrayBuffer){
  const count=new DataView(data).getUint32(0,true)
  const src=new DataView(data,4)
  const pos=new Float32Array(count*3),uv=new Uint16Array(count*2)
  for(let i=0;i<count;i++){
    for(let k=0;k<3;k++)pos[3*i+k]=src.getInt16(i*10+k*2,true)*.00096
    uv[2*i]=src.getUint16(i*10+6,true)
    uv[2*i+1]=src.getUint16(i*10+8,true)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('uv',new T.BufferAttribute(uv,2,true))
  g.setIndex(new T.BufferAttribute(new Uint16Array(data,4+10*count),1))
  g.computeVertexNormals()
  g.computeBoundingBox()
  return g
}

let scan:{g:T.BufferGeometry,map:T.Texture,arm:T.Texture}|undefined
export async function prepareQuayScan(){
  if(scan)return
  const loader=new T.TextureLoader()
  const [data,map,arm]=await Promise.all([
    new T.FileLoader().setResponseType('arraybuffer').loadAsync('./models/quay-car.bin'),
    loader.loadAsync('./models/quay-car.webp'),loader.loadAsync('./models/quay-arm.webp')
  ])
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=arm.anisotropy=4
  scan={g:scanGeometry(data as ArrayBuffer),map,arm}
}

// The car was scanned with its wheels and interior in place. Keep it
// stationary and let the measured finish take the quay's environment map.
export function parkedScan(lights:Lighting,warm:boolean){
  if(!scan)throw Error('Missing quay scan')
  const {g,map,arm}=scan
  const mat=new T.MeshPhysicalMaterial({map,aoMap:arm,roughnessMap:arm,metalnessMap:arm,
    metalness:1,roughness:1,clearcoat:.65,clearcoatRoughness:.16,side:T.DoubleSide})
  mat.onBeforeCompile=s=>{
    s.uniforms.spray=lights.wet
    s.uniforms.paintTone={value:new T.Color(warm?0xffffff:0x274168)}
    s.fragmentShader='uniform float spray; uniform vec3 paintTone;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float panel=smoothstep(.05,.26,diffuseColor.r-max(diffuseColor.g,diffuseColor.b));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rrr*paintTone,panel*(1.-paintTone.r));`)
      .replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        material.clearcoat*=max(panel,1.-smoothstep(.17,.48,roughnessFactor));
        material.clearcoatRoughness=mix(.18,.065,spray);`)
  }
  const root=new T.Group(),car=new T.Mesh(g,mat)
  car.name='Coachwork'
  car.castShadow=car.receiveShadow=true
  root.add(car)
  return root
}
