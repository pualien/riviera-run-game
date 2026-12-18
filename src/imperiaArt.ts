import type {Level} from './boatMotion'
import {survey,cathedral} from './imperiaSurvey'
import {roadLighting,type Lighting} from './rivieraLight'
import {cafes,diningBlocks} from './calata'
import {portico,repeatScan} from './imperiaPhotos'
import * as T from 'three'
import {batch} from './bikes'
import {imperia,inside} from './imperia'
import {berthFleet} from './marina'

const cream=0xf6e6c6,ochre=0xdba671,copper=0x5c786f,stone=0xb6aea1,slate=0x565e65
export function waterfront(scene:T.Scene,level:Level){
  const berths:number[][]=[]
  // Hand-placed runs along the inner edges of the two ports.
  for(const [x,z,u,v,count] of [
    [780,2570,822,2575,6],[828,2573,889,2545,9],[942,2558,1120,2620,18],
    [994,2320,1032,2480,14],
    [1112,2267,1289,2459,20],[1045,2321,1224,2504,20],
    [2492,1415,2708,1401,14],[2748,1470,2733,1600,12]
  ]){
    for(let n=0;n<count;n++){
      const a=x+(u-x)*n/count,b=z+(v-z)*n/count
      if(!inside(imperia.data.boundary,a,b))berths.push([a,-.02,b,Math.atan2(z-v,u-x)])
    }
  }
  const bob=berthFleet(scene,berths,level)
  const quay=batch(),lamps=batch()
  for(let n=0;n<29;n++){
    const x=788+n*3.65,z=x<824?2587-(x-796)*.09:2584-(x-824)*.458
    const y=imperia.height(x,z)
    quay.box(0x515357,.35,.52,.35,x,y+.16,z)
    quay.box(0x302f2b,.54,.12,.43,x,y+.47,z)
    if(n%4===0){
      quay.box(0x303f40,.12,4.2,.12,x,y+2,z)
      quay.box(0x223537,.43,.12,.43,x,y+4.18,z)
      lamps.box(0xffedb5,.34,.55,.34,x,y+4.48,z)
      quay.append(new T.ConeGeometry(.41,.44,4),0x293d42,x,y+4.95,z)
    }
  }
  // The railing follows the southern lip of the Calata Cuneo apron.
  for(let n=0;n<58;n++){
    const x=2495+4*n,z=1398-(x-2495)*.064
    const y=imperia.height(x,z)
    quay.box(0x47433b,.38,.48,.38,x,y+.2,z)
    quay.box(0x2d3230,.56,.11,.44,x,y+.48,z)
    if(n%5===0){
      quay.box(0x30403e,.14,4.6,.14,x,y+2.25,z)
      quay.box(0x293d39,1.3,.12,.19,x,y+4.5,z)
      for(const d of [-.6,.6]){
        lamps.box(0xffedc4,.34,.56,.34,x+d,y+4.83,z)
        quay.append(new T.ConeGeometry(.42,.32,4),0x293d39,x+d,y+5.25,z)
      }
    }
  }
  for(const [index,{x,z,block}] of cafes.entries()){
    const y=imperia.height(x,z)
    const fabric=[0x963c2b,0x29615b,0x36506b,0xb0834b][block%4]
    const dining=diningBlocks.has(block)
    const served=index%3!==0
    // Tailored panels and a hanging valance, all baked into the quay batch.
    for(let i=0;i<10;i++){
      const angle=i*Math.PI/5,tint=i%2&&block%3?cream:fabric
      quay.append(new T.CylinderGeometry(.11,1.94,.56,1,1,true,angle,Math.PI/5),tint,x,y+2.79,z)
      quay.append(new T.CylinderGeometry(1.94,1.94,.142,1,1,true,angle,Math.PI/5),tint,x,y+2.44,z)
    }
    quay.append(new T.CylinderGeometry(.115,.115,.07,10),copper,x,y+3.09,z)
    quay.box(0x604836,.067,3.04,.067,x,y+1.52,z)
    quay.append(new T.CylinderGeometry(.14,.31,.095,12),0x383632,x,y+.05,z)
    if(served){
      quay.append(new T.CylinderGeometry(.049,.064,.208,9),0x345349,x+.13,y+.946,z-.18)
      quay.append(new T.CylinderGeometry(.021,.028,.108,8),0x345349,x+.13,y+1.10,z-.18)
      quay.append(new T.CylinderGeometry(.051,.055,.084,9),cream,x+.13,y+.94,z-.18)
    }
    quay.append(new T.CylinderGeometry(.71,.71,.12,16),dining?cream:0x78503a,x,y+.78,z)
    if(dining){
      // A runner over the linen, with a folded napkin at each place.
      quay.box(fabric,.36,.006,1.36,x,y+.844,z)
      for(const side of [-1,1])quay.box(fabric,.36,.29,.012,x,y+.702,z+side*.68)
    }
    for(const d of [-1,1]){
      if(dining){
        quay.append(new T.CylinderGeometry(.156,.123,.023,12),0xfdf9e7,x+d*.4,y+.855,z+d*.08)
        quay.box(fabric,.14,.017,.19,x+d*.4,y+.874,z+d*.08)
        quay.box(0x9a9689,.182,.009,.017,x+d*.4,y+.85,z+d*.27)
      }
      if(served){
        const cx=x+d*.52,cz=z-d*.18
        quay.append(new T.CylinderGeometry(.104,.105,.032,10),cream,cx,y+.86,cz)
        quay.append(new T.CylinderGeometry(.059,.046,.09,9),cream,cx,y+.916,cz)
        quay.append(new T.CircleGeometry(.048,9).rotateX(-Math.PI/2),0x3e2418,cx,y+.962,cz)
      }
      quay.box(0x664032,.46,.08,.45,x+d,y+.45,z)
      for(const l of [-.20,.20])quay.box(0x353435,.037,.58,.032,x+d*1.22,y+.72,z+l)
      for(let slat=0;slat<4;slat++)quay.box(0x78503a,.04,.067,.44,x+d*1.22,y+.66+.093*slat,z)
      for(const l of [-.17,.17])for(const k of [-.17,.17])quay.box(0x292f2f,.044,.45,.044,x+d+k,y+.23,z+l)
    }
  }
  quay.add(scene,.76,.14)
  const bulbs=lamps.add(scene,.35,.08)
  bulbs.material.emissive.set(0xffb354)
  return (time:number,dusk:boolean)=>{
    bulbs.material.emissiveIntensity=dusk?4.7:0
    bob(time)
  }
}

