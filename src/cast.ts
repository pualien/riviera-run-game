import * as T from 'three'
import {batch} from './bikes'
import type {loadModels} from './models'
import {paint} from './surfaces'
import {helped} from './life'
import type {State} from './types'

// Recurring characters keep the same hair, features and clothes between
// their workplace, the street and the public picture house.
export const cast={
  Lina:{base:'vendor',coat:'#826492',jaw:.86},
  Teo:{base:'crew',coat:'#35627c',jaw:1.04},
  Emi:{base:'walker',coat:'#258876',jaw:.94},
  Nico:{base:'vendor',coat:'#a54a31',jaw:1.03}
} as const
export type Name=keyof typeof cast

const gold=0xe6b762
export function headwear(head:T.Object3D,name:Name){
  const b=batch()
  const band=(y:number,r:number,width:number,color:number,z=.014,pitch=0)=>{
    b.append(new T.TorusGeometry(r,width,6,24).rotateX(Math.PI/2)
      .scale(1,1,1.27).rotateX(pitch),color,0,y,z)
  }
  if(name==='Lina'){
    // Knotted printmaker's wrap, turned hem and brass spectacles.
    b.oval(0x9b3631,.116,.118,.15,0,.151,.037)
    band(.134,.099,.022,0xd5593d,.021,.22)
    band(.14,.12,.0035,0xffcb77,.021,.22)
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9
      b.oval(0xffcc88,.005,.005,.005,.119*Math.cos(a),.128-.033*Math.sin(a),.021+.147*Math.sin(a))
    }
    b.oval(0xc14b33,.042,.034,.033,0,.078,.176)
    for(const side of [-1,1]){
      b.append(new T.SphereGeometry(1,9,6).scale(.027,.067,.017).rotateZ(side*.36),0xc14b33,side*.024,.021,.178)
      b.append(new T.TorusGeometry(.026,.0026,6,16).scale(1,.9,1).rotateY(-side*.16),gold,side*.036,.08,-.102)
      b.rail(gold,.002,new T.Vector3(side*.061,.087,-.098),new T.Vector3(side*.085,.084,.013))
      b.oval(gold,.005,.007,.005,side*.092,.033,.004)
    }
    b.box(gold,.024,.004,.004,0,.084,-.106)
  }else if(name==='Teo'){
    // A cap with a cream crown and dark peak distinguishes the attendant
    // from the deckhands even when seen from behind.
    b.oval(0xece1c4,.141,.078,.171,0,.199,.007)
    b.append(new T.CylinderGeometry(.131,.12,.053,24).scale(1,1,1.19),0x1b2c3b,0,.138,.014)
    b.append(new T.SphereGeometry(1,18,6).scale(.12,.008,.102).rotateX(-.13),0x162634,0,.111,-.108)
    band(.152,.128,.004,gold)
    b.oval(gold,.016,.018,.006,0,.167,-.147)
    for(const side of [-1,1]){
      b.append(new T.SphereGeometry(1,12,6).scale(.025,.007,.006).rotateZ(-side*.18)
        .rotateY(-side*.22),0x594337,side*.02,.032,-.097)
    }
  }else if(name==='Emi'){
    // Gathered curls, silk tie and hoop earrings.
    b.oval(0x211c1c,.073,.069,.067,0,.204,.123)
    for(let i=0;i<13;i++){
      const a=i*Math.PI*2/13
      b.oval(i%3?0x2a1c17:0x493122,.028,.03,.046,.048*Math.cos(a),.205+.047*Math.sin(a),.133)
    }
    band(.152,.055,.011,0x33b6a2,.112,-.49)
    for(const side of [-1,1]){
      b.append(new T.TorusGeometry(.014,.0025,6,16).rotateY(side*.64),gold,side*.085,.017,.007)
    }
  }else{
    // Ribbed wool watch cap and a short tapered beard.
    b.oval(0x9a551a,.115,.159,.144,0,.123,.018)
    for(let i=0;i<32;i++){
      const a=Math.PI*i/16
      b.oval(0xb66a21,.006,.052,.006,.115*Math.cos(a),.124,.016+.142*Math.sin(a))
    }
    band(.118,.107,.021,0xd08835)
    band(.134,.114,.008,0xb46a1f)
    b.box(0xdac59a,.047,.034,.006,.031,.118,-.143,.002)
    for(let i=-12;i<=12;i++){
      const a=i*Math.PI/25
      b.oval(i%2?0x43332a:0x382820,.017,.027,.02,.071*Math.sin(a),-.015+.062*(1-Math.cos(a)),-.078*Math.cos(a))
    }
  }
  const hat=b.add(head,.76,.05)
  hat.name=name+' · profile'
}

