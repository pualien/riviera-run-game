import * as T from 'three'

// Meter linear radiance before bloom and tone mapping. Keep both the
// reduction and the previous frame on the GPU, with no CPU readback.
export function lightMeter(source:T.Texture,vertexShader:string){
  const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
  const uniforms={source:{value:source},previous:{value:targets[1].texture},elapsed:{value:0},resetMeter:{value:true},warmth:{value:0}}
  const mat=new T.ShaderMaterial({
    uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,
    fragmentShader:`
      uniform sampler2D source,previous;
      uniform float elapsed;
      uniform bool resetMeter;
      uniform float warmth;
      void main(){
        float sum=0.,total=0.,bright=0.;
        for(int i=0;i<96;i++){
          vec2 uv=(vec2(i%12,i/12)+.5)/vec2(12.,8.);
          vec2 offset=uv-vec2(.5,.46);
          float weight=exp(-8.*dot(offset,offset));
          vec3 color=texture2D(source,uv).rgb;
          float lum=dot(color,vec3(.2126,.7152,.0722));
          sum+=weight*log2(clamp(lum,.012,1.3));
          bright+=weight*smoothstep(.86,2.8,lum);
          total+=weight;
        }
        float targetEV=clamp((log2(mix(.24,.112,warmth))-sum/total)*.33-.42*bright/total,-.43,.48);
        float last=texture2D(previous,vec2(.5)).r;
        float rate=targetEV<last?3.7:1.55;
        float ev=resetMeter?targetEV:mix(last,targetEV,1.-exp(-elapsed*rate));
        gl_FragColor=vec4(ev,0.,0.,1.);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  mesh.frustumCulled=false
  let next=0
  return {
    reset(){uniforms.resetMeter.value=true},
    measure(renderer:T.WebGLRenderer,camera:T.Camera,dt:number,warmth:number){
      const target=targets[next]
      uniforms.previous.value=targets[1-next].texture
      uniforms.elapsed.value=Math.max(0,dt)
      uniforms.warmth.value=warmth
      renderer.setRenderTarget(target)
      renderer.render(mesh,camera)
      next=1-next
      uniforms.resetMeter.value=false
      return target.texture
    },
    dispose(){mesh.geometry.dispose();mat.dispose();for(const t of targets)t.dispose()}
  }
}