// The dome, campanili and portico are stylized massing on the surveyed footprint.
export function landmarks(scene:T.Scene){
  const church=batch()
  const drum=(x:number,y:number,z:number,r:number,h:number,c:number,top=r,sides=24)=>
    church.append(new T.CylinderGeometry(top,r,h,sides),c,x,y,z)
  church.box(ochre,64,33,39,32,5,0)
  church.box(cream,65,1,40,32,21.5,0)
  church.box(stone,11,8,41,-.5,-4,0)
  for(let i=0;i<10;i++)church.box(cream,.6,6-i*.2,25,-6.2-i*.47,-3-i*.1,0)
  // Stereo frame: X right, Y down, Z back from the clock faces.
  const {marks,levels}=cathedral
  const front=-7
  const wall=front+(marks.windowTL[2]+marks.windowBR[2])/2
  const lintel=levels[0],eave=levels[2],peak=-marks.apex[1]
  church.box(ochre,4,24,41,1,9,0)
  for(const side of [-1,1]){
    const z=side*16.1
    church.box(cream,11,levels[3]+3,8,-1.5,(levels[3]-3)/2,z)
    for(const y of [5,lintel,eave,levels[3]])church.box(stone,11.7,.52,8.7,-1.5,y,z)
    church.box(slate,3.8,4.8,.12,0,25.6,z+side*4.02)
    church.box(slate,.12,4.8,3.8,front,25.6,z)
    drum(-1.5,31.5,z,4.5,1.8,ochre,4,8)
    church.append(new T.SphereGeometry(3.9,20,10,0,Math.PI*2,0,Math.PI/2),slate,-1.5,32.4,z)
    drum(-1.5,37,z,.14,4,slate)
    church.box(slate,.18,.18,2,-1.5,38,z)
  }
  for(let i=1;i<=6;i++){
    const [z,y,d]=marks['capital'+i]
    const x=front+d
    drum(x,-y/2,z,.69,-y,cream,.55)
    for(const level of [.48,-y])church.box(cream,1.68,.56,1.68,x,level,z)
    for(const level of [.72,-y-.35])drum(x,level,z,.75,.19,stone)
  }
  for(const z of [-8,0,8])church.box(0x533527,.2,7,3.8,-1.11,3.5,z)
  church.box(cream,7,lintel-9.3,24.2,-3.5,(9.3+lintel)/2,0)
  church.box(ochre,2,eave-lintel,24,wall+1,(lintel+eave)/2,0)
  const half=(marks.rightGable[0]-marks.leftGable[0])/2
  const rise=peak-eave
  for(const side of [-1,1]){
    church.append(new T.BoxGeometry(3.2,.47,Math.hypot(half,rise)+.5).rotateX(side*Math.atan2(rise,half)),cream,wall+.65,(eave+peak)/2,side*half*.5)
  }
  for(let n=0;n<16;n++)church.box(ochre,2.1,rise/16+.02,2*half*(1-n/16),wall+.94,eave+(n+.5)*rise/16,0)
  church.append(new T.TorusGeometry(.68,.115,8,32).rotateY(Math.PI/2),cream,front+marks.rose[2]-.16,-marks.rose[1],0)
  for(const z of [-9,-6,-2.36,2.36,6,9]){
    church.box(cream,.35,eave-lintel,.34,wall-.08,(eave+lintel)/2,z)
    church.box(cream,.65,.42,.71,wall-.12,eave-.62,z)
  }
  drum(46,25,0,14,9,cream)
  drum(46,29,0,14.7,1.5,stone)
  church.append(new T.SphereGeometry(14,32,14,0,Math.PI*2,0,Math.PI/2),copper,46,29.6,0)
  drum(46,45,0,2.8,6,cream);drum(46,49,0,3,3,copper,.25);drum(46,52,0,.14,4,slate)
  const mesh=church.add(scene,.84,.04)
  portico(mesh,front,wall,lintel,eave)
  mesh.rotation.y=.19;mesh.position.set(433,imperia.height(433,2729),2729)
  const fountain=batch()
  const x=2371,z=1148,y=imperia.height(x,z)
  for(const [r,h,offset,tint] of [[10,1.1,-.38,0x8b6250],[9.8,.14,.18,0x3e5727],[5.3,.96,.58,stone],[5,.1,1.08,0x38848e],[.42,.55,1.3,stone]]){
    fountain.append(new T.CylinderGeometry(r,r,h,32),tint,x,y+offset,z)
  }
  const water=new T.MeshStandardMaterial({color:0xb6e5ea,roughness:.2,transparent:true,opacity:.66})
  const curve=new T.QuadraticBezierCurve3(new T.Vector3(.2,0,0),
    new T.Vector3(1,6,0),new T.Vector3(3.9,0,0))
  const jets=new T.InstancedMesh(new T.TubeGeometry(curve,16,.049,5,false),water,16)
  jets.position.set(x,y+1.12,z)
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    jets.setMatrixAt(i,new T.Matrix4().makeRotationY(-a))
  }
  scene.add(jets)
  fountain.add(scene,.74,.12)
  return (time:number)=>{jets.scale.y=1+.03*Math.sin(time*3.1)}
}

