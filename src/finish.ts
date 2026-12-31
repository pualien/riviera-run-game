import {lensGLSL,shutter} from './cinema'
import {berthGLSL} from './berths'
import {offshoreGLSL} from './seaState'
import {temporal} from './temporal'
import {lightMeter} from './meter'
import {wavesGLSL} from './tide'
import * as T from 'three'

import {sunDir} from './surfaces'

const vertexShader=`varying vec2 coord;
  void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}`

// Filter scene radiance before tone mapping, at a quarter of the linear
// resolution. A soft knee keeps neon edges and sun glitter from blooming hard.
function scatter(source:T.Texture,horizontal:boolean){
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const material=new T.ShaderMaterial({
    uniforms:{source:{value:source},delta:{value:new T.Vector2()}},
    vertexShader,depthTest:false,depthWrite:false,toneMapped:false,
    fragmentShader:`
    varying vec2 coord;
    uniform sampler2D source;
    uniform vec2 delta;
    vec3 tap(float k){
      vec2 uv=coord+delta*k;
      vec3 rgb=texture2D(source,uv).rgb;
      ${horizontal?`
      rgb=(rgb+texture2D(source,uv+delta.yx*.37).rgb+texture2D(source,uv-delta.yx*.37).rgb)/3.;
      float peak=max(rgb.r,max(rgb.g,rgb.b));
      rgb*=smoothstep(.38,1.67,peak)/(1.+peak*.155);` : ''}
      return rgb;
    }
    void main(){
      vec3 c=tap(0.)*.227027;
      c+=(tap(1.384615)+tap(-1.384615))*.316216;
      c+=(tap(3.230769)+tap(-3.230769))*.070270;
      gl_FragColor=vec4(c,1.);
    }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  return {target,mesh,resize(w:number,h:number){
    target.setSize(Math.ceil(w/4),Math.ceil(h/4))
    material.uniforms.delta.value.set(horizontal?5.8/w:0,horizontal?0:5.8/h)
  },dispose(){material.dispose();mesh.geometry.dispose();target.dispose()}}
}

// One depth buffer serves contact occlusion and reflections. No duplicate scene renders.
export function finish(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,sea:{focusRange:number,vehicleBody?:T.Group,shore:T.DataTexture,windForce:{value:number}}){
  const capable=renderer.extensions.has('EXT_color_buffer_float')
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1),samples:2,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter
  })
  const motion=shutter()
  const history=temporal(target,vertexShader)
  const meter=lightMeter(target.texture,vertexShader)
  const glowX=scatter(target.texture,true),glowY=scatter(glowX.target.texture,false)
  const uniforms={
    cinema:{value:false},focusRange:{value:5},shutterAmount:motion.amount,shutterTransform:motion.transform,
    shore:{value:sea.shore},windForce:sea.windForce,
    exposureMap:{value:null as T.Texture|null},automatic:{value:false},rainCloud:{value:0},
    glow:{value:glowY.target.texture},sunView:{value:new T.Vector3()},
    eye:{value:camera.position},worldView:{value:camera.matrixWorldInverse},
    time:{value:0},day:{value:1},
    rawTex:{value:target.texture},colorTex:{value:target.texture},zTex:{value:target.depthTexture},
    size:{value:new T.Vector2()},proj:{value:camera.projectionMatrix},
    ultra:{value:false},wetness:{value:0}
  }
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader,
    fragmentShader:`
    varying vec2 coord;
    uniform sampler2D colorTex,rawTex,zTex,glow;
    uniform float time,day;
    uniform vec3 sunView,eye;
    uniform mat4 worldView;
    uniform mat4 proj;
    uniform vec2 size;
    uniform bool ultra,automatic;
    uniform sampler2D exposureMap;
    uniform float rainCloud;
    uniform float wetness;
    uniform sampler2D shore;
    uniform float windForce;
    ${offshoreGLSL}
    ${wavesGLSL}
    ${berthGLSL}
    float zAt(vec2 uv){
      return -proj[3][2]/(2.*texture2D(zTex,uv).r-1.+proj[2][2]);
    }
    vec3 surface(vec2 uv){
      float z=zAt(uv);
      return vec3((1.-2.*uv-proj[2].xy)*z/vec2(proj[0][0],proj[1][1]),z);
    }
    ${lensGLSL}
    // Estimate local color bleed from the same hemisphere as contact shading.
    // Reject depth discontinuities and limit energy from specular highlights.
    vec3 indirect(vec3 p,vec3 norm,vec3 color){
      vec3 bounce=vec3(0.);
      float occlusion=0.,contact=0.;
      float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec2 dir=vec2(cos(angle),sin(angle));
      float range=clamp(.65*proj[1][1]*size.y/(-p.z),6.,ultra?176.:88.);
      int taps=ultra?40:16;
      for(int i=1;i<=taps;i++){
        float f=float(i)/float(taps);
        vec2 uv=coord+dir*(2.+range*f*f)/size;
        vec3 delta=surface(uv)-p;
        float len=length(delta);
        float weight=max(0.,dot(norm,delta)/(len+.0008)-.066)*(1.-smoothstep(.0,1.3,len));
        occlusion+=weight;
        contact+=weight*(1.-smoothstep(.018,.28,len));
        if(ultra&&weight>0.)bounce+=min(textureLod(colorTex,uv,0.).rgb,vec3(1.6))*weight;
        dir=mat2(-.737,.675,-.675,-.737)*dir;
      }
      float fade=1.-smoothstep(20.,57.,-p.z);
      float visibility=1.-min(.63,(occlusion*1.87+contact*.84)/float(taps))*fade;
      return color*pow(visibility,1.27)+min(color,vec3(.8))*bounce*(1.04*visibility*fade/float(taps));
    }
    vec3 reflection(vec3 p,vec3 n,vec3 fallback){
      vec3 direction=reflect(normalize(p),n);
      vec3 q=p;
      float stride=ultra?.085:.165;
      for(int i=0;i<(ultra?48:24);i++){
        q+=direction*stride;
        vec4 ndc=proj*vec4(q,1.);
        vec2 uv=ndc.xy/ndc.w*.5+.5;
        if(ndc.w<.1||any(greaterThan(abs(uv-.5),vec2(.5))))break;
        float diff=zAt(uv)-q.z;
        if(diff>0. && diff<stride*2.7 && i>=2){
          // Refine the first depth crossing before reading thin rails and masts.
          vec3 lo=q-direction*stride,hi=q;
          for(int k=0;k<(ultra?5:3);k++){
            vec3 mid=.5*(lo+hi);
            vec4 clip=proj*vec4(mid,1.);
            vec2 testUv=clip.xy/clip.w*.5+.5;
            if(zAt(testUv)>mid.z){hi=mid;uv=testUv;}else lo=mid;
          }
          vec3 hit=texture2D(colorTex,uv).rgb;
          float edge=1.-smoothstep(.36,.5,max(abs(uv.y-.5),abs(uv.x-.5)));
          return mix(fallback,hit,edge*(1.-smoothstep(1.2,2.7,diff/stride)));
        }
        stride*=ultra?1.08:1.162;
      }
      return fallback;
    }
    // Blend along high-contrast contours. Keep the centre weight high on
    // lettering, sunlit gravel and nearly parallel lines in the rigging.
    float logLuma(vec3 x){return log2(1.+dot(x,vec3(.299,.587,.114))*6.);}
    vec3 filtered(vec3 center){
      vec2 px=1./size;
      vec3 a=texture2D(colorTex,coord+vec2(px.x,0.)).rgb;
      vec3 b=texture2D(colorTex,coord-vec2(px.x,0.)).rgb;
      vec3 c=texture2D(colorTex,coord+vec2(0.,px.y)).rgb;
      vec3 d=texture2D(colorTex,coord-vec2(0.,px.y)).rgb;
      vec2 diff=vec2(logLuma(a)-logLuma(b),logLuma(c)-logLuma(d));
      float range=length(diff);
      vec2 tangent=vec2(-diff.y,diff.x)*px/(range+.08);
      vec3 mid=.5*(texture2D(colorTex,coord+tangent*.88).rgb+texture2D(colorTex,coord-tangent*.88).rgb);
      mid=mix(mid,min((a+b+c+d)*.25,center*1.9+.3),.26);
      // A single bright wire between two similar pixels has almost zero
      // central gradient. Include the second difference for that case.
      vec3 neighbours=(a+b+c+d)*.25;
      float isolated=smoothstep(.41,1.52,abs(logLuma(center)-logLuma(neighbours)));
      return mix(mix(center,mid,.52*smoothstep(.15,.83,range)),neighbours,.34*isolated);
    }
    void main(){
      vec3 p=surface(coord);
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      vec4 raw=texture2D(colorTex,coord);
      raw.a=texture2D(rawTex,coord).a;
      vec3 col=filtered(raw.rgb);
      if(cinema)col=lensSample(p,col,raw.a);
      vec3 ray=normalize(p);
      bool water=raw.a<.025;
      if(p.z > -60.)col=indirect(p,n,col);
      vec3 world=vec3(vec4(p,0.)*worldView)+eye;
      vec2 footprint=fwidth(world.xz);
      if(water && p.z > -125.){
        // Use world space for ripple phase so reflections stick to the bay
        // during a turn. Fade to the water shader outside the camera frustum.
        vec2 st=world.xz*vec2(2.4,6.);
        vec2 wave=vec2(cos(st.x+sin(st.y*2.+time)+time),sin(st.y+st.x*.15+time*.91));
        float basin=onegliaBasin(world.xz);
        vec2 chop=wave*vec2(.041,.038)/(1.+footprint*5.);
        vec2 slope=swellNormal(world.xz,time)+chop*(1.-basin*.51*(1.-windForce));
        vec2 coast=texture2D(shore,seaUV(world.xz)).rg;
        slope+=fetchGain(coast,windForce)*offshoreSlope(world.xz,time);
        float localWave=basin*(1.-smoothstep(16.,38.,length(p)));
        if(localWave>0.)slope+=localWave*rebound(world.xz,berthDistances(world.xz),time,windForce);
        n=normalize(mat3(worldView)*vec3(slope.x,1.,slope.y));
        vec3 reflectionColor=reflection(p,n,col);
        float glancing=pow(1.-clamp(dot(n,-ray),0.,1.),2.);
        col=mix(col,reflectionColor,(.21+.49*glancing+.16*basin*(1.-glancing))*(1.-smoothstep(68.,124.,-p.z)));
      }else if(p.z > -60. && wetness>.5 && raw.a<.98){
        vec3 reflected=reflection(p,n,col*1.24);
        float fresnel=pow(1.-clamp(abs(dot(n,ray)),0.,1.),2.);
        col=mix(col,reflected,(1.-raw.a)*(.32+.55*fresnel));
      }
      vec3 glowLight=texture2D(glow,coord).rgb;
      col+=glowLight*vec3(.131,.111,.084)*mix(2.6,1.,day);
      float mu=max(0.,dot(ray,sunView))*(1.-rainCloud*.38);
      // Integrate low marine haze over the visible segment, clipped at geometry.
      if(ultra&&abs(eye.x-2618.)<154.&&abs(eye.z-1385.)<40.&&p.z< -8.){
        float span=min(155.,length(p));
        vec3 stride=normalize(world-eye)*span*.2;
        float mist=0.;
        for(int j=0;j<5;j++){
          vec3 point=eye+stride*(float(j)+.5);
          mist+=exp(-.20*max(0.,point.y))*smoothstep(1380.,1410.,point.z+.064*(point.x-2610.));
        }
        float opacity=1.-exp(-mist*span*(.00019+.00042*rainCloud));
        vec3 air=mix(vec3(.18,.113,.087),vec3(.57,.68,.77),day)+vec3(.44,.27,.12)*pow(mu,8.);
        float district=(1.-smoothstep(122.,154.,abs(eye.x-2618.)))*(1.-smoothstep(26.,40.,abs(eye.z-1385.)));
        col=mix(col,air,opacity*district*smoothstep(8.,20.,-p.z));
      }
      if(mu>.73 && sunView.z<-.1){
        vec4 sc=proj*vec4(sunView,0.);
        vec2 sunUv=.5+.5*sc.xy/sc.w;
        vec3 scatter=vec3(0.);
        for(int i=1;i<=8;i++){
          vec2 uv=mix(coord,sunUv,float(i)*.08);
          scatter+=texture2D(glow,uv).rgb;
        }
        // Depth along the sun ray interrupts the shaft behind roofs and trees.
        if(ultra&&all(lessThan(abs(sunUv-.5),vec2(.55)))){
          float transmission=0.;
          for(int k=1;k<=12;k++){
            vec2 tap=mix(coord,sunUv,float(k)/12.);
            transmission+=smoothstep(80.,290.,-zAt(tap));
          }
          float vapor=transmission/12.*smoothstep(4.,64.,-p.z)*pow(mu,12.);
          col+=mix(vec3(.067,.029,.012),vec3(.039,.032,.024),day)*vapor;
        }
        // Keep the glare on the sky and far haze. A close sign, palm or
        // vehicle intercepts most of the halo before the lens.
        float veil=mix(.135,.74,smoothstep(23.,71.,-p.z));
        vec3 hue=mix(vec3(.81,.44,.28),vec3(1.,.84,.62),day);
        col+=hue*(.044*pow(mu,14.)+.094*pow(mu,82.))*scatter*veil;
        // Aerial perspective builds up on the sunward side of the hills.
        // Keep lettering and nearby faces free of the distant amber veil.
        col+=hue*mix(.292,.078,day)*pow(mu,14.)*smoothstep(41.,290.,-p.z);
      }
      vec2 uv=coord-.5;
      if(automatic)col*=exp2(texture2D(exposureMap,vec2(.5)).r);
      col*=1.108-.85*dot(uv,uv);
      if(cinema)col*=vec3(1.026,1.008,.984)*(1.-.33*dot(uv,uv));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      vec3 film=gl_FragColor.rgb;
      float lum=dot(film,vec3(.2126,.7152,.0722));
      vec3 split=mix(vec3(.94,1.039,1.065),vec3(1.034,1.012,.977),smoothstep(.03,.52,lum));
      film=mix(vec3(lum),film,.911)*split;
      gl_FragColor.rgb=mix(film,smoothstep(vec3(-.045),vec3(1.06),film),.15)+vec3(.003,.004,.0045);
      #include <colorspace_fragment>
    }`
  }))
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  quad.frustumCulled=false
  renderer.info.autoReset=false
  function render(scene:T.Scene,wet:boolean,high:boolean,time:number,warmth:number,ultra=false,dt=0,obscuration=0,reduced=false,cinema=false,cockpit=false){
    renderer.info.reset()
    const taa=high&&capable&&ultra&&!reduced
    uniforms.automatic.value=high&&capable&&(ultra||cinema)&&!reduced
    uniforms.cinema.value=cinema
    uniforms.focusRange.value=cockpit?12:sea.focusRange
    uniforms.rainCloud.value=obscuration
    if(!taa)history.reset()
    if(!uniforms.automatic.value)meter.reset()
    if(!high||!capable){motion.reset();renderer.render(scene,camera);return}
    const size=renderer.getDrawingBufferSize(uniforms.size.value)
    target.setSize(size.x,size.y)
    uniforms.ultra.value=ultra
    uniforms.wetness.value=+wet
    if(taa&&history.begin(camera,time,dt)){meter.reset();motion.reset()}
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    motion.track(camera,time,cinema&&!reduced&&dt>0)
    uniforms.colorTex.value=taa?history.resolve(renderer,camera,ortho,sea.vehicleBody):target.texture
    if(uniforms.automatic.value)uniforms.exposureMap.value=meter.measure(renderer,ortho,dt,warmth)
    uniforms.sunView.value.copy(sunDir).transformDirection(camera.matrixWorldInverse)
    uniforms.time.value=time
    uniforms.day.value=1-warmth
    glowX.resize(size.x,size.y)
    glowY.resize(size.x,size.y)
    renderer.setRenderTarget(glowX.target)
    renderer.render(glowX.mesh,ortho)
    renderer.setRenderTarget(glowY.target)
    renderer.render(glowY.mesh,ortho)
    renderer.setRenderTarget(null)
    renderer.render(quad,ortho)
    if(taa)camera.updateProjectionMatrix()
  }
  return {render,reset(){motion.reset();history.reset();meter.reset()},dispose(){history.dispose();meter.dispose();glowX.dispose();glowY.dispose();target.dispose();quad.geometry.dispose();quad.material.dispose()}}
}
