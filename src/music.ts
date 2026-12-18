// Original sixteen-bar arrangements. A single stereo loop per selected station
// keeps the audio thread independent of frame rate and vehicle changes.
export function broadcast(station:number,rate:number){
  const slow=station===1,beat=60/(slow?94:122),step=beat/2
  const length=Math.round(128*step*rate)
  const left=new Float32Array(length),right=new Float32Array(length)
  const chords=slow?[50,55,52,57,50,55,59,57,55,52,57,50,55,59,57,50]:[45,41,48,43,45,41,50,43,48,43,45,41,50,45,43,41]
  const tune=slow?[0,7,9,14,12,9,7,4,0,4,7,11,9,7,4,2]:[0,7,12,15,14,12,7,3,0,3,7,10,12,15,19,14]
  function note(at:number,midi:number,duration:number,level:number,pan:number,part:'bass'|'pluck'|'kick'){
    const start=Math.round(at*step*rate),end=Math.round(duration*step*rate)
    const hz=440*2**((midi-69)/12)
    for(let i=0;i<end;i++){
      const t=i/rate,k=(start+i)%length
      const phase=2*Math.PI*(hz*t+(part==='kick'?2*(1-Math.exp(-45*t)):0))
      const env=Math.min(1,t*120,(end-i)/rate*55)*Math.exp(-t*(part==='kick'?18:part==='pluck'?7:3))
      const value=level*env*(Math.sin(phase)+(part==='pluck'?.29*Math.sin(phase*2.002):0))
      left[k]+=value*(1-pan);right[k]+=value*(1+pan)
    }
  }
  for(let i=0;i<128;i++){
    const root=chords[i>>3],n=i%8,bSection=i>=64
    if(n===0||n===4||!slow&&n%2===0)note(i,32,.8,.24,0,'kick')
    if(n===0||n===3||n===6)note(i,root-12+(n===6?7:0),1.85,.21,0,'bass')
    if(n===1||n===5||(bSection&&n===3)){
      const minor=slow?[52,59]:[45,50]
      for(const interval of [0,minor.includes(root)?3:4,7])note(i,root+interval,1.9,.058,bSection?.25:-.35,'pluck')
    }
    if(n!==0&&n!==5&&(slow?n!==3:n!==4)){
      const index=(i+(i>=32?3:0)+(bSection?5:0))%16
      note(i+(slow&&n%2?.13:0),chords[0]+(bSection?14:12)+tune[index],1.7,.115,bSection?-.28:.33,'pluck')
    }
  }
  return [left,right]
}

