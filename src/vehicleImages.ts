import {lensFinish,sidewall,tyreFinish} from './portOptics'
import {survey} from './imperiaSurvey'
import {streetReflection} from './streetLight'
import * as T from 'three'
import {paint} from './surfaces'
import {repeatScan} from './imperiaPhotos'
import type {Lighting} from './rivieraLight'

function registration(number:string){
  return paint(768,180,g=>{
    const finish=g.createLinearGradient(0,0,0,180)
    finish.addColorStop(0,'#aaa79d');finish.addColorStop(.21,'#fffef2');finish.addColorStop(1,'#d7d4be')
    g.fillStyle=finish;g.fillRect(0,0,768,180)
    g.fillStyle='#153977'
    for(const x of [0,697])g.fillRect(x,0,71,180)
    g.fillStyle='#f7c545'
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      g.fillRect(33+20*Math.sin(a),42+20*Math.cos(a),5,5)
    }
    g.textAlign='center';g.fillStyle='white';g.font='bold 54px Arial'
    g.fillText('I',36,144);g.font='bold 36px Arial';g.fillText('IM',732,139)
    g.fillStyle='#111621';g.font='bold 146px Arial'
    Array.from(number).forEach((letter,i)=>g.fillText(letter,128+i*79+Number(i>1)*18+Number(i>4)*18,143,72))
    for(const x of [90,678])for(const y of [16,164]){
      g.fillStyle='#646461';g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.fill()
      g.fillStyle='#cdcdbd';g.fillRect(x-4,y-3,8,3)
    }
  })
}

