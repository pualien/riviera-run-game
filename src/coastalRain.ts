import {coveredArcade} from './dante'
import * as T from 'three'
import {blocks} from './calata'
import {galleryDistance} from './landmarkStops'

// The covered passage runs through otherwise solid building footprints.
export function sheltered(x:number,z:number){
  if(coveredArcade(x,z))return true
  if(x>=2464&&x<=2771&&z>1358&&z<1383){
    for(const [a,b,u,w] of blocks){
      if(x<a||x>u)continue
      const depth=z-b-(w-b)*(x-a)/(u-a)
      if(depth>=0&&depth<1.12)return true
    }
  }
  return x>324&&x<398&&z>2974&&z<3007&&galleryDistance(x,z)<1.73
}

export function showerStrength(seconds:number){
  return .72+.17*Math.sin(seconds*.23)+.09*Math.sin(seconds*.61)
}

// Match the five 90-second periods in conditions(). Derive the whole
// front from simulation time so a restored game has the same puddles.
export function coastalWeather(tick:number,cycle:boolean,showers:boolean,wet:boolean,site?:{x:number,z:number}){
  // A front moves inland from the water. Use the same clock for road
  // adhesion, cloud extinction and the lagged drying curve.
  const range=site?Math.hypot(site.x-2440,site.z-1270):Infinity
  const influence=cycle&&site?1-T.MathUtils.smoothstep(range,245,485):0
  const lag=site?influence*T.MathUtils.clamp((1380-site.z)*.049+(2460-site.x)*.012,-7,14):0
  const seconds=tick/60,phase=((seconds-lag)%450+450)%450
  const ramp=(a:number,b:number)=>T.MathUtils.smoothstep(phase,a,b)
  const rain=showerStrength(seconds)*(cycle?ramp(180,192)*(1-ramp(255,270)):+showers)
  const cloud=cycle?.5*ramp(149,184)*(1-ramp(265,340))+.43*rain:
    showers?.45+.43*rain:wet?.28:0
  const film=cycle?ramp(181,205)*(1-ramp(270,360)):Number(wet||showers)
  return {rain,cloud,film}
}
export type CoastalWeather=ReturnType<typeof coastalWeather>

// Wrap a fixed distribution around the observer. Translation causes parallax,
// while the simulation clock alone advances the fall and wind.
export function coastalRain(scene:T.Scene){
  const count=3900,points=new Float32Array(count*6)
  let seed=179
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  for(let i=0;i<count;i++){
    const x=rand()*32,y=rand()*15,z=rand()*32
    points.set([x,y,z,x,y,z],i*6)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  const uniforms={seconds:{value:0},strength:{value:0},evening:{value:0}}
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      uniform float seconds,strength;
      varying float opacity;
      void main(){
        float tip=mod(float(gl_VertexID),2.);
        float speed=10.+position.y*.32;
        vec3 span=vec3(32.,15.,32.);
        vec3 drift=vec3(1.7*seconds+.8*sin(seconds*.72),-seconds*speed,.57*seconds);
        vec3 p=mod(position+drift-cameraPosition+span*.5,span)-span*.5;
        float range=length(p);
        opacity=strength*.36*smoothstep(.8,2.4,range)*(1.-smoothstep(8.,16.,range))
          *(1.-smoothstep(6.8,7.5,abs(p.y)))*mix(.22,1.,tip);
        p+=tip*vec3(1.7+.576*cos(seconds*.72),-speed,.57)*.022;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
      }`,
    fragmentShader:`
      uniform float evening;
      varying float opacity;
      void main(){
        gl_FragColor=vec4(mix(vec3(.71,.81,.94),vec3(.39,.42,.52),evening),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const drops=new T.LineSegments(geo,mat)
  drops.frustumCulled=false;drops.visible=false;drops.name='Coastal rain'
  scene.add(drops)
  return {update(time:number,strength:number,dusk:boolean,low:boolean,ultra:boolean){
    drops.visible=strength>0
    geo.setDrawRange(0,2*(low?800:ultra?count:2200))
    uniforms.seconds.value=time;uniforms.strength.value=strength;uniforms.evening.value=+dusk
  },dispose(){scene.remove(drops);geo.dispose();mat.dispose()}}
}
