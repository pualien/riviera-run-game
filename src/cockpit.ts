import {drivetrain} from './drivetrain'
import * as T from 'three'
import {batch} from './bikes'
import {lampoWheel} from './lampo'

const rubber=0x171b1f, alloy=0xb3b4b1, charcoal=0x292a2b
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const angle=(fraction:number)=>Math.PI*(1.24-1.48*fraction)

// Print each scale once. Only the hands and steering hub move during a drive.
function dial(parent:T.Group,x:number,tach:boolean,tint:number){
  const center=new T.Group()
  center.position.set(x,.966,-.606)
  center.rotation.x=-.19
  parent.add(center)
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=512
    const ctx=canvas.getContext('2d')!
    ctx.translate(256,256)
    const gradient=ctx.createRadialGradient(0,-120,12,0,0,260)
    gradient.addColorStop(0,'#262a30');gradient.addColorStop(1,'#08090c')
    ctx.fillStyle=gradient;ctx.fillRect(-256,-256,512,512)
    ctx.textAlign='center';ctx.textBaseline='middle'
    const steps=tach?8:10
    for(let i=0;i<=steps*5;i++){
      const a=angle(i/(steps*5)),dx=Math.cos(a),dy=-Math.sin(a),major=i%5===0
      ctx.fillStyle=ctx.strokeStyle=tach&&i>32?'#ff542e':'#f9ebce'
      ctx.lineWidth=major?7:3
      ctx.beginPath();ctx.moveTo(dx*236,dy*236);ctx.lineTo(dx*(major?203:221),dy*(major?203:221));ctx.stroke()
      ctx.font='600 35px Arial'
      if(major)ctx.fillText(String(i/5*(tach?1:20)),dx*165,dy*165)
    }
    ctx.font='600 28px Arial';ctx.fillStyle='#efe5d6'
    ctx.fillText(tach?'×1000':'km/h',0,102)
    ctx.font='italic 22px Georgia';ctx.fillText('Riviera',0,-83)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const material=new T.MeshBasicMaterial({map,toneMapped:false})
    material.addEventListener('dispose',()=>map.dispose())
    center.add(new T.Mesh(new T.CircleGeometry(.069,48),material))
  }
  const pointer=batch()
  pointer.box(tint,.073,.0038,.003,.026,0,.002)
  pointer.rail(rubber,.009,v(0,0,.003),v(0,0,.009))
  const hand=pointer.add(center)
  hand.name=tach?'Tachometer':'Speedometer'
  hand.material.emissive.setHex(tint).multiplyScalar(.7)
  return hand
}

