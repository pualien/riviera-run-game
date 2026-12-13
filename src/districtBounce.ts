import * as T from 'three'

// One street-height layer, integrated over 16 azimuths. Sample outside
// the footprint and fade on upper storeys relative to the local observer.
export function districtBounce(late:{value:number}){
  const atlas={value:null as T.DataTexture|null},strength={value:0},grade={value:0}
  let requested=false,disposed=false
  async function load(){
    requested=true
    const response=await fetch('./materials/imperia-bounce.bin')
    if(!response.ok||!response.body)throw Error('Missing street irradiance')
    const data=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    if(data.length!==2048*2048*4)throw Error('Invalid street irradiance')
    if(disposed)return
    const map=new T.DataTexture(data,2048,2048)
    map.minFilter=map.magFilter=T.LinearFilter
    map.needsUpdate=true
    atlas.value=map
  }
  function attach(material:T.MeshStandardMaterial,ground=false){
    const previous=material.onBeforeCompile,key=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>key+'-district-bounce-'+ground
    material.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      Object.assign(shader.uniforms,{districtAtlas:atlas,districtGain:strength,districtGrade:grade,districtLate:late})
      // Terrain already uses all 16 fragment samplers on some GPUs.
      if(ground)shader.vertexShader='uniform sampler2D districtAtlas; varying vec4 streetProbe;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        streetProbe=texture2D(districtAtlas,(modelMatrix*vec4(transformed,1.)).xz/10752.+.5);
        #include <project_vertex>`)
      const source=ground?'varying vec4 streetProbe;':'uniform sampler2D districtAtlas;'
      shader.fragmentShader=source+'uniform float districtGain,districtGrade,districtLate;\n'+shader.fragmentShader
        .replace('#include <lights_fragment_maps>',`
          #include <lights_fragment_maps>
          if(districtGain>0.){
            vec3 streetPos=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz;
            vec3 streetN=transformNormalByInverseViewMatrix(nonPerturbedNormal,viewMatrix);
            vec4 field=${ground?'streetProbe':'texture2D(districtAtlas,(streetPos.xz+streetN.xz*2.35)/10752.+.5)'};
            float influence=districtGain*(1.-smoothstep(3.,16.,abs(streetPos.y-districtGrade)));
            float visible=1.-field.a*.68*influence;
            vec3 bounced=(irradiance+iblIrradiance)*field.rgb*influence*mix(.94,.28,districtLate);
            irradiance=irradiance*visible+bounced;
            iblIrradiance*=visible;
          }`)
    }
  }
  return {attach,update(ultra:boolean,y:number){
    if(ultra&&!requested)void load().catch(e=>console.warn(e))
    strength.value=ultra&&atlas.value?1:0
    grade.value=y
  },dispose(){disposed=true;atlas.value?.dispose()}}
}
