import {expression,type CourierFocus} from './courierFocus'
import * as T from 'three'
import {batch} from './bikes'
import {angle,clamp} from './motion'

// Reshape only the player's copy of the bind mesh. Keep the lid and eye
// vertices together so the blink morph still meets the new cheek profile.
export function tailor(g:T.BufferGeometry){
  const {position:p,uv,color}=g.attributes
  const smooth=T.MathUtils.smoothstep
  const fabric=new Uint8Array(p.count)
  const lace=new T.Color('#977c5a')
  const radial=new T.Vector3(),normal=new T.Vector3()
  let laceVertex=0,hairVertex=0
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),region=-uv.getY(i),a=Math.abs(x)
    const r=color.getX(i),green=color.getY(i)
    let light=1
    if(region===3){
      // A shorter nape, swept parting and an irregular fringe above the brows.
      const front=smooth(-z,.04,.113),side=smooth(a,.046,.09)
      const tip=1-smooth(y,1.687,1.772),top=smooth(y,1.68,1.78)
      const wave=Math.sin(x*104+z*28)*.003+Math.cos(x*185)*.002
      const lift=front*(.002+wave+.011*smooth(x,-.045,.047))*tip
      const part=smooth(y,1.691,1.775)
      const comb=.004*part*Math.sin(36*z+12*x)
      p.setXYZ(i,x*(1-.074*side*tip)-top*.006+comb,y+lift-.013*part,
        z*(1-.084*tip*(1-front))+.012*front*tip-.006*part*front)
      // The scalp grid precedes the seven-row, three-vertex locks in
      // scripts/courier.mjs. Carry a lateral fibre coordinate along each lock.
      const k=hairVertex++-14*36
      if(k>=0){
        const lock=Math.floor(k/21),u=Math.floor(k%21/3)/6
        uv.setX(i,lock*.618+(k%3-1)*.11+.018*Math.sin(u*5+lock))
      }
      const sweep=front*smooth(y,1.67,1.745)
      const curl=Math.sin(58*(y-1.69)+21*x)
      p.setX(i,p.getX(i)+sweep*(.009+.008*curl))
      p.setY(i,p.getY(i)+sweep*(.001-.004*Math.sin(x*59))-.006*smooth(y,1.77,1.80))
      p.setZ(i,p.getZ(i)+sweep*(.006*curl-.005))
      // Blend the ridge facets towards the ellipsoid of the scalp.
      radial.set(x*1.35,y-1.677,(z+.009)*.84).normalize()
      normal.fromBufferAttribute(g.attributes.normal,i).lerp(radial,.71).normalize()
      g.attributes.normal.setXYZ(i,normal.x,normal.y,normal.z)
      // Flatten the swept wedge above the temple, then break up the
      // lower contour without pulling the scalp away from the head.
      const taper=1-smooth(y,1.66,1.745)
      const tips=k<0?0:smooth(k%21,10,20)
      const trim=.004*Math.sin(387*x+137*z)+.002*Math.sin(289*z)
      p.setXYZ(i,p.getX(i)*(1-.045*side),p.getY(i)+.002*top+trim*taper*tips,
        p.getZ(i)+front*(.004*sweep+.003*side)-.004*taper*side)
      light=.49+.33*top
    }else if(region===2&&Math.abs(r-lace.r)<.003&&Math.abs(green-lace.g)<.003){
      // Four braided cords per boot, seven cross sections of six vertices.
      // Bend the existing tubes into pairs of crossed laces on the vamp.
      const k=laceVertex++%168,row=Math.floor(k/42),u=Math.floor(k%42/6)/6
      const span=Math.abs(2*u-1),over=row%2===0
      const level=(row<2?0:2)+(over?u:1-u)
      const arch=1-span*span
      const oldY=.101+row*.012+.003*u+.0085*(1-span)
      const oldZ=-.127+row*.009-.002*(1-span)
      // Sample the toe and instep slopes at the cord height. The outside
      // edge of each boot curves away sooner than its inside edge.
      const vamp=.101+.0105*level
      const depth=-.12+Math.min(0,vamp-.115)*2.12+Math.max(0,vamp-.115)
      const curve=(a>.102?.010:.005)*span**3
      p.setY(i,y-oldY+vamp+(over?.003:0)*arch)
      p.setZ(i,z-oldZ+depth+curve-(over?.006:.003)*arch)
      light=.86+.19*arch
    }else if(region===4){
      // Widen the iris and its limbal ring around the pupil, preserving
      // the eye plane so the glancing morph still tracks the cornea.
      if(r<.12||r>.72){
        const dx=(a-.032)*.16
        p.setXYZ(i,x+Math.sign(x)*dx,y-.00038+.08*(y-1.6521),z+.38*dx)
      }
      // The upper lid overlaps the iris in a relaxed gaze. Keep the
      // tear line and the lid geometry on the same shallow arc.
      const line=1.651+.0785*(a-.032)
      const dy=p.getY(i)-line
      p.setY(i,line+dy*(dy>0?.76:.84)-.00028)
      // Soft shadow under the upper lid, leaving the corneal glint clear.
      light=r>.7?1:1-.18*smooth(r,.12,.55)-.4*smooth(y,1.65,1.655)
    }else if(region===1&&y>.89&&y<1.07&&a>.19){
      // A fuller extensor mass towards the elbow, tapering to the watch.
      const muscle=smooth(y,.91,.989)*(1-smooth(y,1.005,1.055))
      const centre=.278-.16*(y-.93)
      p.setX(i,x+Math.sign(x)*muscle*((a-centre)*.13+.002))
      p.setZ(i,z+muscle*(.13*z+.003))
    }else if(region===1&&y>1.49&&z>0){
      const nape=smooth(y,1.552,1.599)*smooth(z,.01,.054)
      const collar=1-smooth(y,1.514,1.546)
      light=1-.58*nape-.32*collar
    }else if(region===1&&y>1.54&&z<-.045){
      const jaw=(1-smooth(y,1.56,1.621))*smooth(-z,.045,.089)
      const cheek=smooth(y,1.594,1.628)*(1-smooth(y,1.629,1.648))*smooth(a,.017,.041)
      const temple=smooth(a,.036,.057)*(1-smooth(a,.057,.073))
      // Taper the outer brow and ease the straight upper edge.
      if(y>1.66&&y<1.673&&z<-.089&&r<.12){
        p.setY(i,y+temple*(.0012-.52*(y-1.665))+.0007*Math.sin(164*x))
        light=.84+.26*temple
      }
      const chin=1-smooth(a,.013,.047)
      const corner=smooth(a,.008,.023)*(1-smooth(a,.023,.032))*(1-smooth(Math.abs(y-1.595),.002,.013))
      p.setXYZ(i,x*(1+.039*jaw+.021*cheek),p.getY(i)-.004*chin*jaw+corner*(x<0?.0015:.0006),
        z-.004*chin*jaw-.0025*cheek)
      // Recess the brow ridge into its textured arch.
      if(y>1.66&&y<1.673&&z<-.089&&r<.12)p.setZ(i,z+.006)
      // Broaden the chin and soften the break from nose bridge to tip.
      const tip=smooth(-z,.12,.143)*(1-smooth(a,.006,.02))
      p.setZ(i,p.getZ(i)+.004*tip)
      p.setX(i,p.getX(i)*(1+.084*jaw*(1-smooth(y,1.563,1.586))))
      const orbit=1-smooth(Math.abs(y-1.651),.003,.014)
      if(a>.014&&a<.05&&z<-.094){
        const line=1.651+.0785*(a-.032),dy=y-line
        const lid=1-smooth(Math.abs(dy),.005,.011)
        p.setY(i,p.getY(i)-lid*(dy*(dy>0?.32:.16)+.00028))
      }
      // Round the nose tip, narrow the mandibular angle and soften the
      // plane change at the chin. Preserve the authored mouth corners.
      const nose=smooth(-z,.121,.145)*(1-smooth(a,.004,.016))
      p.setZ(i,p.getZ(i)+.0045*nose+.004*jaw*chin)
      p.setX(i,p.getX(i)*(1-.078*jaw*smooth(a,.014,.052)))
      p.setY(i,p.getY(i)+.004*jaw*chin)
      light*=1-.09*orbit*smooth(a,.01,.024)*(1-smooth(a,.043,.058))
    }else if(region<=0){
      // Preserve the material identity through wardrobe colour changes.
      if(y>.94&&r>green*2.77)fabric[i]=1
      else if(y<1.02&&r>green&&r<green*1.41)fabric[i]=2
      if(fabric[i]===1&&y>1.46){
        const lining=(1-smooth(Math.hypot(x,z+.008),.076,.105))*smooth(y,1.495,1.518)
        p.setX(i,x*(1-.26*lining))
        const opening=(1-smooth(a,0,.104))*smooth(-z,.03,.095)*smooth(y,1.46,1.508)
        p.setY(i,y-.032*opening)
        p.setZ(i,z*(1-.26*lining)-.005*opening)
      }
      if(fabric[i]===1){
        const shoulder=smooth(y,1.22,1.39)*(1-smooth(y,1.40,1.48))*smooth(a,.14,.26)
        const waist=(1-smooth(Math.abs(y-1.13),.01,.16))*(1-smooth(a,.155,.194))
        p.setX(i,p.getX(i)-Math.sign(x)*(.009*shoulder+.008*waist*smooth(a,.08,.16)))
        p.setY(i,p.getY(i)-.014*shoulder)
      }else if(fabric[i]===2&&y<.56){
        const calf=1-smooth(Math.abs(y-.384),.014,.125)
        const ankle=1-smooth(Math.abs(y-.243),.012,.098)
        p.setX(i,x+(x-Math.sign(x)*.102)*(.045*calf-.088*ankle))
        p.setZ(i,z+.009*calf-.064*ankle*z)
      }
      // Contact darkening beneath the strap, the shoulder seam and the cuffs.
      const strap=Math.abs(x-(y-1.31)*.686)
      const back=smooth(z,.075,.132)*(1-smooth(a,.16,.22))
      const strapShadow=(1-smooth(strap,.021,.051))*back*smooth(y,1,1.13)*(1-smooth(y,1.4,1.47))
      const yoke=(1-smooth(Math.abs(y-1.37),.002,.021))*back
      const inner=smooth(a,.14,.196)*(1-smooth(a,.2,.26))*(1-smooth(y,1.29,1.42))
      light=1-.29*strapShadow-.17*yoke-.28*inner
    }
    if(region===1&&y>1.49){
      const throat=(1-smooth(y,1.541,1.6))*(1-smooth(-z,.049,.097))
      const neckShadow=smooth(y,1.501,1.553)*(1-smooth(y,1.558,1.617))
      const ear=smooth(a,.07,.084)*(1-smooth(Math.abs(z+.009),.016,.031))
      p.setX(i,p.getX(i)*(1-.076*throat)-Math.sign(x)*ear*.002)
      p.setZ(i,p.getZ(i)+.005*throat)
      light*=1-.31*neckShadow-.11*ear
    }
    if(light!==1)color.setXYZ(i,color.getX(i)*light,color.getY(i)*light,color.getZ(i)*light)
  }
  g.setAttribute('garment',new T.BufferAttribute(fabric,1))
}

