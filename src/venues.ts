import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {loadModels} from './models'
import {paint} from './surfaces'
import {stock} from './life'
import type {Obstacle,State} from './types'

type Models=Awaited<ReturnType<typeof loadModels>>
const teal=0x1d5152,cream=0xefd9b7,walnut=0x623924,brass=0xc7964c,iron=0x263336
const east=Math.PI/2

// Batch the static fittings of each building. Doors, signs and printed matter
// have independent lifetimes because they depend on the player's choices.
function fittings(group:T.Group,obstacles:Obstacle[]){
  const parts:T.BufferGeometry[]=[]
  const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,16)
  const ball=new T.SphereGeometry(.5,12,8),tint=new T.Color()
  function part(x:number,y:number,z:number,w:number,h:number,d:number,color:number,
    shape:T.BufferGeometry=cube,rx=0,ry=0,rz=0){
    const g=shape.clone().scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    const rgb=new Float32Array(g.attributes.position.count*3)
    tint.setHex(color)
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(g)
  }
  function block(x:number,y:number,z:number,w:number,h:number,d:number){
    obstacles.push({x,y,z:z+group.position.z,w,h,d})
  }
  function solid(x:number,y:number,z:number,w:number,h:number,d:number,color:number){
    part(x,y,z,w,h,d,color)
    block(x,y,z,w,h,d)
  }
  function build(name:string){
    const geometry=mergeGeometries(parts)
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72})
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.receiveShadow=mesh.castShadow=true
    group.add(mesh)
    for(const g of parts)g.dispose()
    cube.dispose();ball.dispose();cylinder.dispose()
    return mesh
  }
  return {part,block,solid,build,cylinder,ball,cube}
}

function lettering(group:T.Group,x:number,y:number,z:number,w:number,h:number,text:string,
  bg='#143f41',fg='#ffebc1',yaw=east){
  const map=paint(512,128,c=>{
    c.fillStyle=bg;c.fillRect(0,0,512,128)
    c.lineWidth=3;c.strokeStyle=fg;c.strokeRect(7,7,498,114)
    c.fillStyle=fg;c.font='bold 66px Georgia';c.textAlign='center';c.textBaseline='middle'
    c.fillText(text,256,68,470)
  })
  const label=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({
    map,emissive:0xffe7ca,emissiveMap:map,emissiveIntensity:.39,roughness:.74
  }))
  label.position.set(x,y,z);label.rotation.y=yaw
  group.add(label)
  return label
}

