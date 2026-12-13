import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {paint} from './surfaces'

// Small reusable assets. Colors are sRGB, heights and curvature are in model space.
function blade(){
  const points=[],indices=[]
  // A central vein folds toward the light. The tip curves down under its own weight.
  for(let i=0;i<5;i++){
    const t=i*.25, w=.5*Math.sin(Math.PI*(.04+t*.94))**.68
    for(let j=-1;j<=1;j++){
      points.push(j*w+.06*t*t,t-.5,.36*t*t+Math.abs(j)*.19*w)
      if(i&&j<1){
        const k=i*3+j+1
        indices.push(k-3,k-2,k,k,k-2,k+1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}

function sail(){
  const geo=new T.PlaneGeometry(1,1,7,6).rotateX(-Math.PI/2)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,-.033*Math.cos(Math.PI*z)-.08*Math.sin(2*Math.PI*x)**2*(.64+z*.48))
  }
  p.needsUpdate=true
  geo.computeVertexNormals()
  return geo
}

// Loose linen gathered behind a sash. Lighting follows the folds, including
// the turn of the hem, from either side of the street.
function curtain(){
  const geo=new T.PlaneGeometry(1,1,16,3)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i)
    p.setXYZ(i,u*(1-.12*(v+.5)),v+.009*Math.sin(u*19),.037*Math.sin(u*21+v*.49)+.009*Math.cos(u*32+v))
  }
  geo.computeVertexNormals()
  return geo
}

function valance(){
  const profile=new T.Shape()
  profile.moveTo(-.5,.5)
  profile.lineTo(-.5,-.17)
  profile.bezierCurveTo(-.36,-.61,.36,-.61,.5,-.17)
  profile.lineTo(.5,.5)
  profile.closePath()
  return new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false,curveSegments:6}).translate(0,0,-.5)
}

function gable(){
  const profile=new T.Shape()
  profile.moveTo(-.5,0)
  profile.lineTo(.5,0)
  profile.lineTo(0,1)
  profile.closePath()
  return new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false}).translate(0,0,-.5)
}

// A closed masonry spandrel. The arch is a real reveal with a soffit so
// the shop opening can be seen from both sides along the pavement.
function arch(){
  const shape=new T.Shape()
  shape.moveTo(-.5,.54)
  shape.lineTo(-.5,-.5)
  shape.bezierCurveTo(-.5,.052,-.276,.5,0,.5)
  shape.bezierCurveTo(.276,.5,.5,.052,.5,-.5)
  shape.lineTo(.5,.54)
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:8}).translate(0,0,-.5)
}

// Corrugated interlocking clay barrel tiles. Rotate one pitched sheet to
// either side of the ridge. Only a few rows need full relief at street level.
function pantiles(){
  const roof=new T.PlaneGeometry(1,1,160,1).rotateX(-Math.PI/2)
  const p=roof.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)
    p.setY(i,.058*Math.cos(u*80*Math.PI))
  }
  roof.computeVertexNormals()
  return roof
}

function pennant(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -.5,.5,0, .5,.5,0, -.26,0,.079, .23,0,.113, .09,-.5,.272
  ],3))
  geo.setIndex([0,2,1,2,3,1,2,4,3]);geo.computeVertexNormals()
  return geo
}