export function cockpit(body:T.Group,waist:number,model?:string){
  const interior=new T.Group(),p=batch()
  interior.name='Cockpit'
  interior.position.y=waist-.854
  body.add(interior)
  const leather=model==='rosso'?0x722422:model==='estate'?0x976543:model==='trail'?0x414844:model==='mini'?0x965837:0x673927
  const seam=model==='rosso'?0xe23a24:0xc2a079
  const accent=model==='estate'||model==='mini'?0x75452b:0x54565a
  // Instrument binnacle, padded brow and the seam along the passenger fascia.
  p.box(charcoal,1.58,.211,.36,0,.824,-.789,.066)
  p.box(rubber,1.58,.072,.361,0,.914,-.788,.031)
  p.box(leather,1.531,.139,.073,0,.822,-.595,.028)
  p.box(accent,1.5,.037,.019,0,.868,-.553,.009)
  p.box(alloy,1.5,.006,.014,0,.846,-.547)
  p.box(rubber,.434,.207,.19,-.386,.953,-.717,.058)
  p.box(charcoal,.431,.027,.175,-.386,1.046,-.699,.012)
  for(const x of [-.474,-.298]){
    p.append(new T.TorusGeometry(.071,.004,8,48).rotateX(-.19),alloy,x,.966,-.606)
    p.append(new T.CircleGeometry(.072,48).rotateX(-.19),rubber,x,.966,-.609)
  }
  for(const x of [-.694,-.069,.069,.694]){
    p.box(alloy,.126,.069,.019,x,.918,-.587,.009)
    p.box(rubber,.12,.064,.022,x,.918,-.582,.008)
    for(let i=-2;i<=2;i++)p.box(0x47494b,.111,.005,.012,x,.918+i*.011,-.57)
    p.box(alloy,.027,.008,.014,x,.918,-.564)
  }
  p.box(rubber,.271,.24,.14,0,.785,-.551,.026)
  p.box(0x112125,.179,.046,.017,0,.855,-.474,.008)
  for(let i=0;i<18;i++)p.box(i===11?0xe45125:0x93af92,.003,i%3?.009:.016,.003,(i-8.5)*.009,.855,-.464)
  for(const x of [-.084,0,.084]){
    p.rail(alloy,.033,v(x,.768,-.488),v(x,.768,-.475))
    p.rail(charcoal,.029,v(x,.768,-.475),v(x,.768,-.452))
    p.box(seam,.004,.014,.005,x,.784,-.451)
  }
  p.box(rubber,.156,.019,.018,.39,.803,-.552,.007)
  for(let j=0;j<57;j++)p.box(seam,.006,.0017,.002,.167+j*.0086,.887,-.561)
  for(const side of [-1,1]){
    const x=side*.395
    p.box(leather,.48,.12,.505,x,.651,-.072,.053)
    p.box(leather,.47,.424,.129,x,.889,.184,.058,.15)
    for(const s of [-1,1]){
      p.box(charcoal,.102,.397,.183,x+s*.204,.881,.123,.048,.15)
      p.box(seam,.004,.364,.004,x+s*.148,.886,.249,0,.15)
      p.rail(alloy,.009,v(x+s*.078,1.05,.214),v(x+s*.078,1.154,.214))
    }
    for(let j=0;j<7;j++)p.box(0x30221c,.275,.006,.146,x,.748+j*.047,.166+j*.007,0,.15)
    p.box(leather,.273,.139,.133,x,1.163,.226,.06)
    p.rail(rubber,.019,v(side*.69,1.19,.51),v(side*.73,.766,.24))
    p.box(charcoal,.082,.39,1.39,side*.8,.663,-.077,.036)
    p.box(leather,.074,.134,1.154,side*.778,.738,-.061,.035)
    p.box(alloy,.05,.024,.185,side*.733,.775,-.28,.01)
    p.box(rubber,.112,.054,.49,side*.742,.687,-.061,.026)
    p.box(rubber,.55,.128,.39,x,.776,.754,.049)
    p.box(leather,.55,.232,.144,x,.917,.955,.047,.18)
    p.append(new T.CylinderGeometry(.118,.116,.018,32),rubber,x,.882,1.29)
    for(let i=-4;i<=4;i++)p.box(0x494647,.011,.006,.19-i*i*.005,x+i*.021,.892,1.29)
  }
  p.box(rubber,.212,.193,.774,0,.656,-.231,.036)
  p.box(alloy,.164,.014,.182,0,.756,-.277,.005)
  p.append(new T.CylinderGeometry(.018,.075,.08,16),charcoal,0,.8,-.275)
  p.rail(alloy,.014,v(0,.808,-.275),v(0,.883,-.253))
  p.oval(leather,.035,.038,.035,0,.894,-.253)
  const {x,y,z,radius}=lampoWheel
  p.rail(rubber,.041,v(x,y,z),v(x,.867,-.74))
  for(const s of [-1,1])p.rail(rubber,.009,v(x,y,-.485),v(x+s*.191,.992,-.47))
  const trim=p.add(interior,.67,.06)
  trim.name='Upholstery'
  trim.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 seatPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      seatPos=position;`)
    shader.fragmentShader='varying vec3 seatPos;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float bright=smoothstep(.15,.36,vColor.r);
      vec3 cell=floor(seatPos*620.);
      float pores=fract(sin(dot(cell,vec3(3.1,41.7,8.4)))*3745.);
      float nearGrain=1.-smoothstep(.001,.006,length(fwidth(seatPos)));
      diffuseColor.rgb*=1.+(pores-.5)*nearGrain*.32*(1.-bright);
      roughnessFactor=mix(.63,.24,bright);`).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=mix(.025,.73,bright);`)
  }
  // Rubber grips and raised index marks on the indicator and wiper stalks.
  const stalks=batch()
  for(const side of [-1,1]){
    stalks.rail(charcoal,.009,v(x,y,z-.084),v(x+side*.213,y+.035,z-.063))
    for(let k=0;k<8;k++){
      const a=x+side*(.167+k*.007)
      stalks.rail(k===3?alloy:rubber,k%2?.014:.016,v(a,y+.035,z-.063),v(a+side*.007,y+.035,z-.063))
    }
  }
  stalks.add(interior,.54,.11)
  const wheel=batch(),axis=new T.Group()
  axis.position.set(x,y,z);axis.rotation.x=-.24
  interior.add(axis)
  wheel.append(new T.TorusGeometry(radius,.016,12,64),rubber)
  for(let i=0;i<64;i++){
    const a=2*Math.PI*i/64
    wheel.rail(seam,.0009,v(.153*Math.cos(a),.153*Math.sin(a),.012),v(.153*Math.cos(a+.056),.153*Math.sin(a+.056),.012))
  }
  for(const a of [.08,Math.PI-.08,-Math.PI/2]){
    wheel.append(new T.BoxGeometry(.145,.034,.017).rotateZ(a),accent,.089*Math.cos(a),.089*Math.sin(a),-.004)
    wheel.append(new T.BoxGeometry(.123,.005,.019).rotateZ(a),alloy,.084*Math.cos(a),.084*Math.sin(a),-.002)
  }
  wheel.box(charcoal,.137,.099,.063,0,0,.008,.031)
  wheel.append(new T.TorusGeometry(.021,.002,6,24),alloy,0,0,.04)
  wheel.box(leather,.024,.018,.003,0,0,.041)
  const rim=wheel.add(axis,.46,.12)
  rim.name='Steering wheel'
  const speed=dial(interior,-.474,false,0xff461d),rev=dial(interior,-.298,true,0xff461d)
  return (steer:number,velocity:number)=>{
    rim.rotation.z=-steer*3.1
    const kmh=Math.abs(velocity)*3.6
    speed.rotation.z=angle(Math.min(1,kmh/200))
    rev.rotation.z=angle(drivetrain(velocity).rpm/8000)
  }
}
