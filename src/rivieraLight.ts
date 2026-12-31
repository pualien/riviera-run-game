import {shelterGLSL} from './onegliaRoute'
import {crush,damage} from './imperiaCareer'
import {pavingGLSL} from './streetPaving'
import {sandRelief} from './surfaceWeather'
import {selected} from './fleet'
import * as T from 'three'
import {headlights} from './headlights'
import {imperia,type Visit} from './imperia'

export function lighting(){
  return {ripple:{value:new T.Vector2()},wet:{value:0},late:{value:0},car:{value:new T.Vector4()}}
}
export type Lighting=ReturnType<typeof lighting>

// Share a world-anchored wetness pattern between the mapped terrain and the
// detailed quay. The alpha channel carries reflection strength to finish().
export function roadLighting(s:T.WebGLProgramParametersWithUniforms,lights:Lighting,quay=false){
  s.uniforms.rvRipple=lights.ripple
  s.uniforms.rvWet=lights.wet;s.uniforms.rvLate=lights.late;s.uniforms.rvCar=lights.car
  s.vertexShader='varying vec2 rvPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
    rvPoint=(modelMatrix*vec4(transformed,1.)).xz;
    #include <project_vertex>`)
  s.fragmentShader=`
    ${quay?'':sandRelief}
    varying vec2 rvPoint;
    uniform vec4 rvCar;
    uniform vec2 rvRipple;
    uniform float rvWet,rvLate;
    float rvHash(vec2 q){
      vec3 a=fract(vec3(q.xyx)*vec3(.1031,.103,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float rvNoise(vec2 q){
      vec2 i=floor(q),f=fract(q);
      f=f*f*(3.-2.*f);
      return mix(mix(rvHash(i),rvHash(i+vec2(1,0)),f.x),
                 mix(rvHash(i+vec2(0,1)),rvHash(i+1.),f.x),f.y);
    }
    ${quay?'':pavingGLSL}
    `+s.fragmentShader.replace('#include <lights_physical_fragment>',`
      float surfaceMask=${quay?'1.':'max(road,1.-smoothstep(.06,.14,distance(base,vec3(.59,.48,.36))))'};
      float waterFilm=0.;
      float retention=0.;
      float outlet=0.;
      ${quay?`
        // A 62 x 38 cm iron grate in each channel every 18 metres.
        vec2 drain=vec2(mod(street.x-156.+9.,18.)-9.,lane-5.67);
        vec2 margin=abs(drain)-vec2(.31,.19);
        float rim=max(margin.x,margin.y);
        float filterWidth=clamp(fwidth(street.x)+aa,.004,.22);
        float grate=1.-smoothstep(-.006,filterWidth,rim);
        float slot=abs(mod(drain.x+.031,.062)-.031);
        float gap=(1.-smoothstep(.009,.013+filterWidth*.5,slot))*(1.-smoothstep(-.05,-.03,rim));
        gap*=1.-smoothstep(.018,.068,filterWidth);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.087,.071,.056)*(1.-.94*gap)*(.76+grit),grate);
        roughnessFactor=mix(roughnessFactor,.41+.37*gap,grate);
        outlet=1.-smoothstep(.0,.73,rim);
        retention=.19*gutter+.085*tire+.066*repair-.059*(1.-edge)*(1.-lane/6.);
        retention=mix(retention-.07*tarPatch,-.085,stoneMask)+.095*surfaceField.g;
      `:`
        dune(rvPoint,beach,rvWet,diffuseColor.rgb,roughnessFactor,normal);
        // Uneven saw cuts and bitumen seals in local resurfacing jobs.
        vec2 cell=rvPoint/vec2(8.,6.);
        float seed=rvHash(floor(cell));
        vec2 sawCut=abs((fract(cell)-.5)*vec2(8.,6.))-vec2(.58+seed,.48+seed*.25);
        float cut=max(sawCut.x,sawCut.y)+.07*(grain-.5);
        float border=clamp(fwidth(cut),.012,.21);
        float job=nearTar*step(.69,seed);
        float fill=job*(1.-smoothstep(-border,border,cut));
        float seal=job*(1.-smoothstep(.012,.04+border,abs(cut)));
        diffuseColor.rgb*=1.-.23*fill-.28*seal;
        roughnessFactor*=1.-.13*fill-.19*seal;
        retention=.09*seal-.04*fill;
        float pavementAA=clamp(.48*length(fwidth(rvPoint)),.002,.16);
        float nearby=1.-smoothstep(32.,76.,distance(imP,cameraPosition));
        streetPaving(rvPoint,pavementAA,nearby,grain,(1.-diffuseColor.a)*nearby,pavingMask,
          diffuseColor.rgb,roughnessFactor,normal,retention,outlet,surfaceMask);
        if(rvPoint.x>2330.&&rvPoint.x<2460.&&rvPoint.y>1094.&&rvPoint.y<1392.){
          if(rvPoint.y<1185.){${shelterGLSL}}
          // Film persists below the kerb on the downhill approach to the port.
          float lateral=abs(rvPoint.x-2384.3-(rvPoint.y-1202.)*.268);
          float runoff=smoothstep(1192.,1207.,rvPoint.y)*(1.-smoothstep(1273.,1310.,rvPoint.y));
          retention+=runoff*(.21*(1.-smoothstep(.0,.48,abs(lateral-2.37)))-.058*(1.-smoothstep(.2,2.,lateral)));
        }
        diffuseColor.a=1.;
      `}

      if(rvWet>.0&&surfaceMask>.01){
        float pools=rvNoise(rvPoint*.39)*.58+rvNoise(rvPoint*1.27)*.26+rvNoise(rvPoint*4.6)*.16;
        // As the sheet evaporates, only depressions retain specular water.
        float level=pools+retention-.33*(1.-rvWet);
        waterFilm=surfaceMask*(1.-outlet)*(.14*rvWet*rvWet+
          .86*smoothstep(.015,.47,rvWet)*smoothstep(.408,.68,level));
        roughnessFactor=mix(roughnessFactor,.112,waterFilm);
        diffuseColor.rgb*=1.-waterFilm*.64;
        if(rvRipple.y>0.&&waterFilm>.32){
          vec2 cell=rvPoint*1.73;
          vec2 seed=floor(cell);
          float phase=fract(rvRipple.x*1.68+rvHash(seed));
          vec2 radial=fract(cell)-.5-.22*(vec2(rvHash(seed+4.),rvHash(seed-2.))-.5);
          float radius=length(radial);
          float wave=(radius-.35*phase)*46.;
          float pulse=wave*exp(-wave*wave)*smoothstep(.0,.13,phase)*(1.-phase);
          vec2 slope=radial/max(.001,radius)*pulse*.24*rvRipple.y*waterFilm;
          normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
        }
      }
      #include <lights_physical_fragment>`)
    .replace('#include <opaque_fragment>',`
      ${quay?`
        float porosity=surfaceField.g*(.55+.45*rvNoise(street*7.));
        outgoingLight*=1.-porosity*vec3(.24,.28,.31)*(.65+.9*rvWet);
        float bounce=surfaceField.r*(1.-rvLate)*(1.-.6*rvWet);
        outgoingLight+=diffuseColor.rgb*vec3(.43,.29,.17)*bounce;
      `:''}
      if(rvLate>.0){
        vec2 delta=rvPoint-rvCar.xy;
        float side=abs(dot(delta,rvCar.zw))-.78;
        float rear=dot(delta,vec2(-rvCar.w,rvCar.z));
        outgoingLight+=rvLate*vec3(.23,.009,.002)*exp(-side*side*4.-abs(rear-2.46)*1.5)*(.5+waterFilm);
        ${quay?`
          float along=mod(rvPoint.x-2495.+10.,20.)-10.;
          float across=rvPoint.y-1398.+(rvPoint.x-2495.)*.064;
          float lamp=exp(-.054*(along*along+1.23*across*across))*step(2487.,rvPoint.x)*step(rvPoint.x,2724.);
          // Intersect the reflected view ray with the height of the twin lamps.
          // Rough water stretches the highlight along the viewing direction.
          if(waterFilm>.025){
            vec2 sight=rvPoint-cameraPosition.xz;
            float eyeHeight=max(.6,cameraPosition.y-1.23);
            vec2 hit=rvPoint+sight*(4.83/eyeHeight);
            float station=2495.+20.*clamp(floor((hit.x-2495.)/20.+.5),0.,11.);
            vec2 miss=hit-vec2(station,1398.-(station-2495.)*.064);
            miss.x-=sign(miss.x)*.6;
            float range=length(sight);
            vec2 axis=sight/max(.01,range);
            float streak=dot(miss,axis)/(.86+.54*range);
            float lateral=dot(miss,vec2(-axis.y,axis.x))/(.27+.055*range);
            float glint=exp(-streak*streak-lateral*lateral)*(1.-smoothstep(15.,52.,range));
            float broken=.57+.65*grit+.29*wear;
            outgoingLight+=vec3(1.,.53,.18)*glint*waterFilm*rvLate*1.48*broken;
            // Project the reflected ray through two heights of the shopfronts.
            // Sample the same metre-aligned light field as the dry paving;
            // an alley between two buildings stays dark in its reflection.
            vec2 path=vec2(sight.x,-sight.y-.069*sight.x)/eyeHeight;
            vec2 uv0=vec2(street.x+1.,street.y);
            vec2 jitter=vec2(grit-.5,wear-.5)*(.21+.025*range);
            vec2 lower=(uv0+path*1.18+jitter)/vec2(308.,32.);
            vec2 upper=(uv0+path*2.08+jitter)/vec2(308.,32.);
            vec2 midPane=mix(lower,upper,.5);
            float spill=texture2D(quayField,lower).r*.32*(1.-smoothstep(.93,1.,lower.y))
              +texture2D(quayField,midPane).r*.49*(1.-smoothstep(.93,1.,midPane.y))
              +texture2D(quayField,upper).r*.61*(1.-smoothstep(.93,1.,upper.y));
            float facing=smoothstep(.08,.55,-axis.y)*(1.-smoothstep(20.,46.,range));
            outgoingLight+=vec3(1.,.46,.14)*spill*facing*broken*rvLate*waterFilm*.46;
          }
          float cafe=surfaceField.r*(1.-.42*surfaceField.g);
          outgoingLight+=rvLate*(lamp*1.23+cafe*2.43)*vec3(1.,.52,.21)*(diffuseColor.rgb+.06+waterFilm*.16);
        `:''}
      }
      #include <opaque_fragment>
      gl_FragColor.a=1.-.91*waterFilm;`)
}

