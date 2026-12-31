import {foceBoats} from './landmarkStops'
import {terraceScans} from './terraceScans'
import {terraceCloth} from './terrace'
import {quayEdge} from './berths'
import type {Level} from './boatMotion'
import {survey,cathedral} from './imperiaSurvey'
import {roadLighting,type Lighting} from './rivieraLight'
import {cafes,diningBlocks} from './calata'
import {portico,repeatScan} from './imperiaPhotos'
import * as T from 'three'
import {batch} from './bikes'
import {harbourPoint,marinaBell,fountainSite} from './neighbourhoods'
import {paint} from './surfaces'
import {imperia,inside} from './imperia'
import {berthFleet} from './marina'

const cream=0xf6e6c6,ochre=0xdba671,copper=0x5c786f,stone=0xb6aea1,slate=0x565e65
// Safety stations attach to the retaining wall and leave the footway clear.
function marinaFittings(scene:T.Scene){
  const fittings=batch(),brass=0xc28b47,orange=0xe45125,iron=0x28484f
  const p=(x:number,y:number,d:number)=>{
    const {z}=harbourPoint(x,d)
    return new T.Vector3(x,imperia.height(x,z)+y,z)
  }
  for(const x of [791,803,815,829,847,862]){
    const {yaw}=harbourPoint(x,0),center=p(x,1.31,.055)
    fittings.rail(iron,.046,p(x,.72,-.06),p(x,1.86,-.06))
    for(let i=0;i<8;i++){
      const sweep=i%2?.37:Math.PI/2-.37
      const start=Math.floor(i/2)*Math.PI/2+(i%2?Math.PI/2-.37:0)
      fittings.append(new T.TorusGeometry(.343,.087,7,9,sweep).rotateZ(start).rotateY(yaw),
        i%2?cream:orange,center.x,center.y,center.z)
    }
    fittings.append(new T.TorusGeometry(.46,.013,4,32).rotateY(yaw),cream,center.x,center.y,center.z)
    const base=p(x+1.24,.961,0)
    for(let k=0;k<4;k++)fittings.append(new T.TorusGeometry(.204-k*.029,.017,5,20)
      .rotateX(Math.PI/2).scale(1.45,1,.77),0xb08a5a,base.x,base.y,base.z)
    fittings.rail(iron,.042,p(x+1.23,.91,0),p(x+1.23,1.06,0))
    fittings.rail(iron,.035,p(x+1.06,1.06,0),p(x+1.40,1.06,0))
  }
  // Water and power cabinets on the outer face of the harbour wall.
  for(const x of [786,797,810,821,837,854]){
    const at=p(x,.72,-.34)
    fittings.box(cream,.45,1.43,.44,x,at.y,at.z,.064)
    fittings.box(0x315e74,.36,.53,.06,x,at.y+.35,at.z+.222)
    for(const side of [-1,1]){
      fittings.box(0xa6c8cf,.112,.115,.073,x+side*.085,at.y+.4,at.z+.27)
      fittings.box(iron,.065,.11,.08,x+side*.085,at.y+.19,at.z+.27)
    }
    fittings.box(0x8e9690,.5,.15,.46,x,at.y-.64,at.z)
  }
  const x=marinaBell.x
  fittings.rail(iron,.04,p(x,1.65,-.06),p(x,2.52,-.06))
  fittings.rail(iron,.032,p(x,2.48,-.06),p(x+.48,2.48,-.06))
  const bell=p(x+.37,2.28,-.06)
  fittings.append(new T.CylinderGeometry(.065,.156,.29,12),brass,bell.x,bell.y,bell.z)
  fittings.rail(brass,.021,p(x+.37,2.05,-.06),p(x+.37,2.49,-.06))
  // Enamel harbour signs on the inside face of the stone coping.
  const map=paint(768,160,g=>{
    g.fillStyle='#153e54';g.fillRect(0,0,768,160)
    g.lineWidth=5;g.strokeStyle='#e2c893';g.strokeRect(10,10,748,140)
    g.fillStyle='#fff4dc';g.font='bold 80px Georgia';g.textAlign='center'
    g.fillText('BORGO MARINA',384,107,702)
  })
  const signs=new T.InstancedMesh(new T.PlaneGeometry(2.12,.44),new T.MeshStandardMaterial({map,roughness:.43}),3)
  for(const [i,x] of [799,812,841].entries()){
    const at=p(x,.53,.19),{yaw}=harbourPoint(x,0)
    signs.setMatrixAt(i,new T.Matrix4().makeRotationY(yaw).setPosition(at))
  }
  signs.receiveShadow=true
  signs.material.addEventListener('dispose',()=>map.dispose())
  scene.add(signs)
  fittings.add(scene,.67,.17)
}

