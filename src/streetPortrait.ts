import * as T from 'three'

// Infinite Scan (Lee Perry-Smith). Register chin, upper lip, nose tip and
// brow in bind space. Retain the live eyelids, eyeballs and mouth seam.
export function faceRelief(field:Uint8Array,x:number,y:number,z:number){
  const ax=Math.abs(x),smooth=T.MathUtils.smoothstep
  if(ax>=.069||y<1.552||y>1.706||z>-.064)return 0
  const i=64+x*860,j=(y<1.595?.467+(y-1.595)*2.22:
    y<1.627?.539+(y-1.627)*2.25:.539+(y-1.627)*2.43)-.36
  const v=j*320,a=Math.floor(i),b=Math.floor(v),offset=a+b*128
  const mix=T.MathUtils.lerp
  const depth=mix(mix(field[offset],field[offset+1],i-a),mix(field[offset+128],field[offset+129],i-a),v-b)
  if(depth<10)return 0
  const scanZ=-.116-(.14+depth/1300-.28)*.46
  const socket=Math.hypot((ax-.032)/.019,(y-1.651)/.009)
  const mouth=Math.hypot(x/.024,(y-1.595)/.006)
  const mask=smooth(socket,.92,1.66)*smooth(mouth,.9,1.75)*smooth(-z,.064,.1)*
    smooth(y,1.552,1.572)*(1-smooth(y,1.682,1.706))*(1-smooth(ax,.051,.069))
  return mask*T.MathUtils.clamp(scanZ-z,-.009,.009)
}

// Keep the cast's complexion while transferring measured local contrast.
export function residentFinish(source:T.MeshStandardMaterial,stubble:number,walker:boolean){
  const material=source.clone()
  material.customProgramCacheKey=()=> 'street-portrait'
  material.onBeforeCompile=(s,r)=>{
    source.onBeforeCompile(s,r)
    s.uniforms.stubble={value:stubble}
    s.uniforms.walkerLF={value:walker?1:0}
    s.fragmentShader=s.fragmentShader.replace('float hLF=bindPoint.y;',`
      float hLF=bindPoint.y-walkerLF*.009*smoothstep(1.55,1.699,bindPoint.y);`)
    s.fragmentShader='uniform float stubble,walkerLF;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      float jawLF=(1.-smoothstep(.043,.097,-bindPoint.z))*smoothstep(1.48,1.54,hLF)*(1.-smoothstep(1.56,1.59,hLF));
      diffuseColor.rgb*=1.-.42*jawLF*skinLF;
      float lipLF=(1.-smoothstep(.004,.01,abs(hLF-1.595)))*(1.-smoothstep(.014,.026,axLF));
      float beardLF=(1.-smoothstep(1.607,1.625,hLF))*(1.-lipLF);
      vec3 pigment=clamp(scanLF.rgb/vec3(.69,.401,.316),.065,1.65);
      pigment=mix(pigment,mix(vec3(1.),pigment,.24),beardLF*(1.-stubble));
      vec3 toneLF=mix(vec3(.52,.245,.144),vec3(.29,.12,.064),walkerLF);
      vec3 albedoLF=mix(diffuseColor.rgb,toneLF,.67)*pigment;
      diffuseColor.rgb=mix(diffuseColor.rgb,albedoLF,faceLF);
      float combLF=sin(1780.*bindPoint.x+31.*sin(18.*hLF)+260.*bindPoint.z);
      if(regionLF==3.)diffuseColor.rgb*=.91+.19*combLF;
      roughnessFactor-=faceLF*(.11*lipLF+.09*(1.-smoothstep(.005,.017,axLF)));
      `)
  }
  return material
}
