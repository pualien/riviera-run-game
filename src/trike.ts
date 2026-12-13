import * as T from 'three'
import {batch,wheel} from './bikes'
import {trikeSpec} from './incidents'

const rubber=0x232527, alloy=0xb3ada1, cream=0xf0dfbb, paintBase=0xc4822d
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const sides=[-1,1]

/** A single-seat three-wheeler. Its cargo floor, roll centre, steering pivot
 * and contact patches are in the same local metres as the simulation. */
export function cargoTrike(){
  const root=new T.Group(),body=new T.Group()
  root.name='Cargo trike'
  root.add(body)
  const socket=(name:string,x:number,y:number,z:number)=>{
    const node=new T.Group()
    node.name=name;node.position.set(x,y,z);body.add(node)
    return node
  }
  const seat=socket('Seat',0,.418,-.624)
  const shelf=socket('Shelf',.44,1.176,.58)
  const hard=batch(),shell=batch(),lamps=batch(),brake=batch()
  const paintParts:T.MeshStandardMaterial[]=[]
  const windowMat=new T.MeshStandardMaterial({
    color:0x68858b,transparent:true,opacity:.38,depthWrite:false,roughness:.088,metalness:.4,side:T.DoubleSide
  })
  // Front screen and rubber channels follow the taper toward the rain gutter.
  const windshield=new T.Mesh(new T.PlaneGeometry(1.134,.751),windowMat)
  windshield.position.set(0,1.316,-1.218)
  windshield.rotation.set(-.42,Math.PI,0,'YXZ')
  body.add(windshield)
  const doors:T.Group[]=[]
  hard.box(rubber,1.281,.112,2.966,0,.411,.043,.039)
  hard.box(rubber,1.208,.062,1.15,0,.471,-.686,.022)
  hard.box(0x5c4d40,.576,.156,.512,0,.748,-.598,.068)
  hard.box(rubber,.541,.694,.119,0,.99,-.311,.056,.117)
  hard.box(rubber,.317,.154,.105,0,1.411,-.246,.039)
  hard.box(0x31332e,1.115,.121,.257,0,.934,-1.161,.04)
  hard.rail(rubber,.03,vec(-.31,1.054,-1.096),vec(.31,1.054,-1.096))
  hard.rail(alloy,.039,vec(0,.78,-1.163),vec(0,1.065,-1.095))
  shell.box(0xe4ded1,1.264,.556,.183,0,.746,-1.337,.077)
  shell.box(0xffffff,1.258,.125,.994,0,1.76,-.631,.058)
  shell.box(0xc3bdb3,1.206,1.296,.092,0,1.092,-.163,.044)
  hard.box(0x283941,.93,.35,.021,0,1.438,-.112,.01)
  hard.box(0x596c73,.874,.296,.019,0,1.438,-.099,.009)
  hard.box(rubber,1.326,.115,.163,0,.508,-1.431,.048)
  hard.box(rubber,.548,.193,.038,0,.766,-1.425,.017)
  for(let i=0;i<5;i++)hard.box(alloy,.512,.008,.021,0,.698+i*.033,-1.448)
  hard.rail(rubber,.009,vec(-.423,1.023,-1.372),vec(.11,1.218,-1.273))
  hard.rail(rubber,.012,vec(-.129,1.203,-1.296),vec(.335,1.241,-1.277))
  // Lowered bed with fluted painted steel dropsides, polished catches and a
  // rubbing strip. Leave the centre empty for the job payload.
  hard.box(0x37302a,1.503,.139,1.617,0,.654,.725,.029)
  for(let i=-4;i<=4;i++){
    hard.box(i%2?0x87664a:0x76604d,.16,.031,1.555,i*.16,.733,.72)
    hard.box(alloy,.125,.01,.02,i*.16,.751,1.442)
  }
  for(const s of sides){
    shell.rail(0xfaf8f5,.05,vec(s*.574,.968,-1.357),vec(s*.56,1.717,-1.045))
    shell.rail(0xd0cdc9,.054,vec(s*.6,.515,-.21),vec(s*.57,1.729,-.21))
    hard.rail(rubber,.016,vec(s*.541,.987,-1.375),vec(s*.54,1.699,-1.057))
    hard.box(rubber,.106,.066,1.076,s*.62,.449,-.711,.023)
    hard.box(rubber,.253,.225,.096,s*.394,.788,-1.413,.046)
    lamps.oval(0xfde5b7,.105,.093,.052,s*.394,.79,-1.455)
    hard.box(0xe68c38,.078,.121,.04,s*.569,.796,-1.415,.017)
    const door=socket(s===1?'RightDoor':'LeftDoor',s*.63,0,-1.25)
    doors.push(door)
    const skin=batch(),trim=batch()
    skin.box(0xf1edeb,.056,.53,1.039,0,.756,.517,.026)
    skin.box(0xe6e1d8,.041,.684,.068,0,1.345,.995,.018)
    skin.rail(0xffffff,.029,vec(0,1.009,.013),vec(0,1.697,.261))
    skin.rail(0xffffff,.029,vec(0,1.697,.261),vec(0,1.697,1))
    trim.box(rubber,.077,.032,.984,0,1.029,.5,.015)
    trim.box(rubber,.052,.054,.167,s*.034,.931,.842,.016)
    trim.box(alloy,.021,.022,.128,s*.058,.943,.842,.01)
    trim.rail(rubber,.017,vec(s*.015,1.05,.139),vec(s*.112,1.156,.136))
    trim.box(rubber,.114,.184,.078,s*.118,1.201,.134,.033)
    trim.box(0x90a6a6,.093,.157,.02,s*.118,1.201,.174,.009)
    const profile=new T.Shape()
    profile.moveTo(-.03,1.044);profile.lineTo(-.265,1.677)
    profile.lineTo(-.97,1.677);profile.lineTo(-.97,1.044)
    const pane=new T.Mesh(new T.ShapeGeometry(profile).rotateY(Math.PI/2),windowMat)
    door.add(pane)
    trim.add(door,.43)
    paintParts.push(skin.add(door,.32).material)
    shell.box(0xe0dcd2,.058,.489,1.596,s*.723,.955,.712,.024)
    hard.box(alloy,.075,.033,1.652,s*.726,1.207,.712,.014)
    for(let i=0;i<3;i++)shell.box(0xf8f4eb,.031,.034,1.378,s*.758,.79+.151*i,.725,.012)
    for(const z of [-.045,.688,1.457]){
      hard.box(0x807c70,.026,.478,.049,s*.762,.952,z,.011)
      for(const y of [.769,1.147])hard.oval(alloy,.01,.011,.011,s*.777,y,z)
    }
    hard.box(rubber,.232,.228,.039,s*.653,.206,1.296,.012,-.122)
    hard.box(rubber,.254,.161,.094,s*.552,.574,1.517,.029)
    brake.box(0x98170f,.139,.118,.053,s*.515,.576,1.558,.024)
    hard.box(0xee982c,.062,.105,.046,s*.624,.576,1.551,.017)
    hard.box(cream,.241,.046,.023,s*.515,.832,1.552,.01)
    hard.box(0x3e4140,.092,.191,.051,s*.642,1.075,1.552,.014)
    hard.box(alloy,.066,.123,.032,s*.642,1.078,1.577,.01)
    hard.box(rubber,.023,.084,.013,s*.642,1.078,1.589)
  }
  shell.box(0xebebe0,1.442,.479,.062,0,.955,1.497,.024)
  for(let i=0;i<3;i++)shell.box(0xf7f4ec,1.12,.032,.029,0,.788+.151*i,1.531,.013)
  hard.box(alloy,1.49,.033,.06,0,1.207,1.503,.015)
  hard.box(rubber,1.481,.078,.112,0,.444,1.532,.035)
  hard.box(cream,.417,.108,.029,0,.569,1.559,.012)
  for(let i=-3;i<=3;i++)hard.box(rubber,.023,.056,.011,i*.045,.57,1.574)
  const chassis=hard.add(body,.51)
  chassis.name='Trim'
  paintParts.push(shell.add(body,.328).material)
  const tail=brake.add(body,.16).material,front=lamps.add(body,.138).material
  tail.emissive.set(0xff2111);front.emissive.set(0xffebce)
  const frontWheel=wheel(false)
  const wheels=[frontWheel,frontWheel.clone(),frontWheel.clone()]
  for(const [i,tire] of wheels.entries()){
    tire.position.set(i?(i===1?-1:1)*trikeSpec.track:0,.315,i?trikeSpec.axle:-trikeSpec.axle)
    tire.name='Wheel'+i;root.add(tire)
  }
  let color=''
  function paint(hex:string){
    if(hex===color)return
    color=hex
    for(const p of paintParts)p.color.set(hex||paintBase)
  }
  paint('#c4822d')
  const pos=new T.Vector3()
  function update(travel:number,steer:number,braking:boolean,roll=0,pitch=0,heave=0,left=0,right=0,
                  ground?:(x:number,z:number)=>number,lights=false){
    body.rotation.set(pitch,0,roll);body.position.y=heave
    doors[0].rotation.y=-1.145*left
    doors[1].rotation.y=1.145*right
    tail.emissiveIntensity=braking?3.5:lights?.39:.027
    front.emissiveIntensity=lights?3.7:0
    for(const w of wheels){
      w.rotation.set(-travel/.315,w===frontWheel?-steer:0,0,'YXZ')
      if(ground){
        pos.set(w.position.x,0,w.position.z).applyQuaternion(root.quaternion).add(root.position)
        w.position.y=.315+ground(pos.x,pos.z)-root.position.y
      }
    }
  }
  return {root,seat,shelf,update,paint}
}