// Covered tenders hauled out above the tide. Build each cross section
// from the keel out to both gunwales and crown the canvas over the ridge.
function foceLanding(scene:T.Scene){
  const row=batch()
  const covers=[0x37aeb2,0xe5dac0,0x29748e,0x49b8b2,0xb4bd73,0xde8b40,0x2d99ad]
  for(const [i,b] of foceBoats.entries()){
    const skin=covers[i%covers.length],base=imperia.height(b.x,b.z)
    const at=(u:number,y:number,d:number)=>new T.Vector3(b.x+u*Math.cos(b.yaw)+d*Math.sin(b.yaw),
      base+y,b.z+d*Math.cos(b.yaw)-u*Math.sin(b.yaw))
    const section=(j:number)=>{
      const t=j/12,d=(t-.5)*(4.15+.28*Math.sin(i))
      const w=.95*Math.sin(Math.PI*t)**.66+.017,h=.77+.28*Math.pow(1-t,4)+.13*t*t
      return [[0,.09],[-w*.78,.29],[-w,h-.105],[-w,h],[0,h+.155], [w,h],[w,h-.105],[w*.78,.29],[0,.09]]
        .map(([u,y])=>at(u,y,d))
    }
    const colors=[slate,cream,0x254751,skin,skin,0x254751,cream,slate]
    const first=section(0)
    const layers=colors.map((_,k)=>[...first[k].toArray(),...first[k+1].toArray()])
    const triangles:number[]=[]
    let a=first
    for(let j=1;j<=12;j++){
      const c=section(j)
      const n=(j-1)*2
      triangles.push(n,n+2,n+1,n+1,n+2,n+3)
      for(let k=0;k<8;k++){
        layers[k].push(...c[k].toArray(),...c[k+1].toArray())
        if(k===3||k===5)row.rail(0x67503c,.027,a[k],c[k])
      }
      if(j===4||j===8){
        for(const k of [3,4])row.rail(0xead8af,.014,c[k],c[k+1])
        row.rail(0x655240,.107,at(-.68,.083,(j-6)*.34),at(.68,.083,(j-6)*.34))
      }
      a=c
    }
    for(const end of [first,a])row.rail(0x5c4832,.032,end[0],end[4])
    const ring=first[4].clone().add(new T.Vector3(0,-.22,-.036))
    row.append(new T.TorusGeometry(.062,.014,5,12).rotateY(b.yaw),0xaba991,ring.x,ring.y,ring.z)
    const knot=at(.34,.18,-1.47)
    row.rail(0xb59869,.019,ring,knot)
    row.rail(0xb59869,.019,knot,at(.59,.12,-.68))
    layers.forEach((v,k)=>{
      const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v,3))
      g.setIndex(triangles)
      g.computeVertexNormals()
      row.append(g,colors[k])
    })
  }
  row.add(scene,.74,.03).name='Foce · barche in secca'
}

