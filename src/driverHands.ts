import * as T from 'three'
import {batch} from './bikes'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const skin=0xb87552,knuckle=0xb16a49,dark=0x28252a

// Local grip axis is Y, thumb up, driver on +Z. One cross section per
// knuckle, with a tighter bend at the distal joint and a rounded fingertip.
function digit(path:number[][],radius:number){
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>v(x,y,z)))
  const g=new T.TubeGeometry(curve,24,radius,12)
  const pos=g.attributes.position
  for(let i=0;i<=24;i++){
    const t=i/24,p=curve.getPointAt(t)
    const size=(1.08-.21*t+.056*Math.cos(4*Math.PI*t))*Math.sqrt(Math.min(1,(1-t)*10))
    for(let j=0;j<=12;j++){
      const n=i*13+j
      pos.setXYZ(n,p.x+(pos.getX(n)-p.x)*size,p.y+(pos.getY(n)-p.y)*size,p.z+(pos.getZ(n)-p.z)*size)
    }
  }
  g.computeVertexNormals()
  return g
}

// Oval sections from the knuckles to the cuff. The ridge over each tendon
// fades toward the wrist, where the forearm can move independently.
function palm(){
  const profile=[
    [-.013,.023,.003,.027,.004],[0,.024,0,.041,.013],[.016,.021,-.001,.045,.019],
    [.031,.019,-.002,.044,.022],[.044,.019,-.004,.041,.022],
    [.061,.02,-.007,.036,.021],[.076,.022,-.011,.031,.022],[.093,.023,-.014,.03,.027],
    [.111,.023,-.014,.032,.031],[.131,.023,-.014,.034,.033]
  ]
  const points:T.Vector3[]=[],index:number[]=[]
  for(const [z,x,y,h,w] of profile){
    const start=points.length
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,n=start+i,m=start+(i+1)%32
      const tendon=.0014*Math.cos(Math.sin(a)*13)*Math.max(0,1-z/.084)*Math.max(0,Math.cos(a))
      points.push(v(x+w*Math.cos(a)+tendon,y+h*Math.sin(a),z))
      if(start)index.push(n-32,m-32,n,n,m-32,m)
    }
  }
  const g=new T.BufferGeometry().setFromPoints(points)
  g.setIndex(index);g.computeVertexNormals()
  return g
}

function hand(){
  const p=batch()
  p.append(palm(),skin)
  const palmCount=p.vertexCount()
  for(let i=0;i<4;i++){
    const y=.031-i*.0206,r=[.0106,.011,.0101,.009][i]
    const reach=[1,1.08,.96,.78][i]
    p.append(digit([[.027,y,.015],[.027,y,-.002],[.019,y,-.021],[.001,y,-.027],
      [-.017*reach,y,-.019],[-.024*reach,y,-.005],[-.022*reach,y,.009]],r),skin)
    p.oval(knuckle,.011,r,.013,.027,y,.002)
    p.oval(0xd59a79,.0025,r*.61,.006,-.031*reach,y,-.001)
  }
  p.append(digit([[.019,.005,.056],[-.001,.02,.042],[-.016,.031,.026],
    [-.026,.041,.012],[-.024,.049,-.006],[-.018,.051,-.015]],.014),skin)
  p.append(new T.SphereGeometry(1,16,10).scale(.003,.008,.01).rotateY(-.22),0xdca88c,-.035,.051,-.004)
  p.oval(skin,.022,.023,.028,.009,.014,.036)
  const mesh=p.add(new T.Group(),.58,.015)
  mesh.name='Gripping hand'
  mesh.material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 handP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      handP=position;`)
    s.fragmentShader='varying vec3 handP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float pores=fract(sin(dot(floor(handP*1340.),vec3(3.41,7.36,5.29)))*4123.);
      float nearSkin=1.-smoothstep(.0007,.002,length(fwidth(handP)));
      float joints=1.-smoothstep(.0,.018,abs(handP.z));
      diffuseColor.rgb*=vec3(1.,1.-.092*joints,1.-.084*joints)*(1.+.17*(pores-.5)*nearSkin);
      diffuseColor.rgb*=.72+.28*smoothstep(.017,.036,length(handP.xz));`)
  }
  // Bend the final palm rings into the sleeve. The joint is continuous
  // even when one hand crosses the top of the rim at steering lock.
  const {position,normal}=mesh.geometry.attributes
  const rest=position.array.slice(0,palmCount*3),normals=normal.array.slice(0,palmCount*3)
  const pivot=v(.022,-.012,.084),axis=v(0,0,1),point=new T.Vector3()
  const rotation=new T.Quaternion(),blend=new T.Quaternion()
  function bend(toward:T.Vector3){
    rotation.setFromUnitVectors(axis,toward)
    for(let i=0;i<palmCount;i++){
      const z=rest[3*i+2]
      if(z<=.061)continue
      blend.identity().slerp(rotation,T.MathUtils.smoothstep(z,.061,.103))
      point.fromArray(rest,i*3).sub(pivot).applyQuaternion(blend).add(pivot)
      position.setXYZ(i,point.x,point.y,point.z)
      point.fromArray(normals,i*3).applyQuaternion(blend)
      normal.setXYZ(i,point.x,point.y,point.z)
    }
    position.needsUpdate=normal.needsUpdate=true
  }
  return {mesh,bend}
}

