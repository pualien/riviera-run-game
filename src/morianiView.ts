import * as T from 'three'
import {imperia,tileKey} from './imperia'
import {pavementHeight} from './streetPaving'
import type {Plant} from './rivieraLandscape'
import type {surfaces} from './surfaces'

type Point={x:number,z:number,s:number}
type Pieces=[T.Matrix4,number][]
// Comune di Imperia, Via Moriani and Commons 52673965. The masonry,
// rail spacing and planting are modelled from the reference photographs.
export function morianiView(group:T.Group,key:number,pots:Plant[],tex:Awaited<ReturnType<typeof surfaces>>,late:{value:number},small:boolean){
  const walk=imperia.promenade
  const stone:Pieces=[],iron:Pieces=[],caps:Pieces=[],glass:Pieces=[],rocks:Pieces=[]
  const positions:number[]=[],colors:number[]=[],uv:number[]=[],leaves:number[]=[],greens:number[]=[]
  const ground=(p:Point)=>pavementHeight(imperia,p.x,p.z)+walk.rise(p.s)+.026
  const noise=(s:number)=>Math.abs(Math.sin(s*72.018)*7652)%1
  let index=0
  for(const {a,b,n,at} of walk.spans)for(let i=0;i<n;i++,index++){
    const center=at((i+.5)/n,0)
    if(tileKey(center.x,center.z)!==key)continue
    const l=(b.s-a.s)/n,x=(b.x-a.x)/(b.s-a.s),z=(b.z-a.z)/(b.s-a.s)
    const p=(u:number,d:number)=>at((i+u)/n,d)
    const h0=ground(p(0,0)),h1=ground(p(1,0)),y=(u:number)=>h0+(h1-h0)*u
    function box(out:Pieces,u:number,d:number,h:number,w:number,t:number,depth:number,color:number){
      const q=p(u,d)
      out.push([new T.Matrix4().makeRotationY(-Math.atan2(z,x)).scale(new T.Vector3(w,t,depth)).setPosition(q.x,y(u)+h,q.z),color])
    }
    function beam(out:Pieces,d:number,h:number,t:number,depth:number,color:number,extra=.012){
      const q=p(0,d),r=p(1,d),dx=r.x-q.x,dz=r.z-q.z,m=1+extra/Math.max(.05,Math.hypot(dx,dz))
      out.push([new T.Matrix4().set(dx*m,0,-z*depth,(q.x+r.x)/2,(h1-h0)*m,t,0,y(.5)+h,dz*m,0,x*depth,(q.z+r.z)/2,0,0,0,1),color])
    }
    // Shared mitered edges at the bends, staggered joints in the limestone.
    beam(stone,0,-2.015,4,3.14,0x9d9586,.17)
    const courses=Math.ceil(l/.43)
    for(let k=0;k<courses;k++){
      const left=k%2?-.74:-1.57
      for(let d=left-.83;d<1.57;d+=.83){
        const lo=Math.max(-1.57,d)+.003,hi=Math.min(1.57,d+.83)-.003
        if(hi<=lo)continue
        const start=(k+.008)/courses,end=(k+.992)/courses
        const c=new T.Color(0xffefd7).multiplyScalar(.79+.32*noise(index+3*d+k))
        for(const [u,v] of [[start,lo],[start,hi],[end,hi],[start,lo],[end,hi],[end,lo]]){
          const q=p(u,v)
          positions.push(q.x,y(u),q.z);colors.push(c.r,c.g,c.b);uv.push(q.s*.49,v*.49)
        }
      }
    }
    beam(caps,1.426,.061,.14,.278,0xb4a18c)
    beam(iron,1.43,1.044,.065,.073,0xcac6b9)
    for(const h of [.22,.92])beam(iron,1.43,h,.034,.036,0x92613b)
    const count=Math.ceil(Math.hypot(p(1,1.43).x-p(0,1.43).x,p(1,1.43).z-p(0,1.43).z)/(small?.19:.115))
    for(let j=1;j<count;j++)box(iron,j/count,1.43,.57,.022,.86,.025,0xa26b39)
    for(const u of b.s===walk.length&&i===n-1?[0,1]:[0]){
      box(caps,u,1.43,.54,.277,1.08,.29,0xe3cfb6)
      for(const h of [.32,.66,1.06])box(caps,u,1.43,h,.287,.022,.302,0x937e69)
      box(caps,u,1.43,1.13,.36,.115,.37,0xf4e7cd)
    }
    beam(stone,-1.96,-1.38,4.81,.81,0xd4bea1,.38)
    const q=p(.5,-1.98)
    if(index%3!==1)pots.push([q.x,y(.5)+.89,q.z,.32+noise(index)*.46,.64+noise(index*.6)*.44,index%5?'shrub':'flowers'])
    if(index%3===1){
      for(let j=0;j<21;j++){
        const a=j*2.4,r=.28+.64*j/21,h=1.27-j*.045,dx=Math.sin(a),dz=Math.cos(a)
        const v=(t:number,w:number,f:number)=>[q.x+r*t*dx+w*dz,y(.5)+1+f,q.z+r*t*dz-w*dx]
        const base=v(0,0,0),tip=v(1,0,h),mid=v(.5,0,h*.76)
        const c=new T.Color(j%2?0x628065:0x688774)
        for(const side of [-1,1]){
          const edge=v(.43,.089*side,h*.56)
          for(const pt of [base,mid,edge,edge,mid,tip]){
            leaves.push(...pt)
            const f=pt===base?.35:pt===tip?1.38:1
            greens.push(c.r*f,c.g*f,c.b*f)
          }
        }
      }
    }
    if(walk.benches.some(s=>Math.abs(center.s-s)<.001)){
      for(const side of [-1,1]){
        const u=.5+side*.64/l
        box(iron,u,-1.22,.215,.062,.46,.39,0x293d37)
        box(iron,u,-1.43,.64,.055,.69,.059,0x293d37)
      }
      for(let j=0;j<5;j++){
        box(caps,.5,-1.4+j*.096,.46,1.77,.05,.083,0x345f4b)
        box(caps,.5,-1.384,.56+j*.096,1.77,.081,.05,0x365746)
      }
    }
    if(index%9===1&&index%13!==6){
      for(const [h,w,t] of [[.23,.15,.46],[1.53,.067,2.7],[2.84,.22,.11],[3.32,.42,.085],[3.41,.2,.11],[3.5,.06,.105]])
        box(iron,.5,-1.416,h,w,t,w,0x233434)
      box(glass,.5,-1.416,3.073,.251,.375,.251,0xffdea1)
      for(const side of [-1,1])for(const end of [-1,1])box(iron,.5+side*.127/l,-1.416+end*.127,3.075,.022,.39,.022,0x233434)
    }
    if(center.s>47&&center.s<448){
      for(let j=0;j<(small?4:8);j++){
        const k=index*10+j,d=3.4+noise(k)*10.7,r=p(.5,d),size=.88+noise(k+.3)*1.18
        rocks.push([new T.Matrix4().makeRotationY(k).scale(new T.Vector3(size,size*.52,size*.84))
          .setPosition(r.x,.89+(d<5?.19*walk.rise(r.s):0),r.z),[0xad9a7f,0x897a68,0x71665a][k%3]])
      }
    }
  }
  if(!positions.length)return
  function pieces(list:Pieces,material:T.Material,geometry:T.BufferGeometry=new T.BoxGeometry()){
    const mesh=new T.InstancedMesh(geometry,material,list.length)
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))})
    mesh.castShadow=mesh.receiveShadow=true
    mesh.addEventListener('dispose',()=>{
      geometry.dispose()
      if(material!==tex.stone)material.dispose()
    })
    group.add(mesh)
  }
  pieces(stone,tex.stone)
  pieces(caps,new T.MeshStandardMaterial({map:tex.wall.map,roughness:.82}))
  pieces(iron,new T.MeshStandardMaterial({metalness:.48,roughness:.38}))
  pieces(rocks,new T.MeshStandardMaterial({map:tex.stone.map}),new T.DodecahedronGeometry(1,0))
  const bulb=new T.MeshStandardMaterial({emissive:0xffb051})
  bulb.onBeforeRender=()=>{bulb.emissiveIntensity=.1+late.value*2}
  pieces(glass,bulb)
  function surface(vertices:number[],tints:number[],floor:boolean){
    if(!vertices.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
    if(floor)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.computeVertexNormals()
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:floor?tex.wall.map:null})
    if(floor)mat.onBeforeRender=()=>{mat.roughness=.83-.53*tex.wet.value}
    const mesh=new T.Mesh(geo,mat)
    mesh.userData.ownMaterial=true;mesh.receiveShadow=true;mesh.castShadow=!floor
    group.add(mesh)
  }
  surface(positions,colors,true);surface(leaves,greens,false)
}
