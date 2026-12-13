import {halfWidth,nearest} from './roads'
import {exposureDistance} from './shelters'

// A repeatable 64 m height field. Shares bilinear samples between the road
// shader and tire contact without reading pixels back from the GPU.
const n=512
const wrap=(i:number)=>i&(n-1)
export const basinField=new Uint8Array(n*n)
const smooth=(t:number)=>t*t*(3-2*t)
const ramp=(x:number,lo:number,hi:number)=>smooth(Math.min(1,Math.max(0,(x-lo)/(hi-lo))))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function noise(x:number,z:number,nx:number,nz:number){
  const u=x*nx/n,v=z*nz/n,i=Math.floor(u),j=Math.floor(v)
  const at=(a:number,b:number)=>{
    let k=Math.imul(a%nx,374761393)+Math.imul(b%nz,668265263)+nx
    k=Math.imul(k^(k>>>13),1274126177)
    return ((k^(k>>>16))>>>0)/4294967296
  }
  const t=smooth(u-i)
  return mix(mix(at(i,j),at(i+1,j),t),mix(at(i,j+1),at(i+1,j+1),t),smooth(v-j))
}
for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  basinField[z*n+x]=Math.round(255*(.54*noise(x,z,47,31)+.25*noise(x,z,101,66)+
    .13*noise(x,z,207,135)+.08*noise(x,z,421,276)))
}
export function tireWater(x:number,z:number,wet:number,pool:boolean){
  if(!wet||z>=207.98||x< -54)return 0
  const road=nearest(x,z)
  const edge=z< -184?Math.abs(x)-9.2:z>190?Math.abs(x)-6.2:road.distance-halfWidth(road.road)
  if(edge>=2)return 0
  const u=x*8-.5,v=z*8-.5,i=Math.floor(u),j=Math.floor(v)
  const row=(k:number)=>mix(basinField[wrap(k)*n+wrap(i)],basinField[wrap(k)*n+wrap(i+1)],u-i)
  const hollow=mix(row(j),row(j+1),v-j)/255
  const track=Math.abs(Math.abs(Math.abs(road.offset)-2.24)-.83)
  const rubbed=(1-ramp(track,.07,.53))*(1-ramp(edge,-2,-.36))
  const basin=hollow-.046*rubbed-.104*Math.exp(-Math.abs(edge+.23)*1.76)
  const film=wet*ramp(exposureDistance(x,z),0,.28)*(1-ramp(edge,.45,2))*(1-.83*ramp(basin,.43,.64))
  return film*(.12+(pool?.88*(1-ramp(basin,.325,.393)):0))
}
