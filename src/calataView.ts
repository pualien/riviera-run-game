import {quayRelief} from './quayRelief'
import {parkedScan} from './quayScan'
import type {CourierFocus} from './courierFocus'
import {pedestrian} from './encounters'
import {acknowledge,anglers,passing,passingLanes} from './quayPeople'
import {terraceScans} from './terraceScans'
import {herbs} from './terrace'
import {quaySurface} from './quaySurface'
import type {Level} from './boatMotion'
import {apronHeight} from './surfaceWeather'
import {buildRide,streetScooter} from './fleetView'
import {fleet} from './fleet'
import {angler,landingCycle,quayCrew,waiter} from './quayCrew'
import {conversation,locals,promenadeStyle} from './residents'
import {paintTrim,portRender,houses,frontage,measuredFront,fittings,roofline,sunBlind} from './quayHouses'
import {activeSpeaker,meetings,chatPose,chatting,rainGear,shopVisit,bakeryRun} from './quayLife'
import {furnish,portGlass,shopDoor} from './quayShops'
import type {districtBounce} from './districtBounce'
import {vehicleImages} from './vehicleImages'
import {roadLighting,type Lighting} from './rivieraLight'
import {fishingBerths} from './marina'
import * as T from 'three'
import {terraceBeat,quayCrossing,crossingX,quayIndicator,quayPose,stopX,carStopX,customer,terracePaths,attention,type QuayDriver,bayDepth,parking,serviceTables,shopRoutes,shopper,blocks,cafes,diningBlocks,sortingBench,lip,local,promenade,servicePose} from './calata'
import {imperia,person,type Visit} from './imperia'
import {photograph} from './imperiaPhotos'
import type {loadPeople} from './models'
import {makeCar,quayCoupe} from './motorpool'
import {portTruck} from './portTruck'
import {paint,perturb,type surfaces} from './surfaces'

type Textures=Awaited<ReturnType<typeof surfaces>>
type Models=Awaited<ReturnType<typeof loadPeople>>
const iron=0x293535,marble=0xeee0bf,umber=0x593d2e
const shutters=[0x244439,0x345149,0x384239,0x53463a]
// One fascia per building. Names are fictional, ordered from west to east.
const shops=[
  'PESCHERIA','Bar della Darsena','IL MOLO','Nautica Ponente','Caffè Roma','OSTERIA DEL SALE',
  'Emporio','Le Vele','ENOTECA','Bottega del Porto','FOCACCERIA','Trattoria del Pescatore',
  'GELATERIA','Caffè del Borgo','La Cambusa','FRANTOIO','Pasta Fresca','La Lanterna',
  'FOTO OTTICA','Caffè Letterario','RIVA','Il Gozzo','FORNO'
]
const canvas=[0x9d4739,0x26554a,0xd4b378,0x334950]

