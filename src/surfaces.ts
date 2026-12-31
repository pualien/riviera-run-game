import {daylight,stabilize} from './daylight'
import {bay} from './tide'
import {basinField} from './drainage'
import {exposureDistance} from './shelters'
import * as T from 'three'
import {asphaltGLSL} from './wear'
import {ground,halfWidth,nearest,roads,side,type RoadName} from './roads'

export function paint(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d')!)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}

// All dimensions in metres. Only base colour gets an sRGB transfer function.
// The normal and roughness share a losslessly encoded, mipmapped RGB texture.
export async function scan(loader:T.TextureLoader,name:string){
  const [map,normalMap]=await Promise.all(['','-nr'].map(suffix=>loader.loadAsync('./materials/'+name+suffix+'.webp')))
  map.colorSpace=T.SRGBColorSpace
  for(const tex of [map,normalMap]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=8
  }
  return {map,normalMap}
}

// Three r187 builds tbn from vNormalMapUv and the view-space surface derivatives.
// Decode the positive hemisphere *after* mip filtering, then transform exactly once.
export const perturb=`
  vec2 slope=(surfaceNR.rg*255.-128.)/127.;
  float nz=sqrt(max(.0001,1.-dot(slope,slope)));
  normal=normalize(tbn*vec3(slope*normalScale,nz));
`

function masonry(textures:Awaited<ReturnType<typeof scan>>,metres:number,wet:{value:number}){
  const mat=new T.MeshStandardMaterial({...textures,roughness:1})
  mat.onBeforeCompile=s=>{
    s.uniforms.wallWet=wet
    s.uniforms.repeatMetres={value:metres}
    s.vertexShader='uniform float repeatMetres; varying float heightLF;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 scaleLF=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 span=vec2(abs(normal.x)>.5?scaleLF.z:scaleLF.x,abs(normal.y)>.5?scaleLF.z:scaleLF.y);
      vec3 origin=instanceMatrix[3].xyz;
      vec2 offset=vec2(dot(origin,normalize(abs(normal.x)>.5?instanceMatrix[2].xyz:instanceMatrix[0].xyz)),origin.y);
      vMapUv=((uv-.5)*span+offset)/repeatMetres;
      vNormalMapUv=vMapUv;
      // Split window surrounds share one weathering datum on the port apron.
      bool quay=origin.x>2460.&&origin.x<2776.&&origin.z>1359.&&origin.z<1385.;
      heightLF=position.y*scaleLF.y+(quay?origin.y-1.2:.5*scaleLF.y);
    `)
    s.fragmentShader='uniform float wallWet; varying float heightLF;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        // Limewash pigment comes from the instance colour. Keep salt staining at grade.
        float salt=1.-smoothstep(.06,1.05,heightLF);
        vec3 streaks=texture2D(map,vMapUv*vec2(1.63,.19)).rgb;
        float wash=texture2D(map,vMapUv*.29).r;
        diffuseColor.rgb*=vec3(1.43,1.53,1.66)*(.77+.42*wash);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.67,.62,.56),salt);
        diffuseColor.rgb*=.84+.32*streaks;
        // A broken tide mark in porous lime and long paths below the sill.
        float baseDamp=1.-smoothstep(.05,.46,heightLF-.59*streaks.g-.29*wash);
        float runoff=1.-smoothstep(.22,.57,streaks.r);
        float dampWall=clamp(wallWet*(.16+.42*runoff+.75*baseDamp),0.,1.);
        float bloom=1.-smoothstep(.02,.104,abs(heightLF-.59*streaks.g-.29*wash-.28));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.61,.48),bloom*.23);
        diffuseColor.rgb*=1.-.19*baseDamp-.38*dampWall;
      `)
      .replace('#include <roughnessmap_fragment>',`
        vec3 surfaceNR=texture2D(normalMap,vNormalMapUv).rgb;
        float roughnessFactor=roughness*surfaceNR.b*(1.-.32*dampWall);
      `)
      .replace('#include <normal_fragment_maps>',perturb)
  }
  return mat
}

