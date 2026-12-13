import * as T from 'three'
import {roads,side,halfWidth,ground,nearest,type RoadName} from './roads'
import {paint} from './surfaces'
import {fittings,shopEnamel} from './street-materials'
import type {Obstacle} from './types'

const iron=0x28413b,ash=0x514138,bone=0xf6e1bb,trim=0xc9ae88
const range=(n:number)=>Array.from({length:n},(_,i)=>i)
const pi=Math.PI
const colors=[0xffe6c6,0xe89776,0xdcad74,0xffefd2,0xe4ddca,0xf2ab61,0xe9afa4,0xbcc9bc]
const shutters=[0x285944,0x3e5b4e,0x426966,0x4c625e,0x315066,0x7d432f]
const shops=[
  ['Forno','PANE   ·   FOCACCIA'],['MERCATO','ALIMENTARI'],['Il Molo','RISTORANTE'],
  ['Osteria','PESCE   ·   VINO'],['AGRUMI','DI STAGIONE'],['La Perla','GELATERIA'],
  ['Enoteca','VINI LOCALI'],['MARINA','FRUTTA   ·   VERDURA'],
  ['Vela Blu','TAPPEZZERIA NAUTICA'],['REGATA','VELERIA'],['Bagni Alba','DAL 1938'],
  ['RIVA','PESCHERIA'],['Nettuno','CIRCOLO NAUTICO'],['La Tolda','SPAGHETTERIA']
]
type Kind='box'|'wall'|'stone'|'glass'|'round'|'ball'|'glow'|'leaf'|'rim'|keyof ReturnType<typeof fittings>['mats']
type Bucket={kind:Kind,transforms:T.Matrix4[],colors:T.Color[],close:boolean}
type Front='plain'|'terrace'|'pediment'|'blinds'
export function town(scene:T.Scene,wall:T.Material,stone:T.Material=wall){
  let seed=5476
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=<U>(items:U[])=>items[Math.floor(rand()*items.length)]
  const obstacles:Obstacle[]=[]
  const buckets=new Map<string,Bucket>()
  const glow=new T.MeshStandardMaterial({emissive:0xff9a34,emissiveIntensity:1.55})
  const normal=new T.MeshStandardMaterial({roughness:.85})
  const glass=new T.MeshStandardMaterial({metalness:.44,roughness:.22})
  const cube=new T.BoxGeometry()
  const fixtures=fittings()
  const geo={...fixtures.geo,pane:cube,distant:cube,box:cube,wall:cube,stone:cube,glass:cube,glow:cube,round:new T.CylinderGeometry(.5,.53,1,10),
    ball:new T.SphereGeometry(.5,9,7),leaf:new T.IcosahedronGeometry(.5),rim:new T.TorusGeometry(.45,.05,6,24)}
  // Smooth the tiny produce and flower heads without increasing their triangle count.
  const petal=geo.leaf.attributes.position
  for(let i=0;i<petal.count;i++)geo.leaf.attributes.normal.setXYZ(i,petal.getX(i)*2,petal.getY(i)*2,petal.getZ(i)*2)
  const materials={...fixtures.mats,box:normal,round:normal,ball:normal,rim:normal,leaf:normal,glass,glow,wall,stone}
  const matrix=new T.Matrix4(),local=new T.Object3D()
  let close=false
  function pivot(x=0,y=0,z=0,yaw=0){
    matrix.makeRotationY(yaw).setPosition(x,y,z)
  }
  function obj(x:number,y:number,z:number,w:number,h:number,d:number,color:number,kind:Kind='box',rx=0,ry=0,rz=0){
    local.position.set(x,y,z)
    local.scale.set(w,h,d)
    local.rotation.set(rx,ry,rz,'YXZ')
    local.updateMatrix()
    const m=local.matrix.clone().premultiply(matrix)
    const key=[kind,Math.floor(m.elements[12]/58),Math.floor(m.elements[14]/58),close].join('/')
    let batch=buckets.get(key)
    if(!batch){batch={kind,transforms:[],colors:[],close};buckets.set(key,batch)}
    batch.transforms.push(m)
    batch.colors.push(new T.Color(color).multiplyScalar(.92+rand()*.16))
  }
  function collider(x:number,y:number,z:number,w:number,h:number,d:number){
    const p=new T.Vector3(x,y,z).applyMatrix4(matrix)
    obstacles.push({x:p.x,y:p.y,z:p.z,w,h,d,heading:Math.atan2(matrix.elements[2],matrix.elements[0])})
  }
  // Keep the town's seeded layout independent of the detail in one block.
  function detail(build:()=>void){
    const saved=seed
    build()
    seed=saved
  }
  const texts=new Map<string,T.MeshStandardMaterial>()
  function sign(x:number,y:number,z:number,w:number,h:number,text:string,bg='#154344',fg='#fff0c2',yaw=0,shop=-1){
    const id=text+bg+fg
    if(!texts.has(id)){
      const map=shop>=0?shopEnamel(text,shops[shop][1],shop):paint(512,128,c=>{
        c.fillStyle=bg;c.fillRect(0,0,512,128)
        c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(7,7,498,114)
        c.fillStyle=fg;c.font='bold 73px Arial';c.textAlign='center';c.textBaseline='middle'
        c.fillText(text,256,69,466)
      })
      texts.set(id,new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:shop>=0?.12:.3}))
    }
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),texts.get(id))
    mesh.rotation.y=yaw;mesh.position.set(x,y,z);mesh.applyMatrix4(matrix)
    scene.add(mesh)
    return mesh
  }
  function plant(x:number,y:number,z:number,size:number,flowers=false){
    obj(x,y+.21*size,z,.52*size,.44*size,.52*size,0x995031,'round')
    obj(x,y+.4*size,z,.58*size,.08*size,.58*size,0xb8653f,'round')
    obj(x,y+.44*size,z,.49*size,.011*size,.49*size,0x3e3022,'round')
    obj(x,y+.069*size,z,.536*size,.025*size,.53*size,0x783c28,'round')
    for(let i=0;i<42;i++){
      const a=i*2.39,r=rand()*.32, h=.35+rand()*.44
      const u=x+r*Math.sin(a)*size,v=z+r*Math.cos(a)*size
      obj(u,y+(.42+h*.44)*size,v,(.085+rand()*.115)*size,h*size,.42*size,
        pick([0x4c652e,0x294622,0x799147,0x475825,0x47612a]),'blade',r*3.1,a,rand()*.35)
      if(flowers&&i%3===0)obj(u,y+(.44+h*.94)*size,v,.095*size,.08*size,.104*size,pick([0xc52c46,0xff7662,0xcb3b53]),'leaf')
    }
  }
  function vine(x:number,y:number,z:number,height:number){
    for(let n=0;n<6;n++){
      const lead=rand()-.5
      for(let j=0;j<20;j++){
        const f=j/20,ang=lead*f*.92,px=x+lead*f*f*3+.07*Math.sin(f*9+n),py=y+f*height
        obj(px,py,z,.037,height*.065,.04,0x574124,'box',0,0,-ang)
        for(let l=0;l<4;l++){
          const side=l%2?1:-1,u=px+side*rand()*(.09+.19*f),v=py+rand()*.27
          obj(u,v,z+rand()*.17,.14,.205,.17,pick([0x344c29,0x496726,0x455524,0x708343]),'blade',rand()*2,l,.55*side)
          if(f>.45&&rand()>.46)obj(u,v,z+.16+rand()*.09,.093,.092,.1,pick([0xaa194a,0xe54465,0xee6a64,0x871c44]),'leaf')
        }
      }
    }
  }
  function line(a:number[],b:number[],thick:number,color:number){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    obj(a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,thick,thick,Math.hypot(dx,dy,dz)+thick*.3,color,'box',
      -Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz))
  }
  function wire(a:number[],b:number[],drop:number,thick=.024){
    let prev=a
    for(let i=1;i<=12;i++){
      const f=i/12
      const p=a.map((t,j)=>t+(b[j]-t)*f-(j===1?4*f*(1-f)*drop:0))
      line(prev,p,thick,0x302d28)
      prev=p
    }
  }
  function railing(x:number,y:number,z:number,w:number){
    for(const dy of [.14,.89])obj(x,y+dy,z,w,.049,.048,iron)
    for(let i=-w/2;i<w/2+.03;i+=.145)obj(x+i,y+.5,z,.026,.81,.026,iron)
  }
  function planter(x:number,y:number,z:number){
    obj(x,y,z,.921,.203,.278,0x964e32)
    obj(x,y+.087,z,.957,.054,.299,0xbf7551)
    for(const d of [-1,1]){
      obj(x+d*.302,y,z,.039,.249,.333,iron)
      obj(x+d*.302,y-.115,z-.079,.039,.05,.511,iron)
    }
    for(let i=0;i<38;i++){
      const u=x+rand()-.5,v=y+.113+rand()*.194
      obj(u,v,z+rand()*.09,.109,.212,.132,pick([0x496532,0x2a4928,0x7d8c46]),'blade',i*.66,i,rand()-.5)
      if(i%2)obj(u,v+.057,z+.122,.102,.094,.087,pick([0xa21c37,0xf2595d,0xcd2c39]),'leaf')
    }
    for(let i=0;i<3;i++){
      const u=x+rand()*.78-.39
      for(let j=0;j<7+i*2;j++){
        obj(u+Math.sin(j)*.052,y+.136-j*.035,z+.187,.091,.103,.08,
          pick([0x415b28,0x5c773b,0x354529]),'blade',-.48,0,Math.sin(j)*.77)
      }
    }
  }
  function display(cx:number,bay:number,venue:number){
    const wine=venue===6||venue===3||venue===2
    // Product silhouettes sit between the back of the shop and the glass.
    for(let shelf=0;shelf<2;shelf++){
      const y=.58+shelf*.488
      obj(cx,y,-.294,bay-.11,.048,.604,0x76513a)
      obj(cx,y-.012,.017,bay-.095,.047,.046,trim)
      const count=wine?9:6
      for(let j=0;j<count;j++){
        const u=cx+(j-(count-1)*.5)*(bay-.23)/count,z=-.19-rand()*.13
        if(wine){
          const bottle=pick([0x4a512c,0x596335,0x732f24])
          obj(u,y+.146,z,.105,.25,.108,bottle,'round')
          obj(u,y+.315,z,.042,.101,.042,bottle,'round')
          obj(u,y+.144,z,.11,.08,.113,trim,'round')
        }else if(!venue){
          obj(u,y+.096,z,.141,.129,.406,0xe9a957,'ball',0,rand()*.28)
        }else{
          const h=.14+rand()*.23
          obj(u,y+.021+h*.5,z,.14,h,.15,pick([0x923b23,0xa86629,0x65713e,0xc39965]))
          obj(u,y+.104,z+.078,.117,.063,.01,bone)
        }
      }
    }
    for(const d of [-1,1]){
      obj(cx+d*.49,2.411,-.35,.019,.57,.019,iron)
      obj(cx+d*.49,2.122,-.35,.243,.124,.234,0x89683f,'round')
      obj(cx+d*.49,2.049,-.35,.164,.035,.166,0xffdb94,'glow')
    }
    obj(cx+.54,1.235,-.075,.318,.305,.034,0xeed4a1,'box',-.025,0,-.077)
    for(let j=0;j<4;j++)obj(cx+.54,1.319-j*.046,-.053,.188,.014,.009,ash,'box',0,0,-.077)
  }
  function storefront(w:number,cols:number,venue:number,paintColor:number,green:number,arched:boolean,quay:boolean){
    const span=w/cols
    const casing=quay?'stone':'box'
    for(let i=0;i<cols;i++){
      const cx=span*(i+.5)-w*.5
      const bay=i===0?1.49:Math.min(2.59,span*(venue%3===0?.78:.67)),edge=(span-bay)/2
      for(const d of [-1,1]){
        const u=cx+d*(bay+edge)*.5
        obj(u,.49,-.331,edge,5.02,.661,paintColor,'wall')
        obj(u,.028,-.278,edge,1.02,.68,trim,quay?'stone':'wall')
        obj(cx+d*(bay*.5+.091),1.39,.05,.18,2.82,.19,bone,casing)
        obj(cx+d*(bay*.5-.037),1.39,.019,.075,2.82,.147,green)
      }
      obj(cx,2.882,-.333,bay,.24,.673,paintColor,'wall')
      obj(cx,2.833,.029,bay+.37,.159,.29,bone,casing)
      obj(cx,-.418,-.187,bay+.06,1.06,1.016,trim,quay?'stone':'wall')
      if(i===0){
        obj(cx,1.33,-.176,bay,2.86,.107,green)
        for(const d of [-1,1]){
          obj(cx+d*.36,.49,-.112,.557,.621,.038,iron)
          obj(cx+d*.36,.49,-.09,.504,.558,.033,green)
          obj(cx+d*.36,1.52,-.122,.561,1.18,.042,quay?0x233434:0x908476,quay?'glass':'pane')
          obj(cx+d*.36,1.52,-.089,.046,1.18,.034,green)
          obj(cx+d*.36,1.53,-.089,.556,.046,.039,green)
          obj(cx+d*.103,1.094,-.047,.042,.397,.036,0xc8a069)
        }
        obj(cx,1.23,-.098,.023,2.31,.044,iron)
        obj(cx,2.462,-.119,1.32,.414,.034,quay?0x2d4042:0xdedbc8,quay?'glass':'pane')
        if(quay)detail(()=>{
          for(let k=-1;k<=1;k++)obj(cx+k*.33,2.462,-.081,.04,.418,.061,green)
          for(const d of [-1,1]){
            obj(cx+d*.36,.49,-.072,.426,.475,.034,green)
            for(const h of [.91,1.27])obj(cx+d*.103,h,-.073,.065,.045,.086,0x967243)
          }
          obj(cx,2.214,-.068,1.43,.063,.078,green)
          obj(cx,.122,.069,bay+.12,.057,.558,bone,'stone')
        })
      }else{
        // The near bays use actual shelves, rear walls and merchandise.
        obj(cx,1.54,-.593,bay,2.419,.066,quay?0x47372c:0xffebcc,quay?'box':'pane')
        if(quay)detail(()=>{
          obj(cx,2.651,-.313,bay,.056,.597,0x6a4830)
          obj(cx,1.628,-.427,bay,.051,.244,0x8c6742)
          for(let k=-4;k<=4;k++){
            const u=cx+k*(bay-.33)/9,h=.183+.05*Math.sin(k*14+venue)
            const color=[0x894627,0xc49953,0x4b5634][(k+4+venue)%3]
            obj(u,1.657+h*.5,-.418,.116,h,.119,color,'round')
            obj(u,1.678+h,-.418,.063,.092,.063,color,'round')
            obj(u,1.744,-.418,.119,.052,.121,0xd6c092,'round')
          }
        })
        obj(cx,.274,-.258,bay,.52,.692,green)
        obj(cx,.521,.07,bay+.06,.071,.224,0x7c5c37)
        obj(cx,2.182,.016,bay,.082,.14,green)
        obj(cx,1.58,.028,.052,2.335,.081,green)
        if(arched){
          obj(cx,2.46,-.211,bay,.606,.68,bone,'arch')
          obj(cx,2.739,.151,.22,.266,.118,trim)
          for(const d of [-1,1]){
            obj(cx+d*(bay*.5+.086),2.146,.074,.273,.128,.296,trim)
            line([cx,2.192,.048],[cx+d*bay*.334,2.644,.048],.034,green)
          }
        }
        close=true
        display(cx,bay,venue)
        obj(cx,1.628,-.01,bay-.108,2.186,1,0x9ca9a8,'glazing')
        close=false
      }
    }
  }
  function breadRack(i:number){
    // Two slatted tiers. The back row holds upright baguettes in wicker
    // baskets, the low shelf holds scored loaves and trays of focaccia.
    for(const d of [-1,1]){
      obj(.488*d,.312,-.32,.047,.671,.047,ash)
      line([.488*d,.562,-.29],[.488*d,.09,.133],.028,iron)
    }
    obj(0,.439,-.24,1.01,.058,.318,0xad6d40)
    obj(0,.51,-.096,1.01,.11,.027,0x825131)
    for(let k=-3;k<=3;k++){
      const x=k*.129
      obj(x,.682,-.23,.117,.661,.121,k%2?0xd4924b:0xc48341,'ball',-.19,0,-.035*k)
      for(let j=0;j<3;j++)obj(x+.004*j*k,.74+j*.072,-.182-j*.015,.083,.013,.022,0xf6c776,'ball',0,0,.39)
    }
    obj(0,.102,.127,.953,.035,.466,bone)
    for(let k=-1;k<=1;k++){
      const x=k*.303
      if(i%2){
        obj(x,.197,.114,.286,.149,.436,0xc88937,'ball')
        for(let j=-1;j<=1;j++)obj(x,.267,.11+j*.082,.182,.016,.029,0xf6ca85,'ball',0,.28)
      }else{
        obj(x,.163,.117,.281,.087,.401,0xe6a848)
        for(let j=0;j<11;j++)obj(x+.102*Math.cos(j*2.39),.21,.117+.157*Math.sin(j*1.41),.035,.013,.05,j%3?0xae6427:0x626034,'leaf')
      }
    }
  }
  function produce(bakery:boolean){
    const root=matrix.clone()
    // Let each trestle follow the grade. Crates tilt toward the customer.
    for(let i=0;i<4;i++){
      const x=(i-1.5)*1.138,z=1.145+rand()*.16
      const p=new T.Vector3(x,0,z).applyMatrix4(root)
      const height=.672+rand()*.187
      matrix.copy(root).multiply(new T.Matrix4().makeRotationY((rand()-.5)*.084)
        .setPosition(x,ground(p.x,p.z)-root.elements[13]+.065,z))
      for(const d of [-1,1]){
        for(const e of [-1,1])obj(.439*d,height*.5,e*.279,.076,height,.075,0x765034)
        obj(d*.446,.213,0,.068,.084,.631,0x9b6f48)
        obj(0,height*.719,.297*d,1.016,.138,.047,0x8e613b)
      }
      obj(0,.162,0,.907,.224,.587,0x523b2b)
      for(let k=0;k<3;k++)obj(0,.121+k*.095,.311,.929,.067,.042,0xab7246)
      obj(0,height-.103,0,1.06,.105,.747,0x664322)
      matrix.multiply(new T.Matrix4().makeRotationX(.265).setPosition(0,height,0))
      obj(0,.014,0,1.04,.101,.81,0x6a4628)
      for(const d of [-1,1]){
        obj(0,.088,d*.403,1.078,.151,.032,0xbc8b5a)
        obj(d*.519,.11,0,.039,.191,.818,0xb98551)
        obj(d*.426,.091,.431,.057,.151,.017,0x8d6741)
      }
      const fruit=[0xeeb224,0xd95122,0x95ac42,0xc43212][i]
      if(bakery){
        detail(()=>breadRack(i))
        // Preserve the following block's seeded colours and fittings.
        for(let j=0;j<39*7+8;j++)rand()
      }else for(let j=0;j<39;j++){
        const pile=j>=30
        const u=(pile?j%3-1:j%6-2.5)*.151+rand()*.034
        const v=(pile?Math.floor((j-30)/3)-1:Math.floor(j/6)-2)*.14+rand()*.021
        const y=(pile?.245:.12)+rand()*.025,size=.128+rand()*.034
        obj(u,y,v,size,size*.94,size,fruit,'leaf',rand(),rand())
        if(j%5===1)obj(u+.016,y+.07,v,.045,.089,.073,0x536e31,'blade',1.25,j,.53)
      }
      obj(.283,.296,.363,.016,.362,.024,ash)
      obj(.283,.462,.38,.263,.14,.018,ash,'box',-.38,0,.09)
      obj(.283,.468,.395,.273,.142,1,0xffffff,'ticket',-.38,0,.09)
    }
    matrix.copy(root)
  }
  function seafront(w:number,h:number,index:number){
    // Narrow sun decks and white curved bays, facing out to the water.
    const accent=index%2?0x28616a:0xa54830
    const length=w*.69
    obj(0,h+.283,-.072,w+.17,.481,.328,bone)
    for(let i=0;i<3;i++)obj(0,h+.222+i*.099,.102,w+.223,.048,.077,accent)
    for(const dir of [-1,1]){
      const u=dir*(length*.5-.19)
      obj(u,h+.92,-.44,.093,1.682,.096,iron)
      obj(u,h+.92,-3.28,.093,1.682,.096,iron)
      obj(u,h+1.732,-1.88,.125,.116,3.54,ash)
      obj(dir*(w*.5-.231),h*.5,.024,.529,h,.32,bone)
      for(const y of [2.91,3.08,h-.376])obj(dir*(w*.5-.23),y,.061,.678,.116,.395,accent)
    }
    obj(0,h+1.736,-.43,length,.15,.13,ash)
    obj(0,h+1.736,-3.24,length,.15,.13,ash)
    close=true
    for(let i=0;i<23;i++)obj((i-11)*length/23,h+1.837,-1.873,length*.036,.077,3.47,trim)
    for(const dir of [-1,1])plant(dir*(length/2-.946),h+.135,-.63,1.57)
    close=false
    if(index%2){
      for(const y of [3.854,5.831]){
        obj(0,y,.622,length,.125,1.397,bone)
        obj(0,y-.031,1.33,length,.045,.032,accent)
        for(const dir of [-1,1])obj(dir*length*.5,y,.605,1.523,.124,1.459,bone,'round')
      }
      for(const dir of [-1,1])obj(dir*length*.5,4.846,1.175,.081,2,.081,iron,'round')
      for(const dy of [4.23,4.57,4.796])obj(0,dy,1.276,length,.033,.036,iron)
      for(let i=-3;i<=3;i++)obj(i*length/6,4.373,1.276,.041,.945,.045,iron)
    }
  }
  function portTower(h:number){
    // Navigation lookout on the old customs house at the fork.
    const copper=0x456858
    obj(0,h+1.32,-3,3.825,2.664,3.812,0xecc790,'wall')
    obj(0,h+2.688,-3,4.381,.258,4.338,bone,'stone')
    for(let f=0;f<4;f++){
      const side=matrix.clone()
      matrix.multiply(new T.Matrix4().makeRotationY(f*pi/2).setPosition(0,0,-3))
      obj(0,h+1.914,1.934,1.79,1.158,.085,0x293838,'glass')
      obj(0,h+2.176,1.968,1.96,.68,.197,bone,'arch')
      for(const dir of [-1,1]){
        obj(dir*.973,h+1.866,1.97,.176,1.162,.173,bone)
        obj(dir*1.584,h+3.717,1.586,.142,1.91,.145,copper)
        obj(dir*.631,h+3.717,1.553,.059,1.91,.061,copper)
      }
      obj(0,h+1.269,1.973,2.243,.141,.405,bone)
      obj(0,h+3.272,1.556,3.226,.075,.08,copper)
      obj(0,h+4.508,1.953,4.156,.136,.231,iron)
      for(const d of [-1,1]){
        obj(d*1.755,h+1.314,1.914,.284,2.503,.184,trim,'stone')
        obj(d*1.755,h+2.331,1.92,.341,.184,.259,bone,'stone')
        obj(d*.304,h+1.831,2.007,.056,1.04,.063,iron)
        line([d*2.081,h+4.549,2.081],[0,h+5.681,0],.078,0x385747)
      }
      obj(0,h+.906,1.948,3.825,.109,.183,bone,'stone')
      obj(0,h+2.044,2.015,1.67,.062,.059,iron)
      obj(0,h+2.503,2.02,4.164,.106,.236,trim,'stone')
      obj(0,h+3.033,1.575,3.147,.379,.094,copper)
      obj(0,h+4.309,1.582,3.187,.169,.131,copper)
      matrix.copy(side)
    }
    obj(0,h+3.674,-3,.643,1.114,.643,0xffcb69,'beacon')
    for(let i=0;i<7;i++)obj(0,h+3.097+.193*i,-3,.804,.048,.804,0xb59258,'round')
    obj(0,h+3.068,-3,1.111,.427,1.111,iron,'round')
    obj(0,h+4.294,-3,.991,.217,.991,iron,'round')
    obj(0,h+5.109,-3,6.168,1.156,6.168,copper,'canopy')
    obj(0,h+5.416,-3,.114,2.51,.112,iron,'round')
    obj(0,h+6.483,-3,.433,.428,.431,0xb88e55,'ball')
  }
  function facadeDetail(x:number,z:number,index:number,w:number,h:number,market:boolean){
    const sea=x>41
    if(x===2&&z===84)portTower(h)
    if(sea)seafront(w,h,index)
    // Separate salt-stained ground-storey masonry and stone corner courses
    // from the lighter stucco used above the market.
    if(!sea&&index%3!==0){
      close=true
      for(const dir of [-1,1]){
        for(let i=0;i<h/.434-1;i++){
          const even=i%2===0
          obj(dir*(w*.5-(even?.304:.17)),.257+i*.434,.051,even?.576:.311,.403,.224,
            i%4?0xdbbb95:0xe9c9a1,'wall')
        }
      }
      close=false
    }
    if(!sea&&index%3===0&&h>5){
      obj(0,h-.702,.122,w+.26,.218,.36,bone)
      for(let i=0;i<19;i++)obj((i/18-.5)*(w-.31),h-.474,.172,.158,.296,.414,trim)
      for(let f=1;f<(h-.75)/3.1;f++){
        obj(0,f*3.1+.571,.017,w,.053,.131,ash)
        obj(0,f*3.1+.653,.055,w,.088,.198,trim)
      }
    }
    if(market||sea&&index%4===2){
      const u=market?w*.5-.992:1.877-w*.5
      obj(u,2.084,.238,.843,.417,.093,0xd7cfbf)
      obj(u,2.084,.297,.797,.383,.052,0x264256)
      sign(u,2.083,.326,.776,.357,market?'VIA  DEL  SALE':'LUNGOMARE','#1b4557','#f7ebd8')
      obj(u,2.42,.253,.313,.191,.057,bone)
      close=true
      for(const dir of [-1,1])obj(u+dir*.358,2.082,.33,.017,.021,.038,trim)
      close=false
    }
    if(x===-36.84){
      // The market courtyard side wall is visible down the full approach.
      const facing=matrix.clone()
      matrix.multiply(new T.Matrix4().makeRotationY(-pi/2).setPosition(-w/2,0,-4.1))
      obj(0,3.331,.181,5.143,.735,.147,0x804632)
      sign(0,3.331,.26,5.02,.643,'PIAZZA DEL SOLE','#823819','#f8e5bb')
      obj(0,h+1.081,-1,6.657,2.155,2.261,0xecd4ac,'wall')
      obj(0,h+2.191,-1,6.91,.192,2.552,bone)
      for(let k=-2;k<=2;k++){
        obj(k*1.27,h+1.149,.152,.873,1.135,.069,iron)
        obj(k*1.27,h+1.553,.184,.917,.505,.101,bone,'arch')
        for(let j=0;j<7;j++)obj(k*1.27,h+.687+j*.11,.206,.789,.044,.086,0x536554)
      }
      matrix.copy(facing)
    }
  }
  // The upper wall at the fork is a row of piers separated by openings.
  // There is 66 cm of actual depth between the street and the rear wall.
  function upperWall(w:number,h:number,cols:number,floors:number,color:number){
    const bay=w/cols
    let bottom=3
    for(let f=1;f<floors;f++){
      const sill=f*3.1+.99
      obj(0,(sill+bottom)/2,-.33,w,sill-bottom,.66,color,'wall')
      for(let i=0;i<cols;i++){
        const x=bay*(i+.5)-w*.5
        for(const d of [-1,1])obj(x+d*(bay+1.02)/4,sill+.87,-.33,(bay-1.02)*.5,1.74,.66,color,'wall')
      }
      bottom=sill+1.74
    }
    obj(0,(bottom+h)/2,-.33,w,h-bottom,.66,color,'wall')
  }
  function recess(x:number,y:number,variant:number,shutter:number){
    const open=variant%3!==0
    obj(x,y,-.607,1.02,1.74,.054,0x211d1a)
    for(const d of [-1,1]){
      obj(x+d*.483,y,-.191,.062,1.74,.148,shutter)
      obj(x,y+d*.845,-.192,.923,.052,.154,shutter)
      if(open||d<0){
        const w=open?.15+.045*((variant+d)%5):.94
        obj(x+d*(.47-w*.5),y,-.32,w,1.69,1,variant%2?0xa38c76:0x9a9583,'curtain')
      }
    }
    obj(x,y,-.157,.056,1.71,.075,bone)
    obj(x,y+.287,-.151,.948,.044,.069,bone)
    obj(x,y,-.21,.95,1.66,1,0x849697,'glazing')
    obj(x,y-.931,-.013,1.44,.125,.505,bone,'stone')
    obj(x,y-.999,.119,1.31,.039,.127,0xb79571,'stone')
    for(const d of [-1,1])obj(x+d*.574,y,-.046,.134,1.79,.215,bone,'stone')
    obj(x,y+.942,.011,1.339,.159,.178,bone,'stone')
    obj(x,y+1.036,.051,1.458,.071,.296,trim,'stone')
  }
  // Open roof terraces on the short, flat-roofed houses. Sightlines through
  // the arches lead to a second row of posts on the shaded side.
  function loggia(w:number,h:number,col:number){
    const bay=(w-2.6)/4,front=-.54,back=-3.74
    for(let i=-2;i<=2;i++){
      const u=i*bay
      for(const depth of [front,back]){
        obj(u,h+1.48,depth,.312,2.77,.35,bone)
        obj(u,h+2.01,depth,.444,.157,.478,trim)
      }
      if(i===2)continue
      obj(u+bay*.5,h+2.44,front,bay-.309,.82,.345,bone,'arch')
      if(Math.abs(i+.5)>1)continue
      obj(u+bay*.5,h+1.06,front,bay,.072,.16,iron)
      close=true
      for(let j=1;j<10;j++)obj(u+bay*j/10,h+.835,front,.044,.46,.046,iron)
      close=false
    }
    // Solid end parapets leave a lower opening onto the middle two bays.
    for(const dir of [-1,1]){
      obj(dir*bay*1.5,h+.627,front,bay,1.04,.34,col,'wall')
      obj(dir*bay*1.5,h+1.173,front,bay+.053,.111,.41,bone)
      obj(dir*bay*2,h+.627,-2.14,.312,1.04,3.2,col,'wall')
    }
    obj(0,h+2.89,-2.14,w-1.91,.191,3.88,ash)
    obj(0,h+3.038,-2.14,w-1.71,.137,4.07,0xba5737)
  }
  function windowHood(style:Front,x:number,y:number,floor:number,shade:number){
    if(style==='pediment'){
      obj(x,y+1.079,.166,1.738,.148,.443,bone)
      obj(x,y+1.142,.167,1.674,.343,.285,trim,'gable')
      for(const d of [-1,1]){
        obj(x+d*.427,y+1.326,.203,.979,.097,.402,bone,'box',0,0,-d*.397)
        obj(x+d*.571,y+.919,.201,.141,.184,.259,bone)
      }
    }else if(style==='blinds'){
      // Individually rolled canvas catches the sun above the projecting shutters.
      const reach=.96,fall=floor%2?.55:.86
      const length=Math.hypot(reach,fall),angle=Math.atan2(fall,reach)
      for(let i=-2;i<=2;i++){
        const u=x+i*.345,tint=i%2?bone:shade
        obj(u,y+1.131-fall*.5,.68,.345,1,length,tint,'sail',angle)
        obj(u,y+1.03-fall,1.161,.345,.216,.019,tint,'valance')
      }
      obj(x,y+1.131,.2,1.834,.122,.332,ash)
      for(const d of [-1,1]){
        const u=x+d*.792
        line([u,y+.18,.106],[u,y+1.131-fall,1.16],.037,iron)
      }
    }
  }
  function facade(x:number,y:number,z:number,yaw:number,w:number,floors:number,index:number,market=false,style:Front='plain'){
    pivot(x,y,z,yaw)
    // Include buildings whose near corner crosses the 30 m study boundary.
    const quay=Math.hypot(x,z-110)<30+w*.5
    const h=floors*3.1+.75,pigment=pick(colors),wood=pick(shutters)
    const col=style==='terrace'?0xc87052:style==='pediment'?0xeab267:
      !quay?pigment:x===2?0xeabc78:[0xd68c77,0xf5c378,0xe89c7b,0xf6daa1][index%4]
    const green=!quay?wood:[0x244937,0x39584c,0x28514a,0x38483d][index%4]
    const venue=(index+(yaw<0?3:0))%8
    const enamel=x>41?8+index%6:venue
    const cols=Math.max(2,Math.floor(w/3.3))
    // The two walk-in units share this block's upper storeys. Their façades,
    // interiors and ground-floor collision are assembled in venues.ts.
    const walkIn=x===-10.15&&(index===1||index===2)
    if(walkIn){
      obj(0,(h+3)*.5,-4.43,w,h-3,7.54,col,'wall')
      collider(0,(h+3)*.5,-4.1,w,h-3,8.2)
    }else{
      obj(0,h/2-1,-4.43,w,h+2,7.54,col,'wall')
      storefront(w,cols,venue,col,green,venue%3===1||venue===0,quay)
      collider(0,h/2,-4.1,w,h,8.2)
    }
    if(quay){
      detail(()=>upperWall(w,h,cols,floors,col))
      rand() // Replaces one wall in the seeded block.
    }else obj(0,(h+3)*.5,-.33,w,h-3,.66,col,'wall')
    obj(0,h,-4.1,w+.27,.25,8.48,bone,'wall')
    obj(0,h-.3,.045,w+.15,.09,.16,trim)
    obj(0,3.019,.051,w+.106,.134,.287,trim)
    obj(0,3.126,.086,w+.139,.081,.357,bone)
    // Build the exposed returns with their own lintels, reveals and window wraps.
    const facing=matrix.clone()
    for(const dir of [-1,0,1]){
      if(x===-10.15 && dir && index>0 && index<8)continue
      const span=dir?8.2:w
      matrix.copy(facing).multiply(new T.Matrix4().makeRotationY(dir?dir*pi/2:pi).setPosition(dir*w*.5,0,dir?-4.1:-8.2))
      obj(0,.29,.02,span,1.3,.085,trim,'wall')
      obj(0,h-.23,.07,span,.17,.22,trim)
      obj(0,h-.41,.014,span,.095,.15,ash)
      const bays=Math.floor(span/3.5)
      const floorCount=Math.min(floors,3)
      for(let j=0;j<floorCount;j++){
        const tall=j===0?2.16:1.55
        for(let i=0;i<bays;i++){
          const u=span*((i+.5)/bays-.5),v=1.69+j*3.1
          obj(u,v,.034,1.4,tall+.26,.12,trim)
          obj(u,v,.102,1.12,tall,.044,quay?0x293839:0xf5ebcc,quay?'glass':'pane')
          obj(u,v,.14,.045,tall,.034,bone)
          obj(u,v+.21,.14,1.09,.042,.034,bone)
          obj(u,v-tall/2-.07,.122,1.62,.135,.38,bone)
          obj(u,v+tall/2+.065,.12,1.46,.126,.31,bone)
          const swing=rand()>.25
          for(const d of [-1,1]){
            const sx=u+d*(swing?.91:.277)
            obj(sx,v,.205,.54,tall,.09,green)
            close=true
            for(let k=0;k<8;k++)obj(sx,v+(k-3.5)*tall*.113,.258,.45,.056,.028,iron,'box',-.32)
            close=false
          }
          if(j===1&&index%3===0){
            obj(u,v-.98,.31,2.24,.15,.86,bone)
            obj(u,v-.035,.75,2.18,.047,.048,iron)
            close=true;railing(u,v-.93,.75,2.13)
            for(const d of [-1,1])obj(u+d*1.04,v-.02,.455,.047,.047,.69,iron)
            close=false
          }
        }
      }
      close=true
      const drain=span*.5-.27
      obj(drain,h*.5,.128,.088,h+.02,.088,0x756451,'round')
      for(let j=0;j<floors;j++)obj(drain,j*3.1+.5,.123,.155,.069,.17,ash)
      obj(-span*.5+.36,1.33,.11,.44,.68,.21,0x8c8672)
      obj(-span*.5+.36,1.42,.22,.21,.128,.019,iron)
      obj(-span*.5+.35,.5,.136,.061,1.1,.063,0x615142)
      wire([-drain,3.2,.18],[drain,3.36,.18],.19)
      close=false
    }
    matrix.copy(facing)
    for(let f=1;f<floors;f++){
      for(const i of range(cols)){
        // Vary the span on the solid uphill walls. At the fork the bays
        // must still match the physical openings in upperWall.
        const span=quay?w:style==='pediment'?w*.87:style==='blinds'?w*1.065:w
        const cx=span*((i+.5)/cols-.5),cy=f*3.1+1.86,wh=1.74,ww=1.02
        if(quay){
          detail(()=>recess(cx,cy,index*3+f*7+i,green))
          for(let k=0;k<8;k++)rand() // Replaced window assembly.
        }else{
          obj(cx,cy,.066,ww+.31,wh+.28,.23,bone,'wall')
          obj(cx,cy,.187,ww,wh,.06,0xf6e2ca,'pane')
          obj(cx,cy-wh/2-.078,.17,ww+.48,.13,.43,trim)
          obj(cx,cy,.24,.048,wh,.05,bone)
          obj(cx,cy+.38,.24,ww,.044,.04,bone)
          for(const edge of [-1,1])obj(cx+edge*(ww*.5+.054),cy,.204,.102,wh+.1,.192,trim)
          obj(cx,cy+wh*.5+.076,.198,ww+.36,.118,.216,bone)
        }
        const open=rand()>.21
        if(style==='pediment'||(style==='blinds'&&open&&i!==1&&!(f===1&&index%4===1))){
          detail(()=>windowHood(style,cx,cy,f,market?0x9a4331:0x32665c))
        }
        for(const dir of [-1,1]){
          const angle=open&&dir===1&&(f+i+index)%3===1?.96:0
          const u=cx+dir*(open?(quay?.557:.659)+.245*Math.cos(angle):.262),depth=(quay?.134:.26)+.245*Math.sin(angle)
          obj(u,cy,depth,.49,wh,.105,green,'box',0,-dir*angle)
          close=true
          for(let k=0;k<12;k++)obj(u-dir*.066*Math.sin(angle),cy-.725+.13*k,depth+.066*Math.cos(angle),
            .398,quay?.076:.035,.038,quay?0x1e392e:iron,'box',-.38,-dir*angle)
          if(quay)detail(()=>{
            for(const dy of [-.792,0,.792])obj(u-dir*.059*Math.sin(angle),cy+dy,depth+.059*Math.cos(angle),
              .47,.078,.036,green,'box',0,-dir*angle)
            for(const dy of [-.59,.59])obj(cx+dir*.548,cy+dy,.155,.037,.13,.043,0x483e30,'round')
          })
          close=false
        }
        if(f===1&&index%3!==0&&x<41){
          obj(cx,cy-1.04,.53,2.52,.17,1.19,bone,quay?'stone':'wall')
          if(quay&&i!==1)detail(()=>{
            obj(cx,cy-1.11,1.111,2.567,.106,.114,trim,'stone')
            for(const d of [-1,1]){
              obj(cx+d*.937,cy-1.192,.404,.173,.155,.829,bone,'stone')
              obj(cx+d*.937,cy-1.31,.228,.151,.183,.471,trim,'stone')
            }
          })
          close=true;railing(cx,cy-.96,1.08,2.43)
          for(const dir of [-1,1])obj(cx+dir*1.16,cy-.07,.63,.054,.054,.95,iron)
          if(rand()>.36)plant(cx-.63,cy-.95,.77,.77,true)
          if((index+i)%3===1){
            const before=seed
            planter(cx+.343,cy-.158,1.237)
            seed=before
          }
          close=false
        }
      }
    }
    for(const dir of [-1,1]){
      obj(dir*(w*.5-.22),h*.5,.039,.35,h,.17,trim,'wall')
      obj(dir*(w*.5-.44),h*.5,.205,.117,h,.117,0x685649,'round')
    }
    // Eaves, parapet and rainwater joints. Wires terminate at insulators.
    obj(0,h-.17,.13,w,.067,.33,ash)
    for(const dir of [-1,1]){
      const u=dir*(w*.5-.44)
      for(let j=0;j<floors;j++)obj(u,j*3.1+.73,.207,.158,.083,.158,ash,'round')
      obj(u,3.54,.22,.11,.13,.28,bone)
      obj(u,.32,.21,.177,.64,.18,0x41392e,'round')
    }
    wire([.44-w*.5,3.54,.34],[w*.5-.44,3.54,.34],.38,.023)
    if(index%2===0&&x<41){
      const cotta=pick([0xad5840,0x964938,0xa56947])
      for(const dir of [-1,1]){
        obj(0,h+.606,-4.1+dir*2.15,w+.36,.151,4.52,cotta,'box',dir*.239)
        obj(0,h+.702,-4.1+dir*2.157,w+.421,1,4.549,cotta,quay?'clay':'tile',dir*.239)
        if(quay)detail(()=>{
          obj(dir*(w*.5-.059),h+.024,-4.1,8.23,1.123,.111,col,'gable',0,dir*pi*.5)
          obj(dir*(w*.5+.086),h+.568,-4.1+dir*2.098,.214,.091,4.411,0x91523c,'box',dir*.239)
        })
      }
      obj(0,h+1.23,-4.1,w+.48,.19,.28,0x8c4635)
      obj(0,h+.114,.28,w+.48,.082,.141,0x713b29)
    }else{
      obj(0,h+.36,.02,w+.15,.59,.19,col,'wall')
      obj(0,h+.692,.02,w+.23,.088,.32,bone)
    }
    if(quay)detail(()=>{
      // Sandstone string course and corbels under the lip of the eaves.
      obj(0,h-.23,.087,w+.219,.144,.364,bone,'stone')
      obj(0,h-.326,.078,w+.181,.048,.238,trim,'stone')
      for(const dir of [-1,1]){
        obj(dir*(w*.5-.208),h-.407,.162,.491,.286,.279,bone,'stone')
        obj(dir*(w*.5-.223),2.797,.128,.488,.149,.303,bone,'stone')
      }
      if(index%3)for(let k=0;k<15;k++)obj(w*((k+.5)/15-.5),h-.378,.136,.148,.217,.209,bone,'stone')
      // Roof vents above the party walls, kept clear of the watch lantern.
      if(x!==2){
        const u=(index%2?1:-1)*(w*.5-1.11)
        obj(u,h+.861,-2.67,.722,1.776,.956,col,'wall')
        obj(u,h+1.747,-2.67,.845,.154,1.061,bone,'stone')
        for(const d of [-1,1]){
          obj(u,h+1.965,-2.67+d*.207,.295,.416,.295,0xa05639,'round')
          obj(u,h+2.179,-2.67+d*.207,.359,.099,.359,0xbf7559,'round')
        }
      }
    })
    if(floors>=2 && index%4===2){
      const u=w*.5-1.08
      obj(u,4.01,.31,.89,.54,.52,0xc0b89f)
      obj(u-.11,4.01,.59,.414,.048,.41,iron,'round',pi/2)
      for(let k=0;k<7;k++)obj(u-.11,3.86+k*.05,.626,.36,.011,.022,trim)
      wire([u+.44,4,.34],[u+.6,3.4,.13],.2)
    }
    if(floors>=2 && index%4===1){
      // A clothesline suspended between its brackets, above the shop shade.
      for(const d of [-1,1])obj(d*2.53,5.51,.68,.054,.072,1.43,ash)
      wire([-2.53,5.51,1.38],[2.53,5.51,1.38],.23)
      for(let j=0;j<5;j++){
        const u=(j-2)*.9, v=5.28+.23*(u/2.53)**2,towel=pick([0xf6e6c5,0x928874,0x91998f,0x707e91])
        obj(u,v-.44,1.38,.67,.91,.023,towel,'box',.087,.026,rand()*.04)
        obj(u,v-.78,1.37,.67,.049,.022,0x5e676a,'box',.087,.026)
        for(const d of [-1,1])obj(u+d*.28,v,1.38,.032,.11,.047,trim)
      }
    }
    if(style==='terrace')detail(()=>loggia(w,h,col))
    const aerial=style==='terrace'?-6:-2
    obj(1,h+1,aerial,.128,2,.128,iron)
    obj(1,h+2,aerial,1.72,.05,.06,iron)
    if(index%2===0&&x!==2&&x<41){
      obj(-2,h+.65,-4,2.38,1.3,1.9,trim,'wall')
      obj(-2,h+1.423,-4,2.63,.18,2.12,bone)
    }
    if(!walkIn&&(market||index%3!==0)){
      const width=w*(market?.823:index%2?.71:.88)
      const color=x>41?(index%2?0x38596b:0xc27a40):
        [0xb4472f,0x446450,0x365966,0x923b33,0xbf633b,0x856837,0x783323,0x34604d][venue]
      const stripes=13+index%4*2,shade=index%4===1
      // Stop the Marina canopy short of the existing palm at (-8.37,119).
      const reach=quay&&index===7?1.32:market&&venue!==0?2.45:1.55+(index%3)*.249
      const slope=Math.atan(.523/(reach-.19))
      for(let i=0;i<stripes;i++){
        const sx=width*((i+.5)/stripes-.5),tone=shade?color:i%2?bone:color
        obj(sx,2.966,(reach+.19)/2,width/stripes+(quay?0:.004),1,Math.hypot(reach-.19,.523),tone,quay?'linen':'sail',slope)
        if(quay){
          obj(sx,2.539,reach,width/stripes,.348,.016,tone,'valance')
          obj(sx,2.664,reach+.009,width/stripes,.021,.013,shade?bone:tone)
          obj(sx-width/stripes*.5,2.95,(reach+.19)/2,.019,.027,Math.hypot(reach-.19,.523),ash,'box',slope)
        }else{
          obj(sx,2.587,reach,width/stripes+.002,.217,.024,tone)
          obj(sx,2.498,reach,width/stripes*.99,.178,.033,tone,'leaf')
          obj(sx,2.54,reach+.019,width/stripes,.014,.014,shade?bone:tone)
        }
      }
      obj(0,2.69,reach,width+.06,.053,.054,ash)
      obj(0,3.223,.19,width+.15,.125,.159,ash)
      if(venue===0||venue===4||venue===2){
        // A projecting double-faced enamel hangs below a wrought-iron bracket.
        const u=.74-w*.5
        obj(u,3.877,1.08,.054,.063,1.981,iron)
        line([u,4.427,.16],[u,3.877,1.329],.042,iron)
        obj(u,4.147,.174,.128,.711,.074,iron)
        for(const z of [.624,1.633])obj(u,3.749,z,.031,.241,.031,iron)
        obj(u,3.365,1.123,.133,.568,1.78,green)
        for(const d of [-1,1])sign(u+d*.069,3.365,1.123,1.716,.511,shops[enamel][0],undefined,undefined,d*pi/2,enamel)
      }else{
        obj(0,quay?3.47:3.553,.244,3.656,quay?.459:.659,.29,green)
        sign(0,quay?3.47:3.553,.394,3.603,quay?.435:.612,shops[enamel][0],undefined,undefined,0,enamel)
      }
      for(const dx of [-1,1]){
        const u=dx*(width*.5-.08)
        line([u,2.13,.14],[u,2.68,reach],.045,iron)
        line([u,3.16,.22],[u,2.68,reach],.046,iron)
        line([u,2.31,.14+(reach-.14)*.33],[u,2.92,.22+(reach-.22)*.5],.033,iron)
      }
      if(market){close=true;produce(enamel===0);close=false}
    }
    close=true
    const pot=new T.Vector3(-w/2+.8,0,1.04).applyMatrix4(matrix)
    plant(-w/2+.8,ground(pot.x,pot.z)-y+.021,1.04,1.45)
    if(index%3===0)vine(w*.34,.54,.42,4.86)
    close=false
    // The pavement mesh stops before the set-back walls. Step stone thresholds
    // down the slope to meet it instead of leaving shop displays over the void.
    const prior=seed,blocks=Math.ceil(w)
    facadeDetail(x,z,index,w,h,market)
    for(let i=0;i<blocks;i++){
      const u=w*((i+.5)/blocks-.5)
      const foot=new T.Vector3(u,0,1.24).applyMatrix4(matrix)
      const alt=ground(foot.x,foot.z)-y
      const rise=ground(foot.x+Math.cos(yaw)*.5,foot.z-Math.sin(yaw)*.5)-ground(foot.x-Math.cos(yaw)*.5,foot.z+Math.sin(yaw)*.5)
      obj(u,alt-.516,1.13,quay?w/blocks-.009:w/blocks+.024,1.18,2.52,0xcbbb9e,quay?'stone':'wall',0,0,Math.atan(rise))
    }
    seed=prior
  }
  // Workshops and shopfronts share the same world axes as collision.
  for(let n=0;n<9;n++)facade(-10.15,0,201-n*11.12,pi/2,11.06,2+n%3,n,n===7||n===8)
  for(const [i,p] of roads.market.entries()){
    if(i%6||p.s<12||p.z< -128)continue
    const mounts:number[][]=[]
    for(const dir of [-1,1]){
      const q=side(p,dir*9.85)
      if((dir<0&&p.z<11&&p.z> -38)||nearest(q.x,q.z).distance<9.5||dir===1&&p.z>83)continue
      const block=i/6
      const style:Front=dir>0&&block===3||dir<0&&block===9?'terrace':
        block>9?'plain':(block+dir)%4===1?'pediment':(block+dir)%4===3?'blinds':'plain'
      facade(q.x,q.y,q.z,-p.heading-dir*pi/2,11.16,2+block%3,block,dir<0&&p.z>0,style)
      mounts.push(new T.Vector3(1.34,6.21,0).applyMatrix4(matrix).toArray())
    }
    if(mounts.length===2){
      pivot()
      // Bring the overhead market lamps across between the masonry mounts.
      const [a,b]=mounts
      wire(a,b,.72,.036)
      wire(a,b,.81,.019)
      if(i%18!==0||i===54){
        const yaw=Math.atan2(a[2]-b[2],b[0]-a[0])
        for(let k=1;k<24;k++){
          if(k===12)continue
          const f=k/24
          const [px,py,pz]=a.map((v,j)=>v+(b[j]-v)*f-(j===1?4*f*(1-f)*.81:0))
          obj(px,py-.336,pz,.411,.683,.71,[0xc75138,0xf5dfaa,0x437475,0xe29d4d][k%4],
            'pennant',.16*Math.sin(k*1.73),yaw,.156*Math.cos(k*1.9))
        }
      }
      const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2-.72,z=(a[2]+b[2])/2
      obj(x,y-.15,z,.046,.33,.045,iron)
      obj(x,y-.3,z,.29,.145,.29,iron,'round')
      obj(x,y-.409,z,.468,.084,.468,0x586153,'round')
      obj(x,y-.475,z,.294,.126,.294,0xffd498,'glow')
    }
  }
  for(const [i,p] of roads.waterfront.entries()){
    if(i%7||p.s<65||p.z< -94||i%42===0) continue
    const q=side(p,-11.2)
    facade(q.x,q.y,q.z,pi/2-p.heading,12.76,1+(i/7)%2,i/7)
  }
  for(const z of [-147,-159,-171,-183])facade(-12.2,0,z,pi/2,11.95,2,Math.abs(z))
  facade(2,0,84,0,9.7,2,0)
  facade(9,0,-203,0,6.6,1,6)
  pivot()
  sign(8.95,3.18,-202.4,5.6,.68,'FERRY OFFICE')
  // Stagger the skyline and vary the street returns of the uphill quarter.
  for(let i=0;i<135;i++){
    // Keep the west promenade, cable route, garage and beach clear. Moving
    // the same buildings preserves the seeded palette of the rest of town.
    const raw=rand()*450-225,x=-38-rand()*(raw<0?43:24)
    // Leave the passenger ferry's berth and launch channel clear.
    const z=raw<0?-126+raw*.237:123+raw*.463
    const h=7+(-x-38)*.25+rand()*9
    const w=12+rand()*7,d=13+rand()*6,tint=pick(colors)
    pivot(x,0,z,(rand()-.5)*.51)
    obj(0,h*.5-2,0,w,h+3,d,tint,'distant')
    obj(0,h-.409,0,w+.39,.51,d+.51,trim)
    obj(0,h-.088,0,w+.59,.21,d+.7,bone)
    if(i%3===0){
      for(const dir of [-1,1])obj(0,h+.767,dir*d*.25,w+.54,.213,d*.526,0xaa5941,'box',dir*Math.atan(3.12/d))
      obj(0,h+1.559,0,w+.677,.221,.368,0x8c4c36)
    }else{
      obj(1,h+1.123,-1,6.35,2.24,5.646,tint,'distant')
      obj(1,h+2.271,-1,6.74,.243,6.031,bone)
      obj(-4.551,h+.891,3,.116,2.63,.105,iron)
      obj(-4.551,h+2.161,3,.111,.072,2.31,iron)
    }
    obj(3,h+1.012,4.582,.706,2.61,1.242,trim)
    obj(3,h+2.411,4.582,1.013,.216,1.515,ash)
  }
  // The campanile belongs behind the uphill block, clear of the Market bend.
  pivot(-53,0,74,.28)
  const beforeTower=seed
  obj(0,13,0,5.4,29,5.4,bone,'wall')
  collider(0,13,0,5.4,29,5.4)
  for(const y of [16,20,20.45,25.79,26.26,27.75])obj(0,y,0,6,.29,6,trim)
  for(let i=0;i<4;i++){
    const a=pi*.5*i
    const x=2.736*Math.sin(a),z=2.736*Math.cos(a)
    obj(x,22.72,z,2.17,3.54,.12,iron,'box',0,a)
    obj(x,24.46,z,2.17,2.17,.12,iron,'round',pi*.5,a)
    obj(x*1.03,23.05,z*1.03,1.12,1.23,.31,0x765540,'round')
    for(const dir of [-1,1]){
      obj(x+dir*1.32*Math.cos(a),23,z-dir*1.32*Math.sin(a),.33,4.76,.39,bone,'box',0,a)
    }
  }
  obj(0,28,0,5,6,5,0x66786f,'ball')
  obj(0,31,0,.137,2.9,.137,ash)
  seed=beforeTower
  for(let i=0;i<7;i++)rand() // Preserve the original palette of the remaining blocks.
  pivot()

  function lamp(){
    obj(0,3.3,0,.127,6.6,.127,iron,'round')
    obj(0,.58,0,.285,1.14,.28,iron,'round')
    obj(-.75,6.52,0,1.67,.09,.09,iron)
    obj(-1.47,6.37,0,.43,.22,.46,iron,'round')
    obj(-1.48,6.23,0,.31,.16,.34,0xffdaa4,'glow')
  }
  for(const name of Object.keys(roads) as RoadName[]){
    const pts=roads[name],w=halfWidth(name)
    for(let i=0;i<pts.length-1;i++){
      const p=pts[i],q=pts[i+1]
      const a=side(p,w+2.92),b=side(q,w+2.92)
      pivot((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5,Math.atan2(a.x-b.x,a.z-b.z))
      const len=Math.hypot(a.x-b.x,a.z-b.z)
      if(name!=='market'&&!(name==='end'&&p.z< -183)&&!(name==='waterfront'&&(p.s<12||p.z< -125))){
        obj(.23,-.99,0,.91,2.34,len+.09,trim,'wall')
        if(i%2===0){
          obj(0,.62,0,.29,1.24,.34,bone,'wall')
          close=true
          obj(0,1.247,0,.332,.093,.371,trim)
          obj(0,.239,0,.354,.222,.414,0x8c7661,'wall')
          for(const y of [.46,.73,1.04]){
            obj(-.153,y,0,.021,.111,.104,0x514b38)
            obj(-.172,y,0,.018,.047,.045,0x877761)
          }
          if(i%12===2){
            obj(-.203,.794,0,.714,.724,.789,0xb9431c,'rim',0,pi/2)
            for(let k=0;k<4;k++)obj(-.205,.794+Math.sin(k*pi/2)*.325,Math.cos(k*pi/2)*.325,.094,.096,.095,bone)
          }
          close=false
        }
        for(const y of [.46,.73,1.04])obj(0,y,0,.047,.061,len+.09,iron)
        if(i%11===5)lamp()
      }
      if(name==='waterfront'||name==='market'&&(p.z>=9||p.z< -37)){
        const left=side(p,-w-3.1)
        pivot(left.x,left.y,left.z,-p.heading)
        obj(-.83,-1.32-p.y*.5,0,1.7,2.52+p.y,3.2,trim,'wall')
      }
      if(name==='market'&&p.z>=12&&p.z<=14){
        const l=side(p,-w-3.18),r=side(q,-w-3.18)
        const span=Math.hypot(l.x-r.x,l.z-r.z)
        pivot((l.x+r.x)*.5,(l.y+r.y)*.5,(l.z+r.z)*.5,Math.atan2(l.x-r.x,l.z-r.z))
        obj(-.18,-.56,0,.7,1.89,span+.18,trim,'wall')
        obj(-.18,.396,0,.74,.12,span+.17,bone)
        for(const y of [.55,1.08])obj(-.1,y,0,.059,.059,span+.095,iron)
        obj(-.1,.78,span/2,.095,.738,.095,iron)
        for(let k=0;k<span;k+=.2)obj(-.1,.789,k-span*.5,.027,.58,.027,iron)
      }
    }
  }
  pivot()
  for(const z of [157,111]){
    for(const dir of [-1,1]){
      obj(dir*6.84,3,z,.145,6,.14,iron)
      collider(dir*6.84,3,z,.17,6,.17)
    }
    obj(0,5.85,z,13.8,.14,.12,iron)
    if(z===111)detail(()=>{
      for(const dir of [-1,1]){
        const u=dir*6.84
        obj(u,.421,z,.247,.836,.247,0x42514b)
        obj(u,.116,z,.36,.226,.36,0x857867,'stone')
        obj(u,5.989,z,.192,.094,.195,0x5c6e63)
        line([u,4.312,z],[u-dir*1.43,5.862,z],.086,iron)
        for(const dy of [4.57,5.763]){
          obj(dir*3.22,dy,z-.097,6.977,.067,.083,0x4d635b)
          for(const d of [-1,1])obj(dir*3.22+d*2.733,dy,z+.087,.037,.036,.03,0xc4bda9,'round',pi/2)
        }
      }
    })
    for(const dir of [-1,1]){
      obj(dir*3.22,5.17,z,5.97,1.52,.138,iron)
      sign(dir*3.22,5.17,z+.074,5.94,1.5,dir<0?'↖ Market':'Waterfront ↗','#0a4144','#ffc056')
    }
  }
  sign(0,5.2,110.9,6.8,1.48,'Workshop ↑','#123f43','#ffca55',pi)
  sign(1,3.8,84.5,5,.9,'←  QUAY  →','#123f43','#ffca55')
  // The secondary destination sits below the primary amber directions.
  // At the Market bend a second sign marks the actual westbound departure.
  const wayfindingSeed=seed
  for(const x of [-5.19,-1.25])obj(x,4.231,111,.077,.482,.088,iron)
  obj(-3.22,3.921,111,5.204,.804,.131,iron)
  type Access='open'|'later'|'unavailable'
  const coveSigns:{mesh:T.Mesh,labels:Record<Access,string>}[]=[]
  function coveSign(x:number,y:number,z:number,w:number,h:number,yaw:number,open:string){
    const labels={open,later:'Cove · after delivery',unavailable:'Cove · closed'}
    const mesh=sign(x,y,z,w,h,open,'#23466a','#faf0cb',yaw)
    mesh.name='Cove directions'
    coveSigns.push({mesh,labels})
  }
  coveSign(-3.22,3.921,111.074,5.157,.771,0,'↖ Cove via Market')
  pivot(-51.482,7,8.886,.143)
  obj(0,1.537,0,.137,3.094,.139,iron)
  obj(0,2.966,0,3.158,.862,.161,iron)
  collider(0,1.537,0,.141,3.094,.143)
  coveSign(0,2.966,.09,3.106,.812,0,'← COVE')
  coveSign(0,2.966,-.09,3.106,.812,pi,'COVE →')
  seed=wayfindingSeed
  for(const name of ['market','waterfront'] as const){
    const pts=roads[name]
    for(let i=14;i<pts.length-6;i+=18){
      const p=pts[i],a=side(p,halfWidth(name)+2.18)
      pivot(a.x,a.y,a.z,-p.heading)
      obj(0,1.38,0,.12,2.76,.12,iron)
      obj(0,2.8,0,2.792,.834,.169,iron)
      collider(0,1.38,0,.14,2.76,.14)
      sign(0,2.8,.09,2.76,.79,pts[i+6].heading>p.heading+.18?'QUAY ↗':pts[i+6].heading<p.heading-.18?'↖ QUAY':'QUAY ↑','#0b4046','#ffc252')
      sign(0,2.8,-.09,2.76,.79,'Workshop ↑','#153f41','#f2d89a',pi)
    }
  }
  pivot()
  // Workshop ceiling, jambs and working benches.
  for(const dir of [-1,1]){
    obj(dir*3.91,2,212,.43,4,8.4,0xc9b499,'wall')
    collider(dir*3.91,2,212,.43,4,8.4)
    obj(dir*3.43,2,208,.91,4,.27,bone,'wall')
    collider(dir*3.43,2,208,.93,4,.3)
    obj(dir*2.93,1.73,208,.21,3.55,.46,iron)
    obj(dir*2.71,1.72,208.65,.16,3.46,1.49,iron,'box',0,dir*.25)
    obj(dir*2.65,.47,211.76,1.43,.93,4.17,0x493629,'oak')
    collider(dir*2.65,.5,211.76,1.45,1,4.19)
    obj(dir*2.62,.965,211.76,1.63,.107,4.23,0x996c49,'oak')
    for(let i=0;i<6;i++)for(let j=0;j<3;j++){
      obj(dir*1.915,.207+j*.26,210+i*.686,.068,.224,.642,0x593a29,'oak')

    }
    for(const y of [1.73,2.55,3.18]){
      obj(dir*3.34,y,212,.78,.08,5.3,0x735039,'oak')
      for(let i=0;i<10;i++){
        const z=209.7+i*.51
        for(let j=0;j<Math.ceil(rand()*4);j++)obj(dir*3.31,y+.094+j*.11,z,.41,.091,.41,pick([0x6a6b63,iron,0x90744c]),'tin')
      }
    }
    for(let i=0;i<22;i++)obj(dir*(2.37+rand()),1.06,210.13+rand()*3.17,.055,.05,.39,pick([ash,iron,trim]),'box',0,rand()*pi)
  }
  obj(0,4,212,8.6,.41,8.8,ash);obj(0,2,216,8,4,.25,trim,'wall')
  obj(0,3.63,208,7.8,.57,.45,ash)
  // Mount the courier log on the inside of the open shutter, above the courier.
  obj(-2.51,2.4,208.702,.19,1,1.44,ash,'box',0,-.25)
  obj(-2.51,1.35,210.82,.66,.68,1.12,iron,'wall')
  obj(-2.47,1.41,210.01,.31,.58,.31,0x292119,'round',pi/2)
  for(let j=0;j<2;j++){
    const z=210.4+j*.856
    obj(-2.48,2.06,z,.83,.21,.83,0xac9f87,'tin',0,0,pi/2)
    for(let k=0;k<6;k++)obj(-2.36,2.06+Math.sin(k*pi/3)*.255,z+Math.cos(k*pi/3)*.255,.14,.03,.14,0x181b1a,'round',0,0,pi/2)
  }
  for(let i=0;i<10;i++){
    const u=2.42+.013*Math.sin(i*1.3),v=1.062+.094*i,z=210.77+.013*Math.cos(i)
    obj(u,v,z,.5,.083,.5,i%2?0x315652:0xbba988,'tin')
    obj(u,v+.026,z,.508,.024,.508,0xcbbb9e,'tin')
    obj(u,v-.04,z,.503,.013,.503,0x514839,'tin')
  }
  const light=new T.PointLight(0xffbf73,9,5.5)
  light.position.set(-1.87,2.23,211.21);scene.add(light)
  obj(-2,2.71,211.25,.5,.29,.49,iron,'round')
  obj(-2,2.55,211.25,.34,.12,.34,bone,'glow')
  obj(-2,3.37,211.25,.027,1.36,.027,ash)
  for(let i=0;i<4;i++)obj(0,3.68,208.48+i*2,7.5,.31,.25,0x382a23)
  for(let i=0;i<4;i++)plant(-7.93,0,196-i*10,1.45,i%2===1)
  // Ship, gangway and deck move as one assembly in marina.ts.
  // Keep the 157 former hull parts from changing later seeded placements.
  for(let i=0;i<157;i++)rand()
  for(const dir of [-1,1]){
    collider(dir*5.95,2,-206,.2,4,.2)
    obj(dir*5.95,2,-206,.2,4,.2,iron)
    obj(dir*5.95,4,-206,.42,.49,.42,bone,'glow')
  }
  obj(0,4,-206,11.88,.17,.12,iron)
  obj(0,4.38,-206,6.62,1.19,.18,iron)
  sign(0,4.38,-205.9,6.5,1.06,'ISLAND FERRY')
  sign(1,2.84,-204,2.75,.71,'REEL DROP','#803621','#ffeabc')
  obj(1,1.29,-204.12,.071,2.65,.074,iron)
  collider(1,1.29,-204.12,.11,2.65,.12)
  obj(1,3.33,-204.1,.29,.27,.25,0xffc653,'glow')
  const beacon=new T.PointLight(0xffbb60,6,5)
  beacon.position.set(1,2.69,-203.3);scene.add(beacon)
  for(let i=0;i<17;i++){
    const x=-9+rand()*2.4,z=-201+rand()*3
    obj(x,.44,z,.65,.85,.55,pick([iron,0x94613a,0x833428]))
    obj(x,.87,z,.26,.13,.16,ash,'rim')
  }
  collider(-7.8,.44,-199.5,3,.9,3.65)
  collider(5,1.2,-198.13,1.95,2.4,.28)
  // The sheltered court cuts inside the Market bend.
  facade(-30,7,-24.3,0,12,2,2)
  facade(-36.84,7,-15.4,pi/2,16,2,3)
  pivot()
  for(let i=0;i<4;i++)obj(-35+i*4,10.8,-15,.08,.08,17,iron)
  for(let i=0;i<18;i++)obj(-35+i*.69,10.84,-15,.62,.034,14,i%2?bone:0x9a4c33)
  // Port service launch in the inner harbor provides a second funnel sightline.
  pivot(33,0,38,-.16)
  obj(0,.27,0,40,4.53,12,0x173354,'ball')
  obj(0,2.23,0,34,.5,10,0x8d3623)
  obj(-2,3.87,0,27,3,9.3,bone)
  obj(-2,5.48,0,28,.26,9.87,bone)
  obj(4,6.56,0,11,2.27,8.35,bone)
  obj(4,7.88,0,12,.43,8.9,bone)
  for(let i=0;i<13;i++)obj(-14+i*2,4.2,4.74,1.37,.93,.12,0x283838,'glass')
  for(let i=0;i<7;i++)obj(-.43+i*1.46,6.84,4.21,1.22,1.18,.16,0x204155,'glass')
  obj(-7,10,0,6.2,10,5.1,0xf75a0a,'round',0,0,.143)
  obj(-7.74,15,0,6.07,1.25,5,0x382b28,'round',0,0,.143)
  for(const x of [-9,-7])obj(x,16,0,1.21,2.77,1.21,0x2a292c,'round')
  obj(5,12,0,.23,11,.23,bone)
  for(let j=0;j<3;j++)obj(5,11+2*j,0,6-j*.66,.14,.15,bone)
  pivot()
  // Zinc bench hardware and worn projector dials, close to the camera.
  for(let j=0;j<2;j++){
    const z=210.4+j*.856
    obj(-2.337,2.06,z,.7,.7,.61,ash,'rim',0,pi/2)
    obj(-2.31,2.06,z,.127,.123,.127,iron,'round',0,0,pi/2)
    obj(-2.238,2.06,z,.071,.047,.071,trim,'round',0,0,pi/2)
  }
  for(let k=0;k<8;k++){
    const z=210.36+k*.139
    obj(-2.161,1.28,z,.029,.22,.059,0x121e20)
    obj(-2.153,1.542,z,.083,.05,.083,k%3?iron:0xc5873d,'tin',0,0,pi/2)
  }
  obj(-2.106,1.139,210.85,.039,.127,.82,ash)
  for(let i=0;i<6;i++)obj(-2.067,1.142,210.6+i*.09,.03,.062,.032,trim)
  for(let i=0;i<9;i++){
    const y=1.059+.094*i,z=210.77+.013*Math.cos(i)
    const a=.23*Math.sin(i*3.91)+.218,u=2.42+.013*Math.sin(i*1.3)
    for(let j=-1;j<2;j++){
      const r=a+j*.249
      obj(u-.249*Math.cos(r),y,z+.249*Math.sin(r),.004,.042,.064,i%3?0xeed6aa:0xce8055,'box',0,r)
      obj(u-.252*Math.cos(r),y,z+.252*Math.sin(r),.002,.005,.041,ash,'box',0,r)
    }
  }
  for(let j=0;j<3;j++){
    const x=2.2+.22*j,z=211.33
    obj(x,1.199,z,.158,.369,.16,j%2?0x776a42:0x545137,'round')
    for(let i=0;i<5;i++){
      const offset=rand()-.5,rz=-offset*.43,h=.29+rand()*.21
      const ox=x+.009*i,oz=z+.023*i
      const tip=[ox-Math.sin(rz)*h,1.342+Math.cos(rz)*h,oz]
      line([ox,1.342,oz],tip,.021,pick([trim,0x9b5b39,0x365364]))
      obj(tip[0],tip[1],oz,.032,.069,.032,0xbbbdbb,'round',0,0,rz)
      obj(tip[0]-Math.sin(rz)*.065,tip[1]+.065,oz,.046,.078,.043,pick([0x903b28,0x69492d,0x413125]),'blade',0,0,rz)
    }
  }
  for(const dir of [-1,1]){
    for(let n=0;n<3;n++)obj(dir*2.57,.685+n*1.05,208.65,.054,.111,1.44,0x20342b,'box',0,dir*.25)
    for(let n=0;n<4;n++)obj(dir*(2.59+(n-2)*.076),2.25,208.37+n*.32,.043,1.6,.062,0x253c36)
  }
  // The moving ramp's 64 fittings also used the town colour sequence.
  for(let i=0;i<64;i++)rand()
  // Bench edges, spares and lamp brackets break up the workshop silhouette.
  pivot()
  for(let i=0;i<5;i++){
    obj(-2.31,1.024+i*.092,211.98,.61-i*.043,.055,.61-i*.043,0xa48464,'round')
    obj(-2.39,1.024+i*.092,211.94,.53,.083,.53,iron,'round')
    obj(2.24,1.054+i*.061,212.15,.45,.055,.33,0x59513d)
    obj(2.01,1.054+i*.061,212.15,.015,.029,.21,trim)
    obj(2.85,1.54,208.03,.026,.26,.23,iron,'box',0,i*.22)
  }
  for(const dir of [-1,1]){
    obj(dir*1.83,.98,211.78,.057,.097,4.24,0x815438,'oak')
    for(let i=0;i<12;i++)obj(dir*1.79,.98,210+i*.32,.019,.019,.019,0x392c1f,'round',0,0,pi/2)
  }
  for(let i=0;i<3;i++)obj(-2,2.53+i*.06,211.26,.59-i*.04,.021,.58-i*.04,0x453e37,'tin')
  // Inside the repair shop, keep the table surfaces readable from the door.
  close=true
  const brass=0xba924d,zinc=0x9b9889,teak=0x745039
  for(const dir of [-1,1]){
    for(let i=0;i<6;i++)for(let j=0;j<3;j++){
      const y=.207+j*.26,z=210+i*.686
      obj(dir*1.873,y,z,.016,.159,.524,teak,'oak')
      obj(dir*1.864,y+.006,z-.148,.011,.078,.152,brass)
      obj(dir*1.854,y+.005,z-.148,.009,.052,.118,bone)
      for(let k=0;k<3;k++)obj(dir*1.847,y+.013-.012*k,z-.148,.005,.006,.051+rand()*.044,ash)
      obj(dir*1.855,y,z+.077,.091,.022,.021,brass)
      obj(dir*1.855,y,z+.221,.091,.022,.021,brass)
      obj(dir*1.817,y,z+.149,.031,.155,.031,0xb9985d,'tin',Math.PI*.5)
      for(const d of [-1,1])obj(dir*1.817,y,z+.149+d*.077,.038,.016,.038,0xccaa68,'tin',Math.PI*.5)
    }
    for(let n=0;n<3;n++)obj(dir*1.814,.085,210+n*1.8,.145,.172,.143,teak)
    for(let k=0;k<28;k++){
      const z=209.9+rand()*3.5
      obj(dir*(1.9+rand()*.6),1.019,z,.007,.002,.04+rand()*.16,k%2?teak:trim,'box',0,rand()-.5)
    }
    for(let i=0;i<4;i++){
      const u=dir*(2.49+.091*i)
      obj(u,1.71,208.30+i*.33,.039,3.39,.039,0x162b25)
    }
  }
  // Armatures anchor the projector reels. Rubber belt, take-up sprockets and a loop of cable.
  for(let i=0;i<2;i++){
    const z=210.4+i*.856
    obj(-2.486,1.854,z,.093,.473,.155,iron)
    obj(-2.388,2.06,z,.727,.727,.083,0x372f24,'rim',0,pi/2)
    for(let k=0;k<18;k++){
      const theta=k*pi/9
      obj(-2.34,2.06+Math.cos(theta)*.354,z+Math.sin(theta)*.354,.018,.02,.036,zinc,'box',-theta)
    }
    obj(-2.205,1.43,z,.128,.071,.128,zinc,'round',0,0,pi/2)
    obj(-2.161,1.43,z,.084,.013,.087,ash,'round',0,0,pi/2)
    line([-2.317,1.91,z+.042],[-2.227,1.43,z+.04],.012,ash)
    line([-2.317,1.91,z-.042],[-2.227,1.43,z-.04],.012,ash)
  }
  wire([-2.18,1.22,210.29],[-1.936,1.024,209.83],.089,.018)
  for(let i=0;i<3;i++)obj(-1.971,1.028+i*.013,209.861,.237,.245,.14,0x211c16,'rim',pi/2)
  // Port receipts, reference prints and insulating tape beside the splicer.
  for(let i=0;i<4;i++){
    const u=2.21+i*.046,z=210.045+rand()*.06
    obj(u,1.024+i*.004,z,.38,.004,.52,i%2?0xdbc699:0xf1dfb8,'box',0,.12*i)
  }
  obj(2.203,1.044,210.07,.203,.006,.31,0x4c6768,'box',0,.35)
  for(let k=0;k<2;k++){
    const d=k*.041
    obj(2.103,1.077+d,210.787,.21,.21,.394,k?0xa64e33:iron,'rim',pi/2)
  }
  const u=2.012
  obj(u,1.152,211.856,.24,.258,.24,bone,'round')
  obj(u,1.285,211.856,.211,.009,.211,0x3f261c,'round')
  obj(u,1.162,211.72,.143,.163,.67,bone,'rim',0,pi/2)
  obj(u,1.237,211.856,.243,.023,.243,0x355d64,'round')
  obj(u,1.21,211.856,.243,.008,.243,0x355d64,'round')
  // Hanging spanners and screwdrivers, arranged by length on a peg rail.
  obj(0,1.896,215.814,4.2,1.49,.12,teak,'oak')
  for(let i=0;i<19;i++){
    const u=-1.85+i*.203,l=.41+.28*(i%6)/6
    obj(u,2.262,215.71,.045,.045,.115,zinc)
    if(i<10){
      obj(u,2.24,215.68,.125,.129,.19,zinc,'rim')
      obj(u,2.16-l*.49,215.68,.04,l,.031,zinc)
      obj(u,2.13-l,215.68,.093,.089,.03,zinc)
    }else{
      obj(u,2.12,215.68,.078,.26,.075,i%2?0x9f4b24:0x2d594d,'round')
      obj(u,2.02-l*.5,215.68,.017,l,.018,zinc)
    }
  }
  close=false
  // Keep the original detail range per district. Inside it, compact smaller,
  // conservative cells into two draw streams per geometry and material.
  type Cell={box:T.Box3,near:T.Sphere|null,xf:Float32Array,rgb:Float32Array,pass:number}
  const index=new Map<Kind,Cell[]>()
  const bounds=new T.Box3(),sphere=new T.Sphere()
  for(const batch of buckets.values()){
    const geometry=geo[batch.kind]
    if(!geometry.boundingBox)geometry.computeBoundingBox()
    if(!geometry.boundingSphere)geometry.computeBoundingSphere()
    const near=batch.close?new T.Sphere():null
    const tiles=new Map<string,number[]>()
    batch.transforms.forEach((m,i)=>{
      const e=m.elements
      const tile=Math.floor(e[12]/9)+'/'+Math.floor(e[14]/9)
      if(!tiles.has(tile))tiles.set(tile,[])
      tiles.get(tile)!.push(i)
      if(near)near.union(sphere.copy(geometry.boundingSphere!).applyMatrix4(m))
    })
    if(!index.has(batch.kind))index.set(batch.kind,[])
    for(const ids of tiles.values()){
      const box=new T.Box3(),xf=new Float32Array(ids.length*16),rgb=new Float32Array(ids.length*3)
      ids.forEach((id,i)=>{
        const m=batch.transforms[id]
        box.union(bounds.copy(geometry.boundingBox!).applyMatrix4(m))
        m.toArray(xf,i*16)
        batch.colors[id].toArray(rgb,i*3)
      })
      index.get(batch.kind)!.push({box:box.expandByScalar(.03),near,xf,rgb,pass:0})
    }
  }
  buckets.clear()
  const eye=new T.Frustum(),vp=new T.Matrix4()
  const sun=scene.children.find((o):o is T.DirectionalLight=>o instanceof T.DirectionalLight&&o.castShadow)
  const beam=scene.children.find((o):o is T.SpotLight=>o instanceof T.SpotLight&&o.castShadow)
  let headlights:T.Frustum|undefined
  const draws:Array<(p:T.Vector3,light?:T.Frustum)=>void>=[]
  for(const [kind,cells] of index){
    function stream(caster:boolean){
      const size=cells.reduce((n,c)=>n+(caster&&c.near?0:c.xf.length/16),0)
      if(!size)return
      const mesh=new T.InstancedMesh(geo[kind],materials[kind],size)
      mesh.name='Town '+kind+(caster?' (sun)':'')
      mesh.castShadow=caster;mesh.receiveShadow=true
      mesh.frustumCulled=false;mesh.visible=false
      mesh.setColorAt(0,new T.Color())
      const xf=mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      const rgb=mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
      let visible=0,total=0
      // The visible prefix is common to both passes. Offscreen buildings
      // casting shadows into the view are only submitted in the light pass.
      mesh.onBeforeShadow=()=>{mesh.count=total}
      mesh.onBeforeRender=()=>{mesh.count=visible}
      scene.add(mesh)
      function append(pass:number){
        for(const cell of cells)if(cell.pass===pass){
          xf.array.set(cell.xf,total*16)
          rgb.array.set(cell.rgb,total*3)
          total+=cell.xf.length/16
        }
      }
      return ()=>{
        total=0
        append(caster?2:1)
        visible=total
        if(caster)append(3)
        mesh.visible=total>0
        if(!total)return
        mesh.count=total
        xf.clearUpdateRanges();xf.addUpdateRange(0,total*16);xf.needsUpdate=true
        rgb.clearUpdateRanges();rgb.addUpdateRange(0,total*3);rgb.needsUpdate=true
      }
    }
    const lit=stream(true),plain=stream(false)
    draws.push((p,light)=>{
      let changeLit=false,changePlain=false
      for(const cell of cells){
        const {box,near}=cell
        const seen=(!near||near.distanceToPoint(p)<53)&&eye.intersectsBox(box)
        const cast=!near&&(light?.intersectsBox(box)||headlights?.intersectsBox(box))
        const pass=cast?(seen?2:3):(seen?1:0)
        if(pass===cell.pass)continue
        if(pass===1||cell.pass===1)changePlain=true
        if(pass>=2||cell.pass>=2)changeLit=true
        cell.pass=pass
      }
      if(changeLit)lit?.()
      if(changePlain)plain?.()
    })
  }
  // World matrices are now current, before Three uploads the instance buffers.
  scene.onBeforeRender=(_renderer,_scene,camera)=>{
    eye.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    sun?.shadow.updateMatrices(sun)
    if(beam?.visible)beam.shadow.updateMatrices(beam)
    headlights=beam?.visible?beam.shadow.getFrustum():undefined
    const light=sun?.shadow.getFrustum()
    for(const draw of draws)draw(camera.position,light)
  }
  let lastAccess:Access|undefined
  return {obstacles,update:(_p:T.Vector3,dusk:boolean,access:Access='later')=>{
    if(lastAccess!==access){
      lastAccess=access
      for(const {mesh,labels} of coveSigns){
        const mat=mesh.material as T.MeshStandardMaterial
        const map=mat.map as T.CanvasTexture
        const ctx=map.image.getContext('2d')!
        const color=access==='open'?'#23466a':access==='later'?'#603b24':'#782e22'
        ctx.fillStyle=color;ctx.fillRect(0,0,512,128)
        ctx.strokeStyle=ctx.fillStyle='#fff0cc';ctx.strokeRect(7,7,498,114)
        ctx.fillText(labels[access],256,69,466)
        map.needsUpdate=true
      }
    }
    glow.emissiveIntensity=dusk?4:1.42
    fixtures.mats.curtain.emissiveIntensity=dusk?.655:0
    fixtures.mats.beacon.emissiveIntensity=dusk?4:.48
    fixtures.mats.pane.emissiveIntensity=dusk?3.45:.13
  }}
}