export function screening(scene:T.Scene,models:Pick<Awaited<ReturnType<typeof loadModels>>,'person'>){
  const row=new T.Group()
  row.name='Cinema guests'
  scene.add(row)
  const guests=(['Lina','Teo','walker','vendor'] as const).map((identity,i)=>{
    const actor=models.person(identity)
    const {root}=actor
    const named=i<2
    const z=[23.9,27.9,21.9,29.9][i]
    root.position.set(named?-93.55:-97.55,.032,z)
    root.rotation.y=-Math.PI*.5
    row.add(root)
    const joint=(name:string)=>root.getObjectByName(name)!
    const head=joint('Head'),spine=joint('Spine')
    const arms=['L','R'].map(side=>({arm:joint('Arm'+side),elbow:joint('Forearm'+side)}))
    let card:T.Mesh|undefined
    if(named){
      const map=paint(320,128,c=>{
        c.fillStyle='#ffe2a4';c.fillRect(0,0,320,128)
        c.strokeStyle='#a44935';c.lineWidth=4;c.strokeRect(7,7,306,114)
        c.fillStyle='#842e22';c.textAlign='center';c.font='bold 25px Arial'
        c.fillText('R E S E R V E D',160,40)
        c.fillStyle='#193643';c.font='italic bold 68px Georgia';c.fillText(identity,160,103)
      })
      card=new T.Mesh(new T.PlaneGeometry(.76,.304),new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.39}))
      card.name=identity+' · reserved'
      card.position.set(-93.88,.775,z);card.rotation.y=-Math.PI/2
      row.add(card)
    }
    return (s:State,dt:number)=>{
      if(card)card.visible=s.life.invited
      root.visible=s.dusk&&(!named||s.life.invited)
      if(!root.visible)return
      actor.update(dt,0,'seated')
      const time=s.worldTick/60+i*1.35
      const nearby=1-T.MathUtils.smoothstep(Math.hypot(s.foot.x-root.position.x,s.foot.z-z),3,9)
      const nod=named?nearby*Math.pow(.5+.5*Math.cos(time*.91),4):0
      const side=i%2?-1:1
      spine.rotation.set(.053,side*nod*.35,0)
      head.rotation.set(.15-.24*nod,.08*Math.sin(time)+side*nod*.81,side*nod*.09)
      // Rest both hands on the lap. Lina acknowledges a returning courier.
      arms.forEach(({arm,elbow},index)=>{
        const wave=i===0&&index===1?nod:0
        arm.rotation.set(.043+.96*wave,0,(index?1:-1)*(.021+.57*wave))
        elbow.rotation.set(1.17+.28*wave,0,wave*.19*Math.cos(time*7))
      })
    }
  })
  const program=paint(384,192,c=>{
    c.fillStyle='#f9c87a';c.fillRect(0,0,384,192)
    c.fillStyle='#c5563a';c.fillRect(9,9,366,174)
    c.fillStyle='#ffdc8c';c.beginPath();c.arc(192,97,51,0,2*Math.PI);c.fill()
    c.fillStyle='#173e4b';c.fillRect(9,107,366,76)
    c.fillStyle='#fff0c8';c.font='italic bold 36px Georgia';c.textAlign='center'
    c.fillText('Programs by Lina',192,155,337)
  })
  const credit=new T.Mesh(new T.PlaneGeometry(1.76,.88),new T.MeshStandardMaterial({
    map:program,emissiveMap:program,emissive:0xffffff,emissiveIntensity:.41
  }))
  credit.name='Programs by Lina'
  const stand=batch()
  stand.box(0x41332d,1.82,.94,.04,0,0,-.024,.012)
  for(const x of [-.65,.65])stand.box(0x332f2c,.06,.34,.06,x,-.55,-.026)
  stand.add(credit,.76,.12)
  credit.position.set(-86.193,.72,26);credit.rotation.y=-Math.PI/2
  row.add(credit)
  return (s:State,show:boolean,dt:number)=>{
    row.visible=show&&s.foot.x< -48
    if(!row.visible)return
    credit.visible=!!helped(s.life)
    for(const guest of guests)guest(s,dt)
  }
}
