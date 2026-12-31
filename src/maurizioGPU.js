// Run once on entering the district. No WebGL/WebGPU copies per frame.
export async function projectGPU(samples,width,height,panels){
  const adapter=await navigator.gpu?.requestAdapter()
  if(!adapter)throw Error('No WebGPU adapter')
  const gpu=await adapter.requestDevice()
  try{
    const module=gpu.createShaderModule({code:`
      @group(0) @binding(0) var<storage,read> samples:array<vec2f>;
      @group(0) @binding(1) var<storage,read_write> depths:array<f32>;
      const w=${width}; const h=${height};
      @compute @workgroup_size(8,8)
      fn main(@builtin(global_invocation_id) id:vec3u){
        let x=i32(id.x); let y=i32(id.y); let base=i32(id.z)*w*h;
        if(x>=w || y>=h){return;}
        var sum=0.; var total=.65;
        for(var v=max(-5,-y);v<=min(5,h-1-y);v++){
          for(var u=max(-5,-x);u<=min(5,w-1-x);u++){
            let s=samples[base+(y+v)*w+x+u];
            if(s.y>0.){
              let weight=s.y*exp(-.18*f32(u*u+v*v));
              sum+=weight*s.x;total+=weight;
            }
          }
        }
        depths[base+y*w+x]=sum/total;
      }`})
    const pipeline=await gpu.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
    const size=samples.byteLength/2
    const input=gpu.createBuffer({size:samples.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})
    const output=gpu.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC})
    const read=gpu.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
    gpu.queue.writeBuffer(input,0,samples)
    const encoder=gpu.createCommandEncoder(),pass=encoder.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0,gpu.createBindGroup({layout:pipeline.getBindGroupLayout(0),
      entries:[input,output].map((buffer,binding)=>({binding,resource:{buffer}}))}))
    pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8),panels)
    pass.end()
    encoder.copyBufferToBuffer(output,0,read,0,size)
    gpu.queue.submit([encoder.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const result=new Float32Array(read.getMappedRange().slice(0))
    read.unmap()
    return result
  }finally{gpu.destroy()}
}
