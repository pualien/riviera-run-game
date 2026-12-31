import {localColour} from './imperiaSurvey'
import {crossingView} from './crossingView'
import {guestView} from './guestView'
import {streetScene} from './townView'
import {beginCrowd} from './encounters'
import {combatView} from './combatView'
import {portHouse} from './borghi'
import {morianiView} from './morianiView'
import {sprungLoad} from './sprungLoad'
import {belgranoEdge,belgranoFront} from './belgrano'
import {onegliaView} from './onegliaView'
import {firstPerson} from './firstPerson'
import {impactFragments} from './impactFragments'
import {quayReflections} from './quayReflections'
import {lampoDriver} from './lampo'
import {CourierFocus,eyeExposure} from './courierFocus'
import {courierMotion} from './courier'
import {villaApproach,cascioneShops} from './streetApproachArt'
import {foundation,terrainStep,pavementHeight} from './streetPaving'
import {parasioHouse,parasioWall} from './parasio'
import {danteWall} from './dante'
import {districtWindow,groundPixels} from './streaming'
import {windClock} from './seaState'
import {daylight} from './daylight'
import {shopEdge} from './quayShops'
import {sundayView} from './sundayView'
import {coastalRain,sheltered,type CoastalWeather} from './coastalRain'
import {districtBounce} from './districtBounce'
import {districtLife} from './districtLife'
import {boatMotion,seaLevel} from './boatMotion'
import {selected} from './fleet'
import {buildRide} from './fleetView'
import {danteArcade,landmark,districtArt,piazzas} from './landmarkArt'
import {walks,galleryWing,foceSteps,landingY,foceFrame,foceHeight,foceFoot} from './landmarkStops'
import {navale} from './navale'
import {torrazza} from './torrazza'
import {streetReflection} from './streetLight'
import {sanctuary} from './imperiaSanctuary'
import {crossingPaint,pavementLight} from './streetSurvey'
import {colombo,colomboFront} from './colombo'
import {kerbRise,apronHeight,coverContact,moistureClock} from './surfaceWeather'
import {foreshore} from './imperiaSurf'
import {survey,vegetation,vergeCover,colomboHeight,registered} from './imperiaSurvey'
import {buildingUse,specialWall} from './imperiaBuildings'
import {streetDetails,type DetailCell} from './imperiaDetail'
import {vehicleImages} from './vehicleImages'
import {beach} from './imperiaBeach'
import {coachwork,lighting} from './rivieraLight'
import {greenery,vergePlants,hipRoof,skyline,type Plant} from './rivieraLandscape'
import {blocks,lip} from './calata'
import {calata} from './calataView'
import {photograph,repeatScan,StreetFronts} from './imperiaPhotos'
import {hinterland,landmarks,surface,waterfront} from './imperiaArt'
import * as T from 'three'
import {atmosphere,paint,type surfaces} from './surfaces'
import {angle,clamp,distance} from './motion'
import {docks,roofLevel,imperia,person,size,tileKey,inside,type Visit} from './imperia'
import {cartography,outline} from './imperiaMap'
import {makeLampo} from './motorpool'
import {rearView} from './lampo'
import {visibleCrush,damage} from './imperiaCareer'
import type {loadPeople} from './models'
import type {State} from './types'

const fabrics={rust:'',marine:'#225d7b',lemon:'#e6ab32'}