// Grain and wavelets use world coordinates, so changing streaming cells cannot
// cause the detail to shift relative to the tires.
export function surface(texture:T.Texture,pools:T.DataTexture,time:{value:number},asphalt:T.Texture,roadNR:T.Texture,paving:T.Texture,lights:Lighting){
  const mat=new T.MeshStandardMaterial({map:texture,roughness:.92})
  mat.onBeforeCompile=s=>{
    s.uniforms.localColor={value:survey.satellite}
    s.uniforms.roadSurvey={value:survey.streets}
    s.uniforms.setts={value:repeatScan('setts')}
    s.uniforms.settsNormal={value:repeatScan('setts-normal')}
    s.uniforms.lampField={value:pools}
    s.uniforms.imRoadNR={value:roadNR}
    s.uniforms.imPaving={value:paving}
    s.uniforms.hills={value:repeatScan("hills")};s.uniforms.sand={value:repeatScan("beach")};s.uniforms.imTime=time;s.uniforms.imAsphalt={value:asphalt}
    // Interpolate the broad satellite tint across each terrain cell, leaving a
    // fragment sampler free for the second shadow map alongside the headlights.
    s.vertexShader='uniform sampler2D localColor;varying vec4 cover;varying vec3 imP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      imP=(modelMatrix*vec4(position,1.)).xyz;
      cover=texture2D(localColor,imP.xz/10752.+.5);`)
    s.fragmentShader='varying vec4 cover;varying vec3 imP;uniform float imTime;uniform sampler2D lampField,roadSurvey,imAsphalt,imRoadNR,hills,sand,imPaving,setts,settsNormal;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=imP.xz;
      if(diffuseColor.b>diffuseColor.g*3.5)discard;
      vec3 base=diffuseColor.rgb;
      vec3 scan=texture2D(imAsphalt,p*.21).rgb;
      vec3 tarNR=texture2D(imRoadNR,p*.21).rgb;
      float road=1.-smoothstep(.012,.036,abs(diffuseColor.b-diffuseColor.r));
      float nearTar=road*(1.-smoothstep(24.,85.,distance(imP,cameraPosition)));
      diffuseColor.rgb*=mix(vec3(.81)+scan,vec3(.39)+scan*3.6,road);
      float green=smoothstep(.018,.052,base.g-base.r);
      vec3 fieldSample=texture2D(hills,p*.042).rgb;
      vec3 fieldLarge=texture2D(hills,mat2(.8,.6,-.6,.8)*p*.011).rgb;
      vec3 grass=mix(fieldSample,fieldLarge,.38)*vec3(.57,.94,.71);
      float grove=smoothstep(.57,.91,cover.a);
      vec3 localGround=pow(max(cover.rgb,vec3(.06)),vec3(1.84));
      grass=mix(grass*(.62+base.g),localGround*(1.17-.23*grove),.52);
      diffuseColor.rgb=mix(diffuseColor.rgb,grass,green);
      float beach=1.-smoothstep(.06,.12,distance(base,vec3(.83,.64,.41)));
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(sand,p*.28).rgb*vec3(1.43,1.31,1.2),beach);
      vec4 observed=texture2D(roadSurvey,p/10752.+.5);
      float earth=1.-smoothstep(.028,.073,distance(base,vec3(.376,.254,.12)));
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(sand,p*.34).rgb*vec3(.74,.67,.55),earth);
      float pavingMask=(1.-earth)*(1.-green)*(1.-road)*(1.-beach)*smoothstep(.26,.41,base.r)*(1.-smoothstep(.74,.82,base.r));
      // Warm urban apron vs the more regular paving of the promenades.
      float apron=pavingMask*(1.-smoothstep(.012,.065,distance(base,vec3(.584,.485,.361))));
      vec2 stoneUV=p*.76;
      vec3 blocks=mix(texture2D(imPaving,p*.27).rgb,texture2D(setts,stoneUV).rgb*1.29,apron);
      diffuseColor.rgb=mix(diffuseColor.rgb,blocks*vec3(1.05,.99,.9)*(.65+.76*base.g),pavingMask);
      diffuseColor.rgb*=1.+(observed.r-.52)*observed.a*(.66*road+.32*pavingMask);
      float grain=fract(52.982*fract(dot(floor(p*26.),vec2(.06711,.005837))));
      float wear=sin(p.x*.61+sin(p.y*.8))*sin(p.y*1.41+p.x*.72);
      diffuseColor.rgb*=.94+.12*grain+.047*wear;
      if(diffuseColor.b>diffuseColor.r*2.){
        float w=sin(p.y*4.+sin(p.x*1.5+imTime)+imTime*1.3)+sin(p.y*12.3+p.x*2.-imTime*1.7);
        float glint=smoothstep(1.58,2.,w);
        diffuseColor.rgb=mix(vec3(.023,.16,.22),vec3(.07,.38,.45),.44+w*.19)+vec3(.24,.25,.24)*glint;
      }`)
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,clamp(tarNR.b,.52,.98),nearTar);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 tilt=texture2D(settsNormal,stoneUV).xy*2.-1.;
      tilt=tilt*apron*.43+(tarNR.rg*255.-128.)/127.*nearTar*mix(.48,.16,rvWet);
      normal=normalize(normal+mat3(viewMatrix)*vec3(tilt.x,0.,tilt.y));`)
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(rvLate>.0){
        float light=texture2D(lampField,vMapUv).r;
        totalEmissiveRadiance+=vec3(1.,.51,.19)*light*(diffuseColor.rgb*1.52+.042);
      }`)
    roadLighting(s,lights)
  }
  return mat
}

