import * as T from 'three'

// Only the central angler uses this wardrobe. Keep the rig and the index
// order intact for the rod constraints, eyelids and reduced crowd mesh.
export function weatheredAngler(mesh:T.SkinnedMesh){
  const g=mesh.geometry
  const head=mesh.skeleton.bones.findIndex(b=>b.name==='Head')
  const {position:p,uv,color}=g.attributes
  const smooth=T.MathUtils.smoothstep
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(x)
    const region=-uv.getY(i)
    if(region===3){
      const grey=.12+color.getX(i)*3.1
      color.setXYZ(i,grey,grey*.97,grey*.89)
      p.setY(i,y-.019*smooth(y,1.67,1.79))
    }else if(region===1&&y>1.54&&g.attributes.skinIndex.getX(i)===head){
      uv.setX(i,1)
      const beard=(1-smooth(y,1.579,1.603))*smooth(-z,.015,.1)
      p.setXYZ(i,x*(1+.082*beard),y-.009*beard,z-.008*beard)
      if(y>1.66&&y<1.673&&z<-.089&&color.getX(i)<.12)p.setZ(i,z+.006)
    }else if(region===0&&y>.94){
      if(y>1.491&&a<.124){
        p.setXYZ(i,x*.66,y-.006,z*.59)
        continue
      }
      const belly=(1-smooth(a,.155,.19))*(1-smooth(Math.abs(y-1.11),.035,.25))
      p.setXYZ(i,x*(1+.07*belly),y,z-.027*belly*smooth(-z,0,.11))
    }
  }
}

export function anglerMaterial(source:T.MeshStandardMaterial,atlas:T.Texture){
  atlas.colorSpace=T.SRGBColorSpace
  const mat=source.clone()
  mat.customProgramCacheKey=()=> 'angler'
  mat.onBeforeCompile=(s,r)=>{
    source.onBeforeCompile(s,r)
    s.uniforms.anglerAtlas={value:atlas}
    const rest='varying vec3 anglerPoint;\n'
    s.vertexShader=rest+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      anglerPoint=position;`)
    s.fragmentShader=rest+'uniform sampler2D anglerAtlas;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 pA=anglerPoint;
      float aA=abs(pA.x),hA=pA.y;
      if(skinLF>.5&&vMapUv.x>.5&&pA.z<-.01){
        // Left half of the atlas: register mouth, nose and eyes separately.
        float v=hA<1.595?.683+(1.595-hA)*4.84:
                hA<1.618?.54+(1.618-hA)*6.22:
                hA<1.651?.28+(1.651-hA)*7.88:.28+(1.651-hA)*5.35;
        float u=.523-5.62*pA.x;
        vec3 pigment=texture2D(anglerAtlas,vec2(.5*clamp(u,.12,.89),clamp(1.-v,.033,.98))).rgb;
        float beard=1.-smoothstep(1.582,1.61,hA-.036*smoothstep(.03,.074,aA));
        beard*=smoothstep(.021,.055,-pA.z)*(1.-smoothstep(.078,.088,aA));
        vec2 stubble=vec2(.185+.93*pA.z,.211+1.79*(hA-1.6));
        vec3 strands=texture2D(anglerAtlas,clamp(stubble,vec2(.083,.1),vec2(.179,.38))).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,strands*.78,beard);
        diffuseColor.rgb*=1.-.14*smoothstep(1.64,1.685,hA);
        float mask=smoothstep(.053,.102,-pA.z)*(1.-smoothstep(.047,.066,aA));
        float socket=length(vec2((aA-.032)/.019,(hA-1.651)/.0058));
        mask*=smoothstep(.98,1.48,socket)*(1.-smoothstep(1.689,1.706,hA));
        diffuseColor.rgb=mix(diffuseColor.rgb,pigment*.84,.965*mask);
        roughnessFactor=.58+.22*beard;
      }else if(regionLF>3.5){
        diffuseColor.rgb*=1.-.42*smoothstep(1.647,1.656,hA);
      }else if(clothLF>.5&&hA>.17&&!(aA>.23&&hA<1.)){
        // Mirrored repeats stay inside the two fabric swatches on the right.
        bool bib=hA<1.325||(hA<1.49&&abs(aA-.104)<.019);
        bool sleeve=hA>1.015&&aA>.194;
        float strap=1.-smoothstep(.014,.019,abs(aA-.104));
        float buckle=strap*(1.-smoothstep(.007,.009,abs(hA-1.355)))*
          smoothstep(.009,.011,max(abs(aA-.104),1.8*abs(hA-1.355)));
        bool wax=bib&&!sleeve;
        vec2 st=abs(fract((pA.xy+pA.z*vec2(.56,-.27))*vec2(1.6,3.2)+.32)*2.-1.);
        vec3 cloth=texture2D(anglerAtlas,vec2(.516,wax?.016:.516)+.468*st).rgb;
        vec3 dyed=wax?cloth*vec3(.88,.81,.76):cloth*1.35+vec3(.009,.014,.024);
        float hem=1.-smoothstep(.001,.005,abs(hA-1.325));
        diffuseColor.rgb=dyed*(.75+.27*linenLF)*(1.-.4*hem);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.36,.19),buckle);
        roughnessFactor=mix(wax?.48:.91,.34,buckle);
      }`)
  }
  return mat
}