function program(group:T.Group,x:number,y:number,z:number){
  const map=paint(384,512,c=>{
    c.fillStyle='#ffddb5';c.fillRect(0,0,384,512)
    c.fillStyle='#cf5839';c.fillRect(12,12,360,488)
    c.beginPath();c.arc(198,216,122,0,Math.PI*2);c.fillStyle='#ffc04a';c.fill()
    c.fillStyle='#10464f'
    for(let i=0;i<14;i++){
      const top=238+52*Math.cos(3.1+i*.36)
      c.fillRect(12+i*25,top,27,394-top)
    }
    c.fillRect(12,394,360,106)
    c.fillStyle='#fff0c8';c.font='italic bold 51px Georgia';c.textAlign='center'
    c.fillText('Island Cinema',192,79,330)
    c.font='bold 23px Arial';c.fillText('O P E N   A I R',192,389)
    c.font='italic 38px Georgia';c.fillText('Programs by Lina',192,462,326)
  })
  const sheet=new T.Mesh(new T.PlaneGeometry(.843,1.122),new T.MeshStandardMaterial({
    map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.24,side:T.DoubleSide
  }))
  sheet.material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 faceUv=vec2(gl_FrontFacing?vMapUv.x:1.-vMapUv.x,vMapUv.y);
      diffuseColor*=texture2D(map,faceUv);`).replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance*=texture2D(emissiveMap,faceUv).rgb;')
  }
  sheet.position.set(x,y,z);sheet.rotation.y=east
  group.add(sheet)
  return sheet
}

function arcade(scene:T.Scene,obstacles:Obstacle[],cafe:boolean){
  const room=new T.Group()
  room.position.z=cafe?189.88:178.76
  scene.add(room)
  const {part,solid,block,build,cylinder,ball,cube}=fittings(room,obstacles)
  const accent=cafe?teal:0x7f3b2a
  const windows=new T.MeshStandardMaterial({color:0x90b4b1,roughness:.13,metalness:.2,
    transparent:true,opacity:.187,depthWrite:false,side:T.DoubleSide})
  // The unbroken centre aisle is 2.4 m wide, including the street threshold.
  solid(-18.113,1.5,0,.32,3.126,11,cream)
  part(-14.11,2.978,0,8.12,.132,10.96,0x71442d)
  for(const d of [-1,1]){
    solid(-14.11,1.5,d*5.31,8.12,3,.39,cafe?0xe9b885:0xdbcfb5)
    part(-14.11,.579,d*5.086,8.12,1.17,.085,accent)
    part(-14.11,1.182,d*5.018,8.12,.096,.119,walnut)
    for(let i=0;i<14;i++)part(-17.7+i*.561,.586,d*5.014,.077,1.17,.071,0x453526)
    solid(-10.16,1.484,d*5.023,.278,3,.942,cream)
    solid(-10.16,1.484,d*1.383,.278,3,.291,accent)
    // The full height of the shop window blocks walking and camera clipping.
    block(-10.17,1.503,d*3.018,.162,3,3.06)
    part(-10.16,.283,d*3.015,.263,.583,3.067,accent)
    part(-10.12,.592,d*3.015,.483,.088,3.181,cream)
    part(-10.134,1.58,d*3.015,.103,2.029,.056,walnut)
    part(-10.135,2.242,d*3.015,.113,.063,3.069,walnut)
    const pane=new T.Mesh(new T.PlaneGeometry(3.077,2.153),windows)
    pane.position.set(-10.17,1.67,d*3.019);pane.rotation.y=east;room.add(pane)
    for(const y of [.128,2.384])part(-10.164,y,d*1.384,.357,.113,.382,brass)
  }
  part(-10.189,2.812,0,.283,.389,9.791,accent)
  part(-9.895,3.49,0,.607,.687,4.031,accent)
  lettering(room,-9.585,3.487,0,3.983,.628,cafe?'Caffè Stella':'Sartoria',
    cafe?'#1b4b44':'#803021')
  // A second nameplate faces the player walking up from the workshop.
  part(-9.388,3.445,4.374,1.547,.062,.054,iron)
  part(-9.352,3.04,4.374,1.321,.512,.094,walnut)
  for(const x of [-9.818,-8.891])part(x,3.369,4.374,.032,.18,.029,brass)
  lettering(room,-9.352,3.049,4.426,1.294,.468,cafe?'CAFÉ':'CLOTHING',cafe?'#245147':'#713526','#f8eaca',0)
  lettering(room,-10.318,2.806,0,1.133,.298,'EXIT','#254a43','#fffcec',-east)
  for(let i=0;i<9;i++){
    const x=-17.871+i*.963
    part(x,2.889,0,.092,.153,10.425,walnut)
  }
  // Stagger the pattern between the rooms. One floor slab covers the gap
  // under the threshold where the original exterior road mesh ends.
  part(-14.068,-.077,0,8.272,.132,10.705,walnut)
  for(let i=0;i<17;i++)for(let j=0;j<20;j++){
    const tint=cafe?((i+j)%2?0xb5a481:0x726958):((i+j*3)%5?0x936346:0xb27755)
    part(-18.052+i*.49,.001,(j-9.5)*.527,.486,.023,.522,tint)
  }
  for(const z of [-3.02,0,3.02]){
    part(-14.03,2.664,z,.021,.545,.021,iron,cylinder)
    part(-14.03,2.44,z,.444,.222,.444,brass,ball)
    part(-14.03,2.358,z,.339,.099,.339,cream,cylinder)
  }
  const bright=new T.MeshStandardMaterial({emissive:0xffbc69,emissiveIntensity:2.5})
  const bulbs=new T.InstancedMesh(new T.SphereGeometry(.091,10,7),bright,3)
  for(let i=0;i<3;i++)bulbs.setMatrixAt(i,new T.Matrix4().makeTranslation(-14.03,2.329,(i-1)*3.02))
  room.add(bulbs)
  const closed=new T.Group()
  room.add(closed)
  const grille=new T.Mesh(new T.BoxGeometry(.091,2.538,2.464),
    new T.MeshStandardMaterial({color:accent,roughness:.62}))
  grille.position.set(-10.154,1.331,0);closed.add(grille)
  lettering(closed,-10.1,1.568,0,1.829,.474,'Open in Explore')
  let print:T.Mesh|undefined
  if(cafe){
    const handle=new T.TorusGeometry(.36,.096,5,14)
    // Bench seats face the tables. Keep the centre interaction at (-13.6, 189.88) clear.
    for(const d of [-1,1]){
      const z=4.267*d
      solid(-13.282,.245,z,4.337,.457,.92,walnut)
      part(-13.282,.499,z,4.394,.166,.914,0xa84834)
      part(-13.282,.81,d*4.743,4.368,.78,.203,0x974331)
      for(let i=0;i<8;i++)part(-15.101+i*.515,.83,d*4.627,.053,.054,.039,brass,ball)
      for(const x of [-14.45,-12.031]){
        const u=d*3.211
        part(x,.789,u,1.091,.089,1.091,cream,cylinder)
        part(x,.728,u,1.112,.045,1.112,brass,cylinder)
        part(x,.389,u,.117,.746,.117,iron,cylinder)
        part(x,.039,u,.557,.068,.557,iron,cylinder)
        block(x,.392,u,1.039,.832,1.039)
        part(x,.848,u,.237,.03,.237,0xfbeace,cylinder)
        part(x,.931,u,.142,.155,.142,0xf3ddad,cylinder)
        part(x,1.012,u,.128,.004,.128,0x462e19,cylinder)
        const chair=d*2.293
        part(x,.928,u+.105,.107,.116,.111,cream,handle,0,east)
        block(x,.262,chair,.53,.483,.53)
        for(const a of [-1,1])for(const b of [-1,1]){
          part(x+a*.216,.26,chair+b*.212,.051,.502,.051,walnut)
          part(x+a*.216,.053,chair+b*.212,.056,.084,.056,brass)
        }
        part(x,.512,chair,.568,.084,.538,teal)
        part(x,.934,d*2.027,.57,.176,.052,teal)
        for(const a of [-1,1])part(x+a*.237,.741,d*2.027,.047,.563,.052,walnut)
        part(x,.633,d*2.027,.48,.048,.045,walnut)
      }
      for(let j=0;j<3;j++){
        const x=-12.169-j*1.534,u=4.948*d
        part(x,1.973,u,1.284,.886,.078,walnut)
        part(x,1.973,u-.043*d,1.203,.791,.028,cream)
        part(x,1.973,u-.062*d,1.111,.69,.018,j===1?0x466a79:0xca713f)
        part(x+.175,2.088,u-.078*d,.318,.017,.318,0xfada96,cylinder,east)
        for(let k=0;k<11;k++){
          const height=.104+.267*Math.sin(k*.67+j)**2
          part(x-.497+k*.099,1.631+height/2,u-.091*d,.102,height,.011,teal)
        }
      }
    }
    handle.dispose()
    solid(-16.558,.552,0,.931,1.127,9.043,teal)
    part(-16.558,1.136,0,1.097,.072,9.211,walnut)
    part(-16.092,.218,0,.136,.047,8.958,brass)
    for(let k=0;k<12;k++)part(-16.083,.632,k*.737-4.044,.055,.841,.051,walnut)
    for(const d of [-1,1])for(let i=0;i<3;i++){
      part(-17.668,1.361+i*.471,3.341*d,.55,.063,2.931,walnut)
      for(let k=0;k<11;k++){
        const z=3.331*d+(k-5)*.23,y=1.387+i*.471
          if((k+i*3)%9===3)continue
          const h=.17+.069*Math.sin(i+k)**2
          part(-17.551,y+h/2,z,.129,h,.132,[teal,0x542a20,0x334530,0x985e33][(k+i)%4],cylinder)
          part(-17.551,y+h,z,.126,.069,.132,0x463826,ball)
          part(-17.551,y+h+.062,z,.051,.112,.055,0x564633,cylinder)
          part(-17.551,y+.09,z,.132,.066,.136,cream,cylinder)
      }
    }
    // Two-group espresso machine, drip tray, grinder and cups.
    part(-16.703,1.414,-1.647,.352,.492,1.223,0x80362c)
    part(-16.541,1.646,-1.647,.711,.191,1.224,0x94372a)
    part(-16.541,1.756,-1.647,.732,.048,1.266,brass)
    part(-16.445,1.204,-1.647,.651,.044,1.221,iron)
    for(let k=0;k<3;k++){
      const z=-2.022+k*.385
      part(-16.327,1.498,z,.164,.118,.171,brass,cylinder)
      part(-16.208,1.478,z,.196,.046,.054,iron)
      part(-16.343,1.292,z,.133,.123,.131,cream,cylinder)
      part(-16.181,1.648,z,.095,.019,.095,cream,cylinder,0,0,east)
      for(let n=0;n<3;n++)part(-16.471,1.814+.059*n,z,.143,.081,.146,cream,cylinder)
    }
    part(-16.522,1.389,-2.621,.354,.416,.35,teal,cylinder)
    part(-16.522,1.722,-2.621,.306,.267,.306,0x553321,cylinder)
    part(-16.522,1.87,-2.621,.362,.048,.357,brass,cylinder)
    for(let k=0;k<3;k++){
      const z=.874+k*.581
      part(-16.47,1.194,z,.516,.047,.516,cream,cylinder)
      for(let j=0;j<6;j++){
        const a=j*1.046
        part(-16.47+.151*Math.cos(a),1.284,z+.151*Math.sin(a),.128,.128,.116,0xc17a35,ball)
      }
    }
    lettering(room,-17.937,2.041,0,3.174,.782,'Espresso · Crema')
    print=program(room,-10.199,1.414,2.267)
  }else{
    const fabrics=[0x554634,0xb76938,0x356762,0xba9357,0x733e3b,0x384759]
    for(const d of [-1,1]){
      const z=d*3.525
      part(-13.938,1.912,z,5.641,.053,.051,brass)
      block(-13.938,1.027,z,5.716,2.066,1.047)
      for(const x of [-16.712,-11.164]){
        part(x,.977,z,.054,1.95,.056,brass,cylinder)
        part(x,.072,z,.124,.127,1.171,iron)
      }
      for(let i=0;i<18;i++){
        const x=-16.431+i*.295
        const fabric=fabrics[Math.floor(i/3)]
        part(x,1.793,z,.031,.25,.031,iron)
        part(x,1.471,z,.27,.711,.516,fabric,ball)
        part(x,1.256,z,.208,.463,.512,fabric)
        for(const e of [-1,1])part(x,1.35,z+e*.29,.142,.684,.173,fabric,ball,e*-.208)
        part(x,1.711,z,.139,.158,.205,cream,cylinder)
      }
    }
    solid(-17.253,.524,0,1.061,1.033,8.04,walnut)
    part(-17.253,1.049,0,1.123,.067,8.162,brass)
    for(let j=0;j<3;j++)for(let k=0;k<8;k++){
      const y=.226+.314*j,z=k-3.5
      part(-16.715,y,z,.081,.291,.943,0x845339)
      part(-16.667,y,z,.023,.228,.864,0x693b29)
      part(-16.632,y,z,.068,.063,.193,brass,ball)
    }
    for(let i=0;i<8;i++)for(let k=0;k<=i%4;k++){
      part(-17.033,1.127+k*.097,i*.948-3.341,.49,.091,.694,fabrics[(i+k)%6],cube,0,.022*k)
    }
    lettering(room,-17.926,2.037,0,3.749,.899,'Atelier  ·  1954','#723529')
  }
  const interior=build(cafe?'Caffè Stella':'Sartoria')
  // Bake the pools from the three fixed pendants into the shop material.
  // No extra point lights on the road, actors or water.
  interior.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vLocal=position;')
    shader.fragmentShader='varying vec3 vLocal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 lamp=vec3(vLocal.x+14.03,vLocal.y-2.329,mod(vLocal.z+1.51,3.02)-1.51);
      float pool=1./(.76+dot(lamp,lamp)*.46);
      outgoingLight+=diffuseColor.rgb*vec3(1.,.693,.384)*pool*1.13;
      #include <opaque_fragment>
    `)
  }
  return (explore:boolean,programVisible:boolean)=>{
    closed.visible=!explore
    if(print)print.visible=programVisible
  }
}

