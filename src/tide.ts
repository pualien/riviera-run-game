import {berthGLSL} from './berths'
import {offshoreGLSL} from './seaState'
import * as T from 'three'

// Sample the rendered swell at a mooring or wake in world coordinates.
export const swell=(x:number,z:number,t:number)=>
  .037*Math.sin(.16*x+.32*z+1.52*t)+.016*Math.sin(.025*x-.18*z+1.08*t)

// The same two gravity waves set the mesh height, shading and reflection ray.
// k is in radians per metre. The downward gradient is the horizontal normal.
export const wavesGLSL=`
  const vec2 k0=vec2(.16,.32),k1=vec2(.025,-.18);
  // Sheltered strip along Oneglia's working quay, fading into the basin.
  float onegliaBasin(vec2 p){
    float offshore=p.y-1403.9+.069*(p.x-2465.);
    return smoothstep(2458.,2494.,p.x)*(1.-smoothstep(2724.,2775.,p.x))
      *smoothstep(-3.,0.,offshore)*(1.-smoothstep(12.,38.,offshore));
  }
  vec2 phaseAt(vec2 x,float t){
    return vec2(dot(x,k0)+t*1.52,dot(x,k1)+t*1.08);
  }
  vec2 swellNormal(vec2 x,float t){
    vec2 c=cos(phaseAt(x,t));
    return -.037*c.x*k0-.016*c.y*k1;
  }
`
export const reef=new T.Vector2(191,103)
// Orthogonal slopes and elevation of a periodic wind ripple. Filter the
// slopes, not the reflected highlights, so ripples settle into a softer
// specular response at distance. Reuse the same 128² field in three swells.
function ripple(){
  const size=128,field=new Float32Array(size*size*3)
  for(let n=0;n<31;n++){
    const u=n*7%25-12,v=3+n*5%19,f=Math.hypot(u,v)
    for(let i=0;i<size;i++)for(let j=0;j<size;j++){
      const phase=(u*i+v*j)*(2*Math.PI/size)+n*7.31
      const slope=Math.cos(phase)/f
      const k=(i+j*size)*3
      field[k]+=u*slope;field[k+1]+=v*slope;field[k+2]+=Math.sin(phase)
    }
  }
  const bytes=new Uint8ClampedArray(size*size*4)
  for(let i=0;i<size*size;i++){
    bytes[i*4]=128+field[i*3]*14
    bytes[i*4+1]=128+field[i*3+1]*14
    bytes[i*4+2]=128+field[i*3+2]*12
    bytes[i*4+3]=255
  }
  const texture=new T.DataTexture(new Uint8Array(bytes.buffer),size,size)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.anisotropy=4
  texture.needsUpdate=true
  return texture
}

