import * as T from 'three'
import {fittings,shopEnamel} from './street-materials'
import type {surfaces} from './surfaces'
import type {House} from './island'

type Surfaces=Awaited<ReturnType<typeof surfaces>>
type Block=Pick<House,'x'|'z'|'w'|'d'>
type Quarter={houses:House[],trees:Block[],walls:Block[],hangars:Block[],towers:Block[]}

const {sin,cos,PI}=Math
const teal=0x18534e,navy=0x153648,iron=0x28383e,cream=0xffe6c6,
  brick=0xa4442b,gold=0xf5ab33,khaki=0x707357,white=0xfaf2d8,wood=0x805034

// Evaluate road distance in world space so the grain, markings and gutters
// stay continuous across all nine junctions. One fragment pass, no decals.
function paving(scene:T.Scene,tex:Surfaces){
  const mat=new T.MeshStandardMaterial({map:tex.road.map,roughness:.89})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pavers={value:tex.stone.map}
    shader.fragmentShader='uniform sampler2D pavers;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 st=(vMapUv-.5)*vec2(224.,-224.);
        vec2 nearest=abs(st-72.*clamp(round(st/72.),-1.,1.));
        float a=min(nearest.x,nearest.y);
        float b=max(nearest.x,nearest.y);
        float s=nearest.x<nearest.y?st.y:st.x;
        vec3 tar=texture2D(map,st*.248).rgb;
        vec3 flagstone=texture2D(pavers,st*.39).rgb;
        float aa=min(.42,.012+.55*fwidth(a)), along=min(.6,.015+.55*fwidth(s));
        float kerb=smoothstep(6.5-aa,6.5+aa,a);
        float end=smoothstep(99.,100.,abs(s));
        float stripes=1.-smoothstep(.26-aa,.26+aa,abs(fract(a*.91)-.5));
        float crossing=1.-smoothstep(1.-along,1.+along,abs(b-8.));
        float edge=1.-smoothstep(.07-aa,.07+aa,abs(a-6.02));
        float dash=1.-smoothstep(.065-aa,.065+aa,a);
        dash*=1.-smoothstep(1.38-along,1.38+along,abs(mod(s+3.,6.)-3.));
        float bars=max((dash+edge)*smoothstep(9.,10.,b),crossing*stripes);
        float tracks=exp(-6.*pow(abs(abs(a-3.)-.96),2.));
        float gutter=exp(-7.*abs(a-6.47));
        vec3 asphalt=tar*vec3(.48,.50,.53)*(1.-.16*tracks-.41*gutter);
        asphalt=mix(asphalt,vec3(.74,.67,.53),bars*smoothstep(.04,.31,tar.g)*.79);
        vec3 paving=flagstone*vec3(1.,1.04,1.08)*(.63+.44*tar.g);
        float seam=step(.024,fract(s*.85));
        paving=mix(paving,vec3(.48,.43,.38)*(.31+seam*.38+tar.g),1.-smoothstep(6.73-aa,6.73+aa,a));
        float yard=step(10.,st.x)*step(st.x,62.)*step(-62.,st.y)*step(st.y,-10.);
        paving=mix(paving,tar*vec3(.66,.65,.56),yard);
        diffuseColor.rgb=mix(asphalt,paving,max(kerb,end));
      `)
  }
  const geo=new T.PlaneGeometry(224,224).rotateX(-PI/2)
  const ground=new T.Mesh(geo,mat)
  ground.name='Porto Alba · streets'
  ground.receiveShadow=true
  scene.add(ground)
}
const captions:Record<string,[string,number]>={
  'Bar Sole':['CAFFÈ   ·   GELATI',3],Officina:['AUTO   ·   SERVIZIO',1],
  Market:['MERCATO   ·   PESCE',4],Police:['PORTO ALBA',9],
  Clinic:['PRONTO SOCCORSO',5],'Federal Bureau':['DISTRICT OFFICE',12],
  'Fort Alba':['RESTRICTED   ·   MILITARY',7],'Porto Alba':['TRAGHETTI   ·   FERRY',8]
}

export function buildQuarter(scene:T.Scene,tex:Surfaces,layout:Quarter){
  paving(scene,tex)
  const fx=fittings()
  const box=new T.BoxGeometry()
  const surface=new T.MeshStandardMaterial({roughness:.83})
  const shapes={
    box,wall:box,distant:box,pane:new T.PlaneGeometry(),
    round:new T.CylinderGeometry(.5,.53,1,9),
    canopy:new T.IcosahedronGeometry(.5,0),rock:new T.IcosahedronGeometry(.5,1),
    gable:fx.geo.gable,tile:fx.geo.tile,valance:fx.geo.valance,
    pennant:fx.geo.pennant,blade:fx.geo.blade
  }
  type Shape=keyof typeof shapes
  const materials:Record<Shape,T.Material>={...fx.mats,box:surface,wall:tex.wall,
    round:surface,canopy:surface,rock:surface}
  const matrix=new T.Matrix4(),local=new T.Object3D()
  const items=new Map<Shape,{pose:T.Matrix4,tint:number}[]>()
  function origin(x=0,z=0,yaw=0){matrix.makeRotationY(yaw).setPosition(x,0,z)}
  function part(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,kind:Shape='box',pitch=0,yaw=0,roll=0){
    local.position.set(x,y,z);local.scale.set(w,h,d)
    local.rotation.set(pitch,yaw,roll,'YXZ');local.updateMatrix()
    if(!items.has(kind))items.set(kind,[])
    items.get(kind)!.push({pose:local.matrix.clone().premultiply(matrix),tint})
  }
  function sign(title:string,x:number,y:number,z:number,w:number,yaw=0){
    const [strap,index]=captions[title]
    const map=shopEnamel(title,strap,index)
    const panel=new T.Mesh(new T.PlaneGeometry(w,w*.25),
      new T.MeshStandardMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.42}))
    panel.position.set(x,y,z);panel.rotation.y=yaw
    panel.name=title;panel.applyMatrix4(matrix);scene.add(panel)
  }
  function lamp(x:number,z:number){
    part(x,2.38,z,.104,4.76,.104,iron,'round')
    part(x,.35,z,.29,.7,.29,iron,'round')
    part(x,4.84,z,.48,.48,.48,white,'round')
    part(x,5.13,z,.59,.13,.59,iron,'round')
    part(x,4.56,z,.51,.09,.51,gold,'round')
    for(const dir of [-1,1])part(x+dir*.23,4.83,z,.044,.48,.054,iron)
  }
  // At street level the principal businesses have recessed windows, cloth
  // canopies and projecting eaves. More distant façades share a window atlas.
  for(const [i,b] of layout.houses.entries()){
    const {x,z,w,d,height:h,hue,sign:title}=b
    const front=Math.abs(x)===17
    origin(x,z,front?-Math.sign(x)*PI/2:0)
    const width=front?d:w,depth=front?w:d,f=depth*.5
    part(0,h/2,0,width,h,depth,hue,front?'wall':'distant')
    part(0,.29,0,width+.14,.58,depth+.14,0xa29580)
    part(0,h,0,width+.5,.24,depth+.5,cream)
    part(0,h-.23,0,width+.21,.13,depth+.21,0xc6a37a)
    if(i%3===0||front&&i<3){
      const a=1.69
      part(0,h+.1,0,width,a,depth,hue,'gable')
      for(const dir of [-1,1]){
        part(dir*width*.25,h+a*.5+.14,0,depth+.66,1,Math.hypot(width*.5,a)+.6,
          i%2?0xa64a2b:0xc06743,'tile',Math.atan2(a,width*.5),dir*PI/2)
      }
    }else{
      part(0,h+.23,0,width+.26,.25,depth+.26,brick)
      part(width*.23,h+1.09,-depth*.2,3.8,1.78,4.2,hue,'wall')
      part(width*.23,h+2,-depth*.2,4.1,.19,4.5,cream)
    }
    part(-width*.31,h+.97,-depth*.18,.73,1.96,.79,brick)
    part(-width*.31,h+2,-depth*.18,.95,.18,.99,cream)
    if(!front)continue
    const shade=[teal,brick,0x346458,navy,0x258573,0x6a4832,0x426944,navy,0x485d7a][i]
    const n=Math.floor(width/3.1)
    for(const dir of [-1,1]){
      part(dir*(width*.5-.26),h/2,f+.18,.12,h,.12,0x796753,'round')
      for(let y=.8;y<h;y+=2.4)part(dir*(width*.5-.26),y,f+.18,.15,.062,.15,iron,'round')
      for(let y=1.55;y<h-1;y+=3){
        for(let j=0;j<3;j++){
          const side=dir*(width*.5+.045),offset=(j-1)*3.31
          part(side,y,offset,.12,1.63,1.13,0x3a4b4d)
          part(side,y-.87,offset,.36,.15,1.52,cream)
          part(side+.07*dir,y,offset,.058,1.63,.068,cream)
        }
      }
    }
    for(let y=5.6;y<h-1;y+=3.14){
      part(0,y-1.42,f+.106,width,.13,.22,cream)
      for(let j=0;j<n;j++){
        const u=(j-(n-1)*.5)*width/n
        part(u,y,f+.02,1.44,2.04,.17,cream)
        part(u,y,f+.12,1.29,1.88,1,white,'pane')
        part(u,y,f+.14,.062,1.89,.064,cream)
        part(u,y+.19,f+.14,1.28,.054,.064,cream)
        for(const dir of [-1,1]){
          part(u+dir*.98,y,f+.11,.55,1.93,.11,shade)
          part(u+dir*.98,y+.71,f+.185,.49,.055,.05,iron)
        }
        part(u,y-1.08,f+.24,1.64,.18,.54,white)
        if((i+j)%3!==0||y>6)continue
        part(u,y-1.21,f+.45,2.63,.19,.95,cream)
        part(u,y-.27,f+.88,2.58,.075,.067,iron)
        for(let k=-5;k<=5;k++)part(u+k*.25,y-.7,f+.88,.036,.87,.036,iron)
        part(u-.56,y-1.,f+.63,.96,.29,.35,brick)
        for(let k=0;k<6;k++)part(u-.9+k*.14,y-.78,f+.67,.29,.38,.42,k%3?0x4e6a2a:0xc54c44,'canopy')
      }
    }
    const tz=title==='Clinic'||title==='Federal Bureau'?3:0
    const garage=title==='Officina',cafe=title==='Bar Sole'||title==='Market'
    part(0,1.5,f+.09,width-.94,2.96,.16,shade)
    if(garage){
      for(const dir of [-1,1]){
        part(dir*3.48,1.47,f+.2,6.11,2.95,.18,0x676863)
        for(let k=1;k<15;k++)part(dir*3.48,k*.2,f+.32,6.08,.056,.06,0x9b9e91)
        for(let k=-2;k<=2;k++)part(dir*3.48+k*1.14,2.15,f+.33,1.01,.5,.08,navy)
      }
    }else{
      const bays=Math.floor(width/3)
      for(let k=0;k<bays;k++){
        const x=(k-(bays-1)*.5)*(width-1.3)/bays
        part(x,1.61,f+.205,(width-1.3)/bays-.17,2.51,1,white,'pane')
        part(x,2.25,f+.226,(width-1.3)/bays,.08,.07,shade)
      }
      part(tz,1.31,f+.25,2.14,2.63,.12,cream)
      part(tz,1.28,f+.33,1.84,2.56,.075,shade)
      for(const dir of [-1,1]){
        part(tz+dir*.43,1.58,f+.39,.72,1.74,1,cream,'pane')
        part(tz+dir*.12,1.12,f+.45,.047,.46,.085,gold)
      }
    }
    part(0,3.79,f+.18,width,1.63,.26,cream)
    if(cafe){
      const step=(width-.8)/31
      for(let j=0;j<31;j++){
        const u=(j-15)*step,col=j%2?white:shade
        part(u,3.02,f+.97,step,.061,1.67,col,'box',.223)
        part(u,2.74,f+1.8,step,.29,.061,col,'valance')
      }
    }else part(0,3.,f+.65,width-.8,.17,1.35,shade)
    if(title)sign(title,tz,3.91,f+.34,5.44)
    lamp(width*.5-.56,f+.76)
  }
  origin()
  for(const {x,z,w,d} of layout.walls){
    origin(x,z,w>d?0:PI/2)
    const length=Math.max(w,d)
    part(0,.52,0,length,1.04,.4,0x908e74,'wall')
    part(0,1.09,0,length,.14,.46,khaki)
    part(0,2.77,0,length,.1,.1,iron)
    for(let i=0;i<=length*3;i++){
      const post=i%9===0?.146:.05
      part(i/3-length*.5,1.92,0,post,1.95,post,iron)
    }
  }
  for(const {x,z} of layout.towers){
    origin(x,z)
    part(0,3.8,0,4,7.6,4,0xaaa387,'wall')
    part(0,7.49,0,4.78,.34,4.78,khaki)
    part(0,8.52,0,4.31,1.77,4.31,0x314757)
    for(const dir of [-1,1])for(let i=-2;i<=2;i++){
      part(dir*2.15,8.52,i,.14,1.87,.15,khaki)
      part(i,8.52,dir*2.15,.15,1.87,.14,khaki)
    }
    part(0,9.52,0,4.9,.26,4.9,khaki)
    part(0,10.52,0,.063,2,.063,iron)
    part(0,11.53,0,.13,.16,.13,brick)
  }
  for(const {x,z,w,d} of layout.hangars){
    origin(x,z,z< -20?0:PI)
    part(0,3.39,0,w,6.78,d,0x919079,'wall')
    part(0,6.78,0,w,2,d,khaki,'gable')
    for(const dir of [-1,1]){
      part(dir*w*.25,7.85,0,Math.hypot(w*.5,2)+.55,.29,d+.38,khaki,'box',0,0,-dir*Math.atan2(2,w*.5))
      part(dir*3.1,2.92,d*.5+.08,6.14,5.84,.17,0x555844)
      for(let k=0;k<8;k++)part(dir*(.4+k*.76),3,d*.5+.18,.077,6,.081,khaki)
      part(dir*3,4.18,d*.5+.24,5.51,.85,.042,0x233d47)
    }
  }
  origin(10,-33,-PI/2)
  for(const dir of [-1,1]){
    part(dir*8,2.78,0,.62,5.56,.63,khaki)
    for(let i=0;i<5;i++)part(dir*8,.3+i*.46,0,.65,.23,.65,gold)
  }
  part(0,5.64,0,16.9,.6,.47,khaki)
  part(0,5.79,0,7.51,2.06,.53,iron)
  sign('Fort Alba',0,5.79,.29,7.19)
  for(const dir of [-1,1]){
    part(dir*6.9,7.44,0,.068,3.2,.068,iron)
    part(dir*6.9+.93,8.48,0,1.84,1,.04,navy)
    part(dir*6.9+.93,8.52,.04,1.84,.23,.05,gold)
  }
  origin()
  for(const dir of [-1,1]){
    part(38,.009,-33+dir*6,12,.015,.11,white)
    part(38+dir*6,.009,-33,.11,.015,12,white)
  }
  for(let i=0;i<19;i++)part(10,.009,-39+i*.67,.45,.014,.39,gold)

  // Umbrella pines and palms along the sea wall.
  for(const [j,{x,z}] of layout.trees.entries()){
    const h=5.8+1.17*sin(j)
    part(x,h*.5,z,.45,h,.45,wood,'round')
    if(j%3===0){
      for(let k=0;k<14;k++){
        const a=k*2.4,r=1.27+.32*cos(k*8)
        part(x+r*sin(a),h+.35*cos(k),z+r*cos(a),3.37,2.8,3.61,k%2?0x47632f:0x5d712c,'canopy',0,a)
      }
    }else{
      for(let k=0;k<13;k++){
        const a=k*2.4,r=1.43+.15*cos(k*9)
        part(x+r*sin(a),h+.62*cos(k),z+r*cos(a),1.25,4.28,1.72,k%2?0x466525:0x718338,
          'blade',1.33+.36*sin(k),a)
      }
    }
  }
  for(const z of [20,45,58,-22,-55]){
    for(let k=-13;k<=13;k++){
      const u=k*.8,y=5.5+u*u*.014
      part(u,y,z,.83,.03,.03,iron,'box',0,0,.028*u)
      part(u,y-.35,z,.51,.69,.7,[cream,brick,gold,teal][(k+13)%4],'pennant')
    }
  }
  // Passenger landing on the south quay. A narrow pennant on the funnel
  // gives the island a recognizable silhouette from streets to the north.
  origin(0,117)
  part(0,-.55,0,34,2.38,8,teal)
  part(0,.31,0,34.2,.25,8.2,cream)
  part(0,.68,0,34.58,.22,8.5,navy)
  part(0,2.39,0,27,3.24,7.85,white)
  part(0,4.02,0,28,.26,8.35,teal)
  for(let k=-9;k<=9;k++)part(k*1.35,2.69,-3.96,1.09,1.32,.16,navy)
  part(-8,5.14,0,7,2.25,6.73,cream)
  part(-8,5.49,0,7.16,1.19,6.82,navy)
  part(-8,6.37,0,7.51,.23,7.36,cream)
  part(7,6.01,0,3.37,4.51,3.37,brick,'round')
  part(7,7.84,0,3.49,.78,3.49,navy,'round')
  part(7,9.44,0,.081,3.65,.081,iron)
  part(7.87,10.5,0,1.74,1,.05,gold)
  sign('Porto Alba',0,3.34,-4.24,8,PI)
  origin()
  for(const dir of [-1,1]){
    part(dir*2.61,.3,110,.12,1.16,6.2,cream,'box',-.12)
    lamp(dir*4.38,106)
  }
  part(0,.31,110,5.18,.21,6.13,wood,'box',-.12)
  // Low stone kerb at the water's edge. Distant outcrops leave a sea view.
  for(let i=0;i<4;i++){
    origin(0,0,i*PI/2)
    for(const dir of [-1,1])part(dir*55,.09,106,100,.32,.5,0xd1c1a8)
    for(let k=0;k<26;k++){
      const px=9.4*k-118
      if(i===0&&Math.abs(px)<21)continue
      part(px,-1.62,112+1.88*sin(k*4),10+5*cos(k),3.08,8.7,0x7e7769,'rock',0,k)
    }
    part(0,-2.1,109,224,4.16,5.96,0x8c8274)
  }
  origin()
  for(let i=0;i<22;i++){
    const a=PI*.5+i*.194,r=290+sin(i)*48
    part(r*sin(a),-12,r*cos(a),140,45+62*cos(i*.44)**2,120,i%2?0x66796d:0x647466,'rock')
  }
  for(const [kind,batch] of items){
    const mesh=new T.InstancedMesh(shapes[kind],materials[kind],batch.length)
    const color=new T.Color()
    batch.forEach(({pose,tint},i)=>{mesh.setMatrixAt(i,pose);mesh.setColorAt(i,color.setHex(tint))})
    mesh.name='Alba · '+kind
    mesh.castShadow=kind!=='pane'&&kind!=='rock'
    mesh.receiveShadow=true
    scene.add(mesh)
  }
}