// Project in model space before suspension, steering and instance transforms.
// The original batched parts have no UVs. Keep their draw calls and lamp states.
export function vehicleImages(root:T.Group,pickup:boolean,lights:Lighting,clouds:T.Texture,model?:string,serial?:number){
  const port=root.name==='Porto',blue=root.userData.coastalPaint!==undefined
  if(port||blue){
    const shell=root.getObjectByName('Coachwork') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
    const glass=root.getObjectByName('Glazing') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
    const original=shell.material
    shell.material=new T.MeshPhysicalMaterial({
      vertexColors:true,side:original.side,roughness:blue?.235:.39,metalness:blue?.38:.16,
      clearcoat:blue?.92:.46,clearcoatRoughness:blue?.105:.24,envMapIntensity:blue?1.18:.81
    })
    original.dispose()
    glass.material.envMapIntensity=1.28
    glass.material.roughness=.085
  }
  const cabin=root.getObjectByName('Coachwork')?.parent?.userData.cabinDimensions
  const plate=registration(serial?'IM'+String(serial%1000).padStart(3,'0')+'CN':model?'IM'+String(100+model.charCodeAt(0)*3+model.length)+'RR':pickup?'IS482LF':'IS316LF')
  const badge=paint(512,80,g=>{
    g.font='bold italic 66px Arial';g.fillStyle='white'
    if(model){g.textAlign='center';g.fillText(model.toUpperCase(),256,64,480)}
    else Array.from(pickup?'PORTO':'LAMPO').forEach((letter,i)=>g.fillText(letter,27+i*100,64))
  })
  const enamel=repeatScan('enamel'),rubber=repeatScan('rubber'),patina=repeatScan('patina')
  const lacquer=new T.Color(root.userData.coastalPaint??0xf6d6b7)
  function detail(name:string,declaration:string,chunk:string,code:string){
    const mesh=root.getObjectByName(name) as T.Mesh<T.BufferGeometry,T.Material>
    if(mesh.userData.bonnet)mesh.userData.deckScan=repeatScan('bonnet')
    const tread=name==='Road wheels'?sidewall(port):null
    if(tread)mesh.material.addEventListener('dispose',()=>tread.dispose())
    if(name==='Coachwork')mesh.material.addEventListener('dispose',()=>{plate.dispose();badge.dispose()})
    mesh.material.customProgramCacheKey=()=>name+(port?'-porto':blue?'-marina':'-imperia')
    const finish=mesh.material.onBeforeCompile.bind(mesh.material)
    mesh.material.onBeforeCompile=(s,renderer)=>{
      if(name==='Coachwork'){
        s.uniforms.coastalTint={value:lacquer}
        s.uniforms.patina={value:patina}
        // Reserve >1 alpha in the floating-point scene buffer for the
        // player's rigid shell. Road and water masks stay in [0,1].
        if(!port&&!blue)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
          '#include <opaque_fragment>\n gl_FragColor.a=2.;')
        s.uniforms.streetLightField={value:survey.light.texture}
        s.fragmentShader=streetReflection+s.fragmentShader.replace('#include <lights_physical_fragment>',`
          #include <lights_physical_fragment>
          ${port||blue?'':'float paintMask=vSurface.z*(1.-dust*.7)*(1.-wear);'}
          // Keep the lacquer off rubber trim, handles, lamps and cargo.
          material.clearcoat*=paintMask;
          // Disturb the top coat only. The underlying stamped sheet remains smooth.
          vec2 ripple=saltScan.rg-.5;
          vec3 slope=normalize(cross(abs(normal.y)<.98?vec3(0.,1.,0.):vec3(1.,0.,0.),normal));
          clearcoatNormal=normalize(clearcoatNormal+.18*paintMask*(ripple.x*slope+ripple.y*cross(normal,slope)));
          material.clearcoatRoughness=mix(material.clearcoatRoughness,.063,rain*paintMask);
          vec3 toEye=normalize(vViewPosition);
          vec3 reflected=inverseTransformDirection(reflect(-toEye,normal),viewMatrix);
          float glint=pow(1.-clamp(dot(toEye,normal),0.,1.),3.);
          totalEmissiveRadiance+=localReflection(reflected)*paintMask*(.084+.32*glint)*(1.-evening*.86);
        `)
      }
      if(name==='Signal lenses'&&(port||blue)){
        const eye='varying vec3 lampEye;\n'
        s.vertexShader=eye+s.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          lampEye=-mvPosition.xyz*mat3(modelViewMatrix);`)
        s.fragmentShader=eye+s.fragmentShader
      }
      if(tread){
        Object.assign(s.uniforms,{letters:{value:tread},bead:{value:pickup?.194:cabin?.waist===.913?.18:.215},sideRadius:{value:pickup?.275:.25}})
        s.fragmentShader='uniform sampler2D letters; uniform float bead,sideRadius;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          metalnessFactor=radius>bead?.015:(diffuseColor.r>.035?.69:.1);`)
      }
      if(name==='Glazing'){
        s.uniforms.streetLightField={value:survey.light.texture}
        const rise=cabin?cabin.height-cabin.waist-.074:1
        const run=cabin?cabin.wind-cabin.nose:0
        s.uniforms.wiperPlane={value:new T.Vector3(cabin?cabin.waist+.05:0,Math.hypot(run,rise)/rise,cabin?.wind??0)}
        s.uniforms.wiped={value:root.getObjectByName('Windshield wipers')?1:0}
      }
      Object.assign(s.uniforms,{badge:{value:badge},skyPhoto:{value:clouds},evening:lights.late,enamel:{value:enamel},rubber:{value:rubber},registration:{value:plate},
        plateY:{value:new T.Vector2(pickup?.421:.351,cabin?cabin.waist-.192:pickup?.824:.662)},rain:lights.wet})
      s.vertexShader='varying vec3 part;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        part=position;`)
      s.fragmentShader='varying vec3 part;\n'+declaration+'\n'+s.fragmentShader.replace(chunk,chunk+'\n'+code)
      finish(s,renderer)
    }
  }
  detail('Coachwork','uniform vec3 coastalTint; uniform sampler2D patina,enamel, registration, badge; uniform vec2 plateY; uniform float rain, evening;',
    '#include <roughnessmap_fragment>',`
    vec2 uvBody=vec2(part.x+part.z*.63,part.y-part.z*.34);
    float scuff=texture2D(enamel,uvBody*.68).r;
    vec4 saltScan=texture2D(patina,uvBody*vec2(.73,1.14));
    float sprayZone=1.-smoothstep(.03,.54,abs(abs(part.z)-1.31));
    float saltLine=.37+.21*sprayZone+.42*(saltScan.a-.28);
    float dust=(1.-smoothstep(.12,saltLine+.16,part.y))*(1.-rain*.8);
    dust*=clamp(.24+2.55*saltScan.a,.24,1.52);
    roughnessFactor+=.22*(saltScan.b-.66);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.215,.142),dust*scuff*.57);
    roughnessFactor=clamp(roughnessFactor+(scuff-.27)*.62+dust*.16-rain*.08,.1,.79);
    // Separate rubber, metal and paint finishes within the batched shell.
    float trim=1.-smoothstep(.012,.054,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
    float fleck=(texture2D(enamel,uvBody*9.).r-.44)*(1.-smoothstep(.001,.008,length(fwidth(uvBody))));
    diffuseColor.rgb*=1.+.18*fleck*(1.-trim);
    roughnessFactor=mix(clamp(roughnessFactor*.78-.065*fleck,.08,.91),.64,trim);
    ${blue||port?`
    vec3 enamelColor=${blue?'coastalTint':'vec3(.7913,.6724,.4735)'};
    float paintMask=1.-smoothstep(.012,.065,length(vColor.rgb-enamelColor));
    paintMask*=1.-dust*.7;
    // The amber indicators and reverse lenses share the metal body draw.
    float ax=abs(part.x);
    if(abs(part.z)>2.064&&ax>.42&&part.y>.54&&part.y<.89&&vColor.r>.37&&vColor.g>.11){
      vec2 cell=part.xy*vec2(128.,92.);
      float closeLens=1.-smoothstep(.24,1.,max(fwidth(cell.x),fwidth(cell.y)));
      vec2 facet=fract(cell)-.5;
      float prism=1.-smoothstep(.07,.62,length(facet));
      diffuseColor.rgb*=.79+closeLens*(.55*prism+.12*sin(part.y*370.));
      roughnessFactor=.195;
    }
    `:''}
    ${port?`
    // Salt spray gathers under the pressed rails, with chips near latches.
    float metalEdge=min(abs(part.y-.914),abs(part.y-1.304));
    float lip=1.-smoothstep(.006,.054,metalEdge);
    float gate=step(-.32,part.z)*step(.855,part.y)*step(1.33,part.y);
    float spots=texture2D(enamel,uvBody*4.3).r;
    float salt=smoothstep(.22,.49,.63*spots+.37*scuff);
    float oxide=gate*lip*salt;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.066,.018),oxide*.87);
    roughnessFactor=mix(roughnessFactor,.83,oxide);
    paintMask*=1.-oxide;
    `:''}
    vec2 badgeUV=vec2(part.x,part.y-plateY.y-.112)/vec2(.332,.05)+.5;
    float chrome=texture2D(badge,badgeUV).a;
    if(part.z>2.029 && all(lessThan(abs(badgeUV-.5),vec2(.5)))){
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.83,.76),chrome);
      roughnessFactor=mix(roughnessFactor,.15,chrome);
    }
    vec2 plateUV=vec2(part.x*sign(part.z),part.y-(part.z>0.?plateY.y:plateY.x))/vec2(.512,.119)+.5;
    vec3 ink=texture2D(registration,plateUV).rgb;
    if(abs(part.z)>2.119 && all(lessThan(abs(plateUV-.5),vec2(.5)))){
      diffuseColor.rgb=ink;
      roughnessFactor=.48;
    }`)
  detail('Road wheels','uniform sampler2D rubber; uniform float rain;','#include <roughnessmap_fragment>',tyreFinish)
  detail('Glazing',streetReflection+'uniform sampler2D enamel,skyPhoto; uniform float rain,evening,wiped; uniform vec3 wiperPlane;','#include <lights_physical_fragment>',`
    float film=texture2D(enamel,part.xy*.32+part.z*.16).r;
    material.roughness+=.14*film*(1.-rain);
    float rubberSeal=min(abs(part.y-wiperPlane.x+.019),abs(part.y-wiperPlane.x-.382));
    float ceramic=(1.-smoothstep(.003,.024,rubberSeal))*step(.5,wiperPlane.x);
    material.diffuseColor*=1.-ceramic*.73;
    vec3 eye=normalize(vViewPosition);
    vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    vec2 skyUV=vec2(.722+atan(ray.x,-ray.z)*.159155,asin(clamp(ray.y,0.,.999))*.63662);
    vec3 cloud=texture2D(skyPhoto,skyUV).rgb*mix(vec3(.82,.94,1.),vec3(.42,.21,.23),evening);
    float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
    totalEmissiveRadiance+=localReflection(ray)*(.23+.52*fresnel)*(1.-evening*.87);
    diffuseColor.a=mix(${blue||port?'.43':'.52'},.92,fresnel)+.055*ceramic;
    totalEmissiveRadiance+=cloud*(.057+.35*fresnel)*smoothstep(.0,.32,ray.y);
    
    // Resolve beads only at close range. The swept sectors follow the two
    // pivots and blade lengths in the windscreen plane.
    vec2 pane=vec2(part.x+.68*part.z,part.y-part.z*.63);
    float pixels=length(fwidth(pane));
    if(rain>.0&&pixels<.032){
      float wetGlass=rain;
      if(wiped>.5&&part.z<wiperPlane.z&&abs(part.x)<.85-(part.y-.89)*.43){
        vec2 q=vec2(part.x+.704,(part.y-wiperPlane.x)*wiperPlane.y);
        if(q.x>.68)q.x-=.68;
        float cleared=smoothstep(.115,.16,length(q))*(1.-smoothstep(.555,.58,length(q)))*step(.046,q.y)*step(.01,q.x);
        wetGlass*=1.-cleared*.96;
      }
      vec2 cell=pane*36.;
      float seed=fract(sin(dot(floor(cell),vec2(23.53,7.77)))*4131.4);
      vec2 bead=fract(cell)-.5-.46*(vec2(seed,fract(7.7*seed))-.5);
      float rim=1.-smoothstep(.035,.12,abs(length(bead)-.12*seed));
      float coverage=rim*wetGlass*(1.-smoothstep(.006,.026,pixels))*step(.42,seed);
      totalEmissiveRadiance+=vec3(.34,.42,.49)*coverage*smoothstep(-.06,.09,bead.y)*(1.-.7*evening);
      diffuseColor.a+=coverage*.15;
    }
    if(part.z>.42 && abs(part.x)<.8){
      float line=abs(fract(part.y*23.)-.5);
      material.diffuseColor*=1.-.45*(1.-smoothstep(.012,.065,line))*(1.-smoothstep(.09,.5,fwidth(part.y)*23.));
    }`)
  detail('Signal lenses','','#include <color_fragment>',blue||port?lensFinish(port):`
    vec2 cell=part.xy*vec2(54.,86.);
    vec2 rib=abs(fract(cell)-.5);
    float fade=1.-smoothstep(.25,1.,max(fwidth(cell.x),fwidth(cell.y)));
    diffuseColor.rgb*=.89+fade*(.41-.72*max(rib.x,rib.y));
    diffuseColor.rgb+=vec3(.19,.12,.08)*smoothstep(.42,.49,rib.y)*fade;`)
}