// Each arcade has a continuous soffit. The back wall is set behind the piers.
function arch(){
  const s=new T.Shape()
  s.moveTo(-.5,0)
  for(let n=0;n<=20;n++)s.lineTo(-.45*Math.cos(n*Math.PI/20),Math.sin(n*Math.PI/20))
  s.lineTo(.5,0);s.lineTo(.5,1.08);s.lineTo(-.5,1.08);s.closePath()
  return new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false})
}
function architecture(parent:T.Group,tex:Textures,lights:Lighting){
  const goods=terraceScans()
  const doors:ReturnType<typeof shopDoor>[]=[]
  const box=new T.BoxGeometry(),vault=arch()
  const pipe=new T.CylinderGeometry(.5,.5,1,8),bloom=new T.IcosahedronGeometry(.55,0)
  const lantern=new T.MeshStandardMaterial({color:0xffe6bc,emissive:0xffb05c,emissiveIntensity:0})
  const finish=new T.MeshStandardMaterial({roughness:.79})
  paintTrim(finish,tex.quayWood.map)
  const render=portRender(tex.wall,tex.quayLime.normalMap)
  render.vertexColors=true
  box.setAttribute('color',new T.BufferAttribute(new Float32Array(box.attributes.position.count*3).fill(1),3))
  // The vault uses extruded shape UVs. Sample plaster in world metres
  // instead, so successive arches don't share the same chipped edge.
  const lime=new T.MeshStandardMaterial({roughness:.94,normalMap:tex.quayLime.normalMap})
  lime.onBeforeCompile=s=>{
    s.uniforms.plaster={value:tex.quayLime.map}
    s.uniforms.lanternPower=lights.late
    s.uniforms.seaRain=lights.wet
    s.vertexShader='varying vec3 limePoint, archPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      limePoint=(instanceMatrix*vec4(position,1.)).xyz;
      archPoint=position;
      vNormalMapUv=vec2(limePoint.x+limePoint.z,limePoint.y)/3.2;`)
    s.fragmentShader='varying vec3 limePoint, archPoint; uniform sampler2D plaster; uniform float lanternPower,seaRain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 st=vec2(limePoint.x+limePoint.z,limePoint.y);
      vec4 relief=texture2D(normalMap,vNormalMapUv);
      vec3 pigment=texture2D(plaster,vNormalMapUv).rgb;
      float grain=pigment.r;
      float cavity=1.-smoothstep(.16,.36,relief.a);
      diffuseColor.rgb*=mix(vec3(1.),clamp(pigment*vec3(5.,6.,8.4),.28,1.64),.67);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.135,.103),cavity*.62);
      float mottling=texture2D(plaster,st*.19).r;
      float rim=length(vec2(archPoint.x/.45,archPoint.y))-1.;
      float under=1.-smoothstep(.88,1.,archPoint.z);
      float wear=1.-smoothstep(.01,.17,rim);
      float chip=smoothstep(.57,.63,.36*grain+.64*mottling+.19*wear);
      diffuseColor.rgb*=clamp(.86+.42*grain+.36*mottling,.62,1.14);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.259,.215),chip*.72);
      float runoff=texture2D(plaster,st*vec2(2.4,.16)).r;
      float streak=smoothstep(.19,.42,runoff+.16*mottling)*(1.-under);
      float damp=streak*(.25+.63*seaRain);
      diffuseColor.rgb*=1.-damp*vec3(.46,.42,.35);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.52,.49),under);
      diffuseColor.rgb*=1.-.25*smoothstep(.94,1.08,archPoint.y);`)
      .replace('#include <normal_fragment_maps>',`
        vec2 slope=(relief.rg*255.-128.)/127.;
        normal=normalize(tbn*vec3(slope,sqrt(max(.001,1.-dot(slope,slope)))));`)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(relief.b-.38*damp+.08*(grain-.5),.44,1.);`)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        // The pier lanterns sit 42 cm below the springing of the arch.
        vec2 toPier=vec2((.5-abs(archPoint.x))*3.5,.42+archPoint.y*1.51);
        float pool=1./(.32+dot(toPier,toPier));
        float reveal=under*(1.-smoothstep(.64,1.07,archPoint.y));
        totalEmissiveRadiance+=lanternPower*diffuseColor.rgb*
          (vec3(1.,.51,.19)*pool*.74+vec3(1.,.62,.31)*reveal*.85);`)
  }
  const glass=new T.MeshStandardMaterial({roughness:.24,metalness:.15,emissive:0x14252a})
  glass.onBeforeCompile=s=>{
    s.uniforms.rvLate=lights.late
    s.uniforms.harbourView={value:windows.map}
    s.vertexShader='varying float occupancy; varying vec2 curtain;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      occupancy=fract(sin(dot(instanceMatrix[3].xyz,vec3(.173,.127,.326)))*87.1);
      curtain=position.xy+.5;
    `)
    s.fragmentShader='varying float occupancy; varying vec2 curtain;uniform float rvLate;uniform sampler2D harbourView;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      vec2 q=curtain;
      vec3 eyeRay=normalize(vViewPosition);
      vec3 across=normalize(vec3(viewMatrix*vec4(1.,0.,0.,0.)));
      q.x+=.125*dot(eyeRay,across);
      float folds=.69+.18*cos(q.x*62.)+.09*cos(q.x*96.);
      float cloth=smoothstep(.15,.19,abs(q.x-.5)+.07*sin(4.*q.y+occupancy)) * step(.37,occupancy);
      float blind=step(.16,occupancy)*step(q.y,.94)*step(.89-.29*occupancy,q.y);
      vec3 room=mix(vec3(.015,.023,.027),vec3(.32,.23,.14)*folds,max(cloth,blind));
      float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      // Stable room-by-room thresholds avoid switching a whole block at once.
      float occupied=step(.49,occupancy);
      float on=smoothstep(.16+.51*fract(occupancy*13.),.94,rvLate)*occupied;
      vec3 bulb=mix(vec3(1.,.52,.23),vec3(.78,.79,.72),fract(occupancy*17.));
      q=curtain;
      float shade=.41+.59*smoothstep(.0,.23,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
      room*=shade;
      vec3 reflected=transformDirectionByInverseViewMatrix(reflect(-eyeRay,normal),viewMatrix);
      vec3 harbour=texture2D(harbourView,.5+.46*reflected.xy).rgb;
      totalEmissiveRadiance+=harbour*(.13+.55*grazing)*(1.-.91*rvLate)*shade;
      totalEmissiveRadiance+=(room*.4+on*bulb*(.145+2.25*room.r)*shade)*(1.-grazing*.78);
    `)
  }
  const windows=shopGlass(lights),clearPane=portGlass(lights),sheet=new T.PlaneGeometry()
  const rows=Math.ceil(shops.length/2)
  const menus=[
    ['Gelati','Limone','Nocciola','Fior di latte'],
    ['Dal forno','Focaccia','Farinata','Pissalandrea'],
    ['Oggi','Trofie al pesto','Acciughe','Orata al forno'],
    ['Caffetteria','Espresso','Cappuccino','Brioche']
  ]
  const signHeight=96*rows,atlasHeight=signHeight+320
  const lettering=paint(1024,atlasHeight,g=>{
    g.textAlign='center'
    shops.forEach((name,i)=>{
      const x=512*(i%2),y=96*Math.floor(i/2)
      g.fillStyle=['#193a35','#502329','#163245','#493224'][i%4]
      g.fillRect(x,y,512,96)
      g.strokeStyle='#c59957';g.lineWidth=2
      g.strokeRect(x+6,y+6,500,84)
      g.fillStyle='#fff0ce'
      g.font=['bold 46px Georgia','italic bold 50px Georgia','bold 42px Helvetica'][i%3]
      g.fillText(name,x+256,y+64,462)
    })
    menus.forEach(([title,...items],i)=>{
      const x=i*256+128,y=signHeight
      g.fillStyle='#192e2a';g.fillRect(x-128,y,256,320)
      g.strokeStyle='#e2c28e';g.strokeRect(x-116,y+12,232,296)
      g.font='italic bold 40px Georgia';g.fillStyle='#ffd38e'
      g.fillText(title,x,y+78,212)
      g.fillRect(x-77,y+101,154,2)
      g.fillStyle='#f9efd6';g.font='italic 29px Georgia'
      items.forEach((text,k)=>g.fillText(text,x,y+155+k*51,210))
    })
  })
  const signs=new T.MeshBasicMaterial({map:lettering,transparent:true,depthWrite:false,side:T.DoubleSide})
  const areas:{x:number,near:T.Group,close:T.Group}[]=[]
  for(let first=0;first<blocks.length;first+=4){
    const near=new T.Group(),close=new T.Group()
    parent.add(near);near.add(close)
    const group=blocks.slice(first,first+4)
    areas.push({x:(group[0][0]+group[group.length-1][2])/2,near,close})
    const parts=new Map<T.Material,Map<T.BufferGeometry,{matrix:T.Matrix4,color:number}[]>>()
    const vertices:number[]=[],coords:number[]=[]
    for(const [offset,[x,z,end,last,floors,color]] of group.entries()){
      const id=first+offset,width=Math.hypot(end-x,last-z)
      const frame=new T.Matrix4().makeRotationY(-Math.atan2(last-z,end-x)).setPosition(x,1.2,z)
      const put=(mat:T.Material,shape:T.BufferGeometry,c:number,u:number,y:number,d:number,w:number,h:number,l:number,tilt=0)=>{
        if(!parts.has(mat))parts.set(mat,new Map())
        const shapes=parts.get(mat)!
        if(!shapes.has(shape))shapes.set(shape,[])
        const matrix=new T.Matrix4().makeRotationX(tilt).scale(new T.Vector3(w,h,l)).setPosition(u,y,d).premultiply(frame)
        shapes.get(shape)!.push({matrix,color:c})
      }
      const trim=(c:number,u:number,y:number,d:number,w:number,h:number,l:number,tilt=0)=>put(finish,box,c,u,y,d,w,h,l,tilt)
      if(width>=8)for(const edge of [.47,width-.48]){
        if(id===11||id===8){
          goods.place('wine_barrel_01',edge,0,1.61,edge*.7,.84,.91,frame)
          continue
        }
        trim(0x995039,edge,.24,1.6,.55,.49,.55)
        trim(0xc1704f,edge,.48,1.6,.62,.11,.62)
        trim(0x503425,edge,.55,1.6,.53,.04,.53)
      }
      const surveyed=measuredFront(id),levels=surveyed?.levels
      const height=levels?levels[floors-1]+3.46:4.4+floors*3.23,count=Math.max(1,Math.round(width/3.5)),span=width/count
      const shop=id===10||id===11
      if(shop)furnish(parent,frame,width,count,id===10,lights,goods)
      const house=houses.get(id),shade=house?.shutter??shutters[id%4]
      if(house){
        frontage(house,width,height,trim,id)
        roofline(id,width,height,trim)
        fittings(near,frame,house,width,id)
      }
      put(render,box,house?.paint??color,width/2,(height+4.18)/2,-.64,width,height-4.18,2.1)
      trim(0xb7a189,width/2,4.23,.99,width,.26,.45)
      trim(marble,width/2,4.41,1.02,width,.13,.54)
      trim(marble,width/2,height,0,width+.1,.32,2.3)
      trim(0x9b593d,width/2,height+.46,-2,width+.15,.23,6.6,.12)
      trim(0x665544,width/2,height-.26,1.06,width,.095,.15)
      // Downpipes follow party walls, with iron shoes and retaining straps.
      if(width>7){
        put(finish,pipe,id%2?0x536054:0x73554a,.045,height/2,1.18,.115,height,.115)
        put(finish,pipe,iron,.045,.93,1.18,.15,1.86,.15)
        for(let t=1.8;t<height;t+=2.6)trim(iron,.045,t,1.09,.17,.052,.36)
      }
      for(let j=0;j<count;j++){
        const u=(j+.5)*span
        put(lime,vault,house?.paint??color,u,2.52,.05,span,1.51,1.06)
        put(tex.stone,box,marble,u-span*.5,1.28,.6,.36,2.62,1.08)
        trim(marble,u-span*.5,2.5,.65,.52,.17,1.15)
        trim(0x716456,u-span*.5,.23,.65,.51,.5,1.1)
        // Bracket and frosted glass on the street face of the arcade pier.
        const pier=u-span*.5
        trim(iron,pier,2.29,1.27,.063,.065,.37)
        trim(iron,pier,2.25,1.42,.25,.056,.25)
        put(lantern,pipe,0xffffff,pier,2.1,1.42,.163,.265,.163)
        trim(iron,pier,1.95,1.42,.19,.04,.19)
        // Encode the window display in the instance colour, independent of street orientation.
        if(shop&&j===Math.floor(count/2)){
          doors.push(shopDoor(parent,frame,u,clearPane))
          const w=(span-.14)/2-.7
          for(const side of [-1,1]){
            put(clearPane,sheet,0xffffff,u+side*(.7+w/2),1.29,.21,w,2.44,1)
            trim(umber,u+side*.706,1.29,.235,.072,2.48,.093)
            trim(umber,u+side*(.7+w/2),.21,.23,w,.25,.13)
          }
          trim(umber,u,2.53,.23,span-.12,.15,.15)
        }else{
          if(shop){
            put(clearPane,sheet,0xffffff,u,1.34,.197,span-.13,2.61,1)
            trim(umber,u,.108,.23,span-.12,.155,.14)
            trim(umber,u,2.55,.23,span-.12,.103,.15)
          }else put(windows,box,[0xffdddd,0x55ffff,0xccffff][(id+j)%3],u,1.96,.14,span-.13,4,.12)
          for(const s of [-1,0,1])trim(umber,u+s*span*.27,1.4,.225,.07,2.8,.12)
          trim(0x92816a,u,.33,.23,span-.26,.18,.11)
          trim(0xdac392,u,2.52,.23,span-.26,.055,.11)
          for(const side of [-1,1]){
            trim(0xe4cc94,u+side*.22,1.3,.31,.036,.4,.055)
            trim(0xfde5b1,u+side*.67,2.23,.29,.25,.085,.08)
          }
        }
        const lettered=j===Math.floor((count-1)/2)
        if(lettered)trim(0x51372d,u,2.87,.26,span-.25,.57,.16)
        else{
          trim(canvas[id%4],u,2.87,.26,span-.25,.57,.16)
          for(const y of [2.64,3.10])trim(0xd0a361,u,y,.352,span-.29,.028,.03)
          for(let k=-3;k<=3;k++)trim(0xb28852,u+k*(span-.31)/7,2.87,.35,.027,.46,.03)
        }
        // Enamel menu, brass frame and a projecting ledge on alternate piers.
        if(j===0&&id%2===0){
          trim(0xb3945c,u-span*.5,1.52,1.166,.315,.47,.045)
          trim(0x24352f,u-span*.5,1.52,1.193,.276,.429,.016)
          for(let row=0;row<7;row++)trim(0xdac99b,u-span*.5,1.67-row*.046,1.205,row%3?.18:.122,row?.009:.019,.006)
          trim(umber,u-span*.5,1.26,1.211,.361,.035,.16)
        }
        const menu=id===12?0:id===10||id===22?1:diningBlocks.has(id)?2:[1,4,13,19].includes(id)?3:-1
        const board=menu>=0&&j===count-1
        if(board){
          trim(umber,u,1.63,.41,.81,1,.06)
          for(const side of [-1,1])trim(iron,u+side*.27,2.32,.41,.014,.42,.014)
        }
        // Append complete triangles even when a single bay carries both signs.
        const panel=(y:number,depth:number,w:number,h:number,left:number,bottom:number,du:number,dv:number)=>{
          for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
            const p=new T.Vector3(u+(a-.5)*w,y+b*h,depth).applyMatrix4(frame)
            vertices.push(p.x,p.y,p.z)
            coords.push(left+a*du,bottom+b*dv)
          }
        }
        if(lettered)panel(2.62,.35,span-.54,.49,(id%2+.005)/2,1-(Math.floor(id/2)+.98)*96/atlasHeight,.495,92/atlasHeight)
        if(board)panel(1.17,.445,.74,.92,(menu+.01)/4,4/atlasHeight,.245,312/atlasHeight)
        if((id+j)%3===1){
          if(id%2===0){
            for(let k=-4;k<=4;k++){
              const stripe=u+k*(span-.3)/9
              trim(0xf0dcad,stripe,3.101,1.94,(span-.3)/18,.01,1.85,.29)
              trim(0xf0dcad,stripe,2.69,2.837,(span-.3)/18,.24,.012)
            }
          }
          trim(canvas[id%4],u,3.06,1.94,span-.3,.07,1.85,.29)
          trim(canvas[id%4],u,2.69,2.8,span-.3,.24,.065)
          for(const s of [-1,1])trim(iron,u+s*(span/2-.23),2.69,1.9,.05,.05,1.85)
        }
      }
      const relief=quayRelief(id,width,4.4+floors*3.23)
      const bays=id===11?4:count
      for(let j=0;j<bays;j++){
        const span=width/bays,u=span*(j+.5)
        for(let f=0;f<floors;f++){
          const y=levels?.[f]??4.52+f*3.23
          const bottom=f===0?4.4:y-.12,top=f===floors-1?height:levels?levels[f+1]-.12:y+3.11
          const terrace=surveyed?surveyed.slabs.some(s=>s.height===y&&u>s.left&&u<s.right):house?.terrace===f
          const balcony=surveyed?terrace:terrace||((j+id)%3===0&&f<2||f===0&&id%4===0)
          const base=y+(balcony?.04:.59),h=y+2.6-base
          const paneDepth=.482
          {
            const surround=house?.trim??marble
            // Build the plaster around a 31 cm deep opening. The reveals
            // and lintel occlude the recessed glass at grazing angles.
            const wall=(x:number,bottom:number,w:number,tall:number)=>{
              if(relief)return relief.wall(x,bottom,w,tall)
              put(render,box,house?.paint??color,x,bottom+tall/2,.591,w,tall,.398)
            }
            const side=(span-1.29)/2
            for(const sign of [-1,1]){
              wall(u+sign*(span-side)/2,bottom,side,top-bottom)
              trim(surround,u+sign*.694,base+h/2,.814,.099,h+.18,.086)
            }
            wall(u,bottom,1.29,base-bottom)
            wall(u,base+h,1.29,top-base-h)
            trim(surround,u,base+h+.074,.851,1.57,.148,.16)
            trim(surround,u,base-.077,.73,1.54,.15,.65)
          }
          put(glass,box,0x233d47,u,base+h/2,paneDepth,1.29,h,.06)
          trim(0xe4ddca,u,base+h/2,paneDepth+.05,.048,h,.05)
          trim(0xe4ddca,u,base+h*.64,paneDepth+.05,1.24,.05,.05)
          const seed=(id*113+j*31+f*17+j*f*11)%47
          const closed=seed<9
          const blind=house&&house.line>=0&&house.line!==f&&!closed&&(seed%5<2||(id===10&&f===0&&j===1))
          if(blind){
            sunBlind(trim,u,base+h+.065,Math.min(h-.25,.71+.21*(seed%6)),id%2?0x748e84:0x637b86)
          }else if(!closed&&seed>34){
            const drop=.18+(seed-35)*.076
            trim(canvas[(id+f)%4],u,base+h-drop/2,1.013,1.255,drop,.055)
            trim(marble,u,base+h-drop,1.047,1.28,.034,.064)
          }
          for(const s of [-1,1]){
            const a=u+s*(closed?.31:.99)
            // Rotate the complete leaf around its vertical hinge. The
            // horizontal pivot for a vent remains in the leaf's own frame.
            const hingeX=u+s*(closed?.615:.661)
            const swing=closed?0:-s*(seed%7===2?.94:seed%5===1?.46:.048)*(s<0?.87:1)
            const pivot=new T.Matrix4().makeRotationY(swing)
            const shutter=(tint:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0)=>{
              const m=new T.Matrix4().makeRotationX(angle).scale(new T.Vector3(w,h,d))
              m.setPosition(x-hingeX,y,z-1.01).premultiply(pivot)
              m.elements[12]+=hingeX;m.elements[14]+=1.01
              parts.get(finish)!.get(box)!.push({matrix:m.premultiply(frame),color:tint})
            }
            shutter(shade,a,base+h/2,1.01,.61,h,.092)
            for(const dy of [.14,h-.14])shutter(iron,hingeX,base+dy,1.075,.048,.155,.05)
            // Hinged lower panel of a Ligurian persiana. Keep the top
            // edge pinned to the crossbar when the slats tip outwards.
            const pitch=closed&&seed%3!==0?-.53:0
            const hinge=base+h*7/13
            const panel=Math.min(1,h*7/13)
            if(pitch){
              shutter(shade,a,hinge-panel*.5*Math.cos(pitch),1.08-panel*.5*Math.sin(pitch),.535,panel,.046,pitch)
              shutter(house?.iron??iron,a,hinge,1.1,.56,.052,.045)
            }
            for(let k=1;k<13;k++){
              const d=base+k*h/13-hinge
              const tilt=d<0&&d> -panel?pitch:0
              shutter(0x192f2a,a,hinge+d*Math.cos(tilt),tilt?1.12+d*Math.sin(tilt):1.065,.51,.034,.036,.35+tilt)
            }
            for(const edge of [-.27,.27])shutter(shade,a+edge,base+h/2,1.066,.062,h,.053)
          }
          if(!balcony||surveyed)continue
          const w=Math.min(span-.32,2.88)
          if(!terrace){
            trim(marble,u,base-.11,1.44,w,.18,1.35)
            for(const dh of [.08,.88,.99])trim(iron,u,base+dh,2.05,w,.042,.044)
            for(let k=0;k<=16;k++)trim(iron,u+w*(k/16-.5),base+.48,2.05,.026,1,.026)
            for(const s of [-1,1])trim(iron,u+s*w/2,base+.99,1.48,.05,.05,1.18)
          }
          if(seed%3!==0){
            trim(0x8e482f,u,base+.89,terrace?2.3:2.11,1.2,.23,.29)
            for(let k=0;k<10;k++){
              const a=u-.53+k*.117,b=base+1.04+.065*Math.sin(seed+k*2.7)
              put(finish,bloom,k%2?0x355429:0x567439,a,b,terrace?2.36:2.17,.29,.29,.32)
              if(k%3)put(finish,bloom,seed%2?0xcb324a:0xf9bd93,a,b+.067,terrace?2.48:2.29,.115,.12,.1)
            }
          }
        }
      }
      relief?.publish(parent,render,frame,house?.paint??color)
    }
    for(const [mat,shapes] of parts)for(const [shape,list] of shapes){
      // Keep structural parts visible. Fine ironwork has a shorter draw range.
      const tiers=[[],[],[]] as (typeof list)[]
      for(const row of list){
        const m=row.matrix.elements
        const short=Math.min(Math.hypot(m[0],m[2]),Math.hypot(m[5],m[6]))
        // Subpixel slats and cables disappear first. Keep the larger
        // mullions, signboards and structural silhouettes farther out.
        tiers[short<.04?2:short<.081?1:0].push(row)
      }
      for(const [tier,rows] of tiers.entries()){
        if(!rows.length)continue
        const mesh=new T.InstancedMesh(shape,mat,rows.length)
        rows.forEach(({matrix,color},n)=>{mesh.setMatrixAt(n,matrix);mesh.setColorAt(n,new T.Color(color))})
        mesh.castShadow=tier===0;mesh.receiveShadow=true
        const target=tier===2?close:tier===1?near:parent
        target.add(mesh)
      }
    }
    const letters=new T.BufferGeometry()
    letters.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    letters.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
    near.add(new T.Mesh(letters,signs))
  }
  const display=goods.publish(parent)
  return (x:number,low:boolean,visit:ReturnType<typeof shopVisit>)=>{
    display.visible=Math.abs(x-2610)<105
    doors.forEach((move,i)=>move(visit.door===i?visit.open:0))
    lantern.emissiveIntensity=lights.late.value*3.8
    for(const a of areas){
      const distance=Math.abs(a.x-x)
      a.near.visible=distance<(low?57:96)+(a.near.visible?4:0)
      a.close.visible=distance<(low?33:51)+(a.close.visible?4:0)
    }
  }
}

