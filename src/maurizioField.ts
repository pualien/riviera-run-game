// Orthographic surface splats in the five rectified charts, in metres.
// Restrict the kernels to their own chart and fade isolated measurements.
export const width=144,height=96,area=width*height,panels=5
export function decodeSplats(buffer:ArrayBuffer,countPanels=panels){
  const data=new DataView(buffer),samples=new Float32Array(area*countPanels*2)
  let offset=0
  const read=()=>{const v=data.getInt16(offset,true);offset+=2;return v}
  for(let panel=0;panel<countPanels;panel++){
    const count=read()
    if(count<1||count>area)throw Error('Invalid panel')
    for(let j=0;j<count;j++){
      const index=read(),depth=read(),weight=read()
      const i=2*(area*panel+index)
      if(index<0||index>=area||Math.abs(depth)>135||weight<=0||weight>255||samples[i+1])throw Error('Invalid splat')
      samples[i]=depth*.001;samples[i+1]=weight/255
    }
  }
  if(offset!==buffer.byteLength)throw Error('Unexpected survey data')
  return samples
}

export function projectCPU(samples:Float32Array){
  const sums=new Float32Array(samples.length/2),weights=new Float32Array(sums.length)
  for(let i=0;i<sums.length;i++){
    const confidence=samples[i*2+1]
    if(!confidence)continue
    const x=i%width,y=Math.floor(i%area/width)
    for(let v=Math.max(-5,-y);v<=Math.min(5,height-y-1);v++){
      for(let u=Math.max(-5,-x);u<=Math.min(5,width-x-1);u++){
        const w=confidence*Math.exp(-.18*(u*u+v*v)),j=i+u+width*v
        sums[j]+=w*samples[i*2];weights[j]+=w
      }
    }
  }
  for(let i=0;i<sums.length;i++)sums[i]/=weights[i]+.65
  return sums
}

export async function projectSurvey(samples:Float32Array){
  // Device startup outweighs this one small sparse solve on the test Mac.
  if(new URLSearchParams(location.search).get('relief')==='webgpu'&&'gpu' in navigator){
    try{
      const {projectGPU}=await import('./maurizioGPU.js')
      const depth=await projectGPU(samples,width,height,samples.length/area)
      if(depth.every(Number.isFinite)&&depth.some(d=>Math.abs(d)>.001))return {depth,backend:'webgpu'}
    }catch{/* Device loss or unsupported compute. Use the same kernels locally. */}
  }
  return {depth:projectCPU(samples),backend:'cpu'}
}
