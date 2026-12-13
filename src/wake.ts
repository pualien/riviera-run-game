import * as T from 'three'
import {swell} from './tide'

// Each pair of vertices follows a past contact with the water. As the
// disturbed water spreads, the two outer crests outrun the foam in between.
export type Track={x:number,z:number,heading:number,speed:number}
export function wake(parent:T.Object3D,name:string,width:number,spread:number,level=(x:number,z:number,t:number)=>swell(x,z,t)-1.24){
  const count=26
  const pos=new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(count*4),2).setUsage(T.DynamicDrawUsage)
  const energy=new T.BufferAttribute(new Float32Array(count*2),1).setUsage(T.DynamicDrawUsage)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',pos)
  geometry.setAttribute('uv',uv)
  geometry.setAttribute('energy',energy)
  const indices:number[]=[]
  for(let i=2;i<count*2;i+=2)indices.push(i-2,i-1,i,i,i-1,i+1)
  geometry.setIndex(indices)
  const clock={value:0},color={value:new T.Color()}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock,color},
    vertexShader:`
      attribute float energy;
      varying vec2 offset;
      varying vec2 sea;
      varying float strength;
      void main(){
        offset=uv; sea=position.xz; strength=energy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec3 color;
      varying vec2 offset;
      varying vec2 sea;
      varying float strength;
      void main(){
        float ripple=sin(sea.y*7.+sea.x*4.+clock*2.7)*sin(sea.x*9.-clock*4.+sea.y*2.);
        float flecks=sin(sea.x*21.+sea.y*9.+ripple*3.)*sin(sea.y*17.-clock*3.);
        flecks+=.38*sin(sea.x*49.-sea.y*37.+clock*4.)*sin(sea.y*53.+ripple*5.);
        float u=abs(offset.x)+ripple*.071;
        float edges=1.-smoothstep(.01,.17,abs(u-.718));
        float churn=(1.-smoothstep(.04,.84,u))*(1.-offset.y);
        float foam=(edges*.68+churn*.84)*smoothstep(-.45,.65,flecks+.45*ripple+.19);
        gl_FragColor=vec4(color,foam*(1.-offset.y)*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name;mesh.visible=mesh.frustumCulled=false
  parent.add(mesh)
  return (time:number,dusk:boolean,sample:(i:number)=>Track|undefined)=>{
    clock.value=time;color.value.setScalar(dusk?.23:1.04)
    let rows=0,active=false
    for(let i=0;i<count;i++){
      const p=sample(i)
      if(!p)break
      const f=i/(count-1),w=width+spread*f
      const dx=Math.cos(p.heading)*w,dz=Math.sin(p.heading)*w
      for(let j=0;j<2;j++){
        const side=j*2-1,id=i*2+j
        const x=p.x+side*dx,z=p.z+side*dz
        pos.setXYZ(id,x,.033+level(x,z,time),z)
        uv.setXY(id,side,f)
        energy.setX(id,p.speed)
      }
      if(p.speed>.01)active=true
      rows++
    }
    mesh.visible=active&&rows>1
    if(mesh.visible){
      geometry.setDrawRange(0,(rows-1)*6)
      pos.needsUpdate=uv.needsUpdate=energy.needsUpdate=true
    }
  }
}