export function calata(scene:T.Scene,tex:Textures,models:Models,shade:T.Material,lights:Lighting,bounce:ReturnType<typeof districtBounce>,level:Level,reflect:(root:T.Group)=>void){
  const root=new T.Group()
  scene.add(root)
  const garden=herbs(root)
  const details=architecture(root,tex,lights)
  bounce.attach(pavement(root,tex,lights))
  const bob=fishingBerths(root,lip,level)
  const contact=new T.InstancedMesh(new T.PlaneGeometry(4.5,2.65).rotateX(-Math.PI/2),shade,cafes.length)
  cafes.forEach(({x,z},i)=>contact.setMatrixAt(i,new T.Matrix4().makeTranslation(x,1.235,z)))
  root.add(contact)
  const pickup=portTruck()
  const shadow=new T.Mesh(new T.PlaneGeometry(3.2,5.4).rotateX(-Math.PI/2),shade)
  shadow.position.y=.045
  vehicleImages(pickup.root,true,lights,tex.clouds)
  reflect(pickup.root)
  pickup.root.add(shadow)
  root.add(pickup.root)
  const driver=models.person('crew')
  driver.root.position.set(-.37,.579,-1.099);driver.root.scale.setScalar(.85)
  pickup.root.add(driver.root)
  const cabHead=driver.root.getObjectByName('Head')!
  const crew=quayCrew(root,models,shade)
  const steer=passing()
  const fishers=anglers.map(q=>({...q,update:angler(root,models,shade,q)}))
  const servers=serviceTables.map((_,i)=>waiter(root,models,shade,i))
  const scooter=fleet.find(f=>f.id==='scooter')!
  const parked=parking.map(a=>{
    const bike=a.kind==='scooter'
    const scanned=a.x===2610||a.kind==='coupe'
    const vehicle=scanned?parkedScan(lights,a.x===2610):a.kind==='scooter'?buildRide({...scooter,color:a.color}).root:makeCar(a.kind,a.color,false,true).root
    if(!bike){
      if(!scanned)vehicleImages(vehicle,false,lights,tex.clouds,a.kind==='coupe'?'Marina':'Riva',Math.round(a.x))
      reflect(vehicle)
    }
    vehicle.position.set(a.x,1.227,a.z)
    vehicle.rotation.y=-a.heading
    const contact=new T.Mesh(new T.PlaneGeometry(bike?1.35:3.2,bike?2.45:5.4).rotateX(-Math.PI/2),shade)
    vehicle.add(contact)
    root.add(vehicle)
    return vehicle
  })
  function roadUser(index:number,bike:boolean){
    const rider=models.person(locals[index+2])
    const car=bike?undefined:index?quayCoupe():makeCar('sedan',0xe9daac,false,true)
    if(car){
      vehicleImages(car.root,false,lights,tex.clouds,index?'Marina':'Riva',300+index)
      reflect(car.root)
    }
    const moto=bike?streetScooter({...scooter,color:index===1?0xb5382e:0xf9cb5b}):undefined
    const vehicle=car?.root??moto!.root
    const contact=new T.Mesh(new T.PlaneGeometry(bike?1.35:3.2,bike?2.45:5.4).rotateX(-Math.PI/2),shade)
    contact.position.y=.008
    vehicle.add(contact,rider.root)
    root.add(vehicle)
    rider.root.position.set(bike?0:-.37,bike?.31:index?.13:.29,bike?.16:0)
    rider.root.scale.setScalar(bike?.9:.85)
    rider.update(0,0,'seated')
    if(bike){
      const helmet=new T.Mesh(new T.SphereGeometry(.165,16,10,0,Math.PI*2,0,2.01),
        new T.MeshStandardMaterial({color:index===1?0xffead1:0x233349,roughness:.26}))
      helmet.position.set(0,.146,.008)
      rider.root.getObjectByName('Head')!.add(helmet)
      rider.root.getObjectByName('Spine')!.rotation.x=-.22
      for(const side of [-1,1]){
        const n=side>0?'R':'L'
        rider.root.getObjectByName('Thigh'+n)!.rotation.set(1.09,0,side*.19)
        rider.root.getObjectByName('Shin'+n)!.rotation.x=-1.24
        rider.root.getObjectByName('Arm'+n)!.rotation.set(.97,0,.1*side)
        rider.root.getObjectByName('Forearm'+n)!.rotation.x=.64
      }
    }
    const indicator=new T.Group()
    const amber=new T.MeshBasicMaterial({color:0xff9715,toneMapped:false})
    const lens=new T.BoxGeometry(bike?.077:.067,bike?.056:.113,.041)
    for(const front of [true,false]){
      const lamp=new T.Mesh(lens,amber)
      lamp.position.set(bike?.157:.775,front?car?.headY??.92:car?.tailY??.64,
        front?(bike?-.599:-2.09):(bike?.777:2.108))
      indicator.add(lamp)
    }
    vehicle.add(indicator)
    const brake=bike?new T.Mesh(new T.BoxGeometry(.172,.062,.025),
      new T.MeshBasicMaterial({color:0xff3020,toneMapped:false})):undefined
    if(brake){brake.position.set(0,.64,.812);vehicle.add(brake)}
    const head=rider.root.getObjectByName('Head')!
    const thigh=rider.root.getObjectByName('ThighL')!,shin=rider.root.getObjectByName('ShinL')!
    const boot=rider.root.getObjectByName('BootL')!
    return {vehicle,update(a:QuayDriver,range:number,dusk:boolean,tick:number){
      vehicle.visible=true
      vehicle.position.set(a.x,1.235,a.z)
      const delta=quayPose(a.travel+1,a.bike).heading-a.heading
      const steer=Math.atan(2.4*Math.sin(delta))
      vehicle.rotation.set(0,-a.heading,bike?-steer*a.speed*.1:0,'YXZ')
      const signal=quayIndicator(a)
      indicator.visible=signal!==0&&tick%48<24
      indicator.scale.x=signal||1
      head.rotation.y=signal===-1?.58*(1-T.MathUtils.smoothstep(a.speed,.3,2)):-steer*.32
      if(brake){
        brake.visible=a.braking
        // Ease the left boot off the footboard as the scooter comes to rest.
        const down=1-T.MathUtils.smoothstep(a.speed,.06,1.35)
        thigh.rotation.x=1.09-.49*down
        shin.rotation.x=-1.24+.04*down
        boot.rotation.x=-thigh.rotation.x-shin.rotation.x
      }
      rider.detail(range)
      car?.update(a.travel,steer,a.braking,0,dusk,tick)
      moto?.animate({travel:a.travel,steer})
    }}
  }
  const cover=rainGear(),speakers=new Map<number,ReturnType<typeof chatting>>()
  const moving:ReturnType<typeof roadUser>[]=[]
  let runner:ReturnType<typeof bakeryRun>|undefined
  const walkers=new Map<number,ReturnType<Models['person']>>()
  const guests:(ReturnType<Models['person']>&{pose:ReturnType<typeof conversation>})[]=[]
  const occupied=cafes.filter((_,i)=>i%3!==0)
  const contactPlane=new T.PlaneGeometry(.9,.67).rotateX(-Math.PI/2)
  function walker(slot:number,style:typeof locals[number]){
    let m=walkers.get(slot)
    if(!m){
      m=models.person(style)
      const feet=new T.Mesh(contactPlane,shade)
      feet.position.y=.006
      m.root.add(feet)
      walkers.set(slot,m);root.add(m.root)
    }
    return m
  }
  return (v:Visit,dt:number,low:boolean,dusk:boolean,reduced:boolean,rain:number,focus?:CourierFocus)=>{
    const p=person(v)
    root.visible=p.x>2160&&p.x<3080&&p.z>1050&&p.z<1710
    if(!root.visible)return
    for(const actor of moving)if(actor)actor.vehicle.visible=false
    if(local(p))v.quayTraffic?.forEach((a,i)=>{
      const range=Math.hypot(a.x-p.x,a.z-p.z)
      if(range>(low?58:115))return
      i=a.slot??i
      moving[i]??=roadUser(i,a.bike)
      moving[i].update(a,range,dusk,v.tick)
    })
    for(const vehicle of parked){
      const {x,z}=vehicle.position
      vehicle.visible=!v.encounter?.vacant?.includes(x)&&Math.hypot(p.x-x,p.z-z)<(low?58:108)
    }
    servers.forEach((update,i)=>{
      const {x,z}=serviceTables[i]
      update(dt,v.tick/60,Math.hypot(p.x-x,p.z-z),reduced)
    })
    for(const {x,z,update} of fishers)update(v.tick/60,Math.hypot(p.x-x,p.z-z),reduced,p.x)
    bob(v.tick/60)
    const time=v.tick/60,visit=shopVisit(time)
    garden(p.x)
    details(p.x,low,visit)
    const s=v.delivery??122,a=servicePose(s)
    pickup.root.visible=local(p)
    if(pickup.root.visible){
      pickup.root.position.set(a.x,imperia.height(a.x,a.z)+.035,a.z)
      pickup.root.rotation.y=-a.heading
      const bend=servicePose(s+1).heading-a.heading
      pickup.update(s,Math.atan(2.4*Math.sin(bend)),(v.deliverySpeed??0)<1,dusk,v.tick)
      driver.detail(Math.hypot(p.x-a.x,p.z-a.z))
      driver.update(dt,0,'seated')
      const wait=v.unloading??0
      cabHead.rotation.y=reduced?0:-.89*T.MathUtils.smoothstep(Math.min(wait,240-wait),0,42)
    }
    for(const m of walkers.values())m.root.visible=false
    for(const guest of guests)if(guest)guest.root.visible=false
    crew(dt,v.tick/60,Math.hypot(p.x-sortingBench.x,p.z-sortingBench.z)<(low?24:48),reduced)
    if(!local(p))return
    if(focus){
      for(const fisher of fishers)focus.notice(fisher.x,fisher,'passer',1.57)
      if(landingCycle(time).interest>.5)focus.notice(70,sortingBench,'work',1.09)
    }
    if(v.quayWalk!==undefined){
      const q=quayCrossing(v.quayWalk),distance=Math.hypot(p.x-q.x,p.z-q.z)
      if(distance<(low?38:68)){
        const m=walker(49,'slate')
        m.root.visible=true
        m.root.position.set(q.x,apronHeight(q.x-2465,lip(q.x)-q.z)+.004,q.z)
        m.root.rotation.y=-q.heading
        m.detail(distance)
        m.update(dt,q.speed,'idle',0,(x,z)=>apronHeight(x-2465,lip(x)-z)+.004)
        m.root.getObjectByName('Head')!.rotation.y=reduced?0:q.look*.86
        cover(m.root,49,time,rain,reduced)
      }
    }
    // Keep an identity tied to each table. A contiguous window of four
    // tables uses each pair once and never swaps the nearest patrons.
    const nearest=occupied.reduce((best,a,i)=>Math.abs(a.x-p.x)<Math.abs(occupied[best].x-p.x)?i:best,0)
    const limit=low?2:4
    const first=Math.max(0,Math.min(occupied.length-limit,nearest-limit/2+Number(p.x>occupied[nearest].x)))
    for(let i=first;i<first+limit;i++){
      const {x,z}=occupied[i]
      if(Math.hypot(p.x-x,p.z-z)>(low?21:34))continue
      for(const side of [-1,1]){
        const seat=2*(i%4)+Number(side>0)
        if(!guests[seat]){
          const model=models.person(locals[seat])
          model.root.scale.y=.96
          root.add(model.root)
          guests[seat]={...model,pose:conversation(model.root)}
        }
        const guest=guests[seat]
        guest.root.visible=true;guest.root.rotation.y=side*Math.PI/2
        guest.root.position.set(x+side*1.04,1.23,z)
        guest.detail(Math.hypot(p.x-guest.root.position.x,p.z-z))
        guest.update(reduced?0:dt,0,'seated')
        guest.pose(v.tick/60,i,side,reduced,serviceTables.indexOf(occupied[i]))
      }
    }
    function react(m:ReturnType<typeof walker>){
      const {turn,weight}=attention(v,m.root.position,-m.root.rotation.y)
      const head=m.root.getObjectByName('Head')!
      head.rotation.y=-turn*(reduced?.4:1)
      m.root.rotation.y-=turn*.22
      if(!reduced)m.root.getObjectByName('Spine')!.rotation.z=-.09*weight*Math.sign(turn)
    }
    const visitor=v.driving||v.swimming?undefined:p
    for(let i=0;i<terracePaths.length;i++){
      const b=customer(i,v.tick/60),range=Math.hypot(p.x-b.x,p.z-b.z)
      if(range>(low?24:46))continue
      const m=walker(14+shopRoutes.length+i,locals[i+5])
      m.root.visible=true
      const step=steer(20+i,b,time,visitor,b.z,true)
      m.root.position.set(b.x,1.235,step.z)
      focus?.notice((b.greeting?80:60)+i,m.root.position,b.greeting?'greeting':'passer')
      m.root.rotation.y=-step.heading
      m.detail(range)
      m.update(dt,step.speed,b.greeting&&!reduced?'signal':'idle')
      react(m)
      pedestrian(v,'terrace'+i,m.root)
    }
    for(const [group,points] of meetings.entries()){
      if(Math.hypot(p.x-points[0].x,p.z-points[0].z)>(low?20:37))continue
      for(const [i,q] of points.entries()){
        const id=group*3+i,m=walker(40+id,locals[(id*5+2)%locals.length])
        if(!speakers.has(id))speakers.set(id,chatting(m.root))
        const pose=chatPose(group,i,time,reduced)
        const speaking=activeSpeaker(group,v.tick)===i
        focus?.notice((speaking?30:40)+id,q,speaking?'speaker':'passer')
        const {turn,weight}=attention(v,q,pose.heading)
        m.root.visible=true
        m.root.position.set(q.x,imperia.height(q.x,q.z)+.035,q.z)
        m.root.rotation.y=-pose.heading
        m.detail(Math.hypot(p.x-q.x,p.z-q.z))
        m.update(reduced?0:dt,0)
        speakers.get(id)!({...pose,turn:pose.turn*(1-weight)},turn)
        cover(m.root,id,time,rain,reduced)
      }
    }
    for(let i=0;i<shopRoutes.length;i++){
      const inside=i===5
      const b=inside?visit:shopper(i,time),range=Math.hypot(p.x-b.x,p.z-b.z)
      if(range>(low?25:48))continue
      const slot=14+i
      const m=walker(slot,locals[(i+7)%locals.length])
      m.root.visible=true
      m.root.position.set(b.x,inside?1.235+.026*(1-T.MathUtils.smoothstep(visit.depth,0,.7)):imperia.height(b.x,b.z)+.035,b.z)
      m.root.rotation.y=-b.heading
      m.detail(range)
      m.update(dt,b.speed,inside&&visit.parcel>0?'carry':'idle',0,inside?undefined:(x,z)=>imperia.height(x,z)+.019)
      if(!inside||visit.depth>1.3)react(m)
      if(inside){
        runner??=bakeryRun(m)
        runner(visit.parcel,time,reduced)
      }
    }
    const landing=reduced?0:landingCycle(time).interest
    const walks=Array.from({length:14},(_,i)=>promenade(i,time))
    const lanes=passingLanes(walks)
    for(const [i,b] of walks.entries()){
      if(Math.hypot(p.x-b.x,p.z-b.z)>(low?48:78))continue
      const m=walker(i,promenadeStyle(i))
      const near=attention(v,b,b.heading)
      const avoid=Math.max(0,1-Math.hypot(b.x-v.car.x,b.z-v.car.z)/6)
      const clearance=Math.max(0,2.4-Math.max(0,Math.abs(b.x-sortingBench.x)-1.4))
      const crowd=Math.max(...meetings.map(group=>1-T.MathUtils.smoothstep(Math.abs(b.x-group[2].x),.75,2.4)))
      const traffic=visitor&&near.sourceX===p.x&&near.sourceZ===p.z?0:near.weight
      const lane=lanes[i]+Math.max(traffic*.75,avoid*2.2)*(1-crowd)-.24*crowd
      const step=steer(i,b,time,visitor,lane)
      const z=Math.min(lip(b.x)-1.4-clearance,step.z,lip(b.x)-4.45*crowd)
      m.root.visible=true;m.root.position.set(b.x,imperia.height(b.x,z)+.035,z)
      focus?.notice(i,m.root.position,'passer')
      m.root.rotation.y=-step.heading
      m.detail(Math.hypot(p.x-b.x,p.z-z))
      m.update(dt,step.speed,'idle',0,(x,z)=>imperia.height(x,z)+.019)
      react(m)
      pedestrian(v,'port'+i,m.root)
      // Glance ahead at the working bench. Traffic and the player take priority.
      const ahead=(sortingBench.x-b.x)*b.dir
      const watching=landing*(1-near.weight)*T.MathUtils.smoothstep(ahead,-.45,1.4)*
        (1-T.MathUtils.smoothstep(ahead,3,6))
      if(!reduced){
        const head=m.root.getObjectByName('Head')!
        const glance=acknowledge(walks,lanes,i)
        const free=(1-near.weight)*(1-watching)
        head.rotation.y-=b.dir*.78*watching+glance.turn*free
        head.rotation.x=-.04-glance.nod*free
      }
      cover(m.root,i,time,rain,reduced)
    }
  }
}

