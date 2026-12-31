// Damped load transfer from left/right and front/rear road contact heights.
// Integrate on short substeps even when a frame is delayed.
export function sprungLoad(){
  let pitch=0,roll=0,pitchRate=0,rollRate=0
  function reset(){pitch=roll=pitchRate=rollRate=0}
  return {reset,get pitch(){return pitch},get roll(){return roll},
    step(heights:Float32Array,dt:number){
      const x=(heights[0]+heights[1]-heights[2]-heights[3])/5.24
      const z=(heights[1]+heights[3]-heights[0]-heights[2])/3.152
      for(let t=Math.min(dt,.1);t>0;t-=1/120){
        const h=Math.min(t,1/120)
        pitchRate+=((x-pitch)*138-16*pitchRate)*h
        rollRate+=((z-roll)*165-18*rollRate)*h
        pitch+=pitchRate*h;roll+=rollRate*h
      }
    }}
}