function printStall(scene:T.Scene,obstacles:Obstacle[],models:Models){
  const stall=new T.Group()
  stall.position.z=201
  scene.add(stall)
  const {part,solid,build,ball,cylinder,cube}=fittings(stall,obstacles)
  // The target position is the standing space on the pavement, not the counter.
  solid(-8.963,.518,0,.616,.928,2.833,teal)
  part(-8.961,.998,0,.73,.079,2.956,walnut)
  for(let i=0;i<14;i++)part(-8.65,.528,-1.31+i*.202,.032,.822,.021,iron)
  part(-8.61,.704,0,.071,.392,1.919,brass)
  lettering(stall,-8.569,.703,0,1.878,.376,'Lina · Prints')
  for(const d of [-1,1]){
    part(-8.701,1.786,d*1.336,.067,1.58,.065,brass,cylinder)
    part(-8.914,1.048,.862*d,.536,.024,.586,walnut)
  }
  // Each unit of stock is a separate tied bundle. Draw the first N bundles
  // in a single batch so the stall and the quoted return price agree.
  const pile=fittings(stall,obstacles)
  for(let i=0;i<4;i++){
    const z=(i%2?1:-1)*.862,y=1.062+Math.floor(i/2)*.164
    for(let j=0;j<6;j++){
      pile.part(-8.914,y+.012+j*.025,z,.47,.025,.539,j%2?cream:0xc75332,pile.cube,0,.033*Math.sin(i+j))
    }
    pile.part(-8.914,y+.076,z,.489,.162,.024,brass)
    pile.part(-8.914,y+.155,z,.021,.009,.549,brass)
  }
  const bundles=pile.build('Returned stock')
  const indicesPerBundle=bundles.geometry.index!.count/4
  const stockPiles=(s:State)=>bundles.geometry.setDrawRange(0,stock(s.life)*indicesPerBundle)
  for(let i=-6;i<=6;i++){
    const color=i%2?cream:0xd67443
    part(-9.157,2.68,.251*i,1.942,.054,.251,color,cube,0,0,-.196)
    part(-8.218,2.41,.251*i,.032,.179,.251,color)
    part(-8.218,2.319,.251*i,.023,.131,.248,color,ball)
  }
  part(-9.672,3.376,0,.233,.692,3.196,brass)
  lettering(stall,-9.548,3.376,0,3.166,.651,'Lina · Prints','#8b3927')
  solid(-9.095,.612,-3,.943,1.152,1.265,teal)
  part(-9.095,1.21,-3,1.049,.135,1.342,0xd58432)
  part(-8.613,.984,-3,.051,.157,.762,iron)
  part(-8.588,.489,-3,.053,.606,1.083,walnut)
  lettering(stall,-8.552,.667,-3,1.04,.283,'DROP BOX','#f5c377','#173f40')
  part(-8.541,.347,-3,.045,.086,.326,brass)
  build('Lina · Street press and returns')
  const vendor=models.person('Lina')
  vendor.root.position.set(-9.622,.075,.676)
  vendor.root.rotation.y=-east
  stall.add(vendor.root)
  const notice=lettering(stall,-8.618,1.187,.241,1.264,.344,'Use drop box  →','#803528')
  const closed=new T.Mesh(new T.BoxGeometry(.091,1.303,2.591),
    new T.MeshStandardMaterial({color:0x374741,roughness:.71}))
  closed.position.set(-9.323,1.687,0);stall.add(closed)
  const arm=vendor.root.getObjectByName('ArmR')!,neck=vendor.root.getObjectByName('Neck')!
  const spine=vendor.root.getObjectByName('Spine')!
  return (open:boolean,dt:number,s:State)=>{
    stockPiles(s)
    // Close after the last order. The shutter hides the vendor before she
    // leaves. Reconstruct the same pose on load from the saved market clock.
    const ticks=s.worldTick%18000
    const gather=T.MathUtils.smoothstep(ticks,14340,14640)*(1-T.MathUtils.smoothstep(ticks,17760,17880))
    const shutter=T.MathUtils.smoothstep(ticks,14700,14820)*(1-T.MathUtils.smoothstep(ticks,17880,18000))
    closed.visible=shutter>0
    closed.scale.y=Math.max(.001,shutter)
    closed.position.y=2.3385-.6515*shutter
    notice.visible=!open
    vendor.root.visible=shutter<1
    if(!vendor.root.visible)return
    vendor.root.position.z=.676-gather*1.05
    vendor.update(dt,ticks>14340&&ticks<14640 ? .21 : 0)
    const reach=Math.sin(gather*Math.PI)
    if(gather||shutter){
      arm.rotation.x=reach*.94+1.94*Math.sin(Math.PI*shutter)
      spine.rotation.x=-.19*reach
      neck.rotation.x=-.27*reach
    }
  }
}

