// Gear reductions in rpm per m/s. Blend over the clutch engagement band.
const ratios=[490,319,226,176,144,122]
const thresholds=[9,15,22,30,39]
export function drivetrain(speed:number){
  const v=Math.abs(speed)
  let gear=0,ratio=ratios[0],coupling=1
  if(speed>=0)for(const threshold of thresholds){
    const t=Math.max(0,Math.min(1,(v-threshold+1)/2))
    if(!t)break
    ratio+=(ratios[gear+1]-ratio)*t
    coupling-=.23*4*t*(1-t)
    if(t>=.5)gear++
    if(t<1)break
  }
  const rpm=Math.min(7500,Math.hypot(850,v*ratio))
  const torque=1-.12*Math.min(1,((rpm-3650)/3100)**2)
  return {gear:speed<0?-1:gear+1,rpm,drive:coupling*torque}
}