// Hand-lettered enamels use a separate visual language from route signs.
export function shopEnamel(name:string,strap:string,index:number){
  return paint(512,128,c=>{
    const base=['#734230','#3c5a51','#325764','#914636','#896334','#405244','#713631','#164c50',
      '#2a5673','#305268','#984926','#844135','#0c4e60','#335469'][index]
    c.fillStyle=base;c.fillRect(0,0,512,128)
    const gold='#f0c482'
    c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(6,6,500,116)
    if(index%2)c.strokeRect(10,10,492,108)
    c.textAlign='center';c.textBaseline='middle'
    c.font=index%3===0?'italic bold 75px Georgia':'bold 69px Georgia'
    c.fillStyle='#271f1abc';c.fillText(name,258,58,420)
    c.fillStyle='#fff0c8';c.fillText(name,256,55,420)
    c.font='bold 19px Arial';c.fillStyle=gold;c.fillText(strap,256,101,292)
    for(const x of [36,384])c.fillRect(x,99,92,2)
    const sheen=c.createLinearGradient(0,0,0,128)
    sheen.addColorStop(0,'#2b1d1466');sheen.addColorStop(.33,'#fce5b724');sheen.addColorStop(1,'#2a1c1625')
    c.fillStyle=sheen;c.fillRect(0,0,512,128)
    for(const x of [17,490])for(const y of [16,104]){
      c.fillStyle='#2c2b21';c.fillRect(x,y,5,6)
      c.fillStyle=gold;c.fillRect(x,y,4,2)
    }
  })
}

