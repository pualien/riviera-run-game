import * as T from 'three'

// One street-height layer, integrated over 32 azimuths for eastern and western sunlight. Sample outside
// the footprint and fade on upper storeys relative to the local observer.
export function districtBounce(late:{value:number}){
  const atlas={value:null as T.DataTexture|null},strength={value:0},grade={value:0}
  const east={value:0}
  const sample=`
    uniform sampler2D districtAtlas;
    uniform float districtEast;
    vec4 streetLightAt(vec2 site){
      vec2 uv=clamp(site/10752.+.5,.00025,.99975)*vec2(1.,.5);
      return mix(texture2D(districtAtlas,uv),texture2D(districtAtlas,uv+vec2(0.,.5)),districtEast);
    }`
  let requested=false,disposed=false
  async function load(){
    requested=true
    const response=await fetch('./materials/imperia-bounce.bin')
    if(!response.ok||!response.body)throw Error('Missing street irradiance')
    const data=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    if(data.length!==2048*4096*4)throw Error('Invalid street irradiance')
    if(disposed)return
    const map=new T.DataTexture(data,2048,4096)
    map.minFilter=map.magFilter=T.LinearFilter
    map.needsUpdate=true
    atlas.value=map
  }
  function attach(material:T.MeshStandardMaterial,ground=false){
    const previous=material.onBeforeCompile,key=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>key+'-district-bounce-'+ground
    material.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      Object.assign(shader.uniforms,{districtEast:east,districtAtlas:atlas,districtGain:strength,districtGrade:grade,districtLate:late})
      // Terrain already uses all 16 fragment samplers on some GPUs.
      if(ground)shader.vertexShader=sample+' varying vec4 streetProbe;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        streetProbe=streetLightAt((modelMatrix*vec4(transformed,1.)).xz);
        #include <project_vertex>`)
      const source=ground?'varying vec4 streetProbe;':sample
      shader.fragmentShader=source+'uniform float districtGain,districtGrade,districtLate;\n'+shader.fragmentShader
        .replace('#include <lights_fragment_maps>',`
          #include <lights_fragment_maps>
          if(districtGain>0.){
            vec3 streetPos=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz;
            vec3 streetN=transformNormalByInverseViewMatrix(nonPerturbedNormal,viewMatrix);
            vec4 field=${ground?'streetProbe':'streetLightAt(streetPos.xz+streetN.xz*2.35)'};
            float influence=districtGain*(1.-smoothstep(3.,16.,abs(streetPos.y-districtGrade)));
            float visible=1.-field.a*.68*influence;
            vec3 bounced=(irradiance+iblIrradiance)*field.rgb*influence*mix(.94,.28,districtLate);
            irradiance=irradiance*visible+bounced;
            iblIrradiance*=visible;
          }`)
    }
  }
  return {attach,update(ultra:boolean,y:number,sunEast:number){
    east.value=sunEast
    if(ultra&&!requested)void load().catch(e=>console.warn(e))
    strength.value=ultra&&atlas.value?1:0
    grade.value=y
  },dispose(){disposed=true;atlas.value?.dispose()}}
}