// Rest coordinates keep beard grain, washed canvas and rain stains attached
// to the same point on the moving skin. Reuse the existing linen samplers.
const clothBends=new WeakMap<T.Material,T.Vector4>()
export function courierSurface(source:T.MeshStandardMaterial,face:T.Texture|null,profile:T.Texture|null,wear:T.Texture|null){
  const mat=source.clone(),damp={value:0}
  const bends=new T.Vector4(0,0,0,0)
  clothBends.set(mat,bends)
  mat.customProgramCacheKey=()=>`courier-canvas-${!!face}-${!!profile}-${!!wear}`
  mat.onBeforeCompile=(s,r)=>{
    source.onBeforeCompile(s,r)
    if(wear){
      s.uniforms.wearLF={value:wear}
      s.fragmentShader='uniform sampler2D wearLF;\n'+s.fragmentShader
    }
    if(profile){
      s.uniforms.profileLF={value:profile}
      s.fragmentShader='uniform sampler2D profileLF;\n'+s.fragmentShader
    }
    if(face){
      s.uniforms.portraitLF={value:face}
      s.fragmentShader='uniform sampler2D portraitLF;\n'+s.fragmentShader
    }
    s.uniforms.coatWet=damp
    s.uniforms.clothBend={value:bends}
    const surface='varying vec3 restPoint; varying float panel;\n'
    s.vertexShader=surface+'attribute float garment;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      restPoint=position;panel=garment;`)
    s.fragmentShader=surface+'uniform vec4 clothBend; uniform float coatWet;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 site=restPoint;
      float widthLF=max(length(dFdx(site)),length(dFdy(site)));
      float fineLF=1.-smoothstep(.001,.006,widthLF);
      float relief=0.;
      float ax=abs(site.x);
      float grain=texture2D(map,site.xy*3.4+site.z*vec2(1.7,-2.3)).r;
      float stain=smoothstep(.15,.43,texture2D(map,site.xy*.63+site.z*.54).r);
      if(clothLF>.5){
        float shoulder=smoothstep(1.27,1.48,site.y);
        float hem=1.-smoothstep(.1,.42,site.y);
        float exposure=clamp(.24+.54*shoulder+.31*hem+.32*stain,0.,1.);
        diffuseColor.rgb*=.79+.27*stain+.19*grain;
        diffuseColor.rgb*=1.-coatWet*exposure*.43;
        roughnessFactor=mix(roughnessFactor,.41,coatWet*exposure);
        if(panel>.5){
          // Broad pulls fan out from the belt, with tighter folds at the
          // knee and elbow. Rest space keeps the ridges on the moving cloth.
          bool jacket=panel<1.5;
          float sleeve=smoothstep(.16,.224,ax);
          float bend=jacket?mix(1.16,1.136,sleeve):.515;
          float offset=site.y-bend;
          float bunch=exp(-offset*offset*(jacket?45.:87.));
          float diagonal=site.y+.34*ax+.21*site.z+.009*sin(35.*site.x+19.*site.z);
          float ridge=sin(97.*diagonal+1.6*sin(27.*diagonal+23.*site.x));
          float fold=bunch*(.68*ridge+.32*sin(164.*(site.y-.39*site.x)+36.*site.z));
          // Compress the inside of a bent joint and pull the outer panel
          // smooth. Use the actual rig so changes of pace keep the folds in sync.
          vec2 flex=site.x<0.?clothBend.xz:clothBend.yw;
          float compression=jacket?sleeve*flex.x:flex.y;
          float insideFold=smoothstep(-.046,.044,jacket?-site.z:site.z);
          float crease=sin(offset*(139.+43.*compression)+57.*ax+23.*site.z);
          fold=mix(fold,insideFold*crease*1.35,compression*bunch);
          // Paired back yoke stitches, worn cuff edges and a diagonal twill.
          float backPanel=jacket?smoothstep(.07,.135,site.z)*(1.-sleeve):0.;
          float yoke=abs(site.y-1.386+.028*ax);
          float doubleRow=backPanel*(1.-smoothstep(.0007,.0024,abs(yoke-.005)));
          float edgeY=jacket?mix(.967,1.108,sleeve):.164;
          float abrasion=1.-smoothstep(.002,.021,abs(site.y-edgeY));
          float twill=sin(2510.*(site.y+.56*site.x-.39*site.z))*(1.-smoothstep(.00042,.0012,widthLF));
          diffuseColor.rgb*=1.+.042*twill+.18*abrasion-.21*doubleRow;
          diffuseColor.rgb+=vec3(.089,.057,.032)*doubleRow*fineLF*smoothstep(-.32,.1,sin(812.*site.x));
          float seamDist=jacket?abs(ax-.017):abs(site.z-.014);
          float seamArea=jacket?smoothstep(.088,.13,-site.z)*(1.-smoothstep(1.4,1.46,site.y)):smoothstep(.14,.18,ax);
          float seam=seamArea*(1.-smoothstep(.0008,.0038,seamDist));
          float stitch=seam*fineLF*smoothstep(-.4,.15,cos(865.*site.y));
          vec2 pocket=abs(vec2(ax-.089,site.y-1.324))-vec2(.055,.058);
          float piping=abs(max(pocket.x,pocket.y));
          float flap=jacket?smoothstep(.129,.144,-site.z)*(1.-smoothstep(.0008,.003,piping)):0.;
          seam=max(seam,flap);
          stitch+=flap*fineLF*smoothstep(-.4,.15,cos(865.*(site.y+ax)));
          relief=.0023*fold-.00125*seam-.00065*doubleRow+.000048*twill;
          diffuseColor.rgb*=1.+.14*fold-.29*seam+.39*stitch;
          roughnessFactor=clamp(roughnessFactor-.045*fold,.29,1.);
        }
      }else if(skinLF>.5&&site.y<1.07){
        float wrist=1.-smoothstep(.001,.006,abs(site.y-.875));
        float joint=1.-smoothstep(.002,.009,abs(site.y-.804));
        float tendon=sin(313.*site.z+32.*site.y)*smoothstep(.286,.31,ax);
        float nail=smoothstep(.42,.59,vMapUv.x);
        diffuseColor.rgb*=vec3(.94,.88,.86)*(.92+.19*grain-.09*wrist+.039*tendon);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.99,.88,.84),joint);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.29,.21),.82*nail);
        roughnessFactor=.58-.21*nail;
        relief=.00044*nail+.00032*tendon-.00025*wrist;
      }else if(skinLF>.5&&site.y>1.54&&site.z<-.018){
        float jaw=site.y-.037*pow(ax*12.,2.)-.014*smoothstep(.047,.075,ax);
        float beard=1.-smoothstep(1.582,1.606,jaw+.006*(grain-.28));
        float lip=1.-smoothstep(.003,.011,abs(site.y-1.595));
        beard*=1.-lip*(1.-smoothstep(.018,.031,abs(site.x)));
        beard*=smoothstep(.027,.083,-site.z)*(1.-smoothstep(.069,.084,abs(site.x)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.039,.023,.016),beard*(.59-.67*grain));
        float cheek=1.-smoothstep(.004,.027,length(vec2(abs(site.x)-.044,site.y-1.632)));
        diffuseColor.rgb*=mix(vec3(1.09,1.015,.97),vec3(.98,1.12,1.06),cheek)*(.94+.22*grain);
        vec2 mouth=vec2(site.x,(site.y-1.595-.0012*smoothstep(.008,.021,ax))*3.35);
        float edge=smoothstep(.015,.024,length(mouth));
        float mouthArea=(1.-smoothstep(.019,.028,ax))*(1.-smoothstep(.004,.012,abs(site.y-1.595)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.255,.108,.065),mouthArea*edge*.78);
        float lowerLip=(1.-edge)*(1.-smoothstep(.0007,.003,abs(site.y-1.5925)));
        vec3 cell=fract(floor(site*910.)*vec3(.1031,.103,.0973));
        cell+=dot(cell,cell.yzx+33.33);
        float pore=fract((cell.x+cell.y)*cell.z);
        diffuseColor.rgb*=1.+.25*lowerLip+fineLF*(pore-.5)*(.06+.36*beard);
        float nose=(1.-smoothstep(.006,.017,ax))*smoothstep(1.61,1.624,site.y)*(1.-smoothstep(1.642,1.659,site.y));
        float brow=(1.-smoothstep(.001,.013,abs(site.y-1.664)))*smoothstep(.008,.02,ax);
        diffuseColor.rgb*=1.-.17*brow;
        roughnessFactor=.54+.17*beard-.135*nose-.088*lowerLip;
        ${face?`
        // Register the frontal albedo to the chin, lip seam, nostrils and
        // pupils in bind space. Fade to procedural stubble around the jaw.
        float h=site.y;
        float v=h<1.595?.712+(1.595-h)*4.65:
                h<1.618?.582+(1.618-h)*5.65:
                h<1.651?.38+(1.651-h)*6.12:.38+(1.651-h)*4.72;
        float u=.516-.009*smoothstep(1.619,1.66,h)-site.x*4.78;
        vec3 pigment=texture2D(portraitLF,vec2(u,1.-v)).rgb;
        float coverage=smoothstep(.058,.098,-site.z)*(1.-smoothstep(.049,.071,ax));
        coverage*=smoothstep(1.545,1.561,h)*(1.-smoothstep(1.696,1.712,h));
        // Keep the animated lids and the actual eyeballs free of baked eyes.
        float socket=length(vec2((ax-.032)/.016,(h-1.651)/.0048));
        coverage*=smoothstep(1.,1.46,socket);
        coverage*=smoothstep(.035,.17,diffuseColor.r);
        diffuseColor.rgb=mix(diffuseColor.rgb,pigment*vec3(.79,.76,.71),coverage*.89);
        // Preserve the diffuse red in thin tissue, but separate dry
        // beard stubble and the smoother, slightly oily forehead.
        float templeLF=smoothstep(.04,.073,ax);
        float flushLF=(cheek+.54*nose)*(1.-templeLF);
        diffuseColor.rgb*=1.+vec3(.048,-.037,-.023)*flushLF;
        float foreheadLF=smoothstep(1.666,1.682,h)*(1.-templeLF);
        roughnessFactor=clamp(roughnessFactor-.085*foreheadLF+.058*(pore-.5)*fineLF,.33,.79);
        relief=coverage*fineLF*(.00019*(pigment.g-.2)+.000035*(pore-.5));
        `:''}
      }else if(skinLF>.5&&site.y>1.536&&site.z>.018){
        float hairline=1.573+.024*abs(site.x)*12.+.004*grain;
        float fade=smoothstep(hairline-.024,hairline+.018,site.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.019,.012)*(.72+grain),fade*.87);
      }else if(abs(regionLF-3.)<.25){
        float strand=.044*vMapUv.x+.001*sin(68.*site.z+32.*site.y);
        float fibre=sin(2140.*strand+.68*sin(381.*strand))*fineLF;
        float roots=1.-smoothstep(1.62,1.758,site.y);
        diffuseColor.rgb*=(.86+.44*grain+.15*fibre)*(1.-.26*roots);
        roughnessFactor=.58+.09*roots-.07*fibre-.21*coatWet;
      }else if(abs(regionLF-2.)<.25){
        float sole=1.-smoothstep(.029,.034,site.y);
        float welt=1.-smoothstep(.002,.005,abs(site.y-.037));
        float toe=smoothstep(.135,.19,-site.z)*smoothstep(.039,.065,site.y);
        float wear=smoothstep(.16,.49,grain)*(.29+.71*stain);
        float crease=sin(450.*site.z+70.*ax)*smoothstep(.064,.094,site.y)*(1.-smoothstep(.009,.029,abs(site.z+.132)));
        float groove=sole*(1.-smoothstep(.012,.024,site.y))*smoothstep(.5,.91,sin(232.*site.z+35.*ax));
        float wax=welt*fineLF*smoothstep(-.26,.24,sin(695.*site.z+431.*ax));
        float row=clamp(floor((site.y-.101)/.0105+.5),0.,3.);
        vec2 cord=vec2(abs(ax-.102)-.033,(site.y-.101-.0105*row)*1.58);
        float ring=length(cord);
        float eyelet=smoothstep(.087,.103,-site.z)*(1.-smoothstep(.005,.0064,ring))*fineLF;
        float brass=eyelet*smoothstep(.0022,.0038,ring);
        relief=.00077*crease-.0012*groove+.0009*brass;
        roughnessFactor=.49+.29*sole-.12*toe-.19*coatWet;
        diffuseColor.rgb*=.94+.34*grain-.23*coatWet+.12*crease-.49*groove+.42*wax;
        diffuseColor.rgb+=vec3(.073,.051,.035)*wear*(toe+.44*sole);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016,.01,.006),eyelet);
        diffuseColor.rgb+=vec3(.32,.204,.082)*brass;
        roughnessFactor=mix(roughnessFactor,.31,brass);
      }
      ${wear?`
      // Mirror within each atlas tile. Use the uncorrected red channel as
      // a detail mask so wardrobe dyes and wet darkening remain intact.
      bool bootLF=abs(regionLF-2.)<.25;
      if((panel>.5||bootLF)&&widthLF<.015){
        vec2 plane=bootLF?vec2(site.x+.61*site.y,site.z-.58*site.y):
                         site.xy+site.z*vec2(.65,-.42);
        vec2 tile=bootLF?vec2(0.,0.):vec2(step(1.5,panel),.5);
        vec2 local=abs(fract(plane*1.76+.27)*2.-1.);
        float value=texture2D(wearLF,tile+.015+.47*local).r;
        float mean=bootLF?.27:(panel<1.5?.66:.335);
        float detail=clamp((value-mean)*2.65,-.46,.65)*(1.-smoothstep(.004,.015,widthLF));
        diffuseColor.rgb*=1.+detail;
        diffuseColor.rgb+=vec3(.043,.029,.019)*max(0.,detail);
        relief+=detail*.00034;
        roughnessFactor=clamp(roughnessFactor+.1*detail,.22,1.);
      }
      `:''}
      ${profile?`
      // The side reference spans both temples. Stop before its eye and
      // blend into the frontal projection, even when the head turns.
      if(skinLF>.5&&site.y>1.54&&ax>.048){
        float sideWeight=smoothstep(.048,.074,ax)*smoothstep(-.105,-.069,site.z);
        sideWeight*=1.-smoothstep(.004,.036,site.z);
        sideWeight*=smoothstep(1.548,1.574,site.y);
        float ear=length(vec2((site.z+.009)/.023,(site.y-1.628)/.035));
        float earWeight=smoothstep(.073,.086,ax)*(1.-smoothstep(.75,1.15,ear));
        sideWeight=max(sideWeight,earWeight);
        vec2 sideUV=vec2(.376-3.78*site.z,.47+4.4*(site.y-1.628));
        sideUV=mix(sideUV,vec2(.395-5.22*(site.z+.009),.466+4.64*(site.y-1.628)),earWeight);
        vec3 temple=texture2D(profileLF,sideUV).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,temple*vec3(.77,.73,.695),.94*sideWeight);
      }else if(abs(regionLF-3.)<.25){
        // Sample along the locks rather than across the head.
        vec2 curls=vec2(.26+1.32*(site.y-1.68),.79+.092*sin(vMapUv.x*6.28));
        vec3 locks=texture2D(profileLF,curls).rgb;
        diffuseColor.rgb=diffuseColor.rgb*.55+locks*.51;
        roughnessFactor+=.115;
      }
      // Wrap a clean strip of the profile under the jaw. Fade into
      // the beard and nape before reaching the ear projection.
      if(skinLF>.5&&site.y>1.49&&site.y<1.587){
        float v=clamp((site.y-1.495)*14.,0.,1.);
        float blend=(1.-smoothstep(1.543,1.587,site.y))*smoothstep(-.097,-.052,site.z);
        vec3 neckLF=texture2D(profileLF,vec2(.364-1.39*site.z+.3*ax,.026+.073*v)).rgb;
        float cord=1.-smoothstep(.0,.012,abs(site.z+.052-.044*v));
        float jawHeight=1.542+.019*smoothstep(-.067,.035,site.z);
        float shade=.52+.26*smoothstep(1.512,1.536,site.y)-.45*smoothstep(jawHeight-.019,jawHeight+.006,site.y);
        shade+=.09*cord*smoothstep(.02,.05,ax)+.048*(grain-.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,neckLF*shade,.81*blend);
        roughnessFactor=mix(roughnessFactor,.59,blend);
      }
      `:''}
      `).replace('#include <clearcoat_normal_fragment_begin>',`
      // Keep the eye socket in shadow beneath the brow. The existing
      // reflection pass still supplies the corneal catchlights.
      if(regionLF>3.5){
        float lid=smoothstep(-.65,.53,irisXY.y);
        float canthus=smoothstep(1.52,2.77,abs(irisXY.x));
        if(opticalLF.z<0.){
          diffuseColor.rgb*=vec3(.67,.62,.58)*(1.-.49*lid);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.137,.049,.033),canthus*.68);
          roughnessFactor=.39;
        }else{
          float radial=1.-smoothstep(.79,.99,eyeRadius);
          diffuseColor.rgb*=vec3(.92,.55,.31)*(.56+.44*radial);
          roughnessFactor=.22;
        }
      }
      // Add the relief gradient to the linen normal after skinning.
      vec3 dxLF=dFdx(-vViewPosition),dyLF=dFdy(-vViewPosition);
      vec3 alongLF=cross(dyLF,normal),acrossLF=cross(normal,dxLF);
      float detLF=dot(dxLF,alongLF);
      vec3 gradientLF=dFdx(relief)*alongLF+dFdy(relief)*acrossLF;
      normal=normalize(normal-sign(detLF)*gradientLF/max(abs(detLF),1.e-9));
      #include <clearcoat_normal_fragment_begin>`)
  }
  return {mat,damp}
}

