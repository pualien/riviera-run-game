import * as T from 'three'

const width=48,height=12,components=width*height*3
type Probe={x:number,z:number,colors:Uint8Array}
export async function streetLight(){
  const response=await fetch('./materials/imperia-light.bin')
  if(!response.ok||!response.body)throw Error('Missing street lighting')
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return lightField(bytes)
}

export function lightField(bytes:ArrayBuffer){
  if(!bytes.byteLength||bytes.byteLength%(components+8))throw Error('Invalid street lighting')
  const view=new DataView(bytes),cells=new Map<number,Probe[]>()
  const key=(x:number,z:number)=>Math.floor(x/96)*1000+Math.floor(z/96)
  for(let offset=0;offset<bytes.byteLength;offset+=components+8){
    const x=view.getFloat32(offset,true),z=view.getFloat32(offset+4,true)
    const k=key(x,z)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k)!.push({x,z,colors:new Uint8Array(bytes,offset+8,components)})
  }
  const pixels=new Uint8Array(width*height*4),mix=new Float32Array(components)
  const texture=new T.DataTexture(pixels,width,height)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.wrapS=T.RepeatWrapping
  texture.needsUpdate=true
  let previousX=Infinity,previousZ=Infinity,active=false
  function move(x:number,z:number){
    if((x-previousX)**2+(z-previousZ)**2<1)return
    previousX=x;previousZ=z
    mix.fill(0)
    let weight=0
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const probes=cells.get(key(x+96*i,z+96*j))
      if(!probes)continue
      for(const p of probes){
        const d2=(p.x-x)**2+(p.z-z)**2
        if(d2>=72**2)continue
        const w=(1-d2/72**2)**3/(1+d2/420)
        weight+=w
        for(let n=0;n<components;n++)mix[n]+=p.colors[n]**2*w
      }
    }
    if(!weight&&!active)return
    active=weight>0
    const alpha=Math.round(255*Math.min(1,weight*3))
    for(let n=0,k=0;n<components;n+=3,k+=4){
      for(let c=0;c<3;c++)pixels[k+c]=weight?Math.sqrt(mix[n+c]/weight):0
      pixels[k+3]=alpha
    }
    texture.needsUpdate=true
  }
  return {texture,move}
}

export const streetReflection=`
  uniform sampler2D streetLightField;
  vec3 localReflection(vec3 ray){
    vec2 polar=vec2(atan(ray.x,-ray.z)*.15915494,.5-asin(clamp(ray.y,-1.,1.))*.63661977);
    vec4 probe=texture2D(streetLightField,polar);
    return probe.rgb*probe.rgb*probe.a*(1.-smoothstep(.48,.72,abs(ray.y)));
  }
`
