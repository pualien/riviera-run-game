import * as T from 'three'
import {grid} from './bake-grid'

// Static, linear one-bounce diffuse (RGB) and sky visibility (A). The same
// field shades the pavement, the room shells and moving skinned characters.
export async function indirect(){
  const [x,y,z]=grid.size,n=x*y*z
  const response=await fetch('./materials/fork.bin')
  if(!response.ok||!response.body)throw Error('Missing intersection lighting')
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
  const planes=new Uint8Array(await new Response(stream).arrayBuffer())
  if(planes.length!==4*n)throw Error('Invalid intersection lighting')
  const pixels=new Uint8Array(4*n)
  for(let c=0;c<4;c++)for(let i=0;i<n;i++)pixels[i*4+c]=planes[i+c*n]
  const field=new T.Data3DTexture(pixels,x,y,z)
  field.magFilter=field.minFilter=T.LinearFilter
  field.needsUpdate=true
  const bounds=new T.Vector3(...grid.size).multiplyScalar(grid.spacing)
  const origin=new T.Vector3(...grid.origin)
  const applied=new Set<T.Material>()
  function attach(material:T.MeshStandardMaterial){
    if(applied.has(material))return
    applied.add(material)
    const previous=material.onBeforeCompile,key=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>key+'-fork-volume'
    material.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      Object.assign(shader.uniforms,{forkLight:{value:field},forkSize:{value:bounds},forkMin:{value:origin}})
      shader.fragmentShader='uniform highp sampler3D forkLight; uniform vec3 forkSize, forkMin;\n'+shader.fragmentShader
        .replace('#include <lights_fragment_maps>',`
          #include <lights_fragment_maps>
          // Derive world position after skinning and instancing. Offset outward
          // to avoid looking up a probe inside the wall or under the pavement.
          vec3 posLF=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz;
          vec3 faceLF=transformNormalByInverseViewMatrix(nonPerturbedNormal,viewMatrix);
          vec3 uvwLF=(posLF+.32*faceLF-forkMin)/forkSize;
          vec3 fadeLF=min(uvwLF,1.-uvwLF)*forkSize;
          float weightLF=smoothstep(0.,4.,min(min(fadeLF.x,fadeLF.z),forkSize.y*(1.-uvwLF.y)));
          if(weightLF>0.){
            vec4 fieldLF=texture(forkLight,uvwLF);
            float skyLF=mix(1.,.29+.71*fieldLF.a,weightLF);
            // Do not count the ground hemisphere twice on upward-facing paving.
            vec3 bounceLF=fieldLF.rgb*.25*(1.-.73*max(0.,faceLF.y));
            vec3 incidentLF=irradiance+iblIrradiance;
            irradiance=irradiance*skyLF+incidentLF*bounceLF*weightLF;
            iblIrradiance*=skyLF;
          }
        `)
    }
  }
  return {attach,dispose:()=>field.dispose()}
}