// A second, coarse mesh keeps the actual ridge lines beyond the street cells.
// Drop it below the fine mesh so the two never fight on the quays.
export function hinterland(scene:T.Scene){
  const grid=new T.PlaneGeometry(10752,10752,224,224).rotateX(-Math.PI/2)
  const pos=grid.attributes.position,tints=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),h=imperia.height(x,z)
    pos.setY(i,h-11)
    const r=.80+.20*Math.sin(x*271+z*79)
    tints.push(.61*r,.94*r,.64*r)
  }
  grid.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  grid.computeVertexNormals()
  const uv=grid.attributes.uv
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/162,pos.getZ(i)/162)
  const ridges=new T.MeshStandardMaterial({vertexColors:true,map:repeatScan('hills')})
  ridges.onBeforeCompile=s=>{
    s.uniforms.landCover={value:survey.satellite}
    s.fragmentShader='uniform sampler2D landCover;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 sampleRGB=texture2D(landCover,vMapUv*162./10752.+.5).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,pow(sampleRGB,vec3(1.88)),.72);`)
  }
  scene.add(new T.Mesh(grid,ridges))
  const vertices:number[]=[],q=imperia.sea
  for(let i=2;i<q.length-8;i+=2){
    const x=q[i],z=q[i+1],u=q[i+2],v=q[i+3]
    const y=imperia.height(x,z),w=imperia.height(u,v)
    vertices.push(x,-1,z,u,-1,v,u,w,v,x,-1,z,u,w,v,x,y,z)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.computeVertexNormals()
  scene.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:0x80796b,side:T.DoubleSide})))
}
