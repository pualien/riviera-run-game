import * as T from 'three'

// Centred eight-frame Halton offsets, in pixels.
export const offsets=[[.5,1/3],[.25,2/3],[.75,1/9],[.125,4/9],[.625,7/9],[.375,2/9],[.875,5/9],[.0625,8/9]]
  .map(([x,y])=>[x-.4453125,y-.5])

export function temporal(source:T.WebGLRenderTarget,vertexShader:string){
  const frames=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
  const uniforms={
    vehicleToPrevious:{value:new T.Matrix4()},sameVehicle:{value:false},
    current:{value:source.texture},depth:{value:source.depthTexture},history:{value:frames[1].texture},
    inverseProjection:{value:new T.Matrix4()},viewToPrevious:{value:new T.Matrix4()},valid:{value:false}
  }
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D current,depth,history;
      uniform mat4 inverseProjection,viewToPrevious,vehicleToPrevious;
      uniform bool sameVehicle;
      uniform bool valid;
      void main(){
        vec4 fresh=texture2D(current,coord);
        vec4 point=inverseProjection*vec4(coord*2.-1.,texture2D(depth,coord).r*2.-1.,1.);
        float distanceNow=1./max(point.w,.00001);
        // Keep moving waves, reflections and the sky out of the history.
        bool stable=distanceNow<320.&&fresh.a>.98;
        bool vehicle=fresh.a>1.75;
        float layer=vehicle?-1.:1.;
        gl_FragColor=vec4(fresh.rgb,stable?layer*distanceNow:0.);
        if(!stable||!valid||(vehicle&&!sameVehicle))return;
        vec4 old=(vehicle?vehicleToPrevious:viewToPrevious)*(point*distanceNow);
        vec2 uv=old.xy/old.w*.5+.5;
        if(old.w<=0.||any(greaterThan(abs(uv-.5),vec2(.499))))return;
        vec4 samplePrev=texture2D(history,uv);
        float error=abs(old.w-layer*samplePrev.a);
        float tolerance=max(.028,old.w*.009);
        if(error>=tolerance)return;
        // Bound history by the new neighbourhood to reject moving silhouettes.
        ivec2 px=ivec2(gl_FragCoord.xy),edge=textureSize(current,0)-1;
        vec3 lo=fresh.rgb,hi=fresh.rgb;
        for(int i=0;i<4;i++){
          ivec2 delta=ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0);
          vec3 adjacent=texelFetch(current,clamp(px+delta,ivec2(0),edge),0).rgb;
          lo=min(lo,adjacent);hi=max(hi,adjacent);
        }
        vec3 prior=clamp(samplePrev.rgb,lo,hi);
        float change=length(prior-fresh.rgb)/(.09+length(fresh.rgb));
        float trust=(1.-smoothstep(.12,.65,change))*(1.-smoothstep(.15,1.,error/tolerance));
        gl_FragColor.rgb=mix(fresh.rgb,prior,.73*trust);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  const lastEye=new T.Vector3(),lastRotation=new T.Quaternion(),vp=new T.Matrix4()
  const lastBody=new T.Matrix4(),inverse=new T.Matrix4()
  let previous:T.Group|undefined
  let phase=0,index=0,lastTime=-1
  function reset(){
    previous=undefined
    lastTime=-1;phase=index=0
    for(const frame of frames)frame.setSize(1,1)
  }
  return {reset,
    begin(camera:T.PerspectiveCamera,time:number,dt:number){
      const {width,height}=source
      const cut=lastTime<0||time<lastTime||time-lastTime>.2||lastEye.distanceToSquared(camera.position)>9||
        Math.abs(lastRotation.dot(camera.quaternion))<.98||frames[0].width!==width||frames[0].height!==height
      if(cut)phase=0
      else if(dt>0)phase=(phase+1)%offsets.length
      for(const frame of frames)frame.setSize(width,height)
      uniforms.valid.value=!cut
      lastTime=time;lastEye.copy(camera.position);lastRotation.copy(camera.quaternion)
      const p=camera.projectionMatrix
      p.elements[8]=offsets[phase][0]*2/width
      p.elements[9]=offsets[phase][1]*2/height
      camera.projectionMatrixInverse.copy(p).invert()
      return cut
    },
    resolve(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,ortho:T.Camera,body?:T.Group){
      // Compose in JS double precision before upload to avoid kilometre-scale cancellation.
      uniforms.viewToPrevious.value.multiplyMatrices(vp,camera.matrixWorld)
      // Reproject shell pixels through the previous suspension and chassis
      // transform. A signed depth excludes background history at silhouettes.
      uniforms.sameVehicle.value=!!body&&body===previous
      if(body){
        inverse.copy(body.matrixWorld).invert()
        uniforms.vehicleToPrevious.value.copy(vp).multiply(lastBody).multiply(inverse).multiply(camera.matrixWorld)
        lastBody.copy(body.matrixWorld)
      }
      previous=body
      uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse)
      uniforms.history.value=frames[1-index].texture
      const out=frames[index]
      renderer.setRenderTarget(out);renderer.render(mesh,ortho)
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      index=1-index
      return out.texture
    },
    dispose(){for(const f of frames)f.dispose();material.dispose();mesh.geometry.dispose()}
  }
}
