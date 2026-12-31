import * as T from 'three'
import type {Crush} from './imperiaCareer'

// Preserve a single draw for paint, brightwork and rubber. Classify the
// unlit palette before interpolation, so even white paint can take lacquer.
export function finishVehicle(mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>,paint:number,marine=false){
  const rgb=mesh.geometry.attributes.color,base=new T.Color(paint),sample=new T.Color()
  const timber=new T.Color(0x974921)
  const finish=new Float32Array(rgb.count*3)
  for(let i=0;i<rgb.count;i++){
    sample.fromBufferAttribute(rgb,i)
    const {r,g,b}=sample,light=Math.max(r,g,b)
    const enamel=Math.abs(r-base.r)+Math.abs(g-base.g)+Math.abs(b-base.b)<.00001
    const wood=marine&&Math.abs(r-timber.r)+Math.abs(g-timber.g)+Math.abs(b-timber.b)<.00001
    const chrome=light>.25&&light-Math.min(r,g,b)<.09
    const window=b>r*2&&b>g&&b<.22
    finish[i*3]=enamel?.245:chrome?.19:window?.105:light<.06?.66:.43
    finish[i*3+1]=enamel?.36:chrome?.84:window?.32:.055
    finish[i*3+2]=wood?.64:enamel?.87:window?.98:0
  }
  mesh.geometry.setAttribute('surface',new T.BufferAttribute(finish,3))
  const material=new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:1,clearcoatRoughness:.105,side:mesh.material.side})
  mesh.material.dispose()
  mesh.material=material
  const bonnet=mesh.userData.bonnet
  if(bonnet)material.defines={...material.defines,SCANNED_DECK:1}
  const dents=new T.Vector4()
  mesh.geometry.computeBoundingBox()
  const bounds=mesh.geometry.boundingBox!
  const ends=new T.Vector2(-bounds.min.z,bounds.max.z)
  if(marine)material.defines={...material.defines,MARINE_FINISH:1}
  material.onBeforeCompile=shader=>{
    if(bonnet){
      shader.uniforms.deckFit={value:bonnet}
      shader.uniforms.deckScan={value:mesh.userData.deckScan}
    }
    shader.uniforms.dents={value:dents}
    shader.uniforms.panelEnds={value:ends}
    const varyings='varying vec3 vSurface; varying vec3 vPanel;\n'
    shader.vertexShader=varyings+'attribute vec3 surface;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vSurface=surface;
      vPanel=position;`)
    shader.fragmentShader=varyings+'uniform sampler2D deckScan; uniform vec3 deckFit; uniform vec4 dents; uniform vec2 panelEnds;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #ifdef MARINE_FINISH
          // The grain follows the planks from stern to bow. Fade the
          // narrow pores at distance to avoid sparkling on a moving deck.
          if(abs(vSurface.z-.64)<.01){
            float plank=floor(vPanel.x*6.);
            float u=vPanel.x+.31*vPanel.y+.004*sin(vPanel.z*4.3+plank)+.0017*sin(vPanel.z*12.7);
            float annual=u*350.+plank*19.+.94*sin(73.*u+plank);
            float fine=1.-smoothstep(.001,.008,fwidth(u));
            float fibre=sin(annual)+.6*sin(annual*2.7)+.31*sin(annual*6.4);
            diffuseColor.rgb*=vec3(.86,.76,.66)*(1.+.12*sin(plank*21.)+.108*fine*fibre);
          }
        #endif
        #ifdef SCANNED_DECK
          vec2 uvDeck=vec2((vPanel.z+2.03)/(deckFit.x+2.03),.5+vPanel.x/1.53);
          float panelHeight=deckFit.y+(vPanel.z-deckFit.x)*deckFit.z;
          float bezel=smoothstep(.0,.13,uvDeck.x)*(1.-smoothstep(.85,1.,uvDeck.x));
          bezel*=1.-smoothstep(.3,.47,abs(uvDeck.y-.5));
          bezel*=smoothstep(-.012,.013,vPanel.y-panelHeight)*step(.86,vSurface.z);
          float measured=texture2D(deckScan,uvDeck).r;
          float insert=1.-smoothstep(.43,.75,measured);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.044,.058)*clamp(.24+3.1*measured,.42,1.7),bezel*insert);
        #endif
        vec2 endWear = vPanel.z < 0.0 ? dents.xy : dents.zw;
        float wear=mix(endWear.x,endWear.y,smoothstep(-.64,.64,vPanel.x))
          * smoothstep(.59,.93,abs(vPanel.z)/(vPanel.z<0.?panelEnds.x:panelEnds.y));
        // A dragged contact strips the lacquer along the bumper contour.
        float along=vPanel.x+.71*vPanel.z;
        float across=vPanel.y+.028*sin(3.1*along)+.017*along;
        float band=1.-smoothstep(.012,.139,abs(across-.483));
        float marks=fract(sin(floor(across*233.)*18.57)*1773.);
        float chips=fract(sin(dot(floor(vPanel*vec3(34.,191.,39.)),vec3(2.37,8.17,4.61)))*4375.);
        float fade=1.-smoothstep(.003,.019,fwidth(across));
        float streak=mix(.18,smoothstep(.57,.84,marks+.17*chips),fade);
        float scrape=smoothstep(.08,.51,wear)*band*streak;
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.038),vec3(.31,.28,.24),chips),scrape);
        float roughnessFactor=min(1.,vSurface.x+.32*wear+.18*scrape);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vSurface.y;')
      .replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        material.clearcoat *= vSurface.z*(1.-wear);`)
  }
  return (zones?:Crush)=>zones?dents.fromArray(zones):dents.setScalar(0)
}
