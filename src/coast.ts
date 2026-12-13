import {gustGLSL} from './mediterranean'
import * as T from 'three'
import {seabirds} from './seabirds'
import {aircraft} from './aircraft'
import {ground,roads,side,nearest} from './roads'
import {headlands} from './headlands'
import type {Obstacle} from './types'

const tau=Math.PI*2
const {sin,cos,pow}=Math
function seed(n:number){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}

// Instanced feather palms. Each pinnate frond has a tapering rachis
// and two ranks of articulated leaflets. No transparent silhouettes.
function blade(pairs:number){
  const rand=seed(714)
  const p:number[]=[],uv:number[]=[],index:number[]=[],rgb:number[]=[]
  function vertex(t:number,x:number,dy:number,brightness:number){
    p.push(x,2.4*t-3.63*t*t+dy,t*3.47)
    uv.push(t,x)
    rgb.push(brightness,brightness,brightness*.91)
  }
  for(let i=0;i<=24;i++){
    const t=i/24,w=.034*(1-.82*t)
    vertex(t,-w,0,1.31);vertex(t,w,0,1.05)
    if(i){const k=i*2;index.push(k-2,k,k-1,k-1,k,k+1)}
  }
  const span=.86/pairs
  for(const d of [-1,1])for(let i=0;i<pairs;i++){
    const t=.07+i*span+rand()*span*.44
    const width=(.39+rand()*.24)*pow(sin(Math.PI*t),.68)
    const fall=.09+.26*rand(),sweep=.043+.084*rand(),light=.67+rand()*.58
    const k=p.length/3,twist=(rand()-.5)*.064
    // A broad root and bent tip catch different highlights when the wind changes.
    vertex(t,0,0,.62*light)
    vertex(t+span*1.07,0,0,.59*light)
    vertex(t+sweep*.38,d*width*.61,-fall*.31,.81*light)
    vertex(t+sweep*.38+span*.93,d*width*.61,-fall*.31+twist,light)
    vertex(t+sweep,d*width,-fall,light)
    index.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(index);geo.computeVertexNormals()
  return geo
}

export function palmRows(scene:T.Scene,wood:T.MeshStandardMaterial,elevation:(x:number,z:number)=>number,obstacles?:Obstacle[]){
  const roll=seed(35961)
  // Preserve the established trunk rotations and heights after removing the bark canvas.
  for(let i=0;i<48170;i++)roll()
  const leaves=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.87})
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  const breeze={value:0}
  const bend=(s:T.WebGLProgramParametersWithUniforms)=>{
    s.uniforms.swayTime=breeze
    s.vertexShader=gustGLSL+'uniform float swayTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float gust=seaBreeze(modelMatrix[3].xz,swayTime);
      float tip=sin(swayTime*3.1+modelMatrix[3].x+uv.x*4.+instanceMatrix[0].x*9.);
      transformed.y+=uv.x*uv.x*(.15*gust+.062*tip);
      transformed.x+=.085*uv.x*gust+.043*uv.y*tip;
    `)
  }
  depth.onBeforeCompile=bend
  leaves.onBeforeCompile=s=>{
    bend(s)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float transmission=max(dot(normal,-directionalLights[0].direction),0.);
      outgoingLight+=vec3(1.14,1.,.51)*diffuseColor.rgb*(.14+.93*transmission)*
        smoothstep(.7,5.,directionalLights[0].color.r);
      #include <opaque_fragment>
    `)
  }
  const pad=new T.MeshStandardMaterial({color:0x8c8271,roughness:.84})
  const trunk=new T.CylinderGeometry(.163,.265,1,13,22)
  const positions=trunk.attributes.position
  for(let i=0;i<positions.count;i++){
    const y=positions.getY(i)+.5
    const taper=1+.41*Math.pow(y,6)+.37*pow(1-y,14)+.046*sin(y*136)
    positions.setXYZ(i,positions.getX(i)*taper+.52*y*y,positions.getY(i),positions.getZ(i)*taper+.12*sin(y*5))
  }
  trunk.computeVertexNormals()
  const crown=blade(42),farCrown=blade(13)
  const base=new T.CylinderGeometry(.52,.56,.14,18)
  const fan=new T.Object3D(),color=new T.Color()
  function palms(places:number[][]){
    const stems=new T.InstancedMesh(trunk,wood,places.length)
    const collars=new T.InstancedMesh(base,pad,places.length)
    const count=38
    for(const mesh of [stems,collars]){
      mesh.castShadow=mesh.receiveShadow=true
      scene.add(mesh)
    }
    const p=new T.Object3D()
    places.forEach(([x,z,height],i)=>{
      const y=elevation(x,z),twist=tau*roll()
      p.rotation.y=twist;p.position.set(x,y+.05,z);p.scale.setScalar(1)
      p.updateMatrix();collars.setMatrixAt(i,p.matrix)
      p.scale.y=height
      p.position.y=y+height*.5;p.updateMatrix();stems.setMatrixAt(i,p.matrix)
      obstacles?.push({x,y:y+1.9,z,w:.55,h:3.8,d:.55})
      const top=new T.Vector3(.52,.5,.12*sin(5)).applyMatrix4(p.matrix)
      const levels=new T.LOD()
      levels.position.copy(top)
      const fans=new T.InstancedMesh(crown,leaves,count)
      for(let j=0;j<count;j++){
        const life=j/(count-1),a=2.39996*j+twist
        fan.position.set(0,-life*.33,0)
        const reach=(.68+.46*sin(life*Math.PI)+roll()*.31)*Math.min(1,height/6)
        fan.scale.set(reach*(.88+roll()*.33),reach,reach)
        fan.rotation.set(-1.39+life*2.22+roll()*.37,a,(roll()-.5)*1.17,'YXZ')
        fan.updateMatrix();fans.setMatrixAt(j,fan.matrix)
        color.set(life>.86?0x916d3d:life>.68?0x37452a:life>.24?0x44582a:0x718445)
        fans.setColorAt(j,color.multiplyScalar(.59+roll()*.68))
      }
      const far=new T.InstancedMesh(farCrown,leaves,count)
      far.instanceMatrix=fans.instanceMatrix;far.instanceColor=fans.instanceColor
      for(const mesh of [fans,far]){
        mesh.customDepthMaterial=depth
        mesh.castShadow=mesh.receiveShadow=true
      }
      levels.addLevel(fans,0);levels.addLevel(far,47,.12)
      scene.add(levels)
    })
  }
  return {palms,roll,breeze}
}

export function coastline(scene:T.Scene,obstacles:Obstacle[],wood=new T.MeshStandardMaterial({roughness:.92})){
  headlands(scene,seed(9281))
  const fly=seabirds(scene),flights=aircraft(scene)
  const {palms,roll,breeze}=palmRows(scene,wood,ground,obstacles)
  palms([[8.22,193.5,8.35],[8.35,170,9],[8.36,147.2,7.77],[8.07,128.8,7.36],[-8.37,119,8.5],[-8.52,140,9.7]])
  palms([[10.12,-172.7,7.45],[-10.54,-168.7,8.8],[-10.34,-190,6.2],[10.27,-149.5,8.75]])
  const row=roads.waterfront.filter((p,i)=>i%16===7&&p.s>18&&p.s<329)
  for(let j=0;j<row.length;j+=4){
    palms(row.slice(j,j+4).map(p=>{const q=side(p,8.28);return [q.x,q.z,6.4+roll()*3]}))
  }
  palms([[-4.5,91.73,8.4],[8.32,88.6,7.88],[-36.5,54.67,7.5],[-16.72,-43.05,9.55]].filter(([x,z])=>nearest(x,z).distance>6.8))
  return (time:number)=>{breeze.value=time;fly(time);flights(time)}
}
