import * as T from 'three'

// Each simulation tick emits a pair of fans near the chines. Store the
// launch point and velocity in world space so droplets fall behind a turn.
export function bowSpray(scene:T.Scene){
  const perSide=36,frames=46,count=perSide*2*frames
  const geometry=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const velocity=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const launch=new T.BufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position);geometry.setAttribute('velocity',velocity);geometry.setAttribute('launch',launch)
  const clock={value:0},tint={value:1}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock,tint},
    vertexShader:`
      attribute vec3 velocity;
      attribute vec2 launch;
      uniform float clock;
      varying float mist,cloud;
      void main(){
        float age=clamp(clock-launch.x,0.,.77);
        vec3 p=position+velocity*age;
        p.y-=4.905*age*age;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        cloud=step(.73,fract(float(gl_VertexID)*.61803));
        float size=mix(23.+age*36.,112.+age*390.,cloud);
        gl_PointSize=clamp(size*launch.y/max(2.,-eye.z),1.,48.);
        mist=launch.y*(1.-smoothstep(.16,.59,age))*smoothstep(1.3,4.,-eye.z);
      }`,
    fragmentShader:`
      varying float mist,cloud;
      uniform float tint;
      void main(){
        vec2 delta=gl_PointCoord*2.-1.;
        float alpha=1.-smoothstep(0.,1.,dot(delta,delta));
        alpha*=mix(.67,.083*alpha,cloud);
        gl_FragColor=vec4(vec3(.81,.94,1.)*tint,alpha*mist);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const points=new T.Points(geometry,material)
  points.name='Bow spray';points.frustumCulled=points.visible=false
  scene.add(points)
  let last=-Infinity
  function reset(){
    launch.array.fill(0);last=-Infinity;points.visible=false
  }
  function emit(tick:number,x:number,y:number,z:number,heading:number,speed:number,scale:number,impact:number,steer:number){
    const power=T.MathUtils.smoothstep(speed,2,17)
    if(!power)return
    last=tick
    let seed=(tick+1)*19373
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const s=Math.sin(heading),c=Math.cos(heading)
    for(let i=0;i<2*perSide;i++){
      const side=i%2?1:-1,id=tick%frames*2*perSide+i
      const forward=(.2+random()*2.2)*scale,across=side*(1.15-.11*forward/scale)*scale
      const strength=power*(.87+.34*impact)*(1-.19*side*steer)
      const lateral=side*strength*(1.4+random()*4.1),carry=speed*(.21+.53*random())
      position.setXYZ(id,x+c*across+s*forward,y+.065,z+s*across-c*forward)
      velocity.setXYZ(id,c*lateral+s*carry,strength*(.75+2.67*random()),s*lateral-c*carry)
      launch.setXY(id,tick/60,(.3+.8*random())*strength)
    }
  }
  function update(tick:number,dusk:boolean){
    points.visible=tick-last<frames
    if(!points.visible)return
    clock.value=tick/60;tint.value=dusk?.33:1.04
    position.needsUpdate=velocity.needsUpdate=launch.needsUpdate=true
  }
  return {emit,update,reset,dispose(){scene.remove(points);geometry.dispose();material.dispose()}}
}