function facade(){
  const tex=paint(768,256,g=>{
    for(let n=0;n<3;n++){
    g.save();g.translate(n*256,0)
    g.fillStyle='#f6eadb';g.fillRect(0,0,256,256)
    g.fillStyle='#aaa39a';g.fillRect(0,0,256,5)
    g.fillStyle='#fff9eb';g.fillRect(0,5,256,7)
    g.fillStyle='#bab2a6';g.fillRect(73,51,116,167)
    g.fillStyle='#fff9ec';g.fillRect(70,46,116,164)
    g.fillStyle='#243a45';g.fillRect(80,56,96,145)
    g.fillStyle='#607983';g.fillRect(86,62,83,56)
    g.fillStyle='#425963';g.fillRect(86,127,83,67)
    g.fillStyle='#e2dacf';g.fillRect(126,56,5,145);g.fillRect(81,120,95,5)
    if(n===1){
      g.fillStyle='#d5bc8d';g.fillRect(85,62,82,130)
      g.fillStyle='#957858';g.fillRect(125,62,4,130)
    }
    for(const x of (n===2?[81,127]:[25,185])){
      g.fillStyle='#304d49';g.fillRect(x,53,46,150)
      g.fillStyle='#527269'
      for(let y=64;y<195;y+=8)g.fillRect(x+4,y,38,3)
    }
    g.fillStyle='#ac9e88';g.fillRect(60,211,136,9)
    g.fillStyle='#fff9e8';g.fillRect(57,202,142,10)
    if(n===0){
      g.fillStyle='#323a39';g.fillRect(49,153,158,5)
      for(let x=50;x<210;x+=12)g.fillRect(x,154,3,47)
      g.fillStyle='#805435';g.fillRect(69,182,97,18)
      g.fillStyle='#3e643a';g.fillRect(74,170,87,14)
      g.fillStyle='#b74131'
      for(let x=79;x<164;x+=18)g.fillRect(x,165,9,10)
    }
    g.restore()
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
  return tex
}

export function imperiaView(camera:T.PerspectiveCamera,models:Awaited<ReturnType<typeof loadPeople>>,tex:Awaited<ReturnType<typeof surfaces>>,shade:T.Material,renderer:T.WebGLRenderer,small:boolean){
  const scene=new T.Scene(),clock={value:0},windForce={value:0},seaWind=windClock()
  const spans=crossingView(scene,imperia,tex.road.map!)
  const beaches=foreshore(scene,clock,tex.wet,windForce)
  const sky=atmosphere(scene,tex.clouds,{...survey,windForce,beaches})
  const level=(x:number,z:number,t:number)=>seaLevel(survey.shore,x,z,t,windForce.value,beaches)
  const rain=coastalRain(scene),story=sundayView(scene)
  const buoys=docks.map(({x,z})=>{
    const buoy=new T.Group()
    const base=new T.Mesh(new T.CylinderGeometry(.42,.64,.85,16),new T.MeshStandardMaterial({color:0xd54a22}))
    const band=new T.Mesh(new T.CylinderGeometry(.5,.53,.18,16),new T.MeshBasicMaterial({color:0xfff0cc}))
    band.position.y=.12
    const light=new T.Mesh(new T.SphereGeometry(.18,12,8),new T.MeshBasicMaterial({color:0x55ffe5}))
    light.position.y=.55
    buoy.add(base,band,light);buoy.position.set(x,0,z);scene.add(buoy)
    return buoy
  })
  const afloat=boatMotion(scene,survey.shore,windForce,beaches)
  const friend=guestView(scene,models)
  const street=streetScene(scene)
  const residents=districtLife(scene,models,shade)
  const bob=waterfront(scene,level,models.fabric)
  colombo(scene)
  hinterland(scene,tex.stone)
  const fountain=landmarks(scene),wind=beach(scene,tex)
  const car=makeLampo(),walker=models.person('courier'),driver=models.person('courier')
  const wheelPose=lampoDriver(driver.root)
  let bodyPaint:number|undefined
  const combat=combatView(walker.root,scene,driver.root)
  const motion=courierMotion(walker.root),focus=new CourierFocus()
  function soleHeight(x:number,z:number){
    const deck=imperia.crossings?.sample(x,z)
    if(deck)return deck.y+.012
    const d=lip(x)-z
    if(x>=2464&&x<=2772&&d>=1.07&&d<=30.87)return apronHeight(x-2465,d)+.003
    return pavementHeight(imperia,x,z)+imperia.promenade.lift(x,z)+.008
  }
  const stairBase=soleHeight(foceFoot.x,foceFoot.z)
  const treadHeight=(x:number,z:number)=>foceHeight(stairBase,foceFrame(x,z).d,true)
  const footShadow=new T.Mesh(new T.PlaneGeometry(1.03,.82).rotateX(-Math.PI/2),shade)
  footShadow.position.y=.018;walker.root.add(footShadow)
  // Separate tire contacts keep all four corners grounded in open shade.
  const footprint=paint(160,270,g=>{
    g.fillStyle='#100e0c'
    g.filter='blur(12px)'
    g.globalAlpha=.72
    g.fillRect(36,39,88,192)
    g.filter='blur(3px)'
    g.globalAlpha=.96
    for(const x of [40,120])for(const z of [69,201])g.fillRect(x-7,z-12,14,24)
  })
  const roadShadow=new T.Mesh(new T.PlaneGeometry(3.2,5.4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:footprint,transparent:true,depthWrite:false}))
  roadShadow.position.y=.006;car.root.add(roadShadow)
  driver.root.position.set(-.37,.13,0);driver.root.scale.setScalar(.85);car.body.add(driver.root)
  const rider=models.person('courier')
  rider.update(0,0,'seated')
  rider.root.scale.setScalar(.9)
  const mount=new T.Group()
  const passenger=models.person('Teo')
  passenger.root.position.set(.37,.13,0);passenger.root.scale.setScalar(.85)
  mount.add(car.root,rider.root,passenger.root)
  scene.add(mount,walker.root)
  let lastSpeed=0,bodyPitch=0,bodyRoll=0
  let ride:ReturnType<typeof buildRide>|undefined
  const shop=paint(512,256,g=>{
    g.fillStyle='#d9c6ac';g.fillRect(0,0,512,256)
    for(const x of [18,277]){
      g.fillStyle='#1f3839';g.fillRect(x,50,207,206)
      g.fillStyle='#48626a';g.fillRect(x+8,60,191,113)
      g.fillStyle='#b18651';g.fillRect(x+99,60,7,192)
      g.fillStyle='#9f4f31';g.fillRect(x+10,197,186,46)
    }
    for(let i=0;i<32;i++){
      g.fillStyle=i%2?'#fff1c8':'#a44c34';g.fillRect(i*16,18,16,42)
    }
    g.fillStyle='#35312a';g.fillRect(0,0,512,16)
  })
  shop.wrapS=shop.wrapT=T.RepeatWrapping
  const borghi=photograph('borghi'),portoStereo=photograph('porto-stereo')
  const balcony=photograph('calata'),photo=photograph('oneglia'),dante=photograph('dante'),belgrano=photograph('belgrano')
  const moltedo=photograph('moltedo')
  const panes=new T.MeshStandardMaterial({color:0x718588,side:T.DoubleSide,roughness:.18,metalness:.28})
  panes.onBeforeCompile=s=>{
    s.uniforms.streetLightField={value:survey.light.texture}
    s.uniforms.skySheet={value:tex.clouds};s.uniforms.night=lights.late
    s.fragmentShader=streetReflection+'uniform sampler2D skySheet;uniform float night;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec3 reflected=texture2D(skySheet,vec2(.55+atan(ray.x,-ray.z)*.15915,max(.0,ray.y*.8))).rgb;
      float horizon=smoothstep(-.19,.18,ray.y);
      outgoingLight+=localReflection(ray)*.45*(1.-night*.89);
      outgoingLight+=mix(vec3(.032,.048,.025),reflected*.47,horizon)*(1.-night*.81);
      #include <opaque_fragment>`)
  }
  const shutter=new T.MeshStandardMaterial({map:repeatScan('shutter'),side:T.DoubleSide,metalness:.27,roughness:.55})
  const stores=new T.MeshStandardMaterial({map:shop,side:T.DoubleSide})
  const plaster=new T.MeshStandardMaterial({map:facade(),vertexColors:true,side:T.DoubleSide,roughness:.89})
  const solid=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94})
  solid.onBeforeCompile=s=>{
    s.uniforms.masonry={value:tex.wall.map}
    s.uniforms.rvDamp=tex.wet
    s.vertexShader='varying vec3 localWall;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localWall=position;`)
    s.fragmentShader='varying vec3 localWall;uniform sampler2D masonry;uniform float rvDamp;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 n=normalize(cross(dFdx(localWall),dFdy(localWall)));
      float run=dot(localWall.xz,vec2(-n.z,n.x));
      vec3 plasterSample=texture2D(masonry,vec2(run,localWall.y)/2.23).rgb;
      diffuseColor.rgb*=(.72+.57*plasterSample)*(1.-rvDamp*(.16+.13*abs(n.y)));`)
  }
  const colors=[0xf2bc84,0xe89c7f,0xf5dfb2,0xeabc9f,0xffdd97,0xe1c0ae,0xe5d6b2,0xd39872].map(c=>new T.Color(c))
  const roofs=[0xa45b45,0x904935,0xc2714c,0x786f65].map(c=>new T.Color(c))
  const roofsMaterial=new T.MeshStandardMaterial({map:repeatScan('coppi'),vertexColors:true,side:T.DoubleSide,roughness:.89})
  const fixtureBox=new T.BoxGeometry(),fixtureFinish=new T.MeshStandardMaterial({roughness:.73})
  const measurements=new Map<number[],Map<number,number[]>>()
  for(const [index,edge,samples] of registered){
    const path=imperia.data.buildings[index][2]
    if(!measurements.has(path))measurements.set(path,new Map())
    measurements.get(path)!.set(edge,samples)
  }
  const breeze={value:0},foliage=greenery(tex.wood,breeze,windForce,tex.wet)
  const {plant}=foliage,verges=vergePlants(breeze,windForce),district=skyline(scene)
  const island:Plant[]=[]
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    island.push([2371+7.7*Math.cos(a),11.23,1148+7.7*Math.sin(a),1.25,1.1])
  }
  plant(scene,island)
  const marker=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffbd3d}))
  scene.add(marker)
  let warmth=0
  const moisture=moistureClock()
  const lights=lighting(),reflections=coachwork(scene,mount,walker.root,marker,renderer,small)
  const mirrors=small||!renderer.extensions.has('EXT_color_buffer_float')?null:rearView(scene,mount,car.body,renderer,marker)
  const offsets=new Float32Array(4)
  const transfer=sprungLoad()
  let heave=0
  vehicleImages(car.root,false,lights,tex.clouds)
  const height=(x:number,z:number)=>imperia.height(x,z)
  const fragments=impactFragments(scene,height)
  // Avoid repeating a single photo at the same brightness on every block.
  for(const mat of [photo,balcony,dante,belgrano,plaster,stores]){
    mat.onBeforeCompile=s=>{
      s.uniforms.rvLate=lights.late
      s.uniforms.streetLightField={value:survey.light.texture}
      s.uniforms.frontage={value:survey.streets}
      s.uniforms.rvDamp=tex.wet
      s.uniforms.limewash={value:tex.wall.map}
      s.vertexShader='varying vec3 wallPoint,wallNormal;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        wallPoint=position;wallNormal=normal;`)
      s.fragmentShader=streetReflection+'varying vec3 wallPoint,wallNormal;uniform sampler2D frontage,limewash;uniform float rvLate,rvDamp;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 face=normalize(wallNormal);
        float along=dot(wallPoint.xz,vec2(-face.z,face.x));
        float window=1.-smoothstep(.013,.052,dot(diffuseColor.rgb,vec3(.29,.64,.07)));
        float salt=fract(52.982*fract(dot(floor(vec2(along,wallPoint.y)*39.),vec2(.06711,.005837))));
        diffuseColor.rgb*=.91+.14*salt+.067*sin(along*.71+sin(wallPoint.y));
        vec4 streetTone=texture2D(frontage,wallPoint.xz/10752.+.5);
        streetTone.a*=1.-smoothstep(5080.,5376.,max(abs(wallPoint.x),abs(wallPoint.z)));
        float plasterWarmth=(streetTone.g-.38)*streetTone.a;
        diffuseColor.rgb*=1.+vec3(.29,.03,-.39)*plasterWarmth;
        vec3 reflection=reflect(normalize(wallPoint-cameraPosition),face);
        float nearGlass=1.-smoothstep(24.,85.,distance(cameraPosition,wallPoint));
        vec2 faceUV=vec2(along,wallPoint.y)/2.23;
        float streak=texture2D(limewash,faceUV*vec2(1.43,.17)).g;
        float absorption=nearGlass*(1.-window)*rvDamp*(.14+.26*(1.-streak));
        diffuseColor.rgb*=1.-absorption;
        totalEmissiveRadiance+=localReflection(reflection)*window*.32*nearGlass*(1.-rvLate*.88);
        float occupied=fract(sin(dot(floor(vec2(along,wallPoint.y)/3.3),vec2(23.6,71.2)))*952.55);
        totalEmissiveRadiance+=vec3(.48,.215,.067)*window*rvLate*step(.74,occupied);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor*=1.-absorption*.8;`)
    }
  }
  const closeUp=streetDetails(scene,small,lights.late)
  const bounce=districtBounce(lights.late)
  const route=onegliaView(scene,shade,bounce,breeze,lights.late,windForce,tex.wet)
  for(const mat of [photo,balcony,dante,belgrano,plaster,stores,solid,shutter,moltedo,borghi,portoStereo,tex.wall,tex.stone])bounce.attach(mat)
  function chunk(i:number,j:number){
    const x=i*size,z=j*size,key=tileKey(x,z),tile=imperia.tiles.get(key)
    const group=new T.Group()
    const facadeDetails:((x:number,z:number)=>void)[]=[]
    const pots:Plant[]=[]
    districtArt(group,key,pots)
    morianiView(group,key,pots,tex,lights.late,small)
    const cell:DetailCell={faces:[],stones:[]}
    const pixels=groundPixels(small)
    const texture=paint(pixels,pixels,g=>{
      g.fillStyle='#8c9969';g.fillRect(0,0,pixels,pixels)
      g.scale(pixels/size,pixels/size);g.translate(-x,-z)
      outline(g,imperia.sea);g.fillStyle='#0048ec';g.fill()
      if(!tile)return
      // Pavement under the dense blocks leaves green terraces between villages.
      g.fillStyle='#c9b9a2'
      for(const b of tile.buildings){
        outline(g,b[2])
        g.lineJoin='round';g.lineWidth=5.6;g.strokeStyle='#c9b9a2'
        g.fill();g.stroke()
      }
      cartography(g,tile,true)
      g.strokeStyle='#0048ec';g.lineCap='butt'
      for(const [kind,w,,tunnel,q] of tile.roads){
        if(kind||!tunnel||!imperia.crossings?.sample(q[0],q[1]))continue
        outline(g,q);g.lineWidth=w+.72;g.stroke()
      }
      crossingPaint(g,x,z)
      piazzas(g)
      g.save()
      for(const b of tile.buildings){
        outline(g,b[2]);foundation(g)
      }
      g.restore()
    })
    texture.anisotropy=8
    const terrain=new T.PlaneGeometry(size,size,size/terrainStep,size/terrainStep).rotateX(-Math.PI/2)
    const pos=terrain.attributes.position,region=new Float32Array(pos.count*3)
    terrain.setAttribute('regional',new T.BufferAttribute(region,3))
    for(let k=0;k<pos.count;k++){
      const u=x+size/2+pos.getX(k),v=z+size/2+pos.getZ(k)
      pos.setY(k,height(u,v))
      if(Math.max(Math.abs(u),Math.abs(v))>5050){
        const rgb=localColour(u,v)
        if(rgb)for(let j=0;j<3;j++)region[k*3+j]=Math.min(1,rgb[j]/190)
      }
    }
    terrain.computeVertexNormals()
    const pools=new T.DataTexture(pavementLight(x,z),96,96,T.RedFormat)
    pools.minFilter=pools.magFilter=T.LinearFilter
    pools.needsUpdate=true
    const base=new T.Mesh(terrain,surface(texture,pools,clock,tex.road.map!,tex.road.normalMap!,tex.pavers.map,lights))
    bounce.attach(base.material,true)
    base.position.set(x+size/2,0,z+size/2);base.receiveShadow=true;group.add(base)
    const fronts=new StreetFronts(),square=new StreetFronts('piazza'),ochre=new StreetFronts('calata')
    const trim:number[]=[],trimColors:number[]=[]
    function cornice(a:T.Vector2,b:T.Vector2,y:number){
      const d=a.distanceTo(b)
      if(d<1)return
      const x=(b.y-a.y)*.24/d,z=(a.x-b.x)*.24/d
      const ax=a.x+x,az=a.y+z,bx=b.x+x,bz=b.y+z
      trim.push(ax,y,az,bx,y,bz,bx,y-.24,bz,ax,y,az,bx,y-.24,bz,ax,y-.24,az,
        ax,y,az,bx,y,bz,b.x,y,b.y,ax,y,az,b.x,y,b.y,a.x,y,a.y)
      for(let n=0;n<12;n++)trimColors.push(.47,.36,.25)
    }
    const details:{m:T.Matrix4,tint:number}[]=[]
    const structure:typeof details=[]
    const put=(target:typeof details)=>(x:number,y:number,z:number,yaw:number,w:number,h:number,d:number,tint:number)=>{
      const m=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
      target.push({m,tint})
    }
    const fixture=put(details)
    if(Math.max(Math.abs(x),Math.abs(z))>5050){
      for(const [kind,w,,tunnel,q] of tile?.roads??[]){
        if(kind||w<5||tunnel)continue
        for(let i=2;i<q.length;i+=2){
          const dx=q[i]-q[i-2],dz=q[i+1]-q[i-1],len=Math.hypot(dx,dz)
          for(let d=9;d<len-4;d+=24){
            const a=q[i-2]+(d*dx-dz*(w/2+.42))/len,b=q[i-1]+(d*dz+dx*(w/2+.42))/len
            if(tileKey(a,b)!==key||imperia.blocked(a,b))continue
            const edge=imperia.street({x:a,z:b})
            if(edge.d<edge.width/2+.15)continue
            const h=height(a,b)
            fixture(a,h+1.94,b,0,.098,4.14,.098,0x354347)
            fixture(a,h+4.04,b,Math.atan2(dx,dz),.38,.22,.38,0xf2dfb6)
          }
        }
      }
    }
    villaApproach(group,key,pots,tex.wall,tex.stone,lights.late)
    cascioneShops(group,key,pots,tex.wall,lights.late,survey.light.texture)
    const bel:number[]=[],belUV:number[]=[]
    const rivassa:number[]=[],rivassaUV:number[]=[]
    const storefront:number[]=[],frontUV:number[]=[]
    const walls:number[]=[],tints:number[]=[],uv:number[]=[],top:number[]=[],tiles:number[]=[]
    const shutters:number[]=[],shutterUV:number[]=[],glazing:number[]=[]
    const geometry={panes:glazing,solid:trim,colors:trimColors,shutters,uv:shutterUV,put:put(structure)}
    for(const [estimate,index,path,tag] of tile?.buildings??[]){
      const yellowHouse=path[0]===-211&&path[1]===3290.8
      // Three observed levels on the low annex beside the waterfront.
      const foceAnnex=path[0]===247.5&&path[1]===3106.8
      const h=yellowHouse?colomboHeight:foceAnnex?9.25:estimate
      if(tileKey(path[0],path[1])!==key)continue
      if(path[0]===-3554.9&&path[1]===1290.6){torrazza(group,height(-3553,1292.9));continue}
      if(path[0]===-1724.7&&path[1]===-1350.8){sanctuary(group,height(-1726.7,-1325.7));continue}
      if(path[0]===-1727.2&&path[1]===-1357.5)continue // sanctuary chapel
      if(path[0]===-1726.7&&path[1]===-1348.8)continue // campanile
      if(inside(path,460,2725)||inside(path,426,2713)||inside(path,433,2747))continue // San Maurizio has its own mesh.
      const points:T.Vector2[]=[]
      let low=Infinity,high=-Infinity
      for(let n=0;n<path.length-2;n+=2){
        const a=path[n],b=path[n+1],y=height(a,b)
        points.push(new T.Vector2(a,b));low=Math.min(low,y);high=Math.max(high,y)
      }
      if(galleryWing(path)||landmark(group,path,low,tex.wall,lights.late,borghi))continue
      if(points.length===4&&inside(path,754,2268)){
        navale(group,points,high,fixture,glazing)
        for(const triangle of T.ShapeUtils.triangulateShape(points,[]))
          for(const n of triangle){top.push(points[n].x,high+8.48,points[n].y);tiles.push(.26,.23,.19)}
        continue
      }
      // Keep foundations above the arch when a footprint straddles the bore.
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length]
        for(let k=0;k<4;k++){
          const hit=imperia.crossings?.sample(a.x+(b.x-a.x)*k/4,a.y+(b.y-a.y)*k/4)
          if(hit?.span.tunnel)low=Math.max(low,hit.y+7.25)
        }
      }
      high=Math.max(high,low)
      const floor=low-1.6,roof=roofLevel(path,high,h)
      const outward=T.ShapeUtils.isClockWise(points)?1:-1
      const use=buildingUse(tag)
      let entry=0
      if(use){
        let best=Infinity
        for(let k=0;k<points.length;k++){
          const a=points[k],b=points[(k+1)%points.length]
          if(a.distanceTo(b)<2.8)continue
          const d=imperia.street({x:(a.x+b.x)*.5,z:(a.y+b.y)*.5}).d
          if(d<best){best=d;entry=k}
        }
      }
      if(!use&&h>=6&&index%3!==2){
        const center=points.reduce((p,b)=>p.add(b),new T.Vector2()).multiplyScalar(1/points.length)
        const chimney=points[0].clone().lerp(center,.37)
        if(inside(path,chimney.x,chimney.y)){
          const height=points.length===4?2.54:1.04
          fixture(chimney.x,roof+height/2,chimney.y,0,.62,height,.64,0xd1ae88)
          fixture(chimney.x,roof+height,chimney.y,0,.81,.21,.82,0x704237)
        }
      }
      const rgb=Math.max(Math.abs(x),Math.abs(z))>5050&&localColour(path[0],path[1])
      const tint=rgb?colors[index].clone().multiplyScalar(.77+Math.min(.46,rgb[0]/300)):colors[index],color=use&&use!=='church'?new T.Color(use==='glass'?0x86aaa8:0x858480):roofs[index%4].clone()
      if(rgb){
        color.multiplyScalar(.82+Math.min(.48,rgb[0]/320))
      }
      for(let k=0;k<points.length;k++){
        const a=points[k],b=points[(k+1)%points.length],w=Math.max(1,Math.round(a.distanceTo(b)/3.45))
        const street=belgranoEdge(a,b)
        if(street>=0){
          const grade=pavementHeight(imperia,(a.x+b.x)/2,(a.y+b.y)/2)
          belgranoFront(street,b,a,floor,grade,roof,bel,belUV,put(structure))
          continue
        }
        if(yellowHouse&&k===0){
          colomboFront(group,a,b,low,roof-low)
          cornice(a,b,roof)
          continue
        }
        if(portHouse(group,borghi,portoStereo,tex.wall,lights.late,a,b,roof,low,survey.light.texture,tex.wet))continue
        const house=parasioWall(a,b)
        if(house){
          facadeDetails.push(parasioHouse(group,house,roof,tex.wall,lights,survey.light.texture,small,pots))
          continue
        }
        const arcade=danteWall(a.x,a.y,b.x,b.y)
        if(arcade){
          facadeDetails.push(danteArcade(group,arcade,roof,tex.wall,lights,small,survey.light.texture,bounce))
          continue
        }
        if(shopEdge(a,b)){
          fronts.wall(a,b,1.2+3.9,roof,index,false)
          continue
        }
        if(use){
          specialWall(use,a,b,outward,roof,floor,height((a.x+b.x)/2,(a.y+b.y)/2),k===entry,geometry)
          continue
        }
        if(h>=6)cornice(a,b,roof)
        const store=h>8&&index%3!==0&&w>=2
        const port=a.x>2420&&a.x<2820&&a.y>1340&&a.y<1395
        const central=Math.hypot(a.x-2371,a.y-1148)<185
        const len=a.distanceTo(b)
        if(!port&&len>2.8&&len<72&&h>=3&&(roof>high||roof>height((a.x+b.x)/2,(a.y+b.y)/2))){
          const dx=(b.x-a.x)/len,dz=(b.y-a.y)/len,x=(a.x+b.x)/2,z=(a.y+b.y)/2
          if(!imperia.blocked(x-dz*outward*.52,z+dx*outward*.52))
            cell.faces.push({x,z,dx,dz,sign:outward,width:len,roof,base:high,index,plaster:!central&&(h<6||w<2||index===3)})
        }
        if(h>=6&&!port&&w>=2&&index!==7){
          const dx=b.x-a.x,dz=b.y-a.y,len=a.distanceTo(b)
          const nx=-dz/len*outward,nz=dx/len*outward,angle=-Math.atan2(dz,dx)
          const x=a.x+dx*.5+nx*.65,z=a.y+dz*.5+nz*.65
          if(!imperia.blocked(x,z)){
            if(rgb&&len>5&&len<29&&h>7){
              // Recess shade under a projecting shop awning, with a folded valance.
              const canopy=[0x8e4737,0xd5be8e,0x345957,0x996c49][index%4]
              const width=Math.min(6.6,len*.72),y=high+3.03
              fixture(x,y,z,angle,width,.095,1.37,canopy)
              fixture(x+nx*.65,y-.13,z+nz*.65,angle,width,.24,.055,canopy)
              for(const sign of [-1,1]){
                const t=sign*(width*.5-.17)/len
                fixture(x+dx*t,y-.105,z+dz*t,angle,.053,.085,1.38,0x403931)
              }
              if(index%2===1){
                const m=roof-2.1
                fixture(x,m,z,angle,width*.69,.16,1.2,0xdfd5c2)
                for(const dy of [.4,.74,1])fixture(x+nx*.52,m+dy,z+nz*.52,angle,width*.69,.055,.05,0x383c3b)
                for(const t of [-.32,0,.32])fixture(x+nx*.52+dx*t*width/len,m+.5,z+nz*.52+dz*t*width/len,angle,.055,1,.05,0x383c3b)
              }
            }
            const by=roof-(roof-low)/Math.max(2,Math.round((roof-low)/3.45))*2
            fixture(a.x+dx*.04+nx*.1,(roof+low)/2,a.y+dz*.04+nz*.1,angle,.115,roof-low,.13,0x65594f)
            if(h>=9&&index%2===0&&by>high+2.7){
              const span=Math.min(len*.78,5.4)
              fixture(x,by,z,angle,span,.19,1.43,0xcdbca3)
              fixture(x+nx*.63,by+1,z+nz*.63,angle,span,.067,.067,0x31332d)
              for(let j=0;j<=10;j++){
                const along=(j/10-.5)*span
                fixture(x+nx*.63+dx*along/len,by+.55,z+nz*.63+dz*along/len,angle,.045,.93,.051,0x3c3934)
              }
              for(const side of [-.5,.5]){
                fixture(x+dx*side*span/len,by+1,z+dz*side*span/len,angle,.071,.071,1.35,0x31332d)
              }
            }
          }
        }
        if(len>=2.6&&len<10&&h>=5&&Math.hypot(a.x+3221,a.y+2046)<42){
          // Via Rivassa. Alternate two photographed walls from across the lane.
          const q=index%2?[74,639,149,601,73,239,147,284]:[351,602,424,633,350,127,423,34]
          for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
            rivassa.push(u?b.x:a.x,v?roof:floor,u?b.y:a.y)
            const j=v*4+u*2
            rivassaUV.push(q[j]/486,1-q[j+1]/660)
          }
          continue
        }
        const depth=measurements.get(path)?.get(k)
        if(central&&w>=2&&h>=6&&index%4!==2){
          // Follow the pavement at each bay along the descent. Leave
          // surveyed depth coordinates and the shared eave datum intact.
          const gradeAt=(t:number)=>pavementHeight(imperia,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)-.19
          square.wall(a,b,low-.15,roof,index,true,depth?{depth,outward,grade:high}:undefined,gradeAt)
          const edge=Math.max(1,Math.round(len/10))
          for(let j=0;j<edge;j++){
            const l=j/edge,r=(j+1)/edge
            for(const [t,h] of [[l,floor],[r,floor],[r,gradeAt(r)+.02],[l,floor],[r,gradeAt(r)+.02],[l,gradeAt(l)+.02]]){
              walls.push(a.x+(b.x-a.x)*t,h,a.y+(b.y-a.y)*t)
              uv.push(0,0);tints.push(.34,.28,.21)
            }
          }
          continue
        }
        if(depth||h>=6&&w>=2&&(port||index!==3)){
          if(depth)fronts.wall(a,b,low-.3,roof,index,port||store,{depth,outward,grade:high})
          else if((index===1||index===5)&&h>=9){
            const base=low+(roof-low)/Math.round((roof-low)/3.45)
            fronts.wall(a,b,low-.3,base,index,true)
            ochre.wall(a,b,base,roof,index,false)
          }else fronts.wall(a,b,low-.3,roof,index,port||store)
          // Continue the foundation below the lowest corner on hillside lots.
          walls.push(a.x,floor,a.y,b.x,floor,b.y,b.x,low,b.y,a.x,floor,a.y,b.x,low,b.y,a.x,low,a.y)
          uv.push(0,0,0,0,0,0,0,0,0,0,0,0)
          for(let n=0;n<6;n++)tints.push(.34,.28,.21)
          continue
        }
        if(store){
          const ay=height(a.x,a.y)+3.36,by=height(b.x,b.y)+3.36
          storefront.push(a.x,floor,a.y,b.x,floor,b.y,b.x,by,b.y,a.x,floor,a.y,b.x,by,b.y,a.x,ay,a.y)
          const units=Math.max(1,Math.round(w*.52))
          frontUV.push(0,(floor-ay)/3.36+1,units,(floor-by)/3.36+1,units,1,0,(floor-ay)/3.36+1,units,1,0,1)
        }
        const bottomA=store?height(a.x,a.y)+3.36:floor,bottomB=store?height(b.x,b.y)+3.36:floor
        const v=1-(roof-bottomA)/3.25,t=1-(roof-bottomB)/3.25
        walls.push(a.x,bottomA,a.y,b.x,bottomB,b.y,b.x,roof,b.y,a.x,bottomA,a.y,b.x,roof,b.y,a.x,roof,a.y)
        uv.push(0,v,w/3,t,w/3,1,0,v,w/3,1,0,1)
        for(let n=0;n<6;n++)tints.push(tint.r,tint.g,tint.b)
      }
      if((h>=6||use==='glass')&&hipRoof(points,roof,top)){
        for(let i=0;i<18;i++)tiles.push(color.r,color.g,color.b)
        continue
      }
      for(const triangle of T.ShapeUtils.triangulateShape(points,[]))
        for(const n of triangle){top.push(points[n].x,roof,points[n].y);tiles.push(color.r,color.g,color.b)}
    }
    function batch(vertices:number[],colors:number[],mat:T.Material,coords?:number[]){
      if(!vertices.length)return
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
      if(colors.length)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      if(coords)geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
      geo.computeVertexNormals()
      const mesh=new T.Mesh(geo,mat)
      mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
    }
    let fittings:T.InstancedMesh|undefined
    const permanent=structure.length,total=permanent+details.length
    if(total){
      const mesh=new T.InstancedMesh(fixtureBox,fixtureFinish,total)
      const instanceColor=new T.Color()
      structure.concat(details).forEach(({m,tint},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,instanceColor.set(tint))})
      mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
      mesh.computeBoundingSphere()
      fittings=mesh
    }
    batch(bel,[],belgrano,belUV)
    batch(rivassa,[],moltedo,rivassaUV)
    batch(glazing,[],panes)
    batch(shutters,[],shutter,shutterUV)
    batch(ochre.vertices,[],balcony,ochre.uvs)
    batch(square.vertices,[],dante,square.uvs)
    batch(trim,trimColors,solid)
    batch(fronts.vertices,[],photo,fronts.uvs)
    const roofUV:number[]=[]
    for(let i=0;i<top.length;i+=3){
      roofUV.push(top[i]/4,top[i+2]/4)
      tiles[i]*=3.6;tiles[i+1]*=4.5;tiles[i+2]*=4.9
    }
    batch(storefront,[],stores,frontUV);batch(walls,tints,plaster,uv);batch(top,tiles,roofsMaterial,roofUV)
    const trees=(tile?.trees??[]).filter(([a,b])=>tileKey(a,b)===key)
    // Scatter in satellite-green areas outside the mapped carriageway.
    const tufts:Plant[]=[],vergeTrees:Plant[]=[]
    for(const road of tile?.roads??[]){
      const [kind,w,name,tunnel,q]=road
      if(kind||tunnel||tufts.length>850)continue
      for(let n=2;n<q.length;n+=2){
        const ax=q[n-2],az=q[n-1],du=q[n]-ax,dv=q[n+1]-az
        const l=Math.hypot(du,dv)
        if(!l||Math.max(ax,q[n])<x-15||Math.min(ax,q[n])>x+size+15||
           Math.max(az,q[n+1])<z-15||Math.min(az,q[n+1])>z+size+15)continue
        const orchard=name==='Strada Volpe Cavassi'||name==='Via della Torre',civezza=name==='Strada Civezza'
        for(let d=2.7;d<l;d+=7.8){
          const u=ax+du*d/l,v=az+dv*d/l,green=Math.max(Math.abs(u),Math.abs(v))>5050?.51:vergeCover(u,v)
          if(height(u,v)<14||(!orchard&&!civezza&&green<.36))continue
          for(const side of [-1,1]){
            if(vergeTrees.length>(small?80:150))break
            const seed=Math.sin(u*23+v*7+side)
            const offset=side*(w*.5+3.45+seed*.83)
            const a=u-dv*offset/l,b=v+du*offset/l
            if(tileKey(a,b)!==key||imperia.blocked(a,b))continue
            const nearest=imperia.street({x:a,z:b})
            if(nearest.d<nearest.width/2+1.85)continue
            if(!orchard&&green<.45&&!civezza&&vegetation(a,b)<.24)continue
            if(orchard||green>.49||seed>.1)vergeTrees.push([a,height(a,b),b,2.38+seed*.58,1.42+.38*seed,!orchard&&seed>.48?'pine':'olive'])
            if(!orchard&&!civezza&&green<.58)continue
            for(const step of [-2,0,2]){
              const x=a+du*step/l+side*dv/l,z=b+dv*step/l-side*du/l
              if(!imperia.blocked(x,z)&&imperia.street({x,z}).d>w*.5+1.34)
                vergeTrees.push([x,height(x,z),z,.23,.49+seed*.12])
            }
          }
        }
        for(let d=.7;d<l;d+=small?1.81:.85){
          for(const side of [-1,1]){
            const seed=Math.sin(ax*59+az*173+d*13+side)
            const offset=side*(w*.5+1.72+Math.sin(d*1.41+az)*.65)
            const a=ax+(du*d-dv*offset)/l,b=az+(dv*d+du*offset)/l
            if(tileKey(a,b)!==key||height(a,b)<12||vegetation(a,b)<.31||imperia.blocked(a,b))continue
            if(imperia.street({x:a,z:b}).d<w*.5+.71)continue
            tufts.push([a,height(a,b),b,.41+seed*.12,1.95+seed*.34])
            if(!small&&seed>.25){
              const tx=a-side*(1+seed)*dv/l,tz=b+side*(1+seed)*du/l
              if(!imperia.blocked(tx,tz)&&imperia.street({x:tx,z:tz}).d>w*.5+1)
                tufts.push([tx,height(tx,tz),tz,.36+seed*.21,2.4])
            }
          }
        }
      }
    }
    // Fill hillside orchards with irregular olives, keeping mapped ways clear.
    for(let k=0;k<(small?126:205);k++){
      const a=x+Math.abs(Math.sin(k*447+i*12+j)*7543)%size
      const b=z+Math.abs(Math.sin(k*67-i*572-j*54)*6223)%size
      if(Math.hypot(a-2371,b-1148)<12||height(a,b)<6||imperia.blocked(a,b))continue
      if(tile?.roads.some(r=>r[4].some((u,n,q)=>n%2===0&&Math.abs(u-a)<9&&Math.abs(q[n+1]-b)<9)))continue
      const green=vegetation(a,b)
      if(green<.21)continue
      if(green>.43&&imperia.street({x:a,z:b}).d>7)tufts.push([a,height(a,b),b,.43+.19*Math.sin(a),2.65])
      if(k<54||green>.52||tile?.land.some(([kind,q])=>kind==='green'&&inside(q,a,b))){
        if(!tile?.roads.length||imperia.street({x:a,z:b}).d>8)trees.push([a,b])
      }
    }
    for(let n=0;n<trees.length;n+=3){
      const [x,z]=trees[n],a=x+.95,b=z+.59
      if(height(a,b)>12&&!imperia.blocked(a,b)&&imperia.street({x:a,z:b}).d>8)cell.stones.push({x:a,z:b})
    }
    // Olive grove visible on both sides of the Torrazza approach.
    for(let i=0;i<36;i++){
      const a=-3555+Math.cos(i*2.4)*(8+i*.49),b=1293+Math.sin(i*2.4)*(7+i*.48)
      if(tileKey(a,b)!==key||imperia.blocked(a,b)||imperia.street({x:a,z:b}).d<4.2)continue
      const boundary=i>18&&i%4===0
      vergeTrees.push([a,height(a,b),b,boundary?2.93:1.34+.42*Math.sin(i),1.85+.43*Math.cos(i),boundary?'pine':'olive'])
    }
    plant(group,pots)
    verges.add(group,tufts)
    for(const [a,b] of trees)vergeTrees.push([a,height(a,b),b,2.38+.69*Math.sin(a),1.46+.49*Math.cos(b),height(a,b)>12&&Math.sin(a*.17+b*.21)>.71?'pine':'olive'])
    if(tileKey(2788,627.5)===key){
      const grove:Plant[]=[]
      for(const u of [-12,-9,16])for(const d of [9,15,21]){
        const a=2788+u*Math.cos(.052)+d*Math.sin(.052),b=627.5-u*Math.sin(.052)+d*Math.cos(.052)
        grove.push([a,height(a,b),b,1.27,.82+.1*Math.cos(d+u)])
      }
      plant(group,grove,'cypress')
    }
    // The garden axis and pond replace satellite scatter in front of Villa Bianca.
    plant(group,vergeTrees.filter(([x,,z])=>x<2776||x>2804||z<625||z>669))
    scene.add(group)
    return {...cell,group,detail(px:number,pz:number){
      for(const update of facadeDetails)update(px,pz)
      if(!fittings)return
      const dx=Math.max(x-px,px-x-size,0),dz=Math.max(z-pz,pz-z-size,0)
      const range=(small?110:180)+(fittings.count===total?16:0)
      fittings.count=dx*dx+dz*dz<range*range?total:permanent
      fittings.visible=fittings.count>0
    },dispose(){
      scene.remove(group)
      group.children.forEach(o=>{if(o instanceof T.InstancedMesh)o.dispose();else if(o instanceof T.Mesh){o.geometry.dispose();if(o.userData.ownMaterial)o.material.dispose()}})
      texture.dispose();pools.dispose();base.material.dispose()
    }}
  }
  const chunks=new Map<number,ReturnType<typeof chunk>>()
  const quayLight=quayReflections(scene,renderer,walker.root,marker)
  let promenade:ReturnType<typeof calata>|undefined
  let station:ReturnType<typeof firstPerson>|undefined
  let lastCar:Visit['car']|undefined
  let wide=0,framing=false
  let lens=0,focusRange=5
  let armLength=0,yaw=0,tilt=0,idle=0,lastDrive=false
  const stream=districtWindow(size)
  let warmStreet=small
  function evict(key:number){
    chunks.get(key)!.dispose()
    chunks.delete(key)
  }
  function build(key:number,i:number,j:number){chunks.set(key,chunk(i,j))}
  const aim=new T.Vector3(),arm=new T.Vector3()
  function view(s:State,dt:number,look:{x:number,y:number,center:boolean,cinema?:boolean,cockpit?:boolean},low:boolean,reset:boolean,ultra:boolean,weather:CoastalWeather,reduced=false,night=0,cycle=false){
    const v=s.imperia!,p=person(v),c=v.car
    spans(p.x,p.z)
    const passage=imperia.crossings?.sample(p.x,p.z)
    const intensity=passage?.span.tunnel?0:weather.rain
    const height=(x:number,z:number)=>v.underBridge?imperia.height(x,z):imperia.roadHeight(x,z)
    windForce.value=seaWind(v.tick,intensity)
    if(stream.update(p.x,p.z,evict,build))district(p.x,p.z,stream.resident)
    for(const cell of chunks.values())cell.detail(p.x,p.z)
    const light=daylight(v.tick/60,s.dusk,cycle)
    warmth=light.amber
    models.quayLight.value=lights.late.value=cycle?T.MathUtils.smoothstep(warmth,.78,1):+s.dusk
    bounce.update(ultra,height(p.x,p.z),light.east,weather.cloud,light.amber)
    survey.light.move(p.x,p.z)
    closeUp.update(p,chunks.values(),s.dusk)
    if(!promenade&&p.x>2160&&p.x<3080&&p.z>1050&&p.z<1710){
      promenade=calata(scene,tex,models,shade,lights,bounce,level,quayLight.register)
      const pots:Plant[]=[]
      for(const [i,[x,z,u,w]] of blocks.entries()){
        if(u-x<8)continue
        const growth=.5+.5*Math.sin(x*7)
        const soil=i===11||i===8?1.943:1.67
        pots.push([x+.47,soil,z+1.6,.53+.44*growth,.49+.16*growth,i%3!==0?'flowers':'olive'],
          [u-.48,soil,w+1.6,.87-.46*growth,.59-.16*growth,i%3===0?'flowers':'olive'])
      }
      plant(scene,pots)
    }
    breeze.value=reduced?0:v.tick/60
    route.update(p,low)
    foliage.update(p.x,p.z);verges.update(p.x,p.z)
    const watching=!v.driving&&!v.swimming&&!v.climb&&!reduced
    if(watching)focus.begin(p,eyeExposure(p.heading,light.direction,weather.cloud,night,intensity,sheltered(p.x,p.z)))
    beginCrowd(v)
    promenade?.(v,dt,low,s.dusk,reduced,intensity,watching?focus:undefined)
    friend.update(v,dt,s.dusk)
    street.update(v,s.dusk,reduced)
    residents.update(v,dt,low,s.dusk,reduced,intensity)
    story.update(v,reduced)
    clock.value=v.tick/60;bob(clock.value,lights.late.value,reduced,weather.film,p.x,p.z);fountain.update(clock.value,p.x,p.z,ultra&&!low);wind(clock.value,p.x,p.z,breeze.value)
    const f=selected(v)
    const seated=!!look.cockpit&&v.driving
    const colour=v.encounter?.paint??(f?v.condition?.paints?.[f.id]:undefined)
    const changing=ride?.root.name!==f?.name||bodyPaint!==colour
    if(station&&(!seated||changing)){
      station.dispose()
      station=undefined
    }
    if(changing){
      // Detach shared parts before disposing a previous selection.
      mirrors?.select(car.body)
      car.body.add(driver.root)
      driver.root.position.set(-.37,.13,0)
      driver.root.scale.setScalar(.85)
      car.root.add(roadShadow)
      ride?.dispose()
      bodyPaint=colour
      ride=f?buildRide(bodyPaint===undefined?f:{...f,color:bodyPaint}):undefined
      if(ride)mount.add(ride.root)
      reflections.select(ride?.body)
      if(ride&&f?.boat&&f.id!=='yacht'){
        ride.root.add(driver.root)
        driver.root.position.set(-.43,.73,.6)
        driver.root.scale.setScalar(1)
      }
      if(ride?.body&&f){
        vehicleImages(ride.root,f.id==='trail',lights,tex.clouds,f.name)
        mirrors?.select(ride.body)
        ride.body.add(driver.root)
        ride.root.add(roadShadow)
      }
    }
    car.root.visible=!f
    const lift=f?.air?v.altitude??(f.category==='Planes'?105:65):0
    for(const buoy of buoys){
      buoy.visible=!!f?.boat
      if(buoy.visible)buoy.position.y=.22+level(buoy.position.x,buoy.position.z,v.tick/60)
    }
    const boat=afloat(v,f?.boat?f:undefined,s.dusk,reduced)
    const climb=v.climb?v.climb.tick/48:0
    const flight=(v.jump??0)/42
    const jump=4*.88*flight*(1-flight)+Math.sin(climb*Math.PI)*.65
    const waterY=v.swimming?level(p.x,p.z,v.tick/60):0
    const floor=v.swimming?imperia.beachFloor(p):-Infinity
    const swim=v.swimming?clamp((waterY-floor-.35)/.89,0,1)*(1-climb):0
    const swimY=Math.max(floor,waterY-1.24+climb*2.4)
    const deck=!v.driving&&v.foot.foceDeck
    const stairY=deck?foceHeight(stairBase,foceFrame(p.x,p.z).d):0
    const y=(deck?stairY:v.swimming?swimY:boat?.y??height(p.x,p.z)+(v.driving?0:imperia.promenade.lift(p.x,p.z)))+lift+jump,sin=Math.sin(c.heading),cos=Math.cos(c.heading)
    mount.position.set(c.x,(boat?.y??height(c.x,c.z))+.04+lift,c.z)
    const pitch=f?.air?(v.vertical??0)*.009:boat?boat.pitch:Math.atan((height(c.x+sin*1.5,c.z-cos*1.5)-height(c.x-sin*1.5,c.z+cos*1.5))/3)
    const roll=f?.air?-v.steer*.42:boat?boat.roll:
      Math.atan((height(c.x+cos,c.z+sin)-height(c.x-cos,c.z-sin))/2)-(f?.bike?v.steer*Math.min(1,Math.abs(c.speed)/6):0)
    mount.rotation.set(pitch,-c.heading,roll,'YXZ')
    if(ride||lastCar!==c||reduced)transfer.reset()
    if(ride)ride.animate(v,s.dusk)
    else{
      // Sample the contact patches relative to the chassis tangent plane.
      // Bound suspension travel at DEM discontinuities and curb edges.
      let average=0
      for(let n=0;n<4;n++){
        const right=n%2?.788:-.788,front=n<2?1.31:-1.31
        const x=c.x+cos*right+sin*front,z=c.z+sin*right-cos*front
        const depth=lip(x)-z
        const ground=height(x,z)+.018*coverContact(x-2465,depth)+(x>=2464&&x<=2772?kerbRise(x-2465,depth):0)
        const plane=mount.position.y-.04+front*Math.tan(pitch)+right*Math.tan(roll)
        offsets[n]=clamp(ground-plane,-.052,.052)
        average+=offsets[n]*.25
      }
      if(!reduced)transfer.step(offsets,dt)
      heave=lastCar!==c||reduced?average:heave+(average-heave)*(1-Math.exp(-dt*12))
      const wear=damage(v)/100
      car.update(v.travel,v.steer,v.driving&&!!v.braking,wear,s.dusk,v.tick,offsets,visibleCrush(v),c.speed)
      car.body.position.y=heave-.038*wear
    }
    const cabin=ride?.cabin??(!ride?car:undefined)
    cabin?.wipe?.(dt,intensity>.06&&v.driving&&!sheltered(c.x,c.z),reduced,cabin.windshieldBroken)
    rider.root.visible=!!f?.bike&&v.driving&&!seated
    if(rider.root.visible){
      rider.jacket(fabrics[s.life.outfit])
      rider.root.position.set(0,f?.pedal?.45:.31,.16)
      const joint=(name:string)=>rider.root.getObjectByName(name)!
      joint('Spine').rotation.x=-.22
      for(const side of [-1,1]){
        const n=side>0?'R':'L'
        const stroke=f?.pedal?Math.sin(v.travel*1.55)*side:0
        joint('Thigh'+n).rotation.set(1.09+stroke*.4,0,side*.19)
        joint('Shin'+n).rotation.x=-1.24-stroke*.56
        joint('Arm'+n).rotation.set(.97,0,.1*side)
        joint('Forearm'+n).rotation.x=.64
      }
    }
    // Load transfer rotates the sprung mass. Tires and contact shadow stay on grade.
    if(lastCar!==c){lastSpeed=c.speed;bodyPitch=bodyRoll=0}
    if(dt>0){
      const accel=clamp((c.speed-lastSpeed)/dt,-15,10)
      const lateral=clamp(c.speed*c.speed*Math.tan(v.steer)/2.58,-10,10)
      const response=1-Math.exp(-dt*8)
      bodyPitch+=(accel*.0028-bodyPitch)*response
      bodyRoll+=(lateral*.0047-bodyRoll)*response
      lastSpeed=c.speed
    }
    const sprung=ride?.body??car.body
    fragments.update(v,!!f?.bike,reduced||!!f?.boat||!!f?.air)
    const age=v.tick-(v.impact??-90)
    const rebound=reduced?0:Math.sin(age*.37)*Math.max(0,1-age/32)*(v.hit?.force??0)
    const zones=v.career?.crush?.[v.vehicle??'lampo']
    const sag=zones?(zones[0]+zones[2]-zones[1]-zones[3])*.028:0
    const dive=zones?(zones[2]+zones[3]-zones[0]-zones[1])*.017:0
    sprung.rotation.set(dive+bodyPitch+transfer.pitch-rebound*(v.hit?.direction??1)*.088,0,
      sag+bodyRoll+transfer.roll+(v.slip??0)*.085-rebound*(v.hit?.side??0)*.071)
    passenger.root.visible=!!v.career?.job?.loaded&&v.career.job.kind==='taxi'
    if(passenger.root.visible)passenger.update(dt,0,'seated')
    const insideCar=seated&&!!cabin
    driver.root.visible=v.driving&&!seated
    if(v.driving){driver.jacket(fabrics[s.life.outfit]);driver.update(dt,0,'seated');wheelPose(!f)}
    const onLand=!v.swimming&&!v.climb&&!boat&&!lift
    const groundY=deck?stairY:onLand&&!v.driving&&!v.underBridge?soleHeight(p.x,p.z):y+.04
    const cut=reset||lastCar!==v.car||lastDrive!==v.driving||look.center
    walker.root.position.set(p.x,onLand?groundY+jump:y+.04,p.z)
    footShadow.visible=onLand
    footShadow.position.y=.008-jump
    footShadow.scale.setScalar(1-.48*jump)
    models.coatWet.value=v.swimming?1:weather.film*(sheltered(p.x,p.z)?.47:1)
    if(!v.driving){
      walker.jacket(fabrics[s.life.outfit])
      motion.reset()
      motion.face(dt,p.heading,cut||reduced||!onLand||!!v.jump)
      walker.update(dt,p.speed,v.climb?'lift':'idle',climb,onLand&&!v.jump&&!v.underBridge?(deck?treadHeight:soleHeight):undefined,swim)
    }
    marker.visible=!!v.goal
    if(v.goal)marker.position.set(v.goal.x,height(v.goal.x,v.goal.z)+4,v.goal.z)
    const film=look.cinema&&!seated?1:0
    lens=cut||reduced||seated?film:T.MathUtils.lerp(lens,film,1-Math.exp(-dt*5))
    if(cut){yaw=p.heading;tilt=idle=0}
    if(lastCar!==v.car||lastDrive!==v.driving){wide=0;framing=false}
    if(lastCar!==v.car&&!v.driving){
      const stop=Object.values(walks).find(([x,z])=>p.x===x&&p.z===z)
      if(stop){tilt=stop[3];wide=stop[4]??0;framing=true}
    }
    if(lastCar!==v.car&&v.driving){
      if(distance(p,{x:-3579,z:1295.8})<2){yaw=1.48;tilt=.22}
      if(distance(p,{x:-1712.5,z:-1375.2})<2){yaw=-2.72;tilt=.26}
      if(distance(p,{x:390,z:2730})<2){tilt=.29;yaw+=.15}
      if(distance(p,{x:2358,z:1139})<2){yaw=2.18;tilt=.09}
      if(distance(p,{x:2640,z:1378})<2){yaw+=.46;tilt=.13}
    }
    if(lastCar!==v.car&&!v.driving&&distance(p,{x:-1728,z:-1345})<44)tilt=.25
    lastCar=v.car;lastDrive=v.driving
    if(p.speed||look.x||look.y)framing=false
    if(!framing)wide*=Math.exp(-dt*5)
    if(v.town?.transit&&!look.x&&!look.y)yaw+=angle(p.heading-yaw)*(1-Math.exp(-dt*4))
    if(look.x||look.y){yaw+=look.x;tilt=clamp(tilt+look.y,-.58,.29);idle=1.35}
    else if(idle>0)idle-=dt
    else if(v.driving&&Math.abs(c.speed)>.12){
      yaw+=angle(c.heading-yaw)*(1-Math.exp(-dt*(7-(reduced?0:lens*2.7))));tilt*=Math.exp(-dt*3)
    }
    if(!v.driving)motion.update(v.tick/60,dt,p.speed,p.heading,yaw,walker.phase(),jump,!!v.swimming,!!v.climb,reduced,cut,watching?focus:undefined)
    if(deck){
      const step=foceSteps.run/foceSteps.count
      const d=foceFrame(p.x,p.z).d
      const down=-Math.cos(walker.root.rotation.y-Math.atan2(3.6,6.6))
      motion.stairs((foceSteps.run-d)/step,foceSteps.count,step,(landingY-stairBase)/foceSteps.count,down)
      footShadow.visible=d<0
    }
    const armed=combat.pose(v,reduced,yaw)
    const vertical=camera.aspect<.86,back=(v.town?.transit?9:v.driving?f?.back??7.3:armed?2.45:4)*(vertical?(f?.air?1.95:1.26):1)
    const cameraPitch=boat?(reduced?0:pitch*.45):pitch
    aim.set(p.x,(boat&&reduced?0:y)+(v.swimming?1.64:f?.air?0:f?.bike&&v.driving?1.08:1.48),p.z)
    arm.set(-Math.sin(yaw),(f?.air?.39:v.driving?.26:.17)-tilt-(v.driving?cameraPitch:0),Math.cos(yaw))
    let len=back
    if(!lift)for(let d=.4;d<back;d+=.22)if(imperia.blocked(p.x+d*arm.x,p.z+d*arm.z,v.encounter?.vacant)){
      if(deck){
        const {u,d:along}=foceFrame(p.x+d*arm.x,p.z+d*arm.z)
        if(u>=0&&u<=foceSteps.width+.14&&along>=-.12&&along<=foceSteps.run&&aim.y+arm.y*d>foceHeight(stairBase,along)+.3)continue
      }
      len=Math.max(.14,d-.52);break}
    // Retract at once to clear masonry. Ease out once the street opens up.
    if(!cut&&!reduced&&len>armLength)len=armLength+(len-armLength)*(1-Math.exp(-dt*(7-3*lens)))
    armLength=len
    walker.root.visible=!v.driving&&!v.town?.transit&&len>.8
    if(armed){aim.x+=.52*Math.cos(yaw);aim.z+=.52*Math.sin(yaw)}
    camera.position.copy(aim).addScaledVector(arm,len)
    if(!reduced){
      const hurtAge=v.tick-(v.condition?.hurt??-99)
      if(hurtAge<20)camera.position.y+=.075*Math.sin(hurtAge*.76)*Math.exp(-hurtAge*.14)
    }
    if(v.swimming){
      // Look over the lip of the quay when the swimmer is just offshore.
      const land=inside(imperia.data.boundary,camera.position.x,camera.position.z)
      camera.position.y=Math.max(camera.position.y,land?height(camera.position.x,camera.position.z)+2.8:2.55)
    }else camera.position.y=Math.max(camera.position.y,(boat?0:height(camera.position.x,camera.position.z))+.55)
    if(passage?.span.tunnel||v.underBridge)camera.position.y=Math.min(camera.position.y,height(camera.position.x,camera.position.z)+(v.underBridge?2.16:3.16))
    aim.y+=tilt*2-.18
    if(v.driving)aim.addScaledVector(new T.Vector3(Math.sin(yaw),cameraPitch,-Math.cos(yaw)),3)
    camera.far=4900
    if(seated){
      station??=firstPerson(mount,ride?.root??car.root,cabin?.body,f)
      station.update(camera,v,fabrics[s.life.outfit],angle(yaw-c.heading),tilt,reduced)
    }else{
      camera.fov=(vertical?68+wide*.7:58+wide)-lens*(vertical?4:v.driving?6:11)
      focusRange=Math.max(2.4,camera.position.distanceTo(aim))
      camera.lookAt(aim)
    }
    camera.updateProjectionMatrix()
    combat.sight(v,camera,yaw)
    residents.clearCamera(camera.position)
    const wet=weather.film>0,time=v.tick/60
    const shelteredView=passage?.span.tunnel||sheltered(p.x,p.z)||sheltered(camera.position.x,camera.position.z)
    lights.wet.value=tex.wet.value=cycle?weather.film:moisture(v.tick,wet)
    lights.ripple.value.set(time,ultra&&!reduced&&!shelteredView?intensity:0)
    lights.car.value.set(c.x,c.z,cos,sin)
    sky(time,s.dusk,camera.position,low,weather.cloud,ultra,night,light,reduced)
    rain.update(time,0,s.dusk,low,ultra)
    const illumination=warmth+night+light.east*.45+weather.cloud*.53
    reflections.update(v,s.dusk,wet,ultra,illumination)
    quayLight.update(p,ultra&&!low&&!v.driving,illumination,wet)
    const bikeMirror=seated&&f?.category==='Motorbikes'
    mirrors?.update(camera,v.tick,(!f&&ultra||insideCar||bikeMirror)&&!low,bikeMirror)
    rain.update(time,reduced||shelteredView?0:intensity,s.dusk,low,ultra)
    // On touch, turning toward the first signal can otherwise compile two
    // programs and upload the retaining wall in the same driving frame.
    if(warmStreet){
      warmStreet=false
      renderer.compile(residents.firstLamp,camera,scene)
      renderer.initTexture(closeUp.wall)
    }
    return yaw
  }
  return {scene,view,footprint,windForce,get focusRange(){return focusRange},get vehicleBody(){return ride?ride.body:car.body},shore:survey.shore,get warmth(){return warmth},dispose(){
    for(const buoy of buoys)for(const part of buoy.children)if(part instanceof T.Mesh){
      part.geometry.dispose();part.material.dispose()
    }
    for(const cell of chunks.values())cell.dispose()
    station?.dispose();fragments.dispose();beaches.dispose();afloat.dispose()
    chunks.clear();foliage.dispose();verges.dispose()
    friend.dispose();street.dispose();combat.dispose();borghi.dispose();portoStereo.dispose();fountain.dispose();residents.dispose();route.dispose();story.dispose();rain.dispose();bounce.dispose();car.body.add(driver.root);car.root.add(roadShadow)
    footprint.dispose();roadShadow.geometry.dispose();roadShadow.material.dispose()
    mirrors?.dispose();ride?.dispose();reflections.dispose();quayLight.dispose()
  },reset(){lastDrive=!lastDrive}}
}