// A continuous apron preserves the grain of the scanned road and the width of
// painted lines at street level. Shared coordinates keep the curves aligned
// with pedestrians, bollards and the delivery loop.
function pavement(parent:T.Group,tex:Textures,lights:Lighting){
  // Put vertices at both gutters and the crown instead of tessellating flat paving.
  const rows=[30.87,19.18,18.68,18.455,18.4,18.07,17.73,12.4,7.07,6.73,6.4,6.345,6.12,5.62,1.07]
  const segments=616
  // The straight parking strips use the same metre coordinates as the colliders.
  const bays=[...parking,{x:stopX,kind:'parallel'},{x:carStopX,kind:'parallel'}].map(a=>{
    const half=a.kind==='scooter'?.675:2.68
    return `bay=min(bay,abs(street.x-${(a.x-2465).toFixed(3)})-${half});`
  }).join('\n')
  const g=new T.PlaneGeometry(308,29.8,segments,rows.length-1).rotateX(-Math.PI/2)
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)+2618
    const d=rows[Math.floor(i/(segments+1))]
    pos.setXYZ(i,x,apronHeight(x-2465,d),lip(x)-d)
  }
  g.computeVertexNormals()
  const field=quaySurface(parent)
  const mat=new T.MeshStandardMaterial({map:tex.road.map,normalMap:tex.road.normalMap,roughness:.94})
  mat.onBeforeCompile=s=>{
    s.uniforms.quayField={value:field}
    s.uniforms.stoneMap={value:tex.stone.map}
    s.uniforms.stoneNR={value:tex.stone.normalMap}
    s.vertexShader='varying vec2 street;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      street=vec2(position.x-2465.,1403.9-(position.x-2465.)*.069-position.z);
      vMapUv=street*.21;vNormalMapUv=vMapUv;`)
    s.fragmentShader='varying vec2 street;uniform sampler2D stoneMap,stoneNR,quayField;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float d=street.y;
        vec3 surfaceField=texture2D(quayField,vec2((street.x+1.)/308.,d/32.)).rgb;
        float aa=clamp(fwidth(d),.006,.26);
        float lane=abs(d-12.4);
        float seam=abs(fract(street.x*.17)*5.88-2.94);
        float tar=texture2D(map,street*.039).r;
        // Two worn tracks per lane, patched trenches and grit along the gutters.
        float grit=texture2D(map,street*.83).g;
        float wear=rvNoise(street*vec2(.16,1.2));
        float rut=abs(abs(lane-3.05)-.78+.12*(wear-.5));
        float tire=1.-smoothstep(.06,.41+aa,rut);
        float gutter=1.-smoothstep(.06,.72+wear*.34,abs(lane-5.86));
        float trench=abs(d-15.72+.08*(wear-.5));
        float repair=(1.-smoothstep(.32,.35+aa,trench))*smoothstep(.46,.51,rvNoise(vec2(street.x*.096,4.)));
        vec3 road=diffuseColor.rgb*(.45+1.24*tar);
        road*=1.-.19*tire-.33*repair-.32*gutter;
        road+=vec3(.063,.05,.028)*gutter*smoothstep(.33,.56,grit);
        road*=1.-.095*exp(-pow(abs(lane-2.1)*1.8,2.));
        // Broken tar seams, limited to short stretches and faded below pixel width.
        float crackPath=abs(lane-3.62+.93*(wear-.5)+.13*(grit-.5)+.17*sin(street.x*2.7));
        float widthAA=max(.003,fwidth(crackPath));
        float crack=(1.-smoothstep(.007,.016+widthAA,crackPath))*
          smoothstep(.43,.64,rvNoise(street*vec2(.31,.1)))*(1.-smoothstep(.025,.16,widthAA));
        float tarPatch=surfaceField.b*(.9+.3*grit);
        road*=1.-.39*tarPatch-.52*crack;
        float lines=1.-smoothstep(.049,.05+aa,min(abs(lane-4.45),abs(lane-4.75)));
        float dash=(1.-smoothstep(.055,.058+aa,lane))*smoothstep(1.34,1.49,seam);
        vec3 pavement=texture2D(stoneMap,street*.5).rgb*vec3(1.16,1.12,1.02);
        vec2 slab=street*vec2(.95,1.6);
        slab.x+=.5*mod(floor(slab.y),2.);
        vec2 joint=abs(fract(slab)-.5);
        pavement*=.73+.24*rvHash(floor(slab));
        pavement*=.78+.22*smoothstep(.0,.034,.5-max(joint.x,joint.y));
        float erosion=rvNoise(street*vec2(4.,11.))*.44+grit*.56;
        float paintWear=smoothstep(.12,.43,erosion+.08*wear)*(1.-.69*tarPatch)*(1.-.33*tire);
        float kerb=1.-smoothstep(.14,.155+aa,abs(lane-6.19));
        float kerbJoint=abs(fract(street.x*.84)-.5);
        vec3 coping=vec3(.44,.408,.343)*(.65+.81*grit+.19*wear);
        coping*=.55+.45*smoothstep(.0,.027+aa,kerbJoint);
        pavement=mix(pavement,coping,kerb);
        float crossingOffset=street.x-${(crossingX-2465).toFixed(2)};
        float crossing=abs(crossingOffset);
        float stopBar=1.-smoothstep(.105,.115+aa,abs(crossingOffset-sign(d-12.4)*3.1));
        dash=max(dash,stopBar*smoothstep(.06,.17,lane)*(1.-smoothstep(4.1,4.24,lane)));
        float fade=1.-smoothstep(1.63,1.75+aa,crossing);
        float stripe=abs(fract(d-.4)-.5);
        float zebra=(1.-smoothstep(.225,.235+aa,stripe))*fade;
        lines*=1.-fade;
        dash*=1.-fade;
        road=mix(road,vec3(.71,.70,.61),zebra*paintWear*(.92-.26*tire));
        road=mix(road,vec3(.88,.61,.18),lines*paintWear*clamp(tar*3.4,.31,.89));
        road=mix(road,vec3(.85,.79,.64),dash*.76*paintWear);
        float edge=smoothstep(5.96,6.+aa,lane);
        float bay=1000.;
        ${bays}
        float bayBorder=max(bay,abs(d-${bayDepth})-1.14);
        float filterBay=clamp(fwidth(bayBorder),.005,.24);
        float marking=1.-smoothstep(.032,.032+filterBay,abs(bayBorder+.065));
        vec3 stand=mix(road,vec3(.84,.80,.67),marking*paintWear*.77);
        diffuseColor.rgb=mix(road,pavement,edge);
        diffuseColor.rgb=mix(stand,diffuseColor.rgb,smoothstep(-filterBay,filterBay,bayBorder));
        diffuseColor.rgb*=1.-surfaceField.g*(.68-.24*grit);
        diffuseColor.rgb*=1.-.35*smoothstep(20.,23.,d);
        diffuseColor.rgb*=1.-.45*exp(-abs(lane-6.)*6.);
        diffuseColor.rgb*=1.-.21*exp(-abs(lane-5.62)*35.);`)
      .replace('#include <roughnessmap_fragment>',`
        float stoneMask=edge*smoothstep(-filterBay,filterBay,bayBorder);
        vec3 surfaceNR=mix(texture2D(normalMap,vNormalMapUv).rgb,texture2D(stoneNR,street*.5).rgb,stoneMask);
        float roughnessFactor=clamp(surfaceNR.b-(.14*tire+.08*repair+.12*tarPatch+.14*surfaceField.g)*(1.-stoneMask),.49,.99);`)
      .replace('#include <normal_fragment_maps>',perturb)
    roadLighting(s,lights,true)
  }
  mat.addEventListener('dispose',()=>field.dispose())
  const mesh=new T.Mesh(g,mat)
  mesh.receiveShadow=true;parent.add(mesh)
  return mat
}