// The first capture fills all six faces. In motion, update a face per frame
// from one fixed point, publishing the filtered environment only on completion.
export function coachwork(scene:T.Scene,root:T.Group,walker:T.Object3D,marker:T.Object3D,renderer:T.WebGLRenderer,small:boolean){
  const lamps=headlights(scene,small,(x,z)=>imperia.height(x,z))
  function finishCar(root:T.Group){
    const shell=root.getObjectByName('Coachwork') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
    const glass=root.getObjectByName('Glazing') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
    const coat=shell.material
    coat.envMapIntensity=1.04
    glass.material.roughness=.064;glass.material.envMapIntensity=1.48
    glass.material.opacity=.44
    return {coat,glass}
  }
  const lampo=finishCar(root)
  let active=lampo
  const probe=small||!renderer.extensions.has('EXT_color_buffer_float')?null:
    new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType})
  const camera=probe&&new T.CubeCamera(.32,4900,probe)
  const last=new T.Vector3(Infinity,0,0)
  let evening=false,wet=false,face=0,lightLevel=-1
  return {
    select(body?:T.Group){
      active=body?finishCar(body):lampo
      last.x=Infinity;face=0
    },
    update(v:Visit,dusk:boolean,rain:boolean,ultra:boolean,level:number){
      const f=selected(v)
      const zones=crush(v)
      const beam=zones?Number(zones[1]<=.58)-Number(zones[0]<=.58):0
      const failed=zones&&zones[0]>.58&&zones[1]>.58
      lamps.update(root,!!f?.bike,v.driving&&dusk&&!f?.air&&!f?.boat&&!f?.pedal&&!failed&&damage(v)<100,beam)
      if(f&&f.category!=='Cars')return
      if(!camera||!probe||!v.driving)return
      const moving=Math.abs(v.car.speed)>.15
      if(moving&&!ultra)return
      const distance=last.distanceTo(root.position)
      const cut=distance>125||rain!==wet||evening!==dusk
      if(!face&&!cut&&distance<(moving?46:24)&&Math.abs(level-lightLevel)<.22)return
      const old=renderer.shadowMap.autoUpdate,visible=marker.visible,walking=walker.visible
      const target=renderer.getRenderTarget()
      root.visible=walker.visible=marker.visible=false
      if(!face||cut){
        camera.position.copy(root.position);camera.position.y+=1.38
        camera.updateMatrixWorld()
        last.copy(root.position);evening=dusk;wet=rain;lightLevel=level
      }
      try{
        renderer.shadowMap.autoUpdate=false
        if(cut||!ultra||camera.coordinateSystem===null){
          camera.update(renderer,scene)
          face=0
        }else{
          renderer.setRenderTarget(probe,face)
          renderer.render(scene,camera.children[face] as T.Camera)
          face=(face+1)%6
          if(face)return
          probe.texture.needsPMREMUpdate=true
        }
        active.coat.envMap=active.glass.material.envMap=probe.texture
      }finally{
        renderer.setRenderTarget(target)
        renderer.shadowMap.autoUpdate=old;root.visible=true;marker.visible=visible;walker.visible=walking
      }
    },
    dispose(){probe?.dispose();lamps.dispose()}
  }
}