// Six seven-sided sections per digit in scripts/courier.mjs, tip to palm.
// Keep the right hand's extra root section and both thumbs on the bind rig.
// Dimensions are in millimetres. Rotate each section across the finger,
// otherwise the tips collapse into blades as the hand uncurls.
function shapeDigits(mesh:T.SkinnedMesh,open:T.BufferAttribute){
  const g=mesh.geometry,{position,skinIndex,uv,normal}=g.attributes
  const close=g.morphAttributes.position!.find(a=>a.name==='Close grip')!
  const relaxed=[
    [284,744,-.62,2.6],[286,747,-.58,6.6],[292,758,-.44,7.8],
    [299,777,-.23,8.7],[302,799,.04,9.6],[296,822,.22,9.8]
  ]
  const curled=[
    [274,805,-3.04,2.6],[274,794,-2.76,6.6],[281,786,-2.18,7.8],
    [294,782,-1.54,8.7],[307,787,-.66,9.6],[311,805,.13,9.8]
  ]
  for(const side of [-1,1]){
    const right=side>0
    const bone=mesh.skeleton.bones.findIndex(b=>b.name===(right?'HandR':'HandL'))
    const target=right?open:close
    for(let i=0;i<position.count;i++){
      if(skinIndex.getX(i)!==bone)continue
      const finger=Math.round((position.getZ(i)+.033)/.02)
      if(finger<0||finger>3)continue
      const offset=[9,0,5,17][finger]
      if(Math.abs(position.getY(i)*1000-(right?805:746+offset))>.01||
         Math.abs(position.getX(i)*1000-(right?277:-270))>.01)continue
      for(let j=0;j<6;j++){
        const [x,y,angle,r]=relaxed[j],[cx,cy,bend]=curled[j]
        const weight=1-j/5,scale=[.96,1,.95,.83][finger]
        for(let k=0;k<7;k++){
          const index=i+j*7+k,t=k*Math.PI*2/7,c=side*Math.cos(t),s=Math.sin(t)
          const radial=r*scale*c
          const z=-33+20*finger+r*scale*s
          const freeX=side*(x+radial*Math.cos(angle))
          const freeY=y+radial*Math.sin(angle)+offset*weight
          const freeZ=z+(finger-1.5)*1.6*weight
          const heldX=side*(cx+radial*Math.cos(bend))
          const heldY=cy+radial*Math.sin(bend)
          const factor=side*.001
          if(right)position.setXYZ(index,heldX*.001,heldY*.001,z*.001)
          else position.setXYZ(index,freeX*.001,freeY*.001,freeZ*.001)
          target.setXYZ(index,(freeX-heldX)*factor,(freeY-heldY)*factor,(freeZ-z)*factor)
          normal.setXYZ(index,side*c*Math.cos(angle),c*Math.sin(angle),s)
          // Reserve the unused U channel of bare skin for the nail bed.
          uv.setX(index,j<3?Math.max(0,c)*[.36,1,.56][j]:0)
        }
      }
      i+=41
    }
  }
}