function repairShop(scene:T.Scene,obstacles:Obstacle[]){
  const front=new T.Group()
  front.position.z=208;scene.add(front)
  const {part,build,cylinder,ball,cube}=fittings(front,obstacles)
  // A small clothes rail above the short end of the right-hand workbench.
  part(2.567,2.133,1.19,.049,.051,1.077,brass)
  for(const d of [-1,1])part(2.567,2.748,1.19+d*.522,.047,1.287,.048,brass,cylinder)
  for(let i=0;i<4;i++){
    const z=.796+.257*i
    const tone=[0x944927,0x35615d,0xa36e37,0x344964][i]
    part(2.565,2.028,z,.026,.228,.027,iron)
    part(2.565,1.66,z,.568,.702,.219,tone,ball)
    part(2.565,1.396,z,.481,.42,.154,tone)
    for(const d of [-1,1])part(2.565+.304*d,1.605,z,.149,.691,.149,tone,ball,0,0,d*.23)
  }
  part(2.094,1.811,1.285,.074,.396,1.69,walnut)
  lettering(front,2.049,1.811,1.285,1.663,.358,'Workshop','#294742','#ffdab0',-east)
  // The weathered sign remains visible until the frame is repaired.
  part(0,3.917,-.277,6.45,.913,.462,0x43332a)
  for(const d of [-1,1]){
    part(d*2.844,4.059,-.346,.08,.134,1.22,iron,cube,.122)
    part(d*2.846,4.213,-.137,.071,.42,.071,iron,cylinder)
  }
  build('Reel repairs · old brackets')
  const old=lettering(front,0,3.924,-.519,5.811,.77,'REEL REPAIRS','#5d4935','#cfb793',Math.PI)
  old.rotation.z=-.022
  const newFrame=new T.Group();front.add(newFrame)
  const fixed=fittings(newFrame,obstacles)
  fixed.part(0,3.919,-.663,6.752,1.247,.332,0x1c4744)
  for(const d of [-1,1]){
    for(const offset of [.469,.601])fixed.part(0,3.919+d*offset,-.84,6.754,.043,.081,brass)
    fixed.part(d*3.351,3.919,-.84,.06,1.18,.081,brass)
    fixed.part(d*3.137,3.919,-.84,.07,.856,.081,cream)
  }
  fixed.build('Reel repairs · restored frame')
  const enamel=lettering(newFrame,0,3.915,-.842,6.075,.874,'REEL REPAIRS','#133332','#ffcf77',Math.PI)
  const lamps=new T.MeshStandardMaterial({color:0xfce6be,emissive:0xff9b3d,roughness:.23})
  const bulbs=new T.InstancedMesh(new T.SphereGeometry(.055,8,6),lamps,72)
  const m=new T.Matrix4()
  for(let i=0;i<72;i++)bulbs.setMatrixAt(i,m.makeTranslation((i%36-17.5)*.181,3.919+(i<36?-.536:.536),-.861))
  newFrame.add(bulbs)
  return (stage:number,dusk:boolean)=>{
    old.visible=stage===0
    newFrame.visible=stage>0
    lamps.emissiveIntensity=stage===2?(dusk?10:4):0
    enamel.material.emissiveIntensity=stage===2?(dusk?2.45:1.55):.125
  }
}

