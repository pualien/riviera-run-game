import {panel} from './borghiPanel'
import {danteGlass,panes} from './danteGlass'
import type {districtBounce} from './districtBounce'
import type {Lighting} from './rivieraLight'
import {lane as garden,pavementHeight} from './streetPaving'
import type {Plant} from './rivieraLandscape'
import {streetReflection} from './streetLight'
import type {Arcade} from './dante'
import * as T from 'three'
import {batch} from './bikes'
import {paint,perturb} from './surfaces'
import {imperia,tileKey} from './imperia'
import {gallery,portWalk} from './landmarkStops'

const ivory=0xffefd1,stone=0xcabda7,iron=0x293839,glass=0x33474d,wood=0x623b27
const gold=0xb4894c,rose=0xcd8665,slate=0x565d60,green=0x48776b
const sides=[-1,1]
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// Model in metres, with +Z toward the visitor. Keep meshes directly under the
// streaming cell so the cell's normal disposal path owns geometry and materials.
export function frontage(group:T.Group,x:number,z:number,yaw:number,grade=imperia.height(x,z)){
  const b=batch(),sin=Math.sin(yaw),cos=Math.cos(yaw)
  const world=(u:number,y:number,d:number)=>vec(x+u*cos+d*sin,grade+y,z-u*sin+d*cos)
  function finish(plaster?:T.MeshStandardMaterial,evening?:{value:number},field?:T.Texture,exposure?:{width:number,wet:{value:number}}){
    const mesh=b.add(group,.81,.035)
    if(plaster){
      // Each triangle owns its vertices. Project onto its dominant plane in
      // metres, keeping stone grain consistent across openings and returns.
      const geo=mesh.geometry,{position,normal,color}=geo.attributes
      const uv=new Float32Array(position.count*2),mask=new Float32Array(position.count)
      const pane=new T.Color(glass),lamp=new T.Color(0xffe6ae)
      for(let i=0;i<position.count;i+=3){
        const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i))
        for(let j=i;j<i+3;j++){
          uv[2*j]=(nx>nz?position.getZ(j):position.getX(j))/2.23
          uv[2*j+1]=(ny>Math.max(nx,nz)?position.getZ(j):position.getY(j))/2.23
          // Encode lanterns separately from reflective glazing.
          if(color.getX(j)===1&&Math.abs(color.getY(j)-lamp.g)<.00001&&Math.abs(color.getZ(j)-lamp.b)<.00001)mask[j]=2
          else mask[j]=Math.abs(color.getX(j)-pane.r)<.00001&&Math.abs(color.getZ(j)-pane.b)<.00001?1:0
        }
      }
      geo.setAttribute('uv',new T.BufferAttribute(uv,2))
      geo.setAttribute('pane',new T.BufferAttribute(mask,1))
      mesh.material.map=plaster.map
      mesh.material.normalMap=plaster.normalMap
      mesh.material.normalScale.setScalar(.52)
    }
    // Mottled limewash, vertical runoff and a darker splash zone near grade.
    mesh.material.customProgramCacheKey=()=>exposure?'weathered-front':field?'piazza-glass':plaster?'landmark-lime':'landmark-solid'
    mesh.material.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 facadePoint;\n'+s.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        facadePoint=position;`)
      s.fragmentShader=`
        varying vec3 facadePoint;
        float speck(vec2 p){return fract(sin(dot(mod(p,512.),vec2(23.41,71.81)))*13761.7);}
        float plaster(vec2 p){
          vec2 n=floor(p),a=smoothstep(0.,1.,fract(p));
          return mix(mix(speck(n),speck(n+vec2(1,0)),a.x),
                     mix(speck(n+vec2(0,1)),speck(n+1.),a.x),a.y);
        }
      `+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 st=vec2(facadePoint.x+facadePoint.z,facadePoint.y);
        float stain=plaster(st*vec2(3.2,.36));
        float grit=plaster(st*24.);
        float base=1.-smoothstep(-.4,.74+stain,st.y);
        diffuseColor.rgb*=.855+.14*plaster(st*1.6)+.09*stain+.06*grit;
        diffuseColor.rgb*=1.-base*vec3(.18,.2,.24);
        ${exposure?`
          float u=facadePoint.x/footLine.x;
          float grade=max(-u,0.)*footLine.y+max(u,0.)*footLine.z;
          float above=st.y-grade;
          float masonry=(1.-windowMask)*(1.-smoothstep(.15,.32,facadePoint.z));
          float dampLine=above-.38*stain-.16*grit;
          float splash=1.-smoothstep(-.17,.54+.31*wallWet,dampLine);
          float runoff=smoothstep(.57,.91,stain)*(.48+.52*grit);
          float wetWall=masonry*wallWet*(.61*splash+.27*runoff);
          float scaleLoss=smoothstep(.52,.79,grit*.56+stain*.44);
          float flake=splash*scaleLoss*masonry;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.32,.255)*(.6+.54*grit),.47*flake);
          diffuseColor.rgb*=1.-masonry*(.095*runoff+.27*splash+.24*(1.-smoothstep(.0,.19,above)));
          diffuseColor.rgb*=1.-wetWall*vec3(.51,.46,.39);
        `:''}
      `)
      if(exposure){
        const half=exposure.width/2
        // Piecewise linear grade through both ends and the centre. Project
        // the waterline in metres so it stays level with the sloping street.
        const level=(u:number)=>pavementHeight(imperia,x+u*cos,z-u*sin)-grade
        s.uniforms.footLine={value:new T.Vector3(half,level(-half),level(half))}
        s.uniforms.wallWet=exposure.wet
        s.fragmentShader='uniform vec3 footLine; uniform float wallWet;\n'+s.fragmentShader
      }
      if(field){
        s.uniforms.streetLightField={value:field}
        s.fragmentShader=streetReflection+s.fragmentShader.replace('#include <opaque_fragment>',`
          if(windowMask>.5){
            // Shop lighting falls off below the transom. Leave some upper
            // rooms dark, with a different rhythm on each side of the square.
            float bay=floor(facadePoint.x/4.3+.5);
            float room=floor((facadePoint.y-6.15)/3.45);
            float on=step(.49,speck(vec2(bay,room)));
            float glow=facadePoint.y<5. ? .21+.57*smoothstep(-1.,3.,facadePoint.y) : .04+.53*on;
            outgoingLight*=mix(1.,glow,evening);
            vec3 ray=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
            outgoingLight+=(1.-evening*.82)*(.43+fresnel)*localReflection(ray);
          }
          #include <opaque_fragment>`)
      }
      if(plaster){
        s.uniforms.evening=evening!
        s.vertexShader='attribute float pane; varying float windowMask,lanternMask;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          windowMask=step(.5,pane)-step(1.5,pane);
          lanternMask=step(1.5,pane);`)
        s.fragmentShader='varying float windowMask,lanternMask; uniform float evening;\n'+s.fragmentShader
          .replace('#include <map_fragment>',`
            vec3 lime=texture2D(map,vMapUv).rgb*vec3(1.43,1.53,1.66);
            diffuseColor.rgb*=mix(vec3(1.),lime,.66*(1.-windowMask));`)
          .replace('#include <roughnessmap_fragment>',`
            vec3 surfaceNR=texture2D(normalMap,vNormalMapUv).rgb;
            float roughnessFactor=mix(clamp(surfaceNR.b,.55,.98),.16,windowMask);
            ${exposure?'roughnessFactor=mix(roughnessFactor,.41,wetWall);':''}
            surfaceNR.rg=mix(surfaceNR.rg,vec2(128./255.),windowMask);`)
          .replace('#include <normal_fragment_maps>',perturb)
          .replace('#include <emissivemap_fragment>',`
            totalEmissiveRadiance+=vec3(2.,1.16,.43)*lanternMask*evening;
            totalEmissiveRadiance+=vec3(.92,.44,.14)*windowMask*evening*
              (.33+.44*smoothstep(0.,6.,facadePoint.y));`)
      }
    }
    mesh.userData.ownMaterial=true
    mesh.rotation.y=yaw
    mesh.position.set(x,grade,z)
    return mesh
  }
  function lettering(text:string,u:number,y:number,d:number,w:number,h:number,color='#3a342b'){
    const map=paint(1024,128,c=>{
      c.font='bold 92px Georgia, serif';c.textAlign='center';c.fillStyle=color
      c.fillText(text,512,96,990)
    })
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,alphaTest:.32}))
    sign.material.addEventListener('dispose',()=>map.dispose())
    sign.position.copy(world(u,y,d));sign.rotation.y=yaw
    sign.userData.ownMaterial=sign.receiveShadow=true
    group.add(sign)
  }
  function playbill(u:number,title:string,colour:string){
    const map=paint(256,448,g=>{
      g.fillStyle=colour;g.fillRect(0,0,256,448)
      g.strokeStyle='#e1bb79';g.lineWidth=3;g.strokeRect(9,9,238,430)
      g.textAlign='center';g.fillStyle='#ffedcd';g.font='bold 19px Georgia'
      g.fillText('TEATRO CAVOUR',128,46)
      g.fillStyle='#edaf54';g.beginPath();g.arc(128,160,79,0,Math.PI*2);g.fill()
      g.fillStyle='#f9edce';g.beginPath();g.moveTo(122,98);g.lineTo(122,234);g.lineTo(53,234);g.fill()
      g.beginPath();g.moveTo(130,131);g.lineTo(130,234);g.lineTo(189,234);g.fill()
      g.fillStyle='#19333c';g.fillRect(23,243,210,29)
      g.fillStyle='#ffedcd';g.font='italic bold 40px Georgia';g.fillText(title,128,331,216)
      g.font='18px Georgia';g.fillText('STAGIONE SERALE',128,379)
      g.fillText('ORE 21.00',128,410)
    })
    b.box(iron,1.53,2.52,.12,u,1.86,.42)
    const board=new T.Mesh(new T.PlaneGeometry(1.37,2.36),new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0x56514a}))
    board.position.copy(world(u,1.86,.49));board.rotation.y=yaw
    board.userData.ownMaterial=true
    board.material.addEventListener('dispose',()=>map.dispose())
    group.add(board)
  }
  function drum(u:number,y:number,d:number,r:number,h:number,c:number,top=r,n=16){
    b.append(new T.CylinderGeometry(top,r,h,n),c,u,y,d)
  }
  function dome(u:number,y:number,d:number,r:number,h:number,c:number){
    b.append(new T.SphereGeometry(1,32,12,0,Math.PI*2,0,Math.PI/2).scale(r,h,r),c,u,y,d)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      b.append(new T.TorusGeometry(1,.012,4,12,Math.PI/2).scale(r,h,r).rotateY(a),stone,u,y,d)
    }
  }
  function column(u:number,base:number,d:number,h:number,r:number,c=ivory){
    drum(u,base+h/2,d,r,h,c,r*.86)
    for(const k of [0,h]){
      b.box(c,r*2.9,.2,r*2.9,u,base+k,d)
      drum(u,base+k+(k?-.2:.2),d,r*1.28,.22,c)
      drum(u,base+k+(k?-.38:.38),d,r*1.09,.11,stone)
    }
  }
  function arch(u:number,y:number,d:number,r:number,t:number,c=ivory){
    b.append(new T.TorusGeometry(r,t,6,24,Math.PI),c,u,y,d)
    b.box(c,t*2.5,t*3.1,t*2.4,u,y+r,d)
  }
  function opening(u:number,y:number,d:number,w:number,h:number,door=false){
    const r=w/2,t=y+h-r,c=door?wood:glass
    b.box(c,w,h-r,.12,u,(y+t)/2,d)
    b.append(new T.CircleGeometry(r,20,0,Math.PI),c,u,t,d+.061)
    arch(u,t,d+.08,r,.105)
    for(const s of sides)b.box(ivory,.19,h-r,.3,u+s*r,(y+t)/2,d+.06)
    b.box(stone,w+.55,.16,.47,u,y,d+.07)
    b.box(iron,.064,h,.074,u,y+h/2,d+.095)
    b.box(iron,w,.08,.08,u,t,d+.1)
    if(door){
      for(const s of sides)for(let k=0;k<3;k++){
        const a=u+s*r*.5,v=y+(k+.5)*(h-r)/3
        b.box(0x39251d,r*.81,(h-r)*.27,.05,a,v,d+.1)
        b.box(0x815439,r*.66,(h-r)*.22,.05,a,v,d+.14)
      }
      for(const s of sides)b.box(gold,.07,.45,.12,u+s*.13,y+1.23,d+.18)
    }else for(let i=1;i<5;i++){
      const a=i*Math.PI/5
      b.rail(iron,.028,vec(u,t,d+.09),vec(u+r*Math.cos(a),t+r*Math.sin(a),d+.09))
    }
  }
  function galleryRail(u:number,y:number,d:number,w:number){
    for(const h of [.11,1.05])b.box(ivory,w,.17,.36,u,y+h,d)
    const n=Math.ceil(w/.43)
    for(let i=0;i<n;i++){
      const a=u-w/2+w*(i+.5)/n
      drum(a,y+.57,d,.095,.8,stone,.061,8)
      drum(a,y+.4,d,.124,.28,ivory,.082,8)
    }
  }
  function cornice(y:number,d:number,w:number){
    for(const [dy,h,depth,c] of [[-.36,.22,.38,stone],[-.17,.16,.64,ivory],[.04,.28,.96,ivory],[.2,.06,1.04,slate]])
      b.box(c,w+depth,h,depth,0,y+dy,d)
  }
  function cross(u:number,y:number,d:number){
    b.box(iron,.115,2.1,.12,u,y,d);b.box(iron,1.15,.12,.12,u,y+.36,d)
  }
  function pediment(y:number,w:number,h:number,d:number,c:number){
    const shape=new T.Shape()
    shape.moveTo(-w/2,0);shape.lineTo(0,h);shape.lineTo(w/2,0)
    b.append(new T.ExtrudeGeometry(shape,{depth:.38,bevelEnabled:false}),c,0,y,d)
    for(const s of sides)b.rail(ivory,.19,vec(0,y+h,d+.39),vec(s*w/2,y,d+.39))
    cornice(y,d+.22,w)
  }
  return {...b,finish,lettering,playbill,drum,dome,column,arch,opening,galleryRail,cornice,cross,pediment,world}
}
type Front=ReturnType<typeof frontage>

function basilica(f:Front){
  const peach=0xe3aa80
  f.box(peach,25,14,4,0,5,-.85)
  f.box(peach,13,9,5,0,16,-1.3)
  for(const s of sides){
    for(const x of [3.65,5.25,10.8,11.9]){
      f.box(ivory,1,11.2,.58,s*x,5.5,1.27)
      f.column(s*x,.47,1.65,10.42,.45)
      f.box(stone,1.35,1.1,1.14,s*x,.36,1.64)
      if(x<6)f.column(s*x,12,1.52,7.8,.4)
    }
    f.opening(s*8,.04,1.23,2.42,4.46,true)
    f.opening(s*8,6.6,1.23,1.76,3.2)
    f.arch(s*8,4.63,1.48,1.7,.18)
    f.box(ivory,3.8,.22,.65,s*8,4.6,1.45)
    f.append(new T.TorusGeometry(1.38,.26,8,24),ivory,s*8.13,13.3,.51)
    f.rail(ivory,.26,vec(s*6,18.3,.58),vec(s*9.15,14.4,.58))
    f.drum(s*11.54,12.95,1.31,.45,1.68,ivory,.14)
    f.oval(stone,.28,.35,.28,s*11.54,13.94,1.31)
  }
  f.opening(0,0,1.25,4,6.4,true)
  f.arch(0,6.2,1.64,2.7,.24)
  f.box(ivory,5.8,.34,.94,0,6.26,1.69)
  f.box(stone,6.5,1.6,.38,0,9.52,1.4)
  f.lettering('S. IOANNI BAPTISTAE',0,9.66,1.61,5.75,.58)
  f.lettering('MDCCLXII',0,9.14,1.61,2.2,.41)
  f.cornice(11.62,1.5,25)
  f.opening(0,13,1.28,3.44,5.47)
  f.pediment(20,13.6,3.38,1.21,peach)
  f.oval(ivory,1.1,1.1,.3,0,21.42,1.63)
  f.cross(0,24.4,1.45)
  // Nave, lantern and the separate mapped belfry at the back of the apse.
  f.box(0xddb698,12,6,42,0,15,-23)
  f.drum(0,18,-34,6.7,5,ivory)
  f.dome(0,20,-34,6.7,7,green)
  f.drum(0,27,-34,1.4,3,stone);f.cross(0,29,-34)
  f.box(peach,5.7,31,5.7,16,15,-45)
  for(const y of [22,29,31])f.box(ivory,6.4,.46,6.4,16,y,-45)
  for(const x of [14.5,17.5])f.opening(x,24,-42.08,1.5,4.1)
  f.drum(16,33,-45,3.5,5,green,1.1,8);f.cross(16,36.4,-45)
}

function theatre(f:Front){
  f.box(0xe5d6bf,32.8,15.2,1.3,0,5.58,-.52)
  for(let i=-4;i<=4;i++){
    const u=i*3.56
    f.opening(u,-.28,.19,2.23,4.62,Math.abs(i)<=2)
    f.opening(u,5.88,.19,1.86,4.15)
    f.box(stone,2.54,.21,.6,u,10.37,.33)
    f.box(ivory,2.76,.14,.72,u,10.57,.32)
    if(Math.abs(i)<=1)continue
    for(let k=0;k<8;k++)f.box(stone,1.02,.52,.24,u-Math.sign(i)*1.78,k*.58,.22)
  }
  for(const s of sides){
    for(const x of [5.36,9,15.8])f.column(x*s,5.21,.46,5.78,.42)
    f.lettering(s>0?'C A V O U R':'T E A T R O',s*7.9,12,.24,7.8,1.33)
    for(let i=0;i<5;i++)f.box(ivory,.92,.72,.92,s*15.8,.4+i*.88,.31)
  }
  f.playbill(-10.68,'La riviera','#8c342d')
  f.playbill(10.68,'Vento di mare','#1c5260')
  f.cornice(5,.37,32.8);f.cornice(13,.32,33)
  f.box(stone,11.6,.38,1.8,0,5.08,1.12)
  f.galleryRail(0,5.26,1.89,11.5)
  f.pediment(13.45,12,2.7,.18,0xd4bea0)
  f.oval(stone,1.25,1.56,.36,0,13.4,.68)
  f.oval(gold,.79,1.1,.22,0,13.4,.92)
  f.rail(iron,.048,vec(0,6.2,1.92),vec(0,10,3.82))
  for(let k=0;k<3;k++)f.box([0x216548,ivory,0xad3127][k],.59,1.18,.06,.3+k*.59,9.32,3.75)
}

function oratory(f:Front){
  f.box(0xf1d3a6,11.7,12.7,1.5,0,4.25,-.6)
  f.opening(0,0,.22,2.5,4.3,true)
  for(let i=-1;i<=1;i++)f.arch(i*3.46,3.56,2.67,1.73,.19)
  for(const x of [-5.19,-1.73,1.73,5.19])f.column(x,0,2.67,3.6,.29)
  f.box(stone,11.45,.32,3,0,5.47,1.5)
  f.box(0xe9be83,11.36,.72,2.9,0,5.98,1.46)
  f.cornice(6.39,2.84,11.6)
  f.box(0xe6b37d,4.48,3.63,2.83,0,8.23,1.43)
  f.cornice(10.03,2.84,4.7)
  f.dome(0,10.05,2.4,2.14,.91,0xf2d098)
  f.cross(0,11.46,2.38)
  for(const s of sides){
    f.arch(s*3.51,2.91,.24,1.25,.092)
    f.box(ivory,2.68,.125,.23,s*3.51,.39,.255)
  }
  for(const s of sides){
    f.column(2.15*s,6.51,2.89,3.41,.12)
    f.box(stone,.6,.87,.61,s*1.72,.38,2.68)
  }
  for(let n=0;n<6;n++)f.box(stone,10.9,.32,.49,0,-.17-n*.27,3+n*.46)
  f.box(rose,3.3,17,3.3,-3.6,7.8,-8)
  f.opening(-3.6,12.5,-6.3,1.51,2.73)
  f.drum(-3.6,18,-8,2.3,3.7,slate,.12,8)
}

function villa(f:Front,grock:boolean){
  const w=grock?26:19,wall=grock?0xe4aa74:0xe9c9a1
  f.box(wall,w,18,3,0,2.5,-1.47)
  for(let i=-2;i<=2;i++){
    const u=i*w/5
    for(const y of [.25,5.25])f.opening(u,y,.1,1.94,3.54,!i&&y<1)
    f.box(ivory,2.4,.15,.4,u,9.1,.22)
    f.box(0x59645b,1.53,.81,.19,u,10.06,.08)
  }
  f.cornice(4.62,.21,w);f.cornice(11.25,.25,w)
  for(const s of sides)for(const u of [w*.47,w*.29])f.column(u*s,.06,.24,10.73,.34)
  f.box(stone,w*.58,.35,3.3,0,4.52,1.62)
  f.galleryRail(0,4.7,3.1,w*.58)
  for(const u of [-.27,-.095,.095,.27])f.column(u*w,.05,2.86,4.27,.28)
  for(let k=0;k<8;k++)f.box(stone,w*.54,.32,.54,0,-.17-k*.24,3.35+k*.5)
  if(!grock){
    f.pediment(11.65,8.2,2,.08,wall)
    f.box(iron,5.4,.72,.24,0,4.43,3.32)
    f.lettering('MACI   ·   VILLA FARAVELLI',0,4.43,3.46,4.9,.55,'#fff2d6')
    f.drum(7,6,-6,3.7,14,wall);f.drum(7,13,-6,4,.37,ivory)
    f.dome(7,13,-6,3.92,2.62,slate)
    return
  }
  // Villa Bianca's stacked lookout, terrace and island garden.
  f.galleryRail(0,11.55,.47,25.9)
  f.box(wall,6.8,9,7,-4,15,-5)
  for(const y of [12.4,16.3])for(const x of [-5.59,-2.41])f.opening(x,y,-1.43,1.82,2.85)
  for(const y of [15.65,19.5]){
    f.box(ivory,8,.35,8,-4,y,-5)
    f.galleryRail(-4,y+.19,-1.15,7.88)
  }
  for(const s of sides)for(const t of sides)f.column(-4+s*2.88,19.68,-5+t*2.88,3.45,.31)
  f.drum(-4,23.25,-5,4.98,.52,ivory,4.6,8)
  f.dome(-4,23.28,-5,4.35,3.46,green)
  f.drum(-4,27,-5,.64,2,gold,.04)
  for(const s of sides){
    f.drum(s*11,7,1,1.78,10,wall)
    f.dome(s*11,12,1,1.96,2.36,green)
    f.opening(s*11,6.5,2.8,1.18,2.9)
  }
  const y=-1.98
  for(const [r,h,c] of [[1,0,stone],[.965,.11,0x357574]]){
    f.append(new T.CylinderGeometry(1,1,.42,48).scale(10*r,1,6*r),c,5,y+h,19)
  }
  f.drum(7,y+.38,19,3.1,.68,ivory)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    f.column(7+Math.sin(a)*2.22,y+.72,19+Math.cos(a)*2.22,3.4,.15)
  }
  f.drum(7,y+4.16,19,3.12,.31,ivory)
  f.dome(7,y+4.3,19,3,2.4,green)
  f.drum(7,y+6.97,19,.14,.68,gold,.04)
  for(let i=0;i<12;i++){
    const u=-6+i*.88,v=y+.43+.62*Math.sin(i*Math.PI/11)
    f.box(stone,.91,.26,1.6,u,v,19)
    for(const s of sides){
      f.box(ivory,.14,.95,.14,u,v+.52,19+s*.74)
      if(i>0){
        const prev=y+.43+.62*Math.sin((i-1)*Math.PI/11)
        f.rail(ivory,.08,vec(u-.88,prev+1,19+s*.74),vec(u,v+1,19+s*.74))
      }
    }
  }

}

function olive(f:Front){
  f.box(0xc09b75,19,13.4,1.6,0,5,-.74)
  for(let i=-2;i<=2;i++){
    const u=i*3.64
    for(const y of [1,6.07]){
      f.opening(u,i===0&&y<2?0:y,.13,2.42,y<2?3.47:4,i===0&&y<2)
      for(const s of sides)f.box(iron,.066,2.2,.09,u+.55*s,y+1.23,.24)
    }
    f.box(0x995f44,.41,12.7,.45,u-1.82,5,.25)
  }
  f.cornice(11.47,.38,19)
  f.box(0x354736,13,1.17,.54,0,5.06,.67)
  f.lettering('MUSEO DELL’OLIVO   ·   CARLO CARLI',0,5.06,.96,12.4,1,'#f9e6bb')
  f.box(green,5,.18,2.1,0,4.28,1.15)
  for(const x of [-2.8,2.8]){
    f.drum(x,.23,1,.33,.79,rose,.55)
    f.drum(x,1,1,.09,1.6,wood)
    f.oval(0x69804b,.79,.89,.77,x,2.05,1)
  }
}

// A fixed first vertex identifies each outline in the bundled city, like the
// sanctuary. Extrude the actual polygon, then work in the entrance's local frame.
const sites:[number,number,number,number,number,number,number,(f:Front)=>void][]=[
  [2674.7,1258.1,2621,1273,-1.39,12,0xe3aa80,basilica],
  [382.4,2643.1,351.25,2620.45,-2.475,12.6,0xe5d6bf,theatre],
  [317.7,2913.7,303.4,2930.4,-.973,10,0xf1d3a6,oratory],
  [2773.1,619.7,2788,627.5,.052,11.32,0xe4aa74,f=>villa(f,true)],
  [1280.9,1732.5,1277,1752.1,.71,11.3,0xe9c9a1,f=>villa(f,false)],
  [2240.7,733.9,2258.75,739.45,1.86,11.5,0xc09b75,olive]
]
export function landmark(group:T.Group,path:number[],low:number,plaster:T.MeshStandardMaterial,evening:{value:number},photo?:T.Material){
  // Via del Monastero continues under the east wing beyond the last open bay.
  // Leave the ground floor open between the two solid returns of the building.
  if(path[0]===388.8&&path[1]===3007.3){
    const f=frontage(group,390,3001,0,49)
    const shape=new T.Shape()
    shape.moveTo(path[0]-390,3001-path[1])
    for(let i=2;i<path.length-2;i+=2)shape.lineTo(path[i]-390,3001-path[i+1])
    f.append(new T.ExtrudeGeometry(shape,{depth:13,bevelEnabled:false}).rotateX(-Math.PI/2),0xe2be96,0,4.2,0)
    for(const [a,d] of [[-5,-.4],[-1,-1.7],[3,-3],[0,3.8],[5,2.1]]){
      f.column(a,-.42,d,4.65,.42)
    }
    for(const [a,d] of [[-1,6],[0,-6],[2,-10],[12,-18]]){
      f.append(new T.BoxGeometry(a===12?22:5,13,4).rotateY(a===12?.54:0),stone,a,-2.34,d)
    }
    f.finish()
    return true
  }
  const site=sites.find(s=>s[0]===path[0]&&s[1]===path[1])
  if(!site)return false
  const [,,x,z,yaw,height,color,draw]=site
  const grade=imperia.height(x,z),f=frontage(group,x,z,yaw,grade)
  const shape=new T.Shape()
  for(let i=0;i<path.length-2;i+=2){
    const u=path[i]-x,v=path[i+1]-z
    const a=u*Math.cos(yaw)-v*Math.sin(yaw),b=-u*Math.sin(yaw)-v*Math.cos(yaw)
    if(i===0)shape.moveTo(a,b);else shape.lineTo(a,b)
  }
  const bottom=low-grade-3
  for(const [y,h,c] of [[bottom,height-bottom,color],[height,.3,slate]]){
    f.append(new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2),c,0,y,0)
  }
  // Window reveals along exposed sides of the actual footprint.
  const contour=shape.getPoints()
  const sign=T.ShapeUtils.isClockWise(contour)?1:-1
  for(let i=0;i<contour.length;i++){
    const a=contour[i],b=contour[(i+1)%contour.length],len=a.distanceTo(b)
    if(len<5||Math.min(a.y,b.y)<1.9)continue
    const dx=(b.x-a.x)/len,dz=(a.y-b.y)/len
    const nx=sign*dz,nz=-sign*dx
    const n=Math.floor(len/3.3)
    for(let k=0;k<n;k++){
      const u=a.x+dx*len*(k+.5)/n,d=-a.y+dz*len*(k+.5)/n
      const p=f.world(u,0,d)
      for(let y=height-3.1;y>imperia.height(p.x,p.z)-grade+1.4;y-=3.9){
        for(const [w,h,offset,dy,c] of [[1.63,2.51,.05,0,stone],[1.32,2.22,.11,0,glass],[.07,2.22,.15,0,iron],[1.86,.16,.19,-1.21,ivory]])
          f.append(new T.BoxGeometry(w,h,dy?.37:.09).rotateY(-Math.atan2(dz,dx)),c,u+nx*offset,y+dy,d+nz*offset)
      }
    }
  }
  draw(f);f.finish(plaster,evening)
  if(draw===oratory&&photo){
    panel(group,photo,0,f.world(0,8.22,2.921),yaw,4.16,3.42)
    for(const s of sides)panel(group,photo,s<0?1:2,f.world(s*3.51,2.29,.164),yaw,2.5,3.77)
  }
  return true
}

function logge(group:T.Group){
  for(let i=1;i<gallery.length;i++){
    const [x,z]=gallery[i-1],[u,v]=gallery[i]
    const len=Math.hypot(u-x,v-z),n=Math.max(1,Math.round(len/3.55)),span=len/n
    const f=frontage(group,(x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x),49)
    f.box(stone,len+.15,14,7,0,-7.03,-1.5)
    f.box(0xf8ebd1,len+.24,5.1,.55,0,2.12,-1.89)
    f.box(ivory,len+.23,.73,5.4,0,4.77,-.56)
    f.box(0xe0c5a3,len+.18,6.7,6,0,8.42,-.98)
    f.cornice(11.79,1.77,len)
    f.box(stone,len+.22,.78,.39,0,.37,1.65)
    f.box(ivory,len+.23,.12,.55,0,.8,1.65)
    for(let k=0;k<n;k++){
      const a=(k+.5)*span-len/2
      f.column(a-span/2,.83,1.65,1.89,.215)
      f.arch(a,2.72,1.65,span/2,.19)
      f.opening(a,7,2.06,1.19,2.1)
      if(k%3===1)f.opening(a,0,-1.54,1.36,2.32,true)
      // Solid spandrel above the curve, with the reveal returning into the vault.
      for(let j=0;j<16;j++){
        const t=(j+.5)/8-1,h=1.86-span*.5*Math.sqrt(1-t*t)
        if(h>0)f.box(ivory,span/16+.01,h,.4,a+t*span/2,4.58-h*.5,1.65)
      }
      f.append(new T.CylinderGeometry(span/2,span/2,3.47,20,1,true,Math.PI/2,Math.PI).rotateX(Math.PI/2).scale(-1,1,1),stone,a,2.72,0)
    }
    f.finish()
  }
}

export function danteArcade(group:T.Group,a:Arcade,roof:number,plaster:T.MeshStandardMaterial,lights:Lighting,small:boolean,field:T.Texture,bounce?:ReturnType<typeof districtBounce>){
  const {x,z,u,v,span,length,dx,dz,profile,bays,pier,paint:lime,joinery}=a
  const grade=pavementHeight(imperia,(x+u)/2,(z+v)/2),yaw=-Math.atan2(dz,dx)
  const f=frontage(group,(x+u)/2,(z+v)/2,yaw,grade)
  const ground=(s:number,d:number)=>pavementHeight(imperia,x+dx*s-dz*d,z+dz*s+dx*d)-grade
  const top=roof-grade,deck=profile?.deck??6.15
  f.box(lime,length,top+3,.3,0,(top-3)/2,-.15)
  f.cornice(top-.26,.05,length)
  f.box(stone,length,.28,2.52,0,deck-.14,1.22)
  f.box(ivory,length,.145,2.69,0,deck,1.23)
  // The arched openings have a continuous soffit. The piers below them
  // follow the street independently, leaving the spring line level.
  const spring=profile?.spring??3.65,centre=Math.floor(bays/2)
  for(let i=0;i<=bays;i++){
    const s=i*span,b=ground(s,2.1),c=s-length/2
    f.box(profile?lime:0xdac6a6,pier,spring-b+.38,.72,c,(spring+b-.38)/2,2.1)
    f.box(0x95836f,pier+.23,.76,.93,c,b+.035,2.1)
    f.box(stone,pier+.2,.13,.89,c,b+.45,2.1)
    f.box(ivory,pier+.26,.19,.96,c,spring-.08,2.1)
    f.box(stone,pier+.1,.1,.79,c,spring-.26,2.1)
  }

  const signs:number[]=[],uv:number[]=[]
  const panesByBay:number[][]=[]
  const fine:[number,number][]=[]
  const floors=Math.max(2,Math.round((top-deck)/3.45)),rise=(top-deck)/floors
  for(let i=0;i<bays;i++){
    const s=(i+.5)*span,c=s-length/2,b=ground(s,.23)
    const r=profile?profile.crowns[i]-spring:span/2-.34
    const arch=new T.Shape()
    arch.moveTo(-span/2,0);arch.lineTo(-r,0)
    arch.absarc(0,0,r,Math.PI,0,true)
    arch.lineTo(span/2,0);arch.lineTo(span/2,deck-spring-.16)
    arch.lineTo(-span/2,deck-spring-.16);arch.closePath()
    f.append(new T.ExtrudeGeometry(arch,{depth:.65,curveSegments:10,bevelEnabled:false}),lime,c,spring,1.77)
    f.arch(c,spring,2.43,r+.065,.105)
    f.box(ivory,span,.085,2.35,c,deck-.34,1.18)
    // Pendant lanterns hang inside the soffits, clear of the pedestrian path.
    f.drum(c,(deck+4.37)/2,1.19,.022,deck-4.37,iron,.022,6)
    f.drum(c,4.35,1.19,.28,.18,iron,.095,6)
    f.drum(c,4.03,1.19,.14,.47,0xffe6ae,.22,6)
    f.drum(c,3.77,1.19,.18,.082,iron,.18,6)
    if(profile){
      // Narrow joints in the ashlar and a pale stone keystone.
      for(let y=.78;y<spring-.32;y+=.41)f.box(0xbc935d,pier,.018,.014,c-span/2,y,2.462)
      const crown=profile.crowns[i]
      f.box(ivory,.32,deck-crown-.31,.14,c,(deck+crown-.12)/2,2.47)
    }
    if(i%2===0){
      const at=c-span*.5
      f.box(iron,.66,.23,.27,at,2.66,2.57)
      for(let j=0;j<7;j++){
        const px=at+(j-3)*.092
        f.append(new T.IcosahedronGeometry(.15),j%2?0x325730:0x577239,px,2.78+.07*Math.sin(j),2.65)
        if(j%3!==0)f.append(new T.IcosahedronGeometry(.081),i%4?0xdb4440:0xffe3c2,px,2.81,2.76)
      }
    }
    // Each bay steps with its own threshold. Extend the plinth below grade.
    f.box(stone,span-.02,.72,.24,c,b-.25,.12)
    if(i===centre){
      f.opening(c,b,.14,2.28,3.54,true)
    }else{
      panesByBay.push([c,b+1.5,.357,span-.59,2.48])
      const k=i<centre?i:i-1
      f.box(joinery,span-.25,3.51,.13,c,b+1.68,.066)
      f.box(glass,span-.56,2.52,.04,c,b+1.5,.15)
      for(const side of sides){
        f.box(joinery,.094,2.68,.12,c+side*.56,b+1.49,.21)
        f.box(ivory,.17,3.53,.28,c+side*(span/2-.14),b+1.67,.14)
        f.box(gold,.032,.42,.045,c+side*.46,b+1.15,.293)
      }
      f.box(stone,span-.35,.15,.39,c,b+.12,.21)
      f.box(gold,span-.39,.038,.06,c,b+2.86,.184)
      f.box(gold,span-.39,.038,.06,c,b+3.37,.184)
      f.box(joinery,span-.44,.072,.088,c,b+2.29,.21)
      const name=a.names[k]
      for(const side of sides){
        const mid=c+side*1.27
        if(['ARTE','STAMPE','FOTO','CORNICI','STUDIO'].includes(name)){
          f.box(gold,.95,1.24,.076,mid,b+1.39,.23)
          f.box(ivory,.87,1.16,.038,mid,b+1.39,.281)
          f.box(side>0?0x45767a:0xbf633d,.69,.94,.021,mid,b+1.39,.31)
          f.box(0xdcb67b,.69,.34,.025,mid,b+1.13,.321)
        }else if(['MODA','LINO','SETA','PELLI','BORSE'].includes(name)){
          f.box(gold,1.13,.04,.06,mid,b+2.03,.22)
          for(let j=0;j<4;j++){
            const t=mid+(j-1.5)*.24
            f.box(wood,.033,.24,.055,t,b+1.92,.22)
            f.box([0x983f2c,0xcca36d,0x557078,ivory][(j+k)%4],.21,1+.11*(j%3),.12,t,b+1.28,.25)
          }
        }else{
          for(const h of [.59,1.28]){
            f.box(wood,1.21,.055,.15,mid,b+h,.25)
            for(let j=0;j<(small?3:5);j++){
              const height=.18+.035*((j*3+k)%5),at=mid+(j-(small?1:2))*(small?.32:.176)
              const bottle=name==='VINI'||name==='OLIO'
              f.box(bottle?0x475332:[0xa95039,0xd4b570,0xf2e5bf,0x597269][(j+k)%4],.125,height,.09,at,b+h+.03+height/2,.222)
              if(bottle)f.box(gold,.045,.112,.05,at,b+h+height+.08,.222)
            }
          }
        }
      }
      for(const [l,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        signs.push(c+(l-.5)*2.87,b+2.87+t*.49,.164)
        uv.push(l,1-(k+1-t)/8)
      }
    }
    for(let j=0;j<floors;j++){
      const y=deck+j*rise,mid=y+rise*.51,h=rise*.58
      const closed=(i*5+j*3+Math.round(x))%7===0
      f.box(0x664d3c,1.67,h+.22,.093,c,mid,.035)
      f.box(glass,1.41,h,.045,c,mid,.082)
      f.box(ivory,1.97,.115,.38,c,mid-h/2-.095,.16)
      f.box(ivory,1.86,.14,.21,c,mid+h/2+.116,.094)
      f.box(stone,.058,h,.067,c,mid,.13)
      f.box(stone,1.46,.06,.062,c,mid+h*.21,.13)
      for(const side of sides){
        const at=c+side*(closed?.38:1.26)
        f.box(joinery,.745,h+.14,.105,at,mid,.187)
        if(!small){
          f.box(0x222e29,.61,h-.055,.035,at,mid,.255)
          for(let l=0;l<8;l++)fine.push([at,mid+(l-3.5)*(h-.17)/8])
        }
      }
      if(j===0&&i%3===1){
        f.box(ivory,2.94,.18,1.21,c,y+.43,.6)
        for(const h of [.59,1.46])f.box(iron,2.88,.045,.045,c,y+h,1.16)
        for(let k=-8;k<=8;k++)f.box(iron,.035,.9,.036,c+k*.17,y+1.01,1.16)
        for(const side of sides)f.box(iron,.055,.055,1.15,c+side*1.42,y+1.46,.59)
      }
    }
  }
  // Keep the louvres at the end of the non-indexed batch. At distance
  // only the backing panels remain, without an extra draw or material.
  const fineVertices=6*fine.length
  for(const [at,y] of fine)f.append(new T.PlaneGeometry(.62,.094).rotateX(-.37),joinery,at,y,.29)
  const face=f.finish(plaster,lights.late,field,{width:length,wet:lights.wet})
  bounce?.attach(face.material)
  const vertices=face.geometry.attributes.position.count
  const map=paint(512,768,g=>{
    g.fillStyle='#ffe2a5';g.textAlign='center';g.font='bold 62px Georgia, serif'
    a.names.forEach((name,i)=>g.fillText(name,256,96*i+69,477))
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(signs,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const labels=new T.Mesh(geo,new T.MeshStandardMaterial({map,alphaTest:.35,emissive:0x73532a}))
  labels.rotation.y=yaw;labels.position.set((x+u)/2,grade,(z+v)/2)
  labels.material.addEventListener('dispose',()=>map.dispose())
  labels.userData.ownMaterial=true
  const display=panes(panesByBay,danteGlass(lights.late))
  display.position.copy(labels.position)
  display.rotation.copy(labels.rotation)
  display.userData.ownMaterial=true
  group.add(labels,display)
  return (px:number,pz:number)=>{
    const distance=Math.hypot(px-face.position.x,pz-face.position.z)
    display.visible=distance<(small?40:65)
    labels.visible=distance<100
    face.geometry.setDrawRange(0,distance<62?vertices:vertices-fineVertices)
  }
}

function lamp(f:Front,x:number,y:number,d:number){
  f.drum(x,y+1.79,d,.094,4.52,iron,.059,8)
  f.drum(x,y+.21,d,.19,.85,iron,.115,8)
  f.drum(x,y+4.19,d,.18,.55,0xffdfa1,.28,6)
  f.drum(x,y+4.56,d,.35,.23,iron,.061,6)
  f.oval(iron,.065,.09,.065,x,y+4.74,d)
}
function bench(f:Front,x:number,y:number,z:number){
  for(const s of sides)f.box(iron,.09,.75,.49,x+s*.73,y+.1,z)
  for(let k=0;k<4;k++)f.box(wood,1.96,.07,.12,x,y+.48,z-.21+k*.14)
  for(const s of sides)f.box(iron,.06,.64,.06,x+s*.73,y+.72,z+.22)
  for(let k=0;k<3;k++)f.box(wood,1.96,.11,.08,x,y+.68+k*.14,z+.19)
}
function quay(group:T.Group,x:number,z:number,u:number,v:number,n:number,port=false){
  const f=frontage(group,(x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x),0)
  const span=Math.hypot(u-x,v-z)/n
  for(let i=0;i<=n;i++){
    const a=(i-n/2)*span,p=f.world(a,0,0),y=imperia.height(p.x,p.z)
    if(i%6===0&&i<n)lamp(f,a,y,0)
    if(port){
      f.drum(a,y+.13,0,.2,.39,iron)
      f.drum(a,y+.36,0,.29,.12,iron)
      if(i%5===1){
        f.box(0xe4ddca,.46,1.11,.38,a,y+.42,0)
        f.box(0x456582,.48,.22,.41,a,y+1,0)
        f.append(new T.TorusGeometry(.36,.086,8,24),0xe25429,a,y+.65,.28)
      }
    }else{
      if(i%6===3)bench(f,a,y,-.55)
      f.drum(a,y+.41,0,.052,1.42,green)
      if(i<n){
        const q=f.world(a+span,0,0),h=imperia.height(q.x,q.z)
        for(const offset of [.42,1.07])f.rail(green,.045,vec(a,y+offset,0),vec(a+span,h+offset,0))
      }
    }
  }
  f.finish()
}

export function districtArt(group:T.Group,key:number,pots:Plant[]){
  const owns=(x:number,z:number)=>tileKey(x,z)===key
  if(owns(342,2986))logge(group)
  if(owns(2609,1272)){
    const f=frontage(group,2609,1272,-1.39)
    for(const side of sides){
      lamp(f,side*7.5,0,2)
      for(let j=0;j<5;j++){
        const a=side*7.5,p=f.world(a,0,2-j*1.93)
        const y=imperia.height(p.x,p.z)-p.y
        f.drum(a,y+.24,2-j*1.93,.13,.86,iron)
        f.oval(iron,.16,.12,.16,a,y+.69,2-j*1.93)
      }
    }
    f.finish()
    const street=frontage(group,2604,1290,0,0)
    for(const [x,z] of [[2602,1290],[2604,1301],[2606,1316],[2608,1330]]){
      const y=imperia.height(x,z)
      street.rail(iron,.018,vec(x-2613,y+6,z-1290),vec(x-2595,y+6,z-1290))
      street.drum(x-2604,y+5.73,z-1290,.029,.55,iron)
      street.drum(x-2604,y+5.34,z-1290,.33,.2,green,.09)
      street.oval(0xffecc5,.14,.12,.14,x-2604,y+5.21,z-1290)
    }
    street.finish()
  }
  if(owns(390,2730)){
    const f=frontage(group,402,2731,.19,0)
    for(const s of sides)for(const x of [-10,0,10]){
      const p=f.world(x,0,s*13),y=imperia.height(p.x,p.z)
      lamp(f,x,y,s*13);bench(f,x+2,y,s*13)
    }
    f.finish()
  }
  if(owns(380,2922)){
    // Low garden walls flank the narrower pedestrian branch of Via Parasio.
    const lane=frontage(group,garden.x,garden.z,garden.yaw)
    for(const side of sides)for(let i=-5;i<=5;i++){
      const a=i*3.1,d=side*garden.wall,p=lane.world(a,0,d)
      const y=pavementHeight(imperia,p.x,p.z)-p.y
      lane.box(0xb7a58d,3.1,1.54,.46,a,y-.27,d)
      lane.box(stone,3.1,.12,.58,a,y+.54,d)
      if(i%3===0)lamp(lane,a,y+.6,d)
      else if(i%2===0){
        lane.drum(a,y+.85,d,.21,.53,rose,.32)
        lane.drum(a,y+1.07,d,.34,.102,0xb35e41)
        lane.drum(a,y+1.13,d,.292,.035,0x513b2b)
        const pot=lane.world(a,y+1.12,d)
        pots.push([pot.x,pot.y,pot.z,.34,.47+.065*Math.sin(a),'flowers'])
      }
    }
    lane.finish()
  }
  if(owns(2852,1365))quay(group,2838,1369,2968,1372,48)
  if(owns(1040,2440))quay(group,1053,2501,1003,2299,48,true)
}

export function piazzas(g:CanvasRenderingContext2D){
  g.save()
  g.lineCap='round'
  for(const [w,tint] of [[3.3,'#bba991'],[2.62,'#c9b9a2']] as const){
    g.beginPath()
    for(const [x,z] of portWalk)g.lineTo(x,z)
    g.lineWidth=w;g.strokeStyle=tint;g.stroke()
  }
  g.beginPath();g.moveTo(366,2928);g.lineTo(418,2907)
  g.lineWidth=5.5;g.strokeStyle='#c9b9a2';g.stroke()
  g.beginPath();g.moveTo(1277,1752);g.lineTo(1294,1771)
  g.lineWidth=4;g.strokeStyle='#c9b9a2';g.stroke()
  g.beginPath();g.moveTo(2788,627);g.lineTo(2785,660)
  g.lineWidth=3.1;g.stroke()
  g.beginPath();g.moveTo(2757.4,657.6);g.lineTo(2767,659.3);g.lineTo(2785,660)
  g.lineWidth=3.65;g.stroke()
  g.restore()
  for(const [x,z,w,h,angle] of [[2609,1272,21,15,-.18],[402,2731,43,29,-.19]]){
    g.save();g.translate(x,z);g.rotate(angle)
    g.fillStyle='#c9b9a2';g.fillRect(-w/2,-h/2,w,h)
    g.lineWidth=.39;g.strokeStyle='#9f8b76'
    g.strokeRect(1-w/2,1-h/2,w-2,h-2)
    for(const r of [2.4,3.15]){
      g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()
    }
    for(let i=0;i<8;i++){
      g.rotate(Math.PI/4);g.beginPath();g.moveTo(0,0);g.lineTo(0,2.4);g.stroke()
    }
    g.restore()
  }
}