// Reflected Oneglia over a virtual room. The lower atlas row contains
// plaster, framed chalkboards and a tiled work wall.
function shopGlass(lights:Lighting){
  const mat=photograph('oneglia-port')
  const display=paint(1024,1024,g=>{
    g.fillStyle='#281e1a';g.fillRect(0,0,1024,512)
    for(let i=0;i<8;i++){
      const x=64+i*128
      const light=g.createRadialGradient(x,114,4,x,114,96)
      light.addColorStop(0,'#ffd688');light.addColorStop(1,'#482b1b00')
      g.fillStyle=light;g.fillRect(x-96,14,192,200)
      g.fillStyle='#fff3bf';g.fillRect(x-17,106,34,6)
    }
    for(let row=0;row<3;row++){
      const y=212+row*65
      g.fillStyle='#a67746';g.fillRect(0,y,1024,6)
      for(let j=0;j<52;j++){
        const x=j*20,h=19+13*Math.sin(j*71+row)
        g.fillStyle=['#835033','#485332','#b3915b','#754237'][(row+j)%4]
        g.fillRect(x,y-h,13,h);g.fillRect(x+4,y-h-9,5,9)
        g.fillStyle='#eed19a';g.fillRect(x+1,y-h*.8,11,h*.38)
      }
    }
    g.fillStyle='#815334';g.fillRect(0,351,1024,21)
    g.translate(0,512)
    g.fillStyle='#713d2d';g.fillRect(0,0,1024,512)
    for(let i=0;i<2;i++){
      const x=256+i*512
      const light=g.createRadialGradient(x,158,10,x,224,310)
      light.addColorStop(0,i?'#fbd99d':'#ffce87')
      light.addColorStop(1,i?'#244441':'#49261b')
      g.fillStyle=light;g.fillRect(x-256,0,512,512)
      g.fillStyle='#281e19';g.fillRect(x-2,0,4,144)
      g.beginPath();g.ellipse(x,145,38,21,0,Math.PI,2*Math.PI);g.fill()
      g.fillStyle='#ffe2a2';g.fillRect(x-33,145,66,5)
    }
    g.fillStyle='#855430';g.fillRect(123,183,266,173)
    g.fillStyle='#202e26';g.fillRect(129,189,254,161)
    g.fillStyle='#ebdfbd';g.textAlign='center';g.font='italic 22px Georgia'
    g.fillText('Del giorno',256,222)
    g.font='italic 16px Georgia'
    for(const [j,dish] of ['Trofie al pesto','Acciughe','Farinata','Coniglio ligure','Torta verde'].entries()){
      g.fillText(dish,254,248+j*21)
    }
    g.fillStyle='#304f5066'
    for(let k=0;k<16;k++){
      g.fillRect(512+32*k,0,2,512);g.fillRect(512,32*k,512,2)
    }
    for(let row=0;row<2;row++){
      const y=248+86*row
      const shadow=g.createLinearGradient(0,y,0,y+33)
      shadow.addColorStop(0,'#1d100adc');shadow.addColorStop(1,'#1d100a00')
      g.fillStyle=shadow;g.fillRect(555,y,426,33)
      g.fillStyle='#593822';g.fillRect(555,y,426,9)
      g.fillStyle='#bb8a4c';g.fillRect(555,y,426,2)
      for(let j=0;j<11;j++){
        const seed=j*31+row*13,x=570+j*37,h=29+seed%35,w=20+seed%11
        const glass=g.createLinearGradient(x,0,x+w,0)
        glass.addColorStop(0,'#392318')
        glass.addColorStop(.24,['#aa5226','#59683c','#c68e47','#703529'][seed%4])
        glass.addColorStop(1,'#241916')
        g.fillStyle=glass
        g.beginPath();g.roundRect(x,y-h,w,h,5);g.fill()
        g.fillStyle='#ceb177';g.fillRect(x+2,y-h-3,w-4,5)
        g.fillStyle='#e7d7ac';g.fillRect(x+3,y-h*.69,w-6,h*.38)
        g.fillStyle='#744225';g.fillRect(x+6,y-h*.54,w-12,3)
        g.fillStyle='#ffefd390';g.fillRect(x+4,y-h+5,2,h-10)
      }
    }
  })
  display.wrapS=T.RepeatWrapping
  mat.onBeforeCompile=s=>{
    s.uniforms.display={value:display}
    s.uniforms.shopDusk=lights.late
    s.vertexShader='varying vec3 shopPoint,localRay; varying vec2 pane; varying float roomSeed;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mat4 frame=modelMatrix*instanceMatrix;
      shopPoint=(frame*vec4(position,1.)).xyz;
      vec3 direction=shopPoint-cameraPosition;
      localRay=vec3(dot(direction,normalize(frame[0].xyz)),direction.y,dot(direction,normalize(frame[2].xyz)));
      pane=position.xy+.5;
      roomSeed=instanceColor.r;
    `)
    s.fragmentShader='varying vec3 shopPoint,localRay; varying vec2 pane; varying float roomSeed; uniform float shopDusk; uniform sampler2D display;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 eyeRay=normalize(cameraPosition-shopPoint);
        float edge=pow(1.-abs(normalize(localRay).z),3.);
        vec3 port=texture2D(map,vec2(.5-.42*eyeRay.x,.49-.38*eyeRay.y)).rgb;
        // Intersect a virtual room in pane-local coordinates. Each pier
        // ends the view into its own bay, even when looking along the quay.
        vec2 shift=localRay.xy/max(.01,-localRay.z)*vec2(.94,.78);
        vec2 travelToWall=(step(vec2(0.),shift)-pane)/mix(shift,vec2(.0001),lessThan(abs(shift),vec2(.0001)));
        float depth=min(1.,min(travelToWall.x,travelToWall.y));
        vec2 hit=pane+shift*depth;
        vec2 wallUV=roomSeed<.41?vec2(hit.x*.55+roomSeed,.5+hit.y*.5)
          :vec2(.02+hit.x*.46+step(.73,roomSeed)*.5,hit.y*.5);
        vec3 shelves=texture2D(display,wallUV).rgb;
        if(depth<1.){
          if(travelToWall.x<travelToWall.y){
            vec2 sideUV=roomSeed<.41?vec2(depth*.38+.58,.5+hit.y*.5)
              :vec2(.52+depth*.45,hit.y*.5);
            shelves=texture2D(display,sideUV).rgb*(.22+.24*depth);
          }else{
            vec2 tile=fract(vec2(hit.x,depth)*8.);
            float grout=smoothstep(.0,.055,min(tile.x,tile.y));
            shelves=hit.y>.5?vec3(.17,.115,.067):mix(vec3(.048),vec3(.15,.102,.069),grout);
          }
        }
        vec2 counter=pane+shift*.38;
        if((roomSeed<.41||roomSeed>.73)&&counter.x>.08&&counter.x<.92&&counter.y>.01&&counter.y<.29&&depth>.38){
          float groove=smoothstep(.04,.09,fract(counter.x*18.));
          shelves=counter.y>.267?vec3(.46,.29,.135):mix(vec3(.041,.02,.014),vec3(.16,.073,.035),groove);
        }
        // Warm display lighting falls away at the ends of the bay.
        shelves*=mix(vec3(.48,.39,.33),vec3(1.13,.94,.76),smoothstep(.0,.32,min(pane.x,1.-pane.x)));
        diffuseColor.rgb=vec3(.021,.034,.037);
      `).replace('#include <emissivemap_fragment>',`
        totalEmissiveRadiance=port*(.42+edge*.54)*(1.-shopDusk*.82)
          +shelves*(.58-edge*.42)*(.64+.3*roomSeed+shopDusk*1.38);
      `)
  }
  mat.addEventListener('dispose',()=>display.dispose())
  return mat
}