export function waterfront(scene:T.Scene,level:Level,weave:T.Texture){
  marinaFittings(scene)
  foceLanding(scene)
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
  const canvas=batch(),quay=batch(),lamps=batch(),centres:T.Vector3[]=[]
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
    // Cast-iron posts with a flared foot, a worn rim and anchor bolts.
    quay.append(new T.CylinderGeometry(.193,.233,.066,10),0x6a4836,x,y+.043,z)
    quay.append(new T.CylinderGeometry(.144,.18,.39,10),n%3?0x3c3934:0x544238,x,y+.259,z)
    quay.append(new T.CylinderGeometry(.242,.172,.07,12),0x272d2e,x,y+.452,z)
    quay.append(new T.CylinderGeometry(.207,.243,.047,12),0x635d51,x,y+.51,z)
    for(const side of [-1,1])quay.append(new T.CylinderGeometry(.021,.022,.035,6),0x94826b,x+.19*side,y+.084,z)
    if(n%5===0){
      quay.box(0x30403e,.14,4.6,.14,x,y+2.25,z)
      quay.box(0x293d39,1.3,.12,.19,x,y+4.5,z)
      for(const d of [-.6,.6]){
        centres.push(new T.Vector3(x+d,y+4.83,z))
        lamps.box(0xffedc4,.34,.56,.34,x+d,y+4.83,z)
        for(const side of [-1,1]){
          quay.box(0x293d39,.41,.042,.41,x+d,y+4.83+side*.272,z)
          for(const edge of [-1,1])quay.box(0x293d39,.024,.52,.024,x+d+side*.174,y+4.83,z+edge*.174)
        }
        quay.append(new T.ConeGeometry(.42,.32,4),0x293d39,x+d,y+5.25,z)
      }
    }
  }
  const terrace=terraceScans()
  for(const [index,{x,z,block}] of cafes.entries()){
    const y=imperia.height(x,z)
    const fabric=[0x963c2b,0x29615b,0x36506b,0xb0834b][block%4]
    const dining=diningBlocks.has(block)
    const served=index%3!==0
    // Tailored panels and a hanging valance, all baked into the quay batch.
    const panels=dining?10:8,arc=2*Math.PI/panels
    const radius=dining?1.87:1.55+.10*(block%3)
    const drop=dining?.58:.43
    for(let i=0;i<panels;i++){
      const angle=i*arc+block*.35,tint=i%2&&block%3?cream:fabric
      const cloth=new T.CylinderGeometry(.11,radius,drop,4,3,true,angle,arc)
      const hem=new T.CylinderGeometry(radius,radius,.16,4,1,true,angle,arc)
      for(const g of [cloth,hem]){
        const p=g.attributes.position
        for(let j=0;j<p.count;j++){
          const fold=Math.sin(Math.PI*(j%5)/4)
          const out=g===hem?1:Math.floor(j/5)/3
          const sag=.07*fold*out+(g===hem&&j>=5?.05*fold:0)
          p.setY(j,p.getY(j)-sag)
        }
        g.computeVertexNormals()
      }
      canvas.append(cloth,tint,x,y+3.07-drop/2,z)
      canvas.append(hem,tint,x,y+2.99-drop,z)
    }
    quay.append(new T.CylinderGeometry(.115,.115,.07,10),copper,x,y+3.09,z)
    quay.box(0x604836,.067,3.04,.067,x,y+1.52,z)
    const detailed=block===10||block===11
    if(!detailed)quay.append(new T.CylinderGeometry(.14,.31,.095,12),0x383632,x,y+.05,z)
    if(served){
      quay.append(new T.CylinderGeometry(.049,.064,.208,9),0x345349,x+.13,y+.946,z-.18)
      quay.append(new T.CylinderGeometry(.021,.028,.108,8),0x345349,x+.13,y+1.10,z-.18)
      quay.append(new T.CylinderGeometry(.051,.055,.084,9),cream,x+.13,y+.94,z-.18)
    }
    if(detailed){
      terrace.place('round_wooden_table_01',x,y,z,.16*index,1.015,.837)
      for(const d of [-1,1]){
        if(dining)terrace.place('3DBread001',x+d*.4,y+.883,z+d*.08,index+d)
        else{
          quay.append(new T.CylinderGeometry(.147,.106,.019,20),cream,x+d*.38,y+.85,z+d*.1)
          terrace.place('3DPastry001',x+d*.38,y+.86,z+d*.1,d*.4,1.4)
        }
      }
      terrace.place('3DLemon001',x+.19,y+.84,z+.16,index)
      terrace.place('3DLemon001',x+.09,y+.84,z+.19,index+.56,.91)
      if(!dining)terrace.place('3DApple001',x+.17,y+.84,z+.27,index,.83)
    }else quay.append(new T.CylinderGeometry(.71,.71,.12,16),dining?cream:0x78503a,x,y+.78,z)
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
        quay.append(new T.TorusGeometry(.026,.006,5,12),cream,cx+.056*d,y+.926,cz)
        quay.append(new T.CircleGeometry(.048,9).rotateX(-Math.PI/2),0x3e2418,cx,y+.962,cz)
      }
      const seat=block%3===0?0x365450:block%3===1?0x623924:0x965736
      const inset=served?1:.91+.18*Math.sin(index*3+d)
      const chairX=x+d*inset
      if(detailed){
        terrace.place('painted_wooden_chair_01',chairX,y,z,-d*Math.PI/2+(served?0:.14),1.04,1.03)
        continue
      }
      for(let board=0;board<5;board++)quay.box(seat,.084,.05,.444,chairX+.091*(board-2),y+.454,z)
      for(const side of [-1,1])quay.box(0x393635,.404,.051,.035,chairX,y+.41,z+.186*side)
      for(const l of [-.20,.20])quay.box(0x353435,.037,.58,.032,chairX+d*.22,y+.72,z+l)
      for(let slat=0;slat<4;slat++)quay.box(seat,.04,.067,.44,chairX+d*.22,y+.66+.093*slat,z)
      for(const l of [-.17,.17])for(const k of [-.17,.17])quay.box(0x292f2f,.044,.45,.044,chairX+k,y+.23,z+l)
    }
  }
  const furniture=terrace.publish(scene)
  const flutter=terraceCloth(canvas.add(scene,.89,0),weave)
  quay.add(scene,.76,.14)
  const bulbs=lamps.add(scene,.35,.08)
  bulbs.material.emissive.set(0xffbf72)
  // Soft scattering at the actual twin lenses. Depth testing hides the glow
  // behind foreground objects. Preserve the surface reflection mask in alpha.
  const glow=new T.ShaderMaterial({
    uniforms:{power:{value:0}},transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      varying vec2 offset;
      varying float transmission;
      void main(){
        vec4 centre=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        transmission=smoothstep(1.,4.,-centre.z)*(1.-smoothstep(42.,130.,-centre.z));
        offset=position.xy*2.;
        centre.xy+=offset*1.6;
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`
      uniform float power;
      varying vec2 offset;
      varying float transmission;
      void main(){
        float r=dot(offset,offset);
        float halo=exp(-r*7.)*.13+exp(-r*35.)*.32;
        gl_FragColor=vec4(vec3(1.,.51,.18)*halo*power*transmission,0.);
      }`
  })
  const halos=new T.InstancedMesh(new T.PlaneGeometry(),glow,centres.length)
  centres.forEach((v,i)=>halos.setMatrixAt(i,new T.Matrix4().setPosition(v)))
  scene.add(halos)
  return (time:number,late:number,reduced:boolean,wet:number,px:number,pz:number)=>{
    furniture.visible=Math.hypot(px-2622,pz-1371)<155
    flutter(reduced?0:time,wet)
    halos.visible=late>.001
    glow.uniforms.power.value=late
    bulbs.material.emissiveIntensity=late*4.1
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
  const panels=portico(mesh,front,wall,lintel,eave)
  mesh.rotation.y=.19;mesh.position.set(433,imperia.height(433,2729),2729)
  const fountain=batch()
  const {x,z}=fountainSite,y=imperia.height(x,z)
  for(const [r,h,offset,tint] of [[10,1.1,-.38,0x8b6250],[9.8,.14,.18,0x3e5727],[5.3,.96,.58,stone],[5,.1,1.08,0x38848e],[.42,.55,1.3,stone]]){
    fountain.append(new T.CylinderGeometry(r,r,h,32),tint,x,y+offset,z)
  }
  // Coping blocks and inset bronze nozzles, with a low border of flowers.
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24,c=Math.cos(a),s=Math.sin(a)
    fountain.append(new T.BoxGeometry(.49,.16,.662).rotateY(-a),i%4?0xdbcaac:0xc9bca1,
      x+c*5.17,y+1.074,z+s*5.17)
    if(i%3===0)fountain.append(new T.CylinderGeometry(.049,.084,.32,7),copper,x+c*.28,y+1.59,z+s*.28)
    if(i%12===0)continue
    for(let j=0;j<4;j++){
      const b=a+j*.031,r=9.14+.09*Math.sin(i*15+j)
      const u=x+r*Math.cos(b),v=z+r*Math.sin(b)
      fountain.append(new T.IcosahedronGeometry(.245).scale(1,.83,1),j%2?0x36592c:0x567136,u,y+.37,v)
      fountain.append(new T.IcosahedronGeometry(.126),i%12<6?0xde504b:0xffe6bd,u,y+.535,v)
    }
  }
  const water=new T.MeshStandardMaterial({color:0xb6e5ea,roughness:.2,transparent:true,opacity:.66})
  const curve=new T.QuadraticBezierCurve3(new T.Vector3(.28,.62,0),
    new T.Vector3(1.75,5.6,0),new T.Vector3(3.9,0,0))
  const jets=new T.InstancedMesh(new T.TubeGeometry(curve,16,.049,5,false),water,16)
  jets.position.set(x,y+1.12,z)
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    jets.setMatrixAt(i,new T.Matrix4().makeRotationY(-a))
  }
  const ripples=new T.InstancedMesh(new T.RingGeometry(.86,1,18).rotateX(-Math.PI/2),water,32)
  ripples.position.set(x,y+1.142,z)
  const pose=new T.Object3D()
  // Central plume visible above the lateral streams in the square photo.
  // Time of flight ends at basin height. Keep the particles on the GPU.
  const seeds=new Float32Array(1800*3)
  for(let i=0;i<seeds.length;i++)seeds[i]=(Math.sin(19.241*i)*4321.72)%1*.5+.5
  const drops=new T.BufferGeometry()
  drops.setAttribute('position',new T.BufferAttribute(seeds,3))
  drops.boundingSphere=new T.Sphere(new T.Vector3(0,3,0),4)
  const seconds={value:0}
  const spray=new T.Points(drops,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{seconds},
    vertexShader:`
      uniform float seconds;
      varying float mist;
      void main(){
        float speed=7.6+position.y*2.15;
        float age=fract(position.x+seconds*9.81/(speed+sqrt(speed*speed+12.)))*
          (speed+sqrt(speed*speed+12.))/9.81;
        float a=position.z*6.2831853;
        vec2 drift=vec2(cos(a),sin(a))*age*(.18+.65*(1.-position.y));
        drift.x+=.12*age*age*sin(seconds*1.8-age);
        vec4 p=modelViewMatrix*vec4(drift.x,.612+age*(speed-4.905*age),drift.y,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(47./max(.1,-p.z),1.,6.);
        mist=.42-.12*age;
      }`,
    fragmentShader:`
      uniform float seconds;
      varying float mist;
      void main(){
        gl_FragColor=vec4(.85,.96,1.,mist*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  spray.position.copy(jets.position)
  scene.add(jets,ripples,spray)
  fountain.add(scene,.74,.12)
  return {dispose:panels.dispose,update(time:number,px:number,pz:number,ultra:boolean){
    panels.show(ultra&&Math.hypot(px-433,pz-2729)<135)
    if(Math.abs(x-px)>180||Math.abs(z-pz)>180)return
    seconds.value=time
    jets.scale.y=1+.03*Math.sin(time*3.1)
    for(let i=0;i<32;i++){
      const angle=Math.floor(i/2)*Math.PI/8
      const phase=(time*.9+i%2*.5+Math.floor(i/2)*.173)%1
      pose.position.set(Math.cos(angle)*3.9,.005*(i%2),Math.sin(angle)*3.9)
      pose.scale.setScalar(.06+.55*phase)
      pose.updateMatrix()
      ripples.setMatrixAt(i,pose.matrix)
    }
    ripples.instanceMatrix.needsUpdate=true
  }}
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
    s.vertexShader='attribute vec3 regional;uniform sampler2D localColor;varying vec4 cover;varying vec3 imP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      imP=(modelMatrix*vec4(position,1.)).xyz;
      cover=texture2D(localColor,imP.xz/10752.+.5);
      if(dot(regional,vec3(1.))>.02)cover=vec4(regional,clamp(.5+regional.g-regional.r,0.,1.));`)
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
      observed.a*=1.-smoothstep(5080.,5376.,max(abs(p.x),abs(p.y)));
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
export function hinterland(scene:T.Scene,stoneMap:T.MeshStandardMaterial){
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
  // Coarse relief is a horizon proxy. It must not fill a tunnel bore
  // inside the fully streamed high-resolution neighbourhood.
  const horizon=(s:T.WebGLProgramParametersWithUniforms)=>{
    s.vertexShader='varying vec3 ridgePos;\n'+s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      ridgePos=(modelMatrix*vec4(position,1.)).xyz;`)
    s.fragmentShader='varying vec3 ridgePos;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(distance(ridgePos.xz,cameraPosition.xz)<300.)discard;`)
  }
  const ridges=new T.MeshStandardMaterial({vertexColors:true,map:repeatScan('hills')})
  ridges.onBeforeCompile=s=>{
    horizon(s)
    s.uniforms.landCover={value:survey.satellite}
    s.fragmentShader='uniform sampler2D landCover;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 sampleRGB=texture2D(landCover,vMapUv*162./10752.+.5).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,pow(sampleRGB,vec3(1.88)),.72);`)
  }
  scene.add(new T.Mesh(grid,ridges))
  // Split the peripheral relief into frustum-culled patches. Mask sea
  // vertices using the same shoreline as navigation.
  if(imperia.data.relief){
    const hills=new T.MeshStandardMaterial({map:repeatScan('hills'),color:0x9abb88})
    hills.onBeforeCompile=horizon
    for(let i=-9;i<=5;i++)for(let j=-6;j<=4;j++){
      if(Math.max(Math.abs(i+.5),Math.abs(j+.5))<2)continue
      const x=i*2688,z=j*2688
      const patch=new T.PlaneGeometry(2688,2688,42,42).rotateX(-Math.PI/2)
      const points=patch.attributes.position
      for(let k=0;k<points.count;k++){
        const a=x+1344+points.getX(k),b=z+1344+points.getZ(k)
        points.setY(k,inside(imperia.sea,a,b)?-20:imperia.height(a,b)-11)
        patch.attributes.uv.setXY(k,a/162,b/162)
      }
      patch.computeVertexNormals()
      const mesh=new T.Mesh(patch,hills)
      mesh.position.set(x+1344,0,z+1344)
      scene.add(mesh)
    }
  }
  const vertices:number[]=[],q=imperia.sea
  for(let i=2;i<q.length-8;i+=2){
    const x=q[i],z=q[i+1],u=q[i+2],v=q[i+3]
    const y=imperia.height(x,z),w=imperia.height(u,v)
    if(x===quayEdge.x&&u===quayEdge.u&&z===quayEdge.z&&v===quayEdge.v){
      // Use the surveyed edge itself, so the waterline never floats off the quay.
      const span=Math.hypot(u-x,v-z)
      const face=new T.PlaneGeometry(span,2.2)
      const uv=face.attributes.uv
      for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*span/2.5,uv.getY(j)*2.2/2.5)
      const masonry=new T.MeshStandardMaterial({map:stoneMap.map,normalMap:stoneMap.normalMap,roughness:.89})
      masonry.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float salt=texture2D(map,vMapUv*vec2(.55,.28)).g;
          float height=vMapUv.y*2.5-1.-.19*salt-.09*diffuseColor.g;
          float damp=1.-smoothstep(.06,.53,height);
          float algae=1.-smoothstep(.015,.22,height);
          diffuseColor.rgb*=mix(vec3(.81,.8,.76),vec3(.31,.36,.33),damp);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.75,.49),algae);
        `)
      }
      const wall=new T.Mesh(face,masonry)
      wall.position.set((x+u)/2,.1,(z+v)/2)
      wall.rotation.y=Math.atan2(z-v,u-x)
      wall.receiveShadow=true
      scene.add(wall)
      continue
    }
    vertices.push(x,-1,z,u,-1,v,u,w,v,x,-1,z,u,w,v,x,y,z)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.computeVertexNormals()
  scene.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:0x80796b,side:T.DoubleSide})))
}
