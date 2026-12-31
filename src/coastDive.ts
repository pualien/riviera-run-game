import * as T from 'three'
import type {Visit} from './imperia'
import type {loadPeople} from './models'

const bed=(x:number,z:number)=>-8.3+.32*Math.sin(x*.67+z*.51)+.26*Math.cos(z*.94)+.16*Math.sin(x*1.35)
const noise=(i:number)=>Math.abs(Math.sin(i*734.27)*57433.332)%1

export function diveView(models:Awaited<ReturnType<typeof loadPeople>>){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.04,52)
  scene.fog=new T.FogExp2(0x176577,.079)
  scene.background=new T.Color(0x176577)
  const swimmer=models.person('courier')
  scene.add(swimmer.root)
  scene.add(new T.HemisphereLight(0xbdeff0,0x35615d,2.1))
  const sun=new T.DirectionalLight(0xdff9ef,2.35)
  sun.position.set(6,15,4);scene.add(sun)
  const bottom=new T.PlaneGeometry(90,90,120,120).rotateX(-Math.PI/2)
  const surface=new T.MeshStandardMaterial({color:0xbba77d,roughness:.96})
  const clock={value:0}
  surface.onBeforeCompile=shader=>{
    shader.uniforms.uSeconds=clock
    shader.fragmentShader='uniform float uSeconds;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvBed = (vec4(-vViewPosition,0.0)*viewMatrix).xz+cameraPosition.xz;
      float c = sin(uvBed.x*3.1+sin(uvBed.y*2.7+uSeconds)) + cos(uvBed.y*2.4+sin(uvBed.x*1.6-uSeconds*.55));
      diffuseColor.rgb *= vec3(.51,.83,.76) * (.8+.92*pow(max(0.,1.-abs(c)*.72),9.));
    `)
  }
  const seaBed=new T.Mesh(bottom,surface)
  const roof=new T.Mesh(new T.PlaneGeometry(110,110).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0x79c6be}))
  const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial({color:0x708374,roughness:.96}),441)
  const stamp=new T.Object3D()
  let cx=Infinity,cz=Infinity
  function patch(x:number,z:number){
    if(Math.abs(x-cx)<6&&Math.abs(z-cz)<6)return
    cx=Math.round(x/4)*4;cz=Math.round(z/4)*4
    seaBed.position.set(cx,0,cz);roof.position.set(cx,0,cz)
    const p=bottom.attributes.position
    for(let i=0;i<p.count;i++)p.setY(i,bed(cx+p.getX(i),cz+p.getZ(i)))
    p.needsUpdate=true;bottom.computeVertexNormals()
    for(let i=0;i<441;i++){
      const u=cx+4*(i%21-10),w=cz+4*(Math.floor(i/21)-10),seed=u+177*w
      const a=u+noise(seed)*3,b=w+noise(seed+1)*3,k=.07+noise(seed+2)**3*1.21
      stamp.position.set(a,bed(a,b),b)
      stamp.scale.set(1.34*k,.65*k,k);stamp.rotation.set(.16,seed,.3)
      stamp.updateMatrix();stones.setMatrixAt(i,stamp.matrix)
    }
    stones.instanceMatrix.needsUpdate=true;stones.computeBoundingSphere()
  }
  const fishGeo=new T.SphereGeometry(1,14,9)
  const fish=new T.InstancedMesh(fishGeo,new T.MeshStandardMaterial({color:0x94a9a7,metalness:.4,roughness:.3}),40)
  const tails=new T.InstancedMesh(new T.ConeGeometry(.071,.13,3).rotateX(-Math.PI/2),fish.material,40)
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,6,5),new T.MeshBasicMaterial({color:0xc2ffff,transparent:true,opacity:.36}),32)
  for(const a of [fish,tails,bubbles])a.frustumCulled=false
  scene.add(roof,seaBed,stones,fish,tails,bubbles)
  const centre=new T.Vector3()
  return {scene,camera,update(v:Visit,dt:number,yaw:number,aspect:number,reduced:boolean){
    const {x,z,heading,speed}=v.foot,d=v.town!.depth!,time=v.tick/60
    clock.value=reduced?0:time
    patch(x,z)
    swimmer.root.position.set(x,-d-1.22,z);swimmer.root.rotation.y=-heading
    swimmer.update(dt,speed,'idle',0,undefined,1)
    camera.aspect=aspect;camera.updateProjectionMatrix()
    camera.position.set(x-3.85*Math.sin(yaw),Math.min(-.24,-d+.68),z+3.85*Math.cos(yaw))
    camera.lookAt(x,-d-.48,z)
    for(let i=0;i<40;i++){
      const a=time*.18+i*.052,k=noise(i+1)
      const u=Math.round(x/28)*28+Math.sin(a)*9+k*4,w=Math.round(z/28)*28+Math.cos(a)*8+3*noise(i+9)
      stamp.position.set(u,-3-2.7*noise(i+4)+Math.sin(a*4)*.36,w)
      stamp.rotation.set(0,a-Math.PI/2,0)
      stamp.scale.set(.041,.062,.197);stamp.updateMatrix();fish.setMatrixAt(i,stamp.matrix)
      stamp.translateZ(.207);stamp.scale.set(1,1,1);stamp.rotation.y+=.36*Math.sin(16*time+i)
      stamp.updateMatrix();tails.setMatrixAt(i,stamp.matrix)
    }
    for(let i=0;i<32;i++){
      const r=(i*.618+time*.33)%1
      centre.set(x+.21*Math.sin(i+time+r),-d+.13+r*2.9,z+.22*Math.cos(i-time))
      stamp.position.copy(centre);stamp.scale.setScalar(.009+.021*r);stamp.updateMatrix()
      bubbles.setMatrixAt(i,stamp.matrix)
    }
    for(const a of [fish,tails,bubbles])a.instanceMatrix.needsUpdate=true
  },dispose(){
    for(const m of [seaBed,roof,stones,fish,tails,bubbles]){
      if(m instanceof T.InstancedMesh)m.dispose()
      m.geometry.dispose();if(m!==tails)m.material.dispose()
    }
  }}
}
