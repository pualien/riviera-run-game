export const stations=['Off','Quay FM','Imperia Nights']
export class Radio{
  private source?:AudioBufferSourceNode
  private worker?:Worker
  private channel=0
  private gain?:GainNode
  tune(ctx:AudioContext,master:GainNode,channel:number,level:number){
    if(channel!==this.channel){
      this.worker?.terminate()
      this.worker=undefined
      this.source?.stop()
      this.source?.disconnect()
      this.source=undefined
      this.channel=channel
      if(channel){
        if(!this.gain){
          this.gain=ctx.createGain()
          this.gain.gain.value=0
          this.gain.connect(master)
        }
        const worker=this.worker=new Worker(new URL('./radioWorker.ts',import.meta.url),{type:'module'})
        worker.onmessage=({data}:MessageEvent<Float32Array<ArrayBuffer>[]>)=>{
          worker.terminate()
          if(this.worker!==worker||ctx.state==='closed')return
          this.worker=undefined
          const buffer=ctx.createBuffer(2,data[0].length,22050)
          data.forEach((v,i)=>buffer.copyToChannel(v,i))
          const src=this.source=ctx.createBufferSource()
          src.buffer=buffer;src.loop=true
          src.connect(this.gain!);src.start()
        }
        worker.postMessage(channel)
      }
    }
    this.gain?.gain.setTargetAtTime(level,ctx.currentTime,.065)
  }
}