export function bay(scene:T.Scene,t:{value:number},dusk:{value:number},sun:T.Vector3,coast?:{shore:T.Texture,beaches?:T.Texture,windForce?:{value:number},satellite:T.Texture,clouds:T.Texture,cloudTime?:{value:number},night:{value:number},overcast:{value:number}}){
  const field=ripple()
  const mat=new T.ShaderMaterial({
    defines:coast?{LIGURIA:1}:{},
    lights:!!coast,
    uniforms:{...(coast?T.UniformsUtils.clone(T.UniformsLib.lights):{}),beaches:{value:coast?.beaches??null},windForce:coast?.windForce??{value:0},cloudTime:coast?.cloudTime??t,night:coast?.night??{value:0},overcast:coast?.overcast??{value:0},shore:{value:coast?.shore},satellite:{value:coast?.satellite},cloudSheet:{value:coast?.clouds},t,dusk,sun:{value:sun},waves:{value:field},reef:{value:reef}},
    vertexShader:`
      varying vec3 pt;
      uniform float t;
      #ifdef LIGURIA
        #include <shadowmap_pars_vertex>
        uniform sampler2D shore,beaches;
        uniform float windForce;
        ${offshoreGLSL}
      #endif
      ${wavesGLSL}
      void main(){
        pt=(modelMatrix*vec4(position,1.)).xyz;
        pt.y+=dot(vec2(.037,.016),sin(phaseAt(pt.xz,t)));
        #ifdef LIGURIA
          vec2 fetchInfo=texture2D(shore,seaUV(pt.xz)).rg;
          pt.y+=fetchGain(fetchInfo,windForce)*offshoreHeight(pt.xz,t);
          if(fetchInfo.r<.17){
            float metres=fetchInfo.r*127.5;
            float sand=texture2D(beaches,seaUV(pt.xz)).r;
            float front=breakerPhase(pt.xz,metres,t);
            pt.y+=sand*fetchInfo.g*exp(-.108*metres)*(.14+.12*windForce)*(cos(front)+.24*cos(2.*front));
          }
        #endif
        #if defined(LIGURIA) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          // Sample the displaced surface, including offshore swell.
          vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*vec4(pt,1.);
          #if NUM_DIR_LIGHT_SHADOWS == 2
            vDirectionalShadowCoord[1]=directionalShadowMatrix[1]*vec4(pt,1.);
          #endif
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:`
      varying vec3 pt;
      uniform float t,dusk;
      uniform vec3 sun;
      uniform vec2 reef;
      uniform sampler2D waves;
      #ifdef LIGURIA
        #include <common>
        #include <shadowmap_pars_fragment>
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          float waterSun(){
            vec3 edge=abs(vDirectionalShadowCoord[0].xyz-.5)*2.;
            float fade=smoothstep(.82,.99,max(edge.x,max(edge.y,edge.z)));
            float nearLight=1.,farLight=1.;
            if(fade<1.){
              DirectionalLightShadow s=directionalLightShadows[0];
              nearLight=getShadow(directionalShadowMap[0],s.shadowMapSize,s.shadowIntensity,
                s.shadowBias,s.shadowRadius,vDirectionalShadowCoord[0]);
            }
            #if NUM_DIR_LIGHT_SHADOWS == 2
              if(fade>0.){
                vec3 outer=abs(vDirectionalShadowCoord[1].xyz-.5)*2.;
                float rim=smoothstep(.82,.99,max(outer.x,max(outer.y,outer.z)));
                DirectionalLightShadow s=directionalLightShadows[1];
                if(rim<1.)farLight=mix(getShadow(directionalShadowMap[1],s.shadowMapSize,
                  s.shadowIntensity,s.shadowBias,s.shadowRadius,vDirectionalShadowCoord[1]),1.,rim);
              }
            #endif
            return mix(nearLight,farLight,fade);
          }
        #endif
        uniform sampler2D shore,satellite,cloudSheet,beaches;
        uniform float windForce;
        ${offshoreGLSL}
        uniform float night,overcast,cloudTime;
      #endif
      ${wavesGLSL}
      #ifdef LIGURIA
        ${berthGLSL}
      #endif
      void main(){
        vec3 ray=normalize(pt-cameraPosition);
        vec2 p=pt.xz;
        float d=distance(pt,cameraPosition);
        // The broad offshore wave keeps the far horizon broken after the
        // smaller ripples have averaged to neutral through the mip chain.
        vec3 wind=texture2D(waves,p*vec2(.009,.013)+t*vec2(.006,.021)).rgb-.5;
        vec3 a=texture2D(waves,p*vec2(.042,.065)+t*vec2(.019,.069)).rgb-.5;
        mat2 turn=mat2(.8,.6,-.6,.8);
        vec3 b=texture2D(waves,turn*p*.148+vec2(.037,-.107)*t+a.b*.023).rgb-.5;
        vec3 c=texture2D(waves,p.yx*vec2(.37,.21)+t*vec2(.189,-.091)+b.b*.023).rgb-.5;
        // Longer waves have the frequencies used for hull roll and heave.
        vec2 slope=.23*wind.rg+.31*a.rg+.21*(b.rg*turn)+.13*c.gr+swellNormal(p,t);
        #ifdef LIGURIA
          vec2 coastUV=seaUV(p);
          vec2 sea=texture2D(shore,coastUV).rg;
          float shoreDist=sea.r*127.5;
          float exposed=sea.g;
          float seaState=fetchGain(sea,windForce);
          float sand=texture2D(beaches,coastUV).r;
          float front=breakerPhase(p,shoreDist,t);
          slope*=.51+.51*exposed+windForce*(.14+.26*exposed);
          slope+=seaState*offshoreSlope(p,t);
          float harbour=onegliaBasin(p);
          slope*=1.-harbour*.38*(1.-windForce);
          float localWave=harbour*(1.-smoothstep(16.,38.,d));
          vec4 edge=vec4(50.,50.,0.,0.);
          if(localWave>0.){
            edge=berthDistances(p);
            slope+=localWave*rebound(p,edge,t,windForce);
          }
          float steep=sand*exposed*exp(-.108*shoreDist);
          vec2 shoreGradient=vec2(dFdx(shoreDist),dFdy(shoreDist));
          vec2 dx=dFdx(p),dy=dFdy(p);
          float det=dx.x*dy.y-dx.y*dy.x;
          vec2 across=vec2(dy.y*shoreGradient.x-dx.y*shoreGradient.y,dx.x*shoreGradient.y-dy.x*shoreGradient.x);
          across=clamp(across/(abs(det)>.000001?det:1.),vec2(-1.),vec2(1.));
          slope+=steep*(.14+.12*windForce)*.86*(sin(front)+.48*sin(2.*front))*across;
        #endif
        vec3 normal=normalize(vec3(slope.x,1.,slope.y));
        vec3 r=reflect(ray,normal);
        float fr=pow(1.-clamp(dot(-ray,normal),0.,1.),4.);
        vec3 blue=mix(vec3(.006,.145,.12),vec3(.003,.052,.082),smoothstep(8.,43.,d));
        #ifdef LIGURIA
          vec3 coastRGB=texture2D(satellite,p/10752.+.5).rgb;
          float marine=smoothstep(.012,.065,coastRGB.b-coastRGB.r);
          float clarity=clamp(2.9*(coastRGB.g-.035),0.,1.)*marine;
          float shallow=exp(-shoreDist*.047);
          blue=mix(vec3(.002,.035,.077),vec3(.006,.099,.126),clarity);
          blue=mix(blue,vec3(.013,.216,.197),shallow*(.51+.49*exposed));
          blue*=.62+.38*smoothstep(0.,3.5,shoreDist);
          // Focus sunlight on the shallow bed. Suppress the pattern under
          // grazing reflections and beyond the first few metres of visibility.
          float caustic=pow(max(0.,1.-abs(a.r+b.g*.76+c.b*.38)*7.),3.);
          // Refract the view onto a fixed bed. Red attenuates first as
          // the optical path grows. Use the existing shore-distance field
          // as an approximate slope, with a shallower shelf over sand.
          if(d<95. && shoreDist<30. && harbour<.99){
            vec3 bottomRay=refract(ray,normal,1./1.333);
            float depth=.31+shoreDist*mix(.32,.115,sand);
            float path=depth/max(.35,-bottomRay.y);
            vec2 bed=p+bottomRay.xz*path;
            vec3 grit=textureGrad(waves,bed*.29,dx*.29,dy*.29).rgb-.5;
            vec3 shelves=textureGrad(waves,turn*bed*.076,turn*dx*.076,turn*dy*.076).rgb-.5;
            float rock=smoothstep(-.19,.17,shelves.b+.48*grit.b+.07*sin(bed.x*2.7+bed.y));
            vec3 substrate=mix(mix(vec3(.048,.088,.062),vec3(.39,.42,.315),rock),
                               vec3(.55,.51,.363),sand)*(.86+.49*grit.b);
            vec3 transmittance=exp(-vec3(.61,.247,.165)*path);
            float window=(1.-fr)*(1.-harbour)*(1.-smoothstep(60.,95.,d))*
              (1.-smoothstep(20.,30.,shoreDist))*(1.-dusk*.82);
            vec3 litBed=substrate*(.78+caustic*1.33)*(1.-overcast*.64);
            blue=mix(blue,litBed,window*transmittance);
          }
          // The deep berths hide the bright sandy bottom seen at the beaches.
          blue=mix(blue,vec3(.006,.078,.099)+vec3(.001,.036,.022)*shallow,harbour);
          if(localWave>0.){
            // Refract into a submerged stone footing and the painted lower
            // hull. Absorption hides the deeper basin at grazing angles.
            vec3 through=refract(ray,normal,1./1.333);
            vec2 shift=through.xz*(.52/max(.35,-through.y));
            float stone=edge.x+dot(shift,wallNormal);
            float keel=edge.y+dot(shift,edge.zw);
            float light=localWave*smoothstep(.15,.83,-ray.y)*(1.-.75*dusk);
            float ledge=1.-smoothstep(.15,.85,stone+.27*b.b+.14*c.b);
            vec3 blocks=vec3(.093,.25,.185)*(.69+.58*b.b+.52*c.b+.64*caustic);
            blue=mix(blue,blocks,light*ledge);
            blue=mix(blue,vec3(.074,.05,.04),light*(1.-smoothstep(-.25,.18,keel)));
          }
          blue+=vec3(.034,.12,.083)*caustic*(1.-.91*harbour)*shallow*max(0.,-ray.y)*(1.-dusk)
            *(1.-smoothstep(12.,45.,d));
        #endif
        blue*=1.+.39*wind.b+.69*a.b+.31*b.b;
        vec3 air=mix(vec3(.38,.47,.552),vec3(.125,.075,.142),dusk);
        // Darker broken horizon below the hills, with a slice of clear sky
        // above it. Drives the fallback where screen-space rays leave frame.
        float clear=smoothstep(.085,.204,r.y+.14*a.b);
        float mu=clamp(dot(r,sun),0.,1.);
        vec3 sky=mix(vec3(.482,.641,.907),vec3(.219,.088,.161),dusk);
        sky+=mix(vec3(.39,.34,.23),vec3(.91,.325,.147),dusk)*pow(mu,11.);
        vec3 reflected=mix(air*.17,sky,clear);
        #ifdef LIGURIA
          vec2 skyUV=vec2(.722+atan(r.x,-r.z)*.159155+.012*sin(cloudTime*.004),
                          asin(clamp(r.y,0.,.999))*.63662);
          vec3 cloud=texture2D(cloudSheet,skyUV).rgb;
          vec3 vault=cloud*mix(vec3(.77,.96,1.22),vec3(.31,.18,.23),dusk);
          vault=mix(vault,vec3(.27,.336,.41)*(.56+.87*cloud.g)*(1.-dusk*.59),overcast*.92);
          blue*=1.-overcast*.54;
          reflected=mix(air*.31,mix(sky,vault,.77),smoothstep(.0,.145,r.y));
          fr=.021+.979*pow(1.-clamp(dot(-ray,normal),0.,1.),5.);
        #else
        // A broken reflection of the dark coastal ridge across the bay.
        // Use the nearest intersection of the ray with its radial envelope.
        vec2 off=p-vec2(26.,0.);
        float radial=dot(off,r.xz);
        float reach=sqrt(max(0.,radial*radial+307.*307.-dot(off,off)))-radial;
        float ridge=smoothstep(.15,.83,texture2D(waves,(off+r.xz*reach)*.0014).b);
        float crestHeight=reach*max(0.,r.y);
        float ridgeMask=1.-smoothstep(8.+ridge*28.,21.+ridge*56.,crestHeight);
        reflected=mix(reflected,air*vec3(.39,.45,.37),ridgeMask*.58);
        #endif
        #if defined(LIGURIA) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          float sunlight=waterSun();
          // Occlusion cools the water below the hull, leaving the reflected sky intact.
          blue*=mix(vec3(.48,.62,.75),vec3(1.),sunlight);
        #endif
        vec3 col=blue*(1.12-.94*dusk)+fr*reflected*.76;
        // A sparse whitecap breaks the smooth sky response at wave crests.
        float crest=smoothstep(.34,.59,a.b+.67*b.b+.36*c.b);
        #ifdef LIGURIA
          float ridge=smoothstep(.04,.31,pt.y);
          crest*=exposed*(.23+.72*ridge+windForce*.52);
          crest+=seaState*ridge*smoothstep(.17,.5,b.b+.51*a.b)*(.18+.21*windForce);
          col*=.94+.08*wind.b;
        #endif
        col+=crest*mix(vec3(.48,.57,.61),vec3(.11,.057,.086),dusk);
        float rough=smoothstep(18.,125.,d);
        vec3 glare=mix(vec3(1.,.79,.49),vec3(.38,.14,.054),dusk);
        #ifdef LIGURIA
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            glare*=sunlight;
          #endif
          glare*=mix(vec3(1.),vec3(1.48,1.22,.84),dusk);
          glare*=(1.-overcast*.94)*(1.-smoothstep(.0,.56,night));
        #endif
        // Broaden the hot spot as a pixel spans more than one wavelet.
        float spread=1.+min(7.,length(fwidth(slope))*28.);
        col+=glare*(pow(mu,180.-rough*113.)*(1.5-rough)+pow(mu,831./spread)*10./spread);
        #ifdef LIGURIA
          // The moving breaker follows the local shore instead of a fixed axis.
          float lace=smoothstep(-.31,.36,b.b+.59*c.r+.54*a.b);
          float run=shoreDist+1.6*wind.b+.85*b.b+.36*c.b;
          float surge=cos(front+1.34*wind.b+.67*b.b);
          float lip=smoothstep(.66,.993,surge);
          float backwash=smoothstep(.1,.93,cos(front-1.08+wind.b*2.));
          float breakers=(lip*(.5+.72*lace)+backwash*.38*lace)*steep*(1.56+windForce);
          float rush=(1.-smoothstep(.26,2.35,run-.58*sin(t*1.42)))*(.22+.78*lace);
          float foam=(breakers+rush*mix(.09,.94,sand)*(.29+.71*exposed))*(1.-smoothstep(80.,225.,d));
          // On rocks the incoming crest breaks into small, short-lived
          // patches. Keep sheltered marinas and the sand run-up separate.
          float reefEdge=(1.-smoothstep(.1,4.7,shoreDist))*(1.-sand)*(1.-harbour);
          float frothBand=smoothstep(.15,.83,surge+.44*wind.b)*(.45+.55*lace);
          foam+=reefEdge*frothBand*(.39+.6*exposed+.24*windForce)*(1.-smoothstep(55.,150.,d));
          col=mix(col,mix(vec3(.68,.81,.8),vec3(.28,.155,.13),dusk),clamp(foam,0.,.93));
          if(localWave>0.){
            // Thin broken tongues at the wall and smaller patches along
            // the hulls, strongest just after a crest reaches the masonry.
            vec2 phase=phaseAt(p,t);
            float pulse=.5+.36*sin(phase.x-.48)+.14*sin(phase.y);
            float fleck=textureLod(waves,p*1.17+.12*b.rg+vec2(.041,-.084)*t,log2(max(1.,150.*max(length(dx),length(dy))))).b-.5;
            float froth=.64*b.b+.71*c.b+.29*a.g+.61*fleck;
            float band=.16+.39*pulse+.12*windForce;
            float wall=1.-smoothstep(.025,band+.09,abs(edge.x)+froth*.41);
            float hull=1.-smoothstep(.012,.06+band*.43,abs(edge.y)+froth*.23);
            float bubbles=smoothstep(-.14,.11,froth+.14*pulse-.029);
            float cover=localWave*max(wall,.56*hull)*bubbles*(.47+.46*pulse);
            vec3 laceColor=mix(vec3(.48,.66,.64),vec3(.13,.095,.105),dusk);
            col=mix(col,laceColor*(1.-.42*overcast),cover);
          }
          col=mix(col,air,.88*smoothstep(90.,1380.,d));
          col=mix(col,col*vec3(.035,.07,.19)+vec3(.002,.005,.015),night);
        #else
        // Pale broken water on the reef. Echo the lighthouse in the bay
        // beyond the 125 m range of the scene's screen-space reflection.
        vec2 delta=reef-p;
        float along=dot(delta,r.xz);
        float miss=length(delta-r.xz*along);
        float mark=(1.-smoothstep(1.7,3.8,miss))*step(0.,along)*(1.-smoothstep(11.,17.,r.y*along));
        col=mix(col,mix(vec3(.43,.36,.25),vec3(.116,.051,.041),dusk),mark*.46);
        float shoal=length(delta*vec2(1.,.68))+3.1*a.b;
        float surf=smoothstep(4.,7.,shoal)*(1.-smoothstep(7.,10.,shoal));
        col+=mix(vec3(.57,.609,.55),vec3(.14,.08,.063),dusk)*surf*smoothstep(-.19,.28,a.r+b.b);
        col=mix(col,air,.64*smoothstep(33.,423.,d));
        #endif
        // Alpha is a reflection mask for finish(), never canvas transparency.
        gl_FragColor=vec4(col,.009);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  mat.addEventListener('dispose',()=>field.dispose())
  // Bias the grid towards the walkable waterfront, keeping the outer
  // kilometre coarse. Displacement is anchored to the harbour, never the player.
  const grid=new T.PlaneGeometry(2,2,144,192).rotateX(-Math.PI/2)
  const p=grid.attributes.position
  const spread=(v:number,near:number)=>coast?v*(96+5160*v**8):v*(near+(550-near)*v**6)
  for(let i=0;i<p.count;i++)p.setXYZ(i,spread(p.getX(i),124),0,spread(p.getZ(i),201))
  const ocean=new T.Mesh(grid,mat)
  ocean.receiveShadow=!!coast
  ocean.position.y=-1.24
  // Draw last among opaque meshes so the road and hills can reject covered
  // water fragments before the normal and Fresnel calculations.
  ocean.renderOrder=5
  scene.add(ocean)
  return ocean
}