function pier(scene:T.Scene,obstacles:Obstacle[]){
  const group=new T.Group()
  group.position.z=-198
  scene.add(group)
  const {part,solid,build,cylinder}=fittings(group,obstacles)
  solid(6.278,.932,-.063,.078,1.842,.071,walnut)
  part(6.278,1.422,-.042,.896,1.072,.061,0x564028)
  const note=paint(320,400,c=>{
    c.fillStyle='#ffe2ad';c.fillRect(0,0,320,400)
    c.strokeStyle='#c69c61';c.strokeRect(8,8,304,384)
    c.fillStyle='#402f25';c.textAlign='center'
    c.font='bold 46px Georgia';c.fillText('RETURN',160,78)
    c.font='italic 35px Georgia'
    c.fillText('One crate for',160,153);c.fillText('Lina’s stall',160,201)
    c.fillText('Workshop road',160,262)
    c.font='italic bold 40px Georgia';c.fillText('– Teo',189,345)
  })
  const letter=new T.Mesh(new T.PlaneGeometry(.781,.976),
    new T.MeshStandardMaterial({map:note,emissiveMap:note,emissive:0xffe6c8,emissiveIntensity:.31}))
  letter.position.set(6.278,1.424,.006);letter.rotation.z=.034;group.add(letter)
  part(6.278,1.864,.013,.056,.046,.048,0xa02f21,cylinder,east)
  // The west-facing plate is beside the railing, clear of the pedestrian path.
  solid(10.799,.742,11,.127,1.484,.109,iron)
  part(10.799,1.522,11,.091,.438,1.687,teal)
  lettering(group,10.746,1.522,11,1.664,.418,'POSTCARD','#265764','#ffecbe',-east)
  build('Pier · orders and lookout')
  return (explore:boolean)=>{letter.visible=explore}
}

