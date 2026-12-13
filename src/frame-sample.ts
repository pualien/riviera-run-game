// One bounded, local sample. Record the browser's intervals before the
// simulation clamps stalls. Bins are in tenths of a millisecond.
export class FrameSample {
  private bins=new Uint32Array(5001)
  private elapsed=0
  private city=0
  private frames=0
  private minimumScale=1
  private longest=0
  get finished(){return this.elapsed>=600000}
  get seconds(){return Math.floor(this.elapsed/1000)}

  add(ms:number,scale:number,city:boolean){
    if(this.finished||ms<=0||!Number.isFinite(ms))return
    this.bins[Math.min(5000,Math.round(ms*10))]++
    this.frames++
    this.elapsed+=ms
    if(city)this.city+=ms
    this.longest=Math.max(ms,this.longest)
    this.minimumScale=Math.min(scale,this.minimumScale)
  }

  summary(){
    if(!this.frames)return 'Play for 10 minutes to measure frame pacing. Pauses are excluded.'
    let target=Math.ceil(.95*this.frames),i=0
    while(target>this.bins[i])target-=this.bins[i++]
    const p95=i===5000?'≥500':(i/10).toFixed(1)
    return (this.finished?'Complete':'In progress')+' · '+this.seconds+' / 600 s · '+
      (1000*this.frames/this.elapsed).toFixed(1)+' fps · '+p95+' ms p95 · '+
      Math.round(this.longest)+' ms longest frame · '+Math.round(this.minimumScale*100)+'% minimum scale · '+
      Math.round(this.city/1000)+' s in Porto Alba'
  }
}
