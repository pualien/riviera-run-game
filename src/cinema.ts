import * as T from 'three'

// Reproject a static world point for a short shutter interval. Ignore cuts,
// seeks, camera switches and idle redraws. No previous colour buffer needed.
export function shutter(){
  const previous=new T.Matrix4(),eye=new T.Vector3(),rotation=new T.Quaternion()
  let last=-1
  const transform={value:new T.Matrix4()},amount={value:0}
  return {transform,amount,reset(){last=-1;amount.value=0},
    track(camera:T.PerspectiveCamera,time:number,enabled:boolean){
      const dt=time-last
      const valid=last>=0&&dt>0&&dt<.09&&eye.distanceToSquared(camera.position)<4&&
        Math.abs(rotation.dot(camera.quaternion))>.995
      amount.value=enabled&&valid?Math.min(.5,1/(105*dt)):0
      transform.value.multiplyMatrices(previous,camera.matrixWorld)
      previous.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      eye.copy(camera.position);rotation.copy(camera.quaternion)
      last=enabled?time:-1
    }}
}

// Gather in scene-linear space. Do not mix the car or a near silhouette into
// a distant highlight. Foreground hands, instruments and the HUD stay crisp.
export const lensGLSL=`
  uniform bool cinema;
  uniform float focusRange,shutterAmount;
  uniform mat4 shutterTransform;
  vec3 lensSample(vec3 p,vec3 center,float mask){
    float z=-p.z;
    if(z<1.6||mask>1.3||z>410.)return center;
    float blur=smoothstep(.15,.94,abs(1.-focusRange/z));
    float radius=blur*min(4.,size.y*.0036)*clamp(5./focusRange,.37,1.);
    vec2 shift=vec2(0.);
    if(shutterAmount>0.){
      vec4 last=shutterTransform*vec4(p,1.);
      vec2 travel=(last.xy/max(.01,last.w)*.5+.5-coord)*size;
      shift=travel*min(shutterAmount,9./max(length(travel),.01));
      shift*=smoothstep(1.6,4.,z);
    }
    if(radius+length(shift)<.55)return center;
    vec3 sum=center;
    float weight=1.;
    vec2 dir=vec2(1.,0.);
    for(int i=0;i<10;i++){
      float t=(float(i)+.5)*.1;
      vec2 uv=coord+(dir*radius*sqrt(t)+(t-.5)*shift)/size;
      float delta=abs(zAt(uv)+z);
      float w=1.-smoothstep(.055,.28,delta/z);
      vec3 tap=texture2D(colorTex,uv).rgb;
      // Preserve distant luminous discs without spreading foreground edges.
      w*=1.+blur*.85*smoothstep(.65,3.,max(tap.r,max(tap.g,tap.b)));
      w*=1.-.32*abs(t*2.-1.)*min(1.,length(shift)*.33);
      sum+=tap*w;
      weight+=w;
      dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
    }
    return sum/weight;
  }
`
