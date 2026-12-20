import {MathUtils} from 'three'
const ease=MathUtils.smoothstep

// Lift clear of the gunwale before crossing, release the gripper at the
// bench and return the empty tray to the same point on the moving deck.
export function landingCycle(seconds:number,reduced=false){
  const t=reduced?11:seconds%32
  const window=(a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d)
  const across=window(4,8,24,28)
  const lifted=window(1,4,8,10)+window(22,24,28,31)
  const release=window(10,11,21,22)
  const sort=window(11,13,19,21)
  const x=.225-.45*sort,y=1.034+.147*Math.sin(sort*Math.PI)
  return {t,across,lifted,release,x,y,grip:window(10.5,11,21,21.5),interest:window(3,6,19,23)}
}