const armAxis=v(0,1,0)
// Keep the elbow below the seat's eye point while each wrist tracks the
// moving control. The cuffs rotate about the wrist, not the steering column.
export function grip(parent:T.Group,control:T.Object3D,side:number,position:T.Vector3,elbow:T.Vector3,twist=0){
  const {mesh:fist,bend}=hand()
  fist.position.copy(position)
  fist.rotation.z=twist
  fist.scale.x=side
  control.add(fist)
  const sleeve=new T.Group()
  parent.add(sleeve)
  const rings=[[.034,.044],[.036,.054],
    [.038,.068],[.036,.073],[.045,.082],[.047,.096],[.045,.103],[.052,.124],[.047,.135],
    [.054,.158],[.052,.177],[.057,.211],[.06,.312],[.058,.42]]
  const fabric=new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),32)
  const cloth=new T.Mesh(fabric,new T.MeshStandardMaterial({roughness:.82}))
  cloth.name='Courier sleeve'
  sleeve.add(cloth)
  const cuff=batch()
  cuff.append(new T.CylinderGeometry(.039,.039,.037,32),dark,0,.055)
  for(const y of [.041,.071])cuff.append(new T.TorusGeometry(.039,.0013,6,36).rotateX(Math.PI/2),0x72695e,0,y)
  if(side<0){
    // Steel wristwatch, caseback and a recessed black dial.
    const orient=(g:T.BufferGeometry)=>g.rotateX(-Math.PI/2)
    const at=(d:number)=>v(0,.056,-d)
    const place=(r:number,d:number,c:number)=>{
      const q=at(d)
      cuff.append(orient(new T.CylinderGeometry(r,r,.004,36)),c,q.x,q.y,q.z)
    }
    place(.023,.04,0x939597);place(.019,.0423,0x15222e)
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,q=at(.045)
      const dir=v(Math.sin(a),Math.cos(a),0)
      cuff.rail(0xfaf0cf,.0007,q.clone().addScaledVector(dir,.014),q.clone().addScaledVector(dir,.017))
    }
    const hub=at(.045)
    cuff.rail(0xf2eee3,.001,hub,hub.clone().add(v(.011,-.005,0)))
    cuff.rail(0xf2eee3,.001,hub,hub.clone().add(v(-.008,-.004,0)))
  }
  cuff.add(sleeve,.56,.07)
  const inverse=new T.Matrix4(),target=new T.Vector3()
  return (jacket:string)=>{
    cloth.material.color.set(jacket||'#943e24')
    fist.updateWorldMatrix(true,false)
    inverse.copy(parent.matrixWorld).invert()
    sleeve.position.set(.022,-.012,.084).applyMatrix4(fist.matrixWorld).applyMatrix4(inverse)
    target.subVectors(elbow,sleeve.position)
    sleeve.quaternion.setFromUnitVectors(armAxis,target.normalize())
    inverse.multiply(fist.matrixWorld).invert()
    bend(target.transformDirection(inverse))
  }
}
