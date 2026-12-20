import * as T from 'three'

// One simulation minute is an hour on the district clock. Keep manual
// lighting presets stationary. +X is east and the sea lies to the south.
export function daylight(seconds:number,dusk:boolean,cycle:boolean){
  if(!cycle)return {east:0,amber:Number(dusk),direction:new T.Vector3(...(dusk?[-1,.128,.32]:[-.84,.93,.54])).normalize()}
  const hour=(9+seconds/60)%24
  const phase=(hour-6)*Math.PI/12
  const elevation=Math.sin(phase)
  const altitude=Math.max(0,elevation)
  // Keep the fill direction above the horizon during the night. Let the
  // direct light graze the water before the district clock fades it out.
  const amber=1-T.MathUtils.smoothstep(altitude,0,.62)
  const height=.15+1.23*altitude-amber*(.068+.047*T.MathUtils.smoothstep(-elevation,0,.24))
  const direction=new T.Vector3(Math.cos(phase),height,.19+.63*altitude+.13*amber).normalize()
  return {east:T.MathUtils.smoothstep(direction.x,-.82,.82),amber,direction}
}

// The two directional lights share a direction. The second light supplies
// only its depth map. Blend visibility in the near map's outer 18 percent.
export function cascadeChunk(original:string){
  const line=original.split('\n').find(line=>line.includes('getShadow( directionalShadowMap[ i ]'))
  if(!line)throw Error('Three directional shadow chunk changed')
  return original.replace(line,`
    #if NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 0
      if(directLight.visible && receiveShadow){
        vec2 edge=abs(vDirectionalShadowCoord[0].xy-.5)*2.;
        float outer=smoothstep(.82,.99,max(edge.x,edge.y));
        float nearVisibility=1.,farVisibility=1.;
        if(outer<1.)nearVisibility=getShadow(directionalShadowMap[0], directionalLightShadow.shadowMapSize,
          directionalLightShadow.shadowIntensity,directionalLightShadow.shadowBias,directionalLightShadow.shadowRadius,vDirectionalShadowCoord[0]);
        if(outer>0.){
          DirectionalLightShadow wideShadow=directionalLightShadows[1];
          farVisibility=getShadow(directionalShadowMap[1],wideShadow.shadowMapSize,
            wideShadow.shadowIntensity,wideShadow.shadowBias,wideShadow.shadowRadius,vDirectionalShadowCoord[1]);
        }
        directLight.color*=mix(nearVisibility,farVisibility,outer);
      }
    #elif NUM_DIR_LIGHT_SHADOWS != 2
      ${line}
    #endif`)
}

export function stabilize(light:T.DirectionalLight,position:T.Vector3,direction:T.Vector3,right:T.Vector3,up:T.Vector3){
  const texel=2*light.shadow.camera.right/light.shadow.mapSize.x
  const center=light.target.position.copy(position)
  for(const axis of [right,up]){
    const offset=center.dot(axis)
    center.addScaledVector(axis,Math.round(offset/texel)*texel-offset)
  }
  light.position.copy(center).addScaledVector(direction,light.shadow.camera.far/2)
}