export function fittings(){
  let seed=9993
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // One reusable sheet of walls. The lower half is for shops, the upper
  // half is residential. Coordinates here are in Canvas space (Y down).
  const panes=paint(768,768,c=>{
    for(let i=0;i<16;i++){
      c.save();c.translate(i%4*192,Math.floor(i/4)*192)
      const g=c.createLinearGradient(0,0,0,192)
      g.addColorStop(0,'#372e27');g.addColorStop(.25,i%3?'#ae8767':'#9c9b82')
      g.addColorStop(.74,'#66543e');g.addColorStop(1,'#1e1814')
      c.fillStyle=g;c.fillRect(0,0,192,192)
      c.fillStyle='#382e27';c.fillRect(0,133,192,53)
      for(let x=0;x<192;x+=12){c.fillStyle='#85715c';c.fillRect(x,133,1,53)}
      if(i>=8){
        // A shop wall with a shelf of jars, wine, foil packets and price labels.
        for(let y=64;y<=178;y+=36){
          c.fillStyle='#100c097f';c.fillRect(5,y+1,182,12)
          c.fillStyle='#412d26';c.fillRect(5,y,182,6)
          c.fillStyle='#bf9562';c.fillRect(5,y,182,1)
          for(let x=10;x<173;x+=13){
            if(rng()<.15)continue
            const h=10+Math.floor(rng()*9)
            c.fillStyle=['#35442d','#6d3020','#b68b4c','#3e3924','#884127'][Math.floor(rng()*5)]
            c.fillRect(x,y-h,10,h);c.fillRect(x+3,y-h-8,4,9)
            c.fillStyle='#eed2a2';c.fillRect(x+1,y-h+3,8,6);c.fillRect(x+3,y-h-9,4,2)
            c.fillStyle='#ffe2a34f';c.fillRect(x+1,y-h,2,h)
          }
        }
        c.fillStyle='#372b20';c.fillRect(8,30,4,155);c.fillRect(180,30,4,155)
      }else{
        // A framed print and a louvred door with its own reveal.
        const x=i%2?25:114,u=i%2?122:18
        c.fillStyle='#32251e';c.fillRect(x,58,50,45);c.fillRect(u,44,52,148)
        c.fillStyle='#d3b797';c.fillRect(x+3,61,44,39)
        c.fillStyle='#625949';c.fillRect(x+8,66,34,29)
        c.fillStyle='#978365';c.fillRect(u+5,51,42,141)
        for(let k=0;k<23;k++){
          c.fillStyle='#5e4936';c.fillRect(u+8,55+k*5,36,3)
        }
      }
      const x=52+rng()*88,y=31+rng()*27
      const light=c.createRadialGradient(x,y,3,x,y,101)
      light.addColorStop(0,'#ffe7b0ef');light.addColorStop(.25,'#ffc8865e');light.addColorStop(1,'#ffb36300')
      c.fillStyle=light;c.fillRect(0,0,192,192)
      c.fillStyle='#372d21';c.fillRect(x,0,1.5,y);c.fillRect(x-11,y-3,23,4)
      c.fillStyle='#fff9cb';c.fillRect(x-8,y+1,17,3)
      c.restore()
    }
  })
  const pane=new T.MeshStandardMaterial({map:panes,roughness:.16,metalness:.06,emissive:0xffd49e,emissiveIntensity:.13})
  pane.onBeforeCompile=s=>{
    // Intersect a ray in the window's rotating local basis with a box
    // behind the opening. The wall art slides behind the fixed blinds.
    const varyings='varying vec3 vRoomRay; varying vec4 vRoomTile;\n'
    s.vertexShader=varyings+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 delta=(instanceMatrix*vec4(position,1.)).xyz-cameraPosition;
      vec3 right=instanceMatrix[0].xyz,up=instanceMatrix[1].xyz;
      float shop=step(1.47,length(right));
      vec2 randRoom=fract(instanceMatrix[3].xz*.866+instanceMatrix[3].yy*vec2(.194,.247));
      vec2 tile=floor(randRoom*vec2(4.,2.))+vec2(0.,2.-shop*2.);
      vRoomRay=vec3(dot(delta,right)/dot(right,right),dot(delta,up)/dot(up,up),
                    -dot(delta,normalize(instanceMatrix[2].xyz))/(1.45+randRoom.x));
      vRoomTile=vec4(tile,shop,fract(randRoom.y*9.374+randRoom.x*3.124));
    `)
    s.fragmentShader=varyings+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 originRoom=vMapUv-.5;
      vec2 roomSize=vec2(1.12,.75);
      vec2 sideTime=(roomSize-sign(vRoomRay.xy)*originRoom)/max(abs(vRoomRay.xy),vec2(.0001));
      float rearTime=1./max(vRoomRay.z,.0001);
      float travel=min(rearTime,min(sideTime.x,sideTime.y));
      vec3 hitRoom=vec3(originRoom,0.)+travel*vRoomRay;
      vec2 art=hitRoom.xy/(2.*roomSize)+.5;
      if(sideTime.x<rearTime)art.x=hitRoom.z;
      vec3 decor=texture2D(map,(vRoomTile.xy+clamp(art,.02,.98))*.25).rgb;
      if(sideTime.x<rearTime)decor*=.62;
      if(sideTime.y<travel+.00001)decor=vec3(.11,.091,.073)*(.5+hitRoom.y*.55);
      float shop=vRoomTile.z,id=vRoomTile.w;
      // Stagger the blinds and dim unoccupied flats independently at sunset.
      float blind=(1.-shop)*smoothstep(1.-id*id*.67-.008,1.-id*id*.67,vMapUv.y);
      float slat=.5+.5*cos(vMapUv.y*172.);
      slat=mix(slat,.5,smoothstep(.02,.045,fwidth(vMapUv.y)));
      vec3 shade=mix(vec3(.073,.069,.056),vec3(.32,.276,.202),slat);
      float lit=max(.055,max(shop*.68,step(.49,id)));
      vec3 roomGlow=mix(decor*lit,shade*.08,blind);
      diffuseColor.rgb*=mix(decor*.34,shade,blind);
    `).replace('#include <emissivemap_fragment>',`
      totalEmissiveRadiance*=roomGlow;
    `)
  }
  const broad=paint(512,512,c=>{
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=i*128,y=j*128
      c.fillStyle='#e7e1d6';c.fillRect(x,y,128,128)
      c.fillStyle='#6950332b';c.fillRect(x,y,128,4);c.fillRect(x+46,y+35,47,63)
      c.fillStyle='#fff7e5';c.fillRect(x+41,y+30,46,63);c.fillRect(x+35,y+90,58,4)
      c.fillStyle=rng()>.3?'#314143':'#766b54';c.fillRect(x+45,y+34,38,56)
      c.fillStyle='#d3c7b6';c.fillRect(x+62,y+33,3,57);c.fillRect(x+45,y+53,38,2)
      const swing=rng()<.76
      for(const d of swing?[23,86]:[45,64]){
        c.fillStyle=i%2?'#3d5140':'#485a60';c.fillRect(x+d,y+34,19,56)
      }
      if((j+2*i)%3===1){
        c.fillStyle='#66513b60';c.fillRect(x+29,y+97,84,16)
        c.fillStyle='#fffbe7';c.fillRect(x+22,y+96,84,6)
        c.fillStyle='#33403e';c.fillRect(x+23,y+70,82,3)
        for(let l=0;l<=80;l+=8)c.fillRect(x+23+l,y+70,2,26)
        if(rng()<.5){
          c.fillStyle='#b6513e';c.fillRect(x+31,y+84,20,10)
          c.fillStyle='#465331';c.fillRect(x+26,y+78,30,7)
        }
      }
      for(let k=0;k<55;k++){
        c.fillStyle='rgba(69,45,20,'+rng()*.1+')'
        c.fillRect(x+rng()*119,y+rng()*110,2+rng()*7,4+rng()*24)
      }
    }
  })
  broad.wrapS=broad.wrapT=T.RepeatWrapping
  const distant=new T.MeshStandardMaterial({map:broad,roughness:.96})
  distant.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 meters=vec2(abs(normal.x)>.5?length(instanceMatrix[2].xyz):length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      vec2 phase=floor(4.*fract(instanceMatrix[3].xz*.1773));
      vMapUv=(uv*max(vec2(1.),floor(meters*.31+.5))+phase)*.25;
    `)
  }
  const canvas=paint(256,256,c=>{
    c.fillStyle='#f8f2e7';c.fillRect(0,0,256,256)
    for(let i=0;i<2800;i++){
      c.fillStyle='rgba(109,91,61,'+(rng()*.075)+')'
      c.fillRect(rng()*256,rng()*256,1,1+rng()*25)
    }
    const g=c.createLinearGradient(0,0,0,256)
    g.addColorStop(0,'#28190655');g.addColorStop(.38,'#28190600');g.addColorStop(1,'#fff2c228')
    c.fillStyle=g;c.fillRect(0,0,256,256)
    c.fillStyle='#6d4d365e';c.fillRect(0,0,3,256);c.fillRect(0,243,256,3)
  })
  const prices=paint(512,64,c=>{
    for(let i=0;i<4;i++){
      const x=i*128
      c.fillStyle='#efe2be';c.fillRect(x,0,128,64)
      c.fillStyle='#293932';c.fillRect(x+3,3,122,58)
      c.font='italic bold 46px Georgia';c.fillStyle='#fff7e2'
      c.fillText(['2,50','1,90','3,00','2,30'][i],x+9,48,82)
      c.font='bold 17px Arial';c.fillStyle='#e7c181'
      c.fillText('€',x+99,28);c.fillText('kg',x+95,46)
    }
  })
  const ticket=new T.MeshStandardMaterial({map:prices,roughness:.95})
  ticket.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      float slot=floor(4.*fract(dot(instanceMatrix[3].xz,vec2(.332,.207))));
      vMapUv.x=(slot+.01+.98*uv.x)*.25;
    `)
  }
  const tileMap=paint(512,256,c=>{
    for(let i=0;i<40;i++)for(let j=0;j<12;j++){
      const x=i*12.8,y=j*256/12
      c.fillStyle=['#e3ceae','#ffedcf','#ffe2c4','#dca993','#efbb9b'][Math.floor(rng()*5)]
      c.fillRect(x,y,13.8,22.4)
      c.fillStyle='#542c1a8b';c.fillRect(x,y+20.1,13,1.81)
      c.fillStyle='#541f1049';c.fillRect(x+4,y,4.71,21.4)
    }
  })
  // Quarter-sawn boards in the repair room. Colour, shiny worn edges and
  // alternating plank grain all share the same small repeating pattern.
  const grain=paint(512,256,c=>{
    for(let i=0;i<4;i++){
      const y=i*64
      c.fillStyle=['#dfcdb5','#ead4b9','#d1b798','#edd2b5'][i]
      c.fillRect(0,y,512,64)
      c.fillStyle='#634832';c.fillRect(0,y,512,1)
      c.fillStyle='#fff7e2';c.fillRect(0,y+1,512,.67)
      const knot=rng()*500
      for(let j=0;j<175;j++){
        const row=3+rng()*58,len=25+rng()*390,start=rng()*512
        c.fillStyle=rng()>.68?'#fff5cd3c':'#5f301a2e'
        for(let x=start;x<start+len;x+=2){
          const d=(x%512-knot)/27,fiber=(row-27)*.064
          const wave=Math.sin(x*.024+i*4+row*.039)*1.31+fiber*9*Math.exp(-d*d-fiber*fiber*.72)
          c.fillRect(x%512,y+row+wave,2,.48+rng()*.51)
        }
      }
    }
    for(let i=0;i<370;i++){
      c.fillStyle=rng()>.42?'#fdf5db68':'#3e2f2459'
      c.fillRect(rng()*512,rng()*256,2+rng()*16,.4+rng())
    }
  })
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  const oak=new T.MeshStandardMaterial({map:grain,roughness:.58,bumpMap:grain,bumpScale:.006})
  oak.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 vBoardEdge;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 scaleOak=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 metres=vec2(abs(normal.x)>.5?scaleOak.z:scaleOak.x,abs(normal.y)>.5?scaleOak.z:scaleOak.y);
      vBoardEdge=min(uv,1.-uv)*metres;
      vec2 grainPlane=uv*metres;
      vMapUv=(metres.y>metres.x?grainPlane.yx:grainPlane)*vec2(.71,1.22)+instanceMatrix[3].zy*.43;
      vBumpMapUv=vMapUv;
    `)
    s.fragmentShader='varying vec2 vBoardEdge;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float wear=(1.-smoothstep(.001,.009,min(vBoardEdge.x,vBoardEdge.y)))*sampledDiffuseColor.r;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.227,.098),wear*.65);
    `)
  }
  return {
    geo:{blade:blade(),sail:sail(),arch:arch(),glazing:new T.PlaneGeometry(),ticket:new T.PlaneGeometry(),
      curtain:curtain(),valance:valance(),linen:sail(),gable:gable(),clay:pantiles(),beacon:new T.CylinderGeometry(.5,.5,1,16),
      tile:pantiles(),pennant:pennant(),canopy:new T.ConeGeometry(.5,1,4).rotateY(Math.PI/4),
      oak:new RoundedBoxGeometry(1,1,1,1,.014),tin:new T.CylinderGeometry(.5,.501,1,32)},
    mats:{pane,distant,ticket,oak,tin:new T.MeshStandardMaterial({roughness:.34,metalness:.59}),
      curtain:new T.MeshStandardMaterial({roughness:.98,emissive:0xffac65,emissiveIntensity:0}),
      beacon:new T.MeshStandardMaterial({roughness:.27,emissive:0xffaf52,emissiveIntensity:.48}),
      valance:new T.MeshStandardMaterial({roughness:.91}),
      linen:new T.MeshStandardMaterial({roughness:.91,side:T.DoubleSide}),
      gable:new T.MeshStandardMaterial({roughness:.91}),
      clay:new T.MeshStandardMaterial({roughness:.9,side:T.DoubleSide}),
      tile:new T.MeshStandardMaterial({map:tileMap,roughness:.88,side:T.DoubleSide}),
      canopy:new T.MeshStandardMaterial({roughness:.69,metalness:.27,flatShading:true}),
      pennant:new T.MeshStandardMaterial({roughness:.97,side:T.DoubleSide}),
      blade:new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.87}),
      arch:new T.MeshStandardMaterial({roughness:.94}),
      glazing:new T.MeshStandardMaterial({metalness:.65,roughness:.12,transparent:true,opacity:.22,depthWrite:false}),
      sail:new T.MeshStandardMaterial({map:canvas,side:T.DoubleSide,roughness:.89})}
  }
}
