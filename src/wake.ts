import * as T from 'three'
import {swell} from './tide'

// Each row of vertices follows a past contact with the water. As the
// disturbed water spreads, the two outer crests outrun the foam in between.
export type Track={x:number,z:number,heading:number,speed:number,time?:number}
export function wake(parent:T.Object3D,name:string,width:number,spread:number,level=(x:number,z:number,t:number)=>swell(x,z,t)-1.24,segments=1){
  const count=26,columns=segments+1
  const pos=new T.BufferAttribute(new Float32Array(count*columns*3),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(count*columns*2),2).setUsage(T.DynamicDrawUsage)
  const energy=new T.BufferAttribute(new Float32Array(count*columns),1).setUsage(T.DynamicDrawUsage)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',pos)
  geometry.setAttribute('uv',uv)
  geometry.setAttribute('energy',energy)
  const indices:number[]=[]
  for(let i=1;i<count;i++)for(let j=0;j<segments;j++){
    const a=(i-1)*columns+j,b=a+columns
    indices.push(a,a+1,b,b,a+1,b+1)
  }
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
      float churnNoise(vec2 p){
        vec2 cell=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec4 n=dot(cell,vec2(1.,157.))+vec4(0.,1.,157.,158.);
        vec4 v=fract(sin(mod(n,8191.))*15437.21);
        return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
      }
      void main(){
        vec2 p=sea*1.76;
        float eddy=churnNoise(p+clock*.33);
        vec2 q=sea*6.3+vec2(1.7,-2.1)*eddy;
        float bubbles=churnNoise(q+clock*.87);
        float grain=churnNoise(q*3.1-clock*.6);
        float u=abs(offset.x)+.19*(eddy-.5)+.095*(bubbles-.5);
        float edges=1.-smoothstep(.012,.205,abs(u-.718));
        float jet=(1.-smoothstep(.01,.78,u))*(1.-offset.y);
        float froth=smoothstep(.22,.79,.34*eddy+.39*bubbles+.27*grain);
        float foam=(edges*.82+jet*.91)*(.29+.78*froth);
        gl_FragColor=vec4(color*mix(vec3(.39,.73,.77),vec3(1.),froth),
          min(.94,foam*(1.-offset.y)*strength));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name;mesh.visible=mesh.frustumCulled=false
  parent.add(mesh)
  function draw(time:number,dusk:boolean,sample:(i:number)=>Track|undefined,scale=1){
    clock.value=time;color.value.setScalar(dusk?.23:1.04)
    let rows=0,active=false
    for(let i=0;i<count;i++){
      const p=sample(i)
      if(!p)break
      // Width follows the age of a contact, even between recorded rows.
      const f=p.time===undefined?i/(count-1):T.MathUtils.clamp((time-p.time)*15/(count-1),0,1)
      const w=width*scale+spread*f
      const dx=Math.cos(p.heading)*w,dz=Math.sin(p.heading)*w
      for(let j=0;j<columns;j++){
        const side=j*2/segments-1,id=i*columns+j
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
      geometry.setDrawRange(0,(rows-1)*6*segments)
      pos.needsUpdate=uv.needsUpdate=energy.needsUpdate=true
    }
  }
  return Object.assign(draw,{dispose(){parent.remove(mesh);geometry.dispose();material.dispose()}})
}