export function courierTargets(mesh:T.SkinnedMesh){
  const g=mesh.geometry,{position:p,uv}=g.attributes
  const open=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const effort=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const smile=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const squint=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const glance=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const blink=g.morphAttributes.position!.find(a=>a.name==='Blink')!
  shapeDigits(mesh,open)
  const smooth=T.MathUtils.smoothstep
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const eye=uv.getY(i)===-4
    if(eye){
      // The whites stay fixed. Move iris, pupil and catchlight together
      // along the tilted eye patch, mirrored around the bridge.
      const red=g.attributes.color.getX(i)
      if(red<.12||red>.72)glance.setXYZ(i,.0036,Math.sign(x)*.00028,Math.sign(x)*.00136)
    }
    if(eye||uv.getY(i)===-1&&y>1.635){
      squint.setXYZ(i,0,.37*blink.getY(i),.37*blink.getZ(i))
    }
    if(uv.getY(i)===-1&&y>1.53&&z<-.065){
      const a=Math.abs(x)
      const brow=smooth(y,1.656,1.664)*(1-smooth(y,1.669,1.682))*(1-smooth(a,.024,.054))
      const jaw=(1-smooth(y,1.588,1.603))*(1-smooth(a,.028,.068))
      const lip=(1-smooth(Math.abs(y-1.595),.002,.01))*(1-smooth(a,.01,.024))
      const corner=smooth(a,.004,.021)*(1-smooth(a,.021,.039))*(1-smooth(Math.abs(y-1.595),.003,.022))
      const cheek=(1-smooth(Math.abs(a-.04),.002,.027))*(1-smooth(Math.abs(y-1.628),.002,.018))
      smile.setXYZ(i,.0037*Math.sign(x)*corner,(x>0?.0027:.0037)*corner+.0033*cheek+.0016*brow,-.0018*cheek)
      squint.setY(i,squint.getY(i)-.0028*brow+.0015*cheek)
      effort.setXYZ(i,-Math.sign(x)*.002*brow,-.004*brow-.006*jaw-.002*lip,.002*jaw)
    }
  }
  open.name='Relax fingers'
  effort.name='Exertion'
  smile.name='Smile'
  squint.name='Squint'
  glance.name='Glance'
  g.morphAttributes.position!.push(open,effort,smile,squint,glance)
}

