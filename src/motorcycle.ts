import * as T from 'three'
import {batch} from './bikes'
import type {Vehicle} from './fleet'

const steel=0x9ea3a6,black=0x202128,carbon=0x37393c
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// Loft closed elliptical sections from the headstock to the tail.
function shell(p:ReturnType<typeof batch>,tint:number,rows:number[][]){
  const vertices:T.Vector3[]=[],index:number[]=[]
  for(const [z,y,w,h] of rows){
    const start=vertices.length
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,n=start+i,m=start+(i+1)%24
      vertices.push(v(w*Math.cos(a),y+h*Math.sin(a),z))
      if(start)index.push(n-24,m-24,n,n,m-24,m)
    }
  }
  const g=new T.BufferGeometry().setFromPoints(vertices)
  g.setIndex(index);g.computeVertexNormals()
  p.append(g,tint)
}

export function fairing(p:ReturnType<typeof batch>,{id,color:c}:Vehicle,front:number,r:number){
  const scooter=id==='scooter',sport=id==='sport',cafe=id==='cafe'
  const leather=cafe?0x603825:black
  shell(p,c,[[.02,.58,0,0],[.12,.62,.176,.124],[.34,.66,.185,scooter?.186:.094],
    [.54,.71,.146,scooter?.148:.082],[.77,.762,.093,.046],[.814,.78,0,0]])
  shell(p,leather,[[-.064,.757,0,0],[.03,.754,.124,.044],[.21,.765,.166,.054],
    [.38,.809,.153,.045],[.55,.829,.108,.031],[.59,.827,0,0]])
  p.box(black,.209,.073,.082,0,.733,.755,.026)
  p.box(0xd41c12,.176,.043,.039,0,.74,.801,.017)
  p.box(black,.166,.18,.018,0,.63,.818,.008,-.36)
  p.box(0xe6e1d3,.142,.102,.017,0,.637,.831,.007,-.36)
  if(scooter){
    p.box(c,.381,.084,.55,0,.256,-.106,.037)
    p.box(carbon,.34,.022,.47,0,.305,-.105,.01)
    p.box(c,.43,.603,.136,0,.577,-.43,.064,.23)
    p.oval(c,.232,.109,.126,0,1.015,-.456)
  }else{
    shell(p,c,[[-.56,.727,0,0],[-.416,.762,.167,.119],[-.268,.767,.217,.158],
      [-.121,.741,.189,.139],[.053,.683,.123,.082],[.106,.661,0,0]])
    p.rail(steel,.054,v(0,.92,-.261),v(0,.932,-.261))
    p.box(black,.295,.324,.383,0,.464,-.061,.059)
    for(let i=0;i<8;i++)p.box(0x696963,.342,.012,.243,0,.458+i*.021,-.11,.005)
    if(sport)shell(p,c,[[-.518,.489,0,0],[-.377,.415,.216,.204],[-.203,.304,.212,.123],
      [.033,.245,.173,.051],[.21,.244,0,0]])
    if(!cafe){
      shell(p,c,[[-.824,.873,0,0],[-.73,.866,.167,.104],[-.615,.864,.237,.17],
        [-.482,.819,.238,.163],[-.31,.662,.16,.1],[-.26,.594,0,0]])
      p.box(0x183648,.338,.313,.051,0,1.06,-.579,.025,.59)
    }
  }
  const lampZ=scooter?-.566:cafe?-.62:-.776,lampY=scooter?1.02:.889
  p.rail(black,.106,v(0,lampY,lampZ+.15),v(0,lampY,lampZ))
  p.rail(steel,.099,v(0,lampY,lampZ),v(0,lampY,lampZ-.016))
  p.oval(0xfff0cf,.088,.088,.028,0,lampY,lampZ-.015)
  for(const s of [-1,1]){
    p.rail(steel,.013,v(.091*s,.977,-.47),v(.359*s,1.186,-.535))
    p.oval(black,.078,.046,.028,.368*s,1.196,-.545)
    p.oval(0x84959a,.067,.036,.009,.368*s,1.196,-.522)
    p.rail(black,.024,v(.098*s,.322,.64),v(.15*s,.675,.408))
    p.rail(0xbf7836,.031,v(.104*s,r+.12,front+.066),v(.114*s,.875,-.411))
    p.rail(carbon,.112,v(.148*s,.375,.026),v(.19*s,.375,.026))
    p.rail(steel,.024,v(.15*s,.27,.12),v(.276*s,.27,.12))
    p.rail(black,.011,v(.07*s,.71,.731),v(.179*s,.71,.749))
    p.oval(0xe88412,.038,.023,.024,.185*s,.71,.75)
    if(id==='rally'){
      p.box(0xdad7cc,.217,.317,.428,s*.286,.603,.482,.035)
      p.box(black,.226,.06,.444,s*.286,.744,.482,.018)
      p.box(0xc23219,.113,.029,.016,s*.286,.654,.699)
    }
  }
  const pipe=v(.218,.303,.252),end=v(.225,.494,.793)
  p.rail(steel,.032,v(.152,.338,-.217),pipe)
  p.rail(carbon,.073,pipe,end)
  p.rail(steel,.075,end,v(.225,.503,.82))
  p.rail(black,.054,v(.225,.503,.82),v(.225,.505,.825))
}

export function brakeDisc(w:T.Group,pedal:boolean){
  const p=batch(),x=pedal?.035:.072,r=pedal?.079:.125
  const ring=(a:number,b:number,color:number,offset:number)=>
    p.append(new T.RingGeometry(a,b,40).rotateY(Math.PI/2),color,x+offset)
  ring(.014,r*.74,carbon,0)
  ring(r*.74,r,steel,0)
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10
    p.append(new T.CircleGeometry(.004,6).rotateY(Math.PI/2),black,x+.001,r*.87*Math.sin(a),r*.87*Math.cos(a))
  }
  p.rail(steel,.024,v(-x,0,0),v(x+.012,0,0))
  const disc=p.add(w,.31,.69)
  disc.material.side=T.DoubleSide
}