export function venues(scene:T.Scene,obstacles:Obstacle[],models:Models){
  const cafe=arcade(scene,obstacles,true),clothes=arcade(scene,obstacles,false)
  const stall=printStall(scene,obstacles,models)
  const shop=repairShop(scene,obstacles),lookout=pier(scene,obstacles)
  const delivery=new T.Group()
  scene.add(delivery)
  const rack=fittings(delivery,obstacles)
  rack.part(-10.072,.924,187.31,.081,.516,1.63,walnut)
  for(let i=0;i<5;i++){
    const z=186.712+i*.292
    rack.part(-9.978,1.198,z,.124,.445,.271,i%2?0xb64527:0xd08b2e,rack.cube,0,0,.13)
    rack.part(-9.914,1.275,z,.021,.125,.129,cream,rack.cube,0,0,.13)
  }
  rack.build('Program stand · Caffè Stella')
  lettering(delivery,-9.873,.928,187.31,1.57,.352,'Free programs')
  return (explore:boolean,dusk:boolean,marquee:number,programVisible:boolean,open:boolean,dt:number,s:State)=>{
    delivery.visible=!!s.programs?.delivered
    cafe(explore,programVisible);clothes(explore,false)
    shop(marquee,dusk);stall(open,dt,s);lookout(explore)
  }
}