// A single draw attached to the existing shoulder strap at the left hip.
function dispatchBag(hips:T.Object3D){
  const b=batch(),hide=0x533523,edge=0x33231c,brass=0xb08a50,canvas=0x526154
  b.box(edge,.323,.232,.093,0,-.078,0,.026)
  b.box(canvas,.316,.213,.088,0,-.08,.015,.022)
  b.box(hide,.325,.12,.038,0,-.019,.051,.017)
  b.box(0x714931,.31,.013,.018,0,-.067,.066,.005)
  for(const side of [-1,1]){
    const x=side*.105
    b.box(edge,.036,.16,.015,x,-.085,.067,.006)
    b.box(0x895532,.026,.153,.015,x,-.082,.071,.004)
    for(const sign of [-1,1]){
      b.box(brass,.043,.005,.006,x,-.091+.017*sign,.081)
      b.box(brass,.005,.038,.006,x+sign*.019,-.091,.081)
    }
    b.box(brass,.005,.026,.006,x,-.084,.084)
    b.box(hide,.027,.059,.084,.144*side,-.16,.025,.009)
  }
  b.box(edge,.079,.037,.006,0,-.016,.071,.003)
  b.box(brass,.052,.009,.005,0,-.016,.076)
  for(let i=0;i<20;i++)b.box(0xc49b68,.009,.0016,.002,(i-9.5)*.014,-.056,.071)
  const bag=b.add(hips,.72,.08)
  bag.name='Dispatch bag'
  return bag
}

