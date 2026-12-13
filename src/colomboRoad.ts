// Local frame follows the mapped bend from -242.4,3313.2 to -188.3,3278.5.
// The strip is on the seaward side of the road. Distances are in metres.
export const colomboYaw=Math.atan2(34.7,54.1)
export function seawall(x:number,z:number){
  if(x< -250||x> -182||z<3276||z>3327)return false
  const dx=x+242.4,dz=z-3313.2,c=Math.cos(colomboYaw),s=Math.sin(colomboYaw)
  const along=dx*c-dz*s
  return along>0&&along<62&&Math.abs(dx*s+dz*c-6.46)<.28
}