export async function surfaces(){
  const loader=new T.TextureLoader()
  const [plaster,tar,pavers,blocks,bark,clouds,quayLime,quayWood]=await Promise.all([
    scan(loader,'render'),scan(loader,'road'),scan(loader,'walk'),scan(loader,'stone'),scan(loader,'bark'),loader.loadAsync('./materials/sky.webp'),scan(loader,'quay-lime'),scan(loader,'quay-wood')
  ])
  clouds.colorSpace=T.SRGBColorSpace
  clouds.wrapS=T.RepeatWrapping
  const wood=new T.MeshStandardMaterial({...bark,color:0xb8a794,roughness:1})
  wood.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv.y*=length(instanceMatrix[1].xyz)/1.3;
      vNormalMapUv=vMapUv;
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      vec3 surfaceNR=texture2D(normalMap,vNormalMapUv).rgb;
      float roughnessFactor=surfaceNR.b;
    `).replace('#include <normal_fragment_maps>',perturb)
  }
  const wet={value:0},pool={value:0}
  const driver={value:new T.Vector4()},lamps={value:new T.Vector2()}
  const wall=masonry(plaster,2.23,wet),stone=masonry(blocks,2,wet)
  const road=new T.MeshStandardMaterial({...tar,roughness:1})
  const drainage=new T.DataTexture(basinField,512,512,T.RedFormat)
  drainage.wrapS=drainage.wrapT=T.RepeatWrapping
  drainage.minFilter=drainage.magFilter=T.LinearFilter
  drainage.needsUpdate=true
  road.addEventListener('dispose',()=>{pavers.map.dispose();pavers.normalMap.dispose();drainage.dispose()})
  road.onBeforeCompile=shader=>{
    shader.uniforms.pavers={value:pavers.map}
    shader.uniforms.paversNR={value:pavers.normalMap}
    shader.uniforms.uWet=wet
    shader.uniforms.uPool=pool
    shader.uniforms.drainage={value:drainage}
    shader.uniforms.uDriver=driver
    shader.uniforms.uLamps=lamps
    shader.uniforms.lime={value:plaster.map}
    shader.vertexShader='attribute vec4 lane; attribute float illumination; varying float vLight; varying vec4 vLane; varying vec3 vSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLight=illumination;
      vLane=lane;
      vSite=position;`)
    shader.fragmentShader=noise+'varying float vLight; varying vec4 vLane; varying vec3 vSite; uniform sampler2D lime,pavers,paversNR,drainage; uniform float uWet,uPool; uniform vec4 uDriver; uniform vec2 uLamps;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        ${asphaltGLSL}
      `).replace('#include <roughnessmap_fragment>',`
        vec3 surfaceNR=mix(texture2D(normalMap,vNormalMapUv).rgb,texture2D(paversNR,st*.5).rgb,curb);
        float dry=surfaceNR.b-.065*rubbed-.1*repair;
        float roughnessFactor=mix(dry,dry*.61,rain);
        roughnessFactor=mix(roughnessFactor,.135,puddle);
        roughnessFactor=mix(roughnessFactor,.51+.32*grainBoard,apron);
      `).replace('#include <normal_fragment_maps>',`
        // Both horizontal surfaces share the same +X,+Z tangent axes.
        surfaceNR.rg=mix(surfaceNR.rg,vec2(128./255.),max(puddle,apron));
        ${perturb}
      `).replace('#include <opaque_fragment>',`
        // Bound the grazing highlight so it cannot wash out the painted turn.
        vec3 sunGlint=reflectedLight.directSpecular;
        outgoingLight-=(sunGlint-sunGlint/(1.+sunGlint*mix(2.32,3.85,rain)));
        float evening=1.-smoothstep(1.5,4.,directionalLights[0].color.r);
        outgoingLight+=vec3(1.,.52,.184)*vLight*evening*(diffuseColor.rgb+.018+puddle*.063)*1.61;
        // Only the close tail lamp reflection is baked into this material.
        vec2 deltaLF=st-uDriver.xy;
        float offsetLF=abs(dot(deltaLF,uDriver.zw));
        float forwardLF=dot(deltaLF,vec2(uDriver.w,-uDriver.z));
        if(forwardLF< -2. && uLamps.y>0.){
          vec2 pool=vec2(offsetLF-.84,(forwardLF+2.69)*.71);
          float tail=exp(-2.37*dot(pool,pool))*smoothstep(2.,2.44,-forwardLF);
          outgoingLight+=vec3(1.,.022,.003)*uLamps.y*tail*(.053+rain*.101)*(.55+grit*6.);
        }
        #include <opaque_fragment>
        gl_FragColor.a=1.-puddle*.95;
      `)
  }
  return {wall,stone,wood,road,pavers,quayLime,quayWood,wet,pool,driver,lamps,clouds}
}

export function paving(material:T.Material){
  const vertices:number[]=[],lane:number[]=[],uv:number[]=[],indices:number[]=[]
  const lighting:number[]=[]
  // Bake the pools under the lamps along the quay once. No light list
  // per fragment and no floating decals on grades or curved pavement.
  const lights=(['start','waterfront','end'] as RoadName[]).flatMap(name=>
    roads[name].flatMap((p,i,pts)=>{
      if(i%11!==5||i===pts.length-1||name==='end'&&p.z< -183||
        name==='waterfront'&&(p.s<12||p.z< -125))return []
      const a=side(p,halfWidth(name)+1.44),b=side(pts[i+1],halfWidth(name)+1.44)
      return [{x:(a.x+b.x)/2,z:(a.z+b.z)/2}]
    }))
  for(let n=0;n<9;n++)lights.push({x:-8.5,z:201-n*11.12})
  // A single continuous surface prevents overlapping strips through the fork.
  const grid=new Map<number,number>()
  const step=.625
  for(let i=-110;i<=203;i++){
    for(let j=-347;j<350;j++){
      const x=i*step,z=j*step
      const n=nearest(x,z)
      let edge=n.distance-halfWidth(n.road)
      const width=z>207.95?4:z< -184?12:z>190?9:0
      if(width)edge=Math.abs(x)-width+2.8
      const court=x>=-36.5&&x<=-19.5&&z>=-23.5&&z<=-6.5
      if(z>216.5||z< -207.5||(!court&&edge>3.9)) continue
      const k=i*1024+j
      const a=vertices.length/3
      grid.set(k,a)
      const raised=.043*Math.min(1,Math.max(0,edge*5))*Math.min(1,Math.max(0,Math.abs(z+160)-1.5))
      vertices.push(x,ground(x,z)+raised,z)
      lane.push(edge,n.offset,n.s,exposureDistance(x,z))
      let irradiance=0
      for(const light of lights){
        const r2=(light.x-x)**2+(light.z-z)**2
        if(r2<110)irradiance+=(1-r2/110)**3/(1+r2*.079)
      }
      lighting.push(irradiance)
      uv.push(x/4.04,z/4.04)
      const b=grid.get(k-1),c=grid.get(k-1024),d=grid.get(k-1025)
      if(b!==undefined&&c!==undefined&&d!==undefined)indices.push(d,c,b,c,a,b)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('lane',new T.Float32BufferAttribute(lane,4))
  geo.setAttribute('illumination',new T.Float32BufferAttribute(lighting,1))
  geo.setIndex(indices);geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,material)
  mesh.receiveShadow=true
  return mesh
}

export const noise=`
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float fbm(vec2 p){
  return .54*noise(p)+.25*noise(p*2.15)+.13*noise(p*4.4)+.08*noise(p*8.9);
}
`
const afternoon=new T.Vector3(-.21,.39,-.91).normalize()
// The district uses north at -Z. Light the south-facing port from the sea.
const sunset=new T.Vector3(.39,.149,-1).normalize()
export const sunDir=afternoon.clone()
export function atmosphere(scene:T.Scene,clouds:T.Texture,coast?:{shore:T.Texture,satellite:T.Texture,windForce?:{value:number},beaches?:T.Texture}){
  const clock={value:0}, evening={value:0}
  const overcast={value:0}
  const uniforms={marine:{value:0},cloudTime:{value:0},volume:{value:false},east:{value:0},night:{value:0},overcast,t:clock,dusk:evening,sun:{value:sunDir},clouds:{value:clouds}}
  const shader=(geo:T.BufferGeometry,fragment:string)=>{
    const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,depthWrite:false,
      vertexShader:`varying vec3 pt;
        void main(){pt=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      fragmentShader:`varying vec3 pt; uniform float t; uniform float dusk; uniform vec3 sun;
        uniform sampler2D clouds; uniform float marine,overcast,night,east,cloudTime; uniform bool volume;
        ${noise}
        void main(){
          vec3 ray=normalize(pt-cameraPosition);
          vec3 haze=mix(vec3(.756,.694,.64),vec3(.55,.302,.29),dusk);
          vec3 sky=mix(vec3(.124,.295,.58),vec3(.03,.045,.147),dusk);
          ${fragment}
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`})
    const mesh=new T.Mesh(geo,mat)
    scene.add(mesh);return mesh
  }
  const dome=shader(new T.SphereGeometry(720,42,18),`
    float mu=clamp(dot(ray,sun),0.,1.),h=max(0.,ray.y);
    // The texture contains only clouds and sky. Sample by direction so the
    // clouds stay at infinity, fading to an analytic zenith before the pole.
    float az=atan(ray.x,-ray.z)*.159154943;
    float elevation=asin(min(h,.999));
    float u=.722+az+.012*sin(cloudTime*.004);
    vec3 sheet=texture2D(clouds,vec2(u,elevation*.636619772)).rgb;
    vec3 zenith=mix(vec3(.038,.146,.331),vec3(.009,.02,.065),dusk);
    vec3 horizon=mix(vec3(.774,.828,.941),vec3(.42,.159,.124),dusk);
    float cotton=smoothstep(.09,.57,sheet.r);
    vec3 noon=sheet*vec3(.75,.95,1.21)+cotton*sheet*.17;
    vec3 late=sheet*mix(vec3(.109,.13,.245),vec3(.64,.28,.318),cotton);
    late+=vec3(.73,.186,.062)*exp(-h*7.)*(.46+.54*cotton);
    vec3 col=mix(mix(noon,late,dusk),zenith,smoothstep(1.21,1.56,elevation));
    col=mix(horizon,col,smoothstep(-.048,.136,ray.y));
    // Sample a drifting cloud volume between two altitude planes. Estimate
    // self-shadowing one step toward the sun at each occupied layer.
    if(volume&&h>.032){
      float transmission=1.;
      vec3 scatter=vec3(0.);
      vec2 drift=vec2(.004,.0017)*cloudTime;
      for(int layer=0;layer<7;layer++){
        float f=(float(layer)+.5)/7.;
        vec2 q=ray.xz*(1.15+.43*f)/h-drift;
        float density=smoothstep(.43,.75,fbm(q+f*.23)+overcast*.15-.42*pow(abs(f-.5),2.));
        float shade=noise(q+sun.xz*.19);
        vec3 light=mix(vec3(.76,.84,.96),vec3(.73,.344,.22),dusk);
        light*=.49+.54*f+.27*(1.-shade)+.48*pow(mu,18.);
        scatter+=transmission*density*.32*light;
        transmission*=1.-density*.32;
      }
      col=mix(col,col*transmission+scatter,smoothstep(.032,.19,h)*.79);
    }
    col=mix(col,col*vec3(.91,.99,1.21),east*dusk);
    vec3 solar=mix(vec3(1.,.777,.503),vec3(1.,.39,.127),dusk);
    float visibleSun=1.-smoothstep(.0,.56,night);
    // Warm low cloud edges facing the setting sun, cooler on the opposite side.
    float rim=exp(-abs(h-.09)*8.)*dusk*visibleSun*(1.-overcast);
    // Low sunlight catches the cloud banks above a cooler sea horizon.
    float belt=exp(-abs(h-.185)*9.)*dusk*visibleSun*(1.-overcast);
    col=mix(col,col*vec3(.68,.82,1.13),belt*(1.-mu)*.67);
    col+=vec3(.82,.176,.052)*rim*pow(mu,4.)*(.19+.81*cotton);
    col+=vec3(.43,.092,.057)*belt*cotton*pow(mu,2.);
    col+=visibleSun*solar*(pow(mu,8.)*.188+pow(mu,44.)*(.41+dusk*.51)+pow(mu,480.)*2.15);
    col+=visibleSun*vec3(1.,.82,.55)*(pow(mu,2900.)*2.+smoothstep(.999950,.999971,mu)*15.);
    col=mix(col,vec3(.27,.336,.41)*(.56+.87*sheet.g)*(1.-dusk*.59),overcast*.92);
    float veil=marine*exp(-h*17.)*(.68+.32*noise(ray.xz*9.+cloudTime*.006));
    col=mix(col,mix(vec3(.64,.73,.81),vec3(.53,.295,.25),dusk),veil);
    // A cool sky after civil twilight. Stars stay fixed in world space.
    col=mix(col,col*vec3(.024,.052,.149)+vec3(.003,.008,.024),night);
    if(night>.35&&ray.y>.035){
      vec2 grid=ray.xz/(1.+ray.y)*247.;
      float seed=hash(floor(grid));
      float disc=length(fract(grid)-.5);
      float star=(1.-smoothstep(.028,.155,disc))*step(.984,seed);
      col+=vec3(.64,.77,1.)*star*smoothstep(.35,1.,night)
        *smoothstep(.035,.29,ray.y)*(1.-overcast)*(1.-cotton*.88);
    }
  `)
  dome.material.addEventListener('dispose',()=>clouds.dispose())
  dome.renderOrder=-10
  const ocean=bay(scene,clock,evening,sunDir,coast&&{...coast,clouds,cloudTime:uniforms.cloudTime,night:uniforms.night,overcast})
  if(coast)dome.scale.setScalar(6)
  const sun=new T.DirectionalLight()
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:175})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.022;sun.shadow.bias=-.000065;sun.shadow.radius=2.35
  const wide=new T.DirectionalLight(0xffffff,0)
  wide.castShadow=true
  wide.shadow.autoUpdate=false
  let lastWide=-Infinity,lastSun=-Infinity
  const captured=new T.Vector3()
  const wideDirection=new T.Vector3()
  wide.shadow.mapSize.setScalar(1536)
  Object.assign(wide.shadow.camera,{left:-84,right:84,top:84,bottom:-84,near:1,far:340})
  wide.shadow.camera.updateProjectionMatrix()
  wide.shadow.normalBias=.068;wide.shadow.bias=-.00015;wide.shadow.radius=1.6
  const fill=new T.HemisphereLight(0xfffaff,0xd7b595)
  scene.add(sun,sun.target,wide,wide.target,fill)
  const overcastTint=new T.Color()
  const fog=scene.fog=new T.FogExp2(0xf6d8b7,.00356)
  const right=new T.Vector3(),up=new T.Vector3()
  return (time:number,dusk:boolean,p:T.Vector3,low:boolean,cloud=0,ultra=false,night=0,light=daylight(time,dusk,false),reduced=false)=>{
    uniforms.night.value=night
    uniforms.cloudTime.value=reduced?0:time
    uniforms.volume.value=ultra
    uniforms.east.value=light.east
    wide.visible=!!coast&&ultra
    if(!wide.visible&&wide.shadow.map){wide.shadow.map.dispose();wide.shadow.map=null}
    const shadowSize=ultra?3072:low?1024:2048
    sun.shadow.normalBias=ultra?.012:.022
    sun.shadow.bias=ultra?-.000035:-.000065
    sun.shadow.radius=ultra?3.2:2.35
    if(sun.shadow.mapSize.x!==shadowSize){
      const extent=ultra?27:36
      Object.assign(sun.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent})
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.mapSize.set(shadowSize,shadowSize)
      sun.shadow.map?.dispose()
      sun.shadow.map=null
    }
    const warmth=evening.value=light.amber
    sunDir.copy(coast?light.direction:(dusk?sunset:afternoon))
    right.crossVectors(sun.up,sunDir).normalize()
    up.crossVectors(sunDir,right)
    sun.color.set(dusk?0xff9659:0xffe1b5)
    fill.color.set(0xc9dfff).lerp(overcastTint.set(0xb7c9fa),warmth)
    fog.color.set(dusk?0xb38381:0xb7cade)
    scene.environmentIntensity=dusk?.71:.73
    overcast.value=cloud
    sun.intensity=(dusk?1.38:6.28)*(1-cloud*.83)
    fill.intensity=(dusk?.834:1.13)+cloud*.36
    fog.density=(dusk?.0042:.00356)+cloud*.0029
    clock.value=time
    dome.position.copy(p)
    if(coast){
      ocean.position.set(Math.round(p.x/4)*4,0,Math.round(p.z/4)*4)
      const marine=uniforms.marine.value=(1-T.MathUtils.smoothstep(p.y,6,115))*
        (.12+.26*warmth+.27*cloud+.11*light.east*warmth)
      fog.density=.00104+.00028*warmth+cloud*cloud*.0025+marine*.00091
      const haze=cloud*cloud*(1-T.MathUtils.smoothstep(p.y,5,21))*
        (1-T.MathUtils.smoothstep(Math.hypot(p.x-2440,p.z-1270),240,460))
      fog.density+=haze*(.0028+.00076*Math.sin(uniforms.cloudTime.value*.16+p.z*.013))
      fog.color.set(0xb7cade).lerp(overcastTint.set(0xb38381),warmth).lerp(overcastTint.set(0x9caec0),cloud)
      sun.intensity=(4.65-2.2*warmth)*(1-cloud*.78)
      const grazing=1-T.MathUtils.smoothstep(sunDir.y,.04,.32)
      sun.color.set(0xffe6c6).lerp(overcastTint.set(0xff9962),warmth)
        .lerp(overcastTint.set(0xff743e),grazing)
      sun.intensity*=1-.29*grazing
      // Soften the elongated edges of shadows on the quay.
      sun.shadow.radius*=1+.34*grazing+.64*cloud
      wide.shadow.radius=1.6+.48*grazing
      fill.color.lerp(overcastTint.set(0x9dbfff),grazing*(1-cloud))
      fill.intensity=.84-.2*warmth+cloud*.31
      scene.environmentIntensity=(.5-.12*warmth)*(1-night*.62)
      if(night){
        sun.intensity*=1-T.MathUtils.smoothstep(night,0,.74)*.94
        fill.intensity*=1-night*.36
        fog.color.lerp(overcastTint.set(0x162647),night)
        sun.color.lerp(overcastTint.set(0x97baff),night)
      }
    }
    // Keep the depth projection fixed between captures. Fast motion and
    // lighting changes still refresh immediately, including after teleport.
    sun.shadow.autoUpdate=false
    if(ultra||!sun.shadow.map||time<lastSun||time-lastSun>=(low?.064:.041)||
      sun.target.position.distanceToSquared(p)>.16||captured.distanceToSquared(sunDir)>.00001){
      stabilize(sun,p,sunDir,right,up)
      captured.copy(sunDir);lastSun=time
      sun.shadow.needsUpdate=true
    }
    // Retain the far map between updates. Keep its projection fixed until
    // its next capture so receivers and stored depths stay registered.
    if(wide.visible&&(!wide.shadow.map||time<lastWide||time-lastWide>.14||
      wide.target.position.distanceToSquared(p)>4||wideDirection.distanceToSquared(sunDir)>.00001)){
      stabilize(wide,p,sunDir,right,up)
      wide.shadow.needsUpdate=true
      wideDirection.copy(sunDir);lastWide=time
    }
  }
}