export function courierMotion(root:T.Group){
  const hips=root.getObjectByName('Hips')!,bag=dispatchBag(hips)
  const spine=root.getObjectByName('Spine')!,neck=root.getObjectByName('Neck')!,head=root.getObjectByName('Head')!
  const mesh=root.getObjectByName('Jacket') as T.SkinnedMesh
  const targets=mesh.morphTargetDictionary!,values=mesh.morphTargetInfluences!
  const bends=clothBends.get(mesh.material as T.Material)
  const legs=['L','R'].map(side=>({
    thigh:root.getObjectByName('Thigh'+side)!,shin:root.getObjectByName('Shin'+side)!,
    boot:root.getObjectByName('Boot'+side)!,arm:root.getObjectByName('Arm'+side)!,
    elbow:root.getObjectByName('Forearm'+side)!,wrist:root.getObjectByName('Hand'+side)!
  }))
  const joints=[spine,neck,head,...legs.flatMap(l=>[l.thigh,l.shin,l.boot,l.arm,l.elbow,l.wrist])]
  const base=joints.map(b=>b.quaternion.clone()),pelvis=hips.position.clone()
  const target=new T.Vector3(),bent=new T.Vector3()
  const swing=new T.Quaternion(),footRotation=new T.Quaternion()
  const react=expression()
  let exertion=0,respiration=0
  let facing:number|undefined,lead=0,pace:number|undefined,load=0,sway=0
  // Orient the rig before the sole probes run. The controller and camera
  // keep their original bearing, even during a tight reversal.
  function face(dt:number,heading:number,snap:boolean){
    if(facing===undefined||snap)facing=heading
    else if(dt>0){
      const error=angle(heading-facing)
      facing=heading-clamp(error*Math.exp(-dt*16),-.74,.74)
    }
    lead=angle(heading-facing)
    root.rotation.y=-facing
  }
  let previous=0,turn=0,look=0,impact=1,airborne=false,active=false
  // Mixer tracks can skip writes on a pause. Restore the unmodified pose first.
  function reset(){
    values[targets.Smile]=values[targets.Squint]=values[targets.Glance]=0
    values[targets['Relax fingers']]=values[targets['Close grip']]=values[targets.Exertion]=0
    if(active){
      joints.forEach((b,i)=>b.quaternion.copy(base[i]))
      hips.position.copy(pelvis)
    }
    active=false
  }
  function update(time:number,dt:number,speed:number,heading:number,cameraYaw:number,phase:number,
    jump:number,swimming:boolean,climbing:boolean,reduced:boolean,cut:boolean,focus?:CourierFocus){
    const run=T.MathUtils.smoothstep(speed,2.7,6)
    const response=react(dt,focus,run,cut||reduced||swimming||climbing||jump>0)
    bag.visible=!swimming
    if(cut||swimming||climbing){previous=heading;impact=1;turn=look=0;airborne=false}
    if(swimming||climbing||reduced||cut)exertion=0
    // A delayed estimate of forward speed gives a signed weight transfer.
    // Filter again for the satchel, which trails the shoulders on braking.
    if(cut||swimming||climbing||reduced||jump||pace===undefined){
      pace=speed;load=sway=0
    }else if(dt>0){
      const decay=Math.exp(-dt*10)
      const push=clamp((speed-pace)*(1-decay)/(dt*19),-1,1)
      pace=speed+(pace-speed)*decay
      load+=(push-load)*(1-Math.exp(-dt*19))
      sway+=(load-sway)*(1-Math.exp(-dt*9))
    }
    bends?.set(0,0,0,0)
    if(swimming&&!climbing)return
    pelvis.copy(hips.position)
    joints.forEach((b,i)=>base[i].copy(b.quaternion))
    active=true
    const moving=T.MathUtils.smoothstep(speed,0,2.7)
    if(climbing){
      bag.position.set(-.088,.016,.159)
      bag.rotation.set(-.11,-.31,.13,'YXZ')
      for(const leg of legs)leg.arm.rotation.x+=jump*2.3
      return
    }
    if(dt>0){
      const rate=clamp(angle(heading-previous)/dt,-4,4)
      turn+=(rate*.25-turn)*(1-Math.exp(-dt*9))
      previous=heading
      const offset=angle(cameraYaw-heading)
      const gaze=clamp(offset,-.98,.98)*(1-T.MathUtils.smoothstep(Math.abs(offset),1.89,2.95))
      look+=(gaze*(1-.7*moving)-look)*(1-Math.exp(-dt*6))
      impact=airborne&&!jump?0:Math.min(1,impact+dt)
      airborne=jump>0
    }
    const weight=reduced?0:1,step=phase*2*Math.PI
    // Recovery lags behind the legs. Integrate the extra breath phase so
    // changing pace never jumps to a different part of the inhale.
    if(!reduced){
      exertion+=(run-exertion)*(1-Math.exp(-dt*(run>exertion?2.8:.61)))
      respiration=(respiration+dt*2.35*exertion)%(2*Math.PI)
    }
    const breath=Math.sin(time*1.78+respiration+.17*Math.sin(time*.85))
    const stride=moving*(1-jump)*weight
    const tension=weight*(.11+.42*run+.08*moving)
    values[targets['Relax fingers']]=1-tension
    values[targets['Close grip']]=tension
    values[targets.Exertion]=exertion*(.86+.14*breath)
    // Let the shoulders drive the swing, then the elbows and wrists follow.
    const start=Math.max(0,load),brake=Math.max(0,-load)
    const pitch=.15*start-.105*brake
    const steer=weight*(1-jump)*lead
    const bank=turn*moving*(.05+.095*run)
    // Let the planted foot take the load before the opposite arm swings.
    const transfer=stride*Math.sin(step-.26)
    const settle=stride*(1-run)*Math.sin(2*step-.62)
    const roll=stride*(.024+.019*run)*Math.sin(step-.42)
    const twist=(.053+.028*run)*stride*Math.cos(step-.36)
    // The chest follows the new line before the hips, with a smaller
    // counter-roll at the neck to keep the horizon steady.
    spine.rotation.x-=pitch+.015*settle
    neck.rotation.x+=.011*settle
    head.rotation.z-=.012*transfer
    spine.rotation.y-=steer*.38
    spine.rotation.z+=roll
    neck.rotation.x+=pitch*.72
    neck.rotation.y-=steer*.31
    neck.rotation.z+=(weight*bank-roll)*.62
    head.rotation.y-=steer*.23
    spine.rotation.y-=twist
    head.rotation.y+=twist*.84
    spine.rotation.x-=.036*exertion*(1-moving)*(1-brake)*(1-.55*breath)
    legs.forEach(({arm,elbow,wrist},i)=>{
      const side=i===0?-1:1
      const forward=-side*Math.cos(step-.43)
      // Reduce the backward arc next to the satchel and let the hand
      // trail the elbow on the return swing.
      const trail=-side*stride*Math.cos(step-1.19)
      const guard=i===0?stride*Math.max(0,-forward):0
      arm.rotation.z+=side*(.049*guard+.024*stride)
      elbow.rotation.x+=.075*guard+.049*trail
      wrist.rotation.y-=side*.079*trail
      arm.rotation.x+=.12*load+.085*(load-sway)
      arm.rotation.z+=side*(.12*brake+.045*start+weight*Math.abs(bank)*.48)
      elbow.rotation.x+=.16*start+.085*brake
      arm.rotation.y+=side*stride*(.07+.19*run)*forward
      elbow.rotation.x+=stride*(.045+.14*run)*(1+forward)
      wrist.rotation.x-=stride*side*.108*Math.cos(step-1.04)
      wrist.rotation.z+=side*weight*(.065+.023*breath)*(1-moving)
    })
    const landing=weight*Math.min(1,impact/.075)*(1-T.MathUtils.smoothstep(impact,.075,.32))
    // Reuse the landing leg solve to absorb the last step without
    // lowering the shoes through the pavement.
    const drop=Math.max(.058*landing,.019*start+.045*brake)
    hips.position.y-=drop
    legs.forEach(({thigh,shin,boot,arm},i)=>{
      if(jump){
        const lead=i===0
        thigh.rotation.x+=jump*(lead?.92:.32)
        shin.rotation.x-=jump*(lead?.89:1.04)
        arm.rotation.x+=jump*(lead?.18:.92)
        arm.rotation.z+=jump*(lead?-.34:.34)
      }else if(drop){
        // Save the ankle target and shoe orientation in pelvis space. Solve
        // the knee angle, then rotate the bent leg back onto the target.
        target.copy(boot.position).applyQuaternion(shin.quaternion).add(shin.position).applyQuaternion(thigh.quaternion)
        target.y+=drop
        footRotation.copy(thigh.quaternion).multiply(shin.quaternion).multiply(boot.quaternion)
        const a=shin.position.length(),b=boot.position.length()
        const bend=Math.acos(clamp((target.lengthSq()-a*a-b*b)/(2*a*b),-1,1))
        shin.rotation.x=-bend+Math.atan2(boot.position.z,-boot.position.y)
        bent.copy(boot.position).applyQuaternion(shin.quaternion).add(shin.position).applyQuaternion(thigh.quaternion)
        swing.setFromUnitVectors(bent.normalize(),target.normalize())
        thigh.quaternion.premultiply(swing)
        boot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert().multiply(footRotation)
        arm.rotation.z+=(i===0?-.2:.2)*landing
      }
    })
    if(bends){
      legs.forEach(({elbow,shin},i)=>{
        bends.setComponent(i,T.MathUtils.smoothstep(elbow.rotation.x,.18,1.31))
        bends.setComponent(i+2,T.MathUtils.smoothstep(-shin.rotation.x,.19,1.66))
      })
    }
    spine.rotation.z-=weight*bank
    spine.rotation.x+=weight*(.013*breath*(1-moving)-.114*landing-.09*jump)
    // Fixations jump between points, pause, then the head catches up.
    // Use simulation time so a pause never advances the gaze.
    const rest=weight*(1-moving)*(1-response.attention)*(1-jump)
    const cycle=time%8.7
    const glanceAt=(t:number)=>T.MathUtils.smoothstep(t,.68,.76)-T.MathUtils.smoothstep(t,1.44,1.53)
    const eyes=glanceAt(cycle)*.34-glanceAt(cycle-3.68)*.53+glanceAt(cycle-6.02)*.18
    const followAt=(t:number)=>T.MathUtils.smoothstep(t,.83,1.14)-T.MathUtils.smoothstep(t,1.53,1.92)
    const follow=(followAt(cycle)-followAt(cycle-3.68)*1.5)*.064
    const shift=rest*(.019*Math.sin(.93*time)+.012*Math.sin(1.51*time+.38))
    spine.rotation.z+=shift
    neck.rotation.z-=.62*shift
    head.rotation.z+=rest*.012*Math.sin(time*.68+.2)
    const idleLook=look*.52*(1-response.attention)+rest*(.031*Math.sin(time*.98)+follow)
    neck.rotation.y-=response.yaw*.4
    head.rotation.y-=weight*(idleLook+turn*.16)+response.yaw*.6
    head.rotation.x+=response.pitch-.044*response.smile-.048*response.squint
    const lids=1-values[targets.Blink]
    values[targets.Smile]=response.smile
    values[targets.Squint]=Math.max(response.squint,.33*response.smile,rest*(.14+.055*breath))*lids
    values[targets.Glance]=clamp((response.eyes-response.yaw)*2.65+steer*.48+rest*(eyes+.035*Math.sin(time*5.21)),-1,1)*lids
    head.rotation.x+=weight*(.058*landing-.018*breath)
    const lag=stride*Math.sin(step-.96)
    bag.position.set(-.088+.013*lag,.016+.012*stride*Math.cos(step*2-.82),.159+weight*.014*run+.007*Math.abs(lag))
    bag.rotation.set(-.11-.13*sway+weight*(.062*moving*Math.sin(step*2)-.18*jump),-.31-.12*steer+.059*lag,
      .13+weight*(.066*moving*Math.sin(step)-bank*.62),'YXZ')
  }
  // Lock alternate soles to tread centres, lift over the nosing, then
  // solve the original two equal leg segments without extending a boot.
  function stairs(t:number,count:number,run:number,rise:number,down:number){
    const ease=T.MathUtils.smoothstep
    const weight=ease(t,0,.92)*(1-ease(t,count-.55,count+.42))*ease(Math.abs(down),.56,.95)
    if(!weight)return
    const height=hips.position.y
    hips.position.y+=weight*(.847+.022*Math.sin(t*Math.PI*2)-height)
    spine.rotation.x+=weight*.094*down
    legs.forEach(({thigh,shin,boot},i)=>{
      const start=2*Math.floor((t-i)/2)+i
      const swing=clamp(t-start-1,0,1)
      const advance=ease(swing,0,1)
      const along=start+.5+2*advance-t
      const z=along*run*down+.049
      const y=(start+1-t+2*ease(swing,0,.84))*rise+.097+.093*Math.sin(Math.PI*swing)
      const drop=hips.position.y-y
      const bend=Math.acos(clamp(Math.hypot(drop,z)/(.455*2),0,1))
      const hip=Math.atan2(-z,drop)+bend
      thigh.rotation.x+=weight*(hip-thigh.rotation.x)
      shin.rotation.x+=weight*(-2*bend-shin.rotation.x)
      boot.position.lerp(target.set(0,-.455,0),weight)
      boot.rotation.x+=weight*(2*bend-hip-boot.rotation.x)
    })
  }
  return {reset,face,update,stairs}
}
