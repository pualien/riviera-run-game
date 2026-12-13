import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {ground,halfWidth,nearest,roads,side,type RoadName} from './roads'

// Overhead strings run along the promenade, out of the way of the two
// overhead route signs. The lamp posts are the same ones used by town().
function festoons(scene:T.Scene){
  const cable:T.BufferGeometry[]=[],sockets:T.BufferGeometry[]=[]
  const points:T.Vector3[]=[]
  const poles=roads.start.filter((_,i)=>i%11===5).map(p=>new T.Vector3(8.92,5.77,p.z-1))
  for(let i=1;i<poles.length;i++){
    const a=poles[i-1],b=poles[i]
    const arc=new T.QuadraticBezierCurve3(a,a.clone().lerp(b,.5).add(new T.Vector3(-.25,-2.62,0)),b)
    cable.push(new T.TubeGeometry(arc,22,.016,5))
    for(let j=1;j<17;j++){
      const p=arc.getPoint(j/17)
      sockets.push(new T.CylinderGeometry(.036,.042,.137,6).translate(p.x,p.y-.065,p.z))
      points.push(p.add(new T.Vector3(0,-.17,0)))
    }
  }
  const wires=new T.Mesh(mergeGeometries([...cable,...sockets]),new T.MeshStandardMaterial({color:0x282c24}))
  const filament=new T.MeshStandardMaterial({color:0xffe6bc,emissive:0xffac55,roughness:.27})
  const bulbs=new T.InstancedMesh(new T.SphereGeometry(.062,9,7),filament,points.length)
  const matrix=new T.Matrix4()
  points.forEach((v,i)=>bulbs.setMatrixAt(i,matrix.makeTranslation(v.x,v.y,v.z)))
  scene.add(wires,bulbs)
  return (dusk:boolean)=>{filament.emissiveIntensity=dusk?9.6:.04}
}

// A single sheet of geometry for the fallen leaves and salt grass in the
// joints. A wing on either side of the midrib catches light as the sun moves.
function verges(scene:T.Scene){
  const pos:number[]=[],colors:number[]=[],triangles:number[]=[]
  let seed=81257
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const color=new T.Color()
  function leaf(x:number,y:number,z:number,a:number,length:number,width:number,h:number,tint:number){
    const k=pos.length/3,dx=Math.sin(a),dz=Math.cos(a)
    const cx=x+dx*length*.46,cz=z+dz*length*.46
    pos.push(x,y,z,cx+dz*width,y+h*.63,cz-dx*width,cx,y+h*.68+.007,cz,
      cx-dz*width,y+h*.55,cz+dx*width,x+dx*length,y+h,z+dz*length)
    triangles.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3)
    color.setHex(tint).multiplyScalar(.62+rand()*.78)
    for(const light of [.41,1,.87,.79,1.14])colors.push(color.r*light,color.g*light,color.b*light)
  }
  const litter=[0x86552b,0x684122,0xb88541,0x646236,0xb5834b,0xbab393]
  for(const name of Object.keys(roads) as RoadName[]){
    const w=halfWidth(name)
    for(const p of roads[name]){
      if(p.z>188||p.z< -181||Math.abs(p.z+160)<2||rand()>.42)continue
      const dir=rand()<.5?-1:1
      const anchor=side(p,dir*w)
      if(nearest(anchor.x,anchor.z).distance<w-.22)continue
      const cluster=rand(),count=6+cluster**2*23
      for(let j=0;j<count;j++){
        const q=side(p,dir*(w+.07-rand()**2*.79))
        const along=rand()*2.9-1.45
        const x=q.x+Math.sin(p.heading)*along,z=q.z-Math.cos(p.heading)*along
        const n=nearest(x,z)
        const edge=n.distance-halfWidth(n.road)
        const y=ground(x,z)+.016+T.MathUtils.clamp((edge+.12)*.063,0,.043)
        const size=.033+.153*rand()**2
        leaf(x,y,z,rand()*6.28,size,size*.24,.013,litter[Math.floor(rand()*litter.length)])
      }
      if(cluster>.73)for(let j=0;j<31;j++){
        const x=anchor.x+rand()*.29-.146,z=anchor.z+rand()*.32-.16
        leaf(x,ground(x,z)+.013,z,rand()*6.28,rand()*.116,.008,.043+rand()*.141,rand()<.6?0x707535:0x99894a)
      }
    }
  }
  // Bougainvillea over the sea wall and around the openings between blocks.
  for(const [x,y,z,reach] of [[-53,6.68,10.32,2.1],[-51.68,6.71,4.63,1.63],[-52.42,6.63,7.52,2.04],
    [6,2.89,84.14,1.61],[-1.88,2.98,84.12,1.55],[-9.97,3.98,126.26,1.49],
    [-9.94,3.98,116.86,1.85],[-9.89,4.13,178.32,1.7],[-9.93,4.1,193,1.6]]){
    for(let i=0;i<32;i++){
      const angle=i*2.39996, radius=rand()*reach*.57
      const height=(.6+rand()*.49)*reach
      let prevX=x,prevY=y-.28,prevZ=z
      for(let j=0;j<21;j++){
        const q=j/21,a=rand()*6.28
        const px=x+Math.sin(angle)*(radius+.19)*Math.sqrt(q)+Math.cos(a)*.035
        const pz=z+Math.cos(angle)*(radius+.19)*Math.sqrt(q)+Math.sin(a)*.035
        const py=y+height*q-.11
        const dx=px-prevX,dz=pz-prevZ
        leaf(prevX,prevY,prevZ,Math.atan2(dx,dz),Math.hypot(dx,dz),.012,py-prevY,0x4d4727)
        prevX=px;prevY=py;prevZ=pz
        const bloom=q>.5&&rand()<.38
        leaf(px,py,pz,a,bloom?.09:.212,bloom?.047:.079,rand()*.147-.04,
          bloom?(rand()<.51?0xe54765:0xc52c55):(rand()<.48?0x425321:0x6a7c3a))
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(triangles);geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83}))
  mesh.receiveShadow=true
  scene.add(mesh)
}

export function promenade(scene:T.Scene){
  verges(scene)
  return festoons(scene)
}
