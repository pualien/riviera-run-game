// Plan from the OSM centreline. The coarse coastal DEM misses the rises,
// so the deck profile is an interpretation, easing into both approaches.
export function promenade(path:number[]){
  const points:[number,number][]=[]
  const nodes:{x:number,z:number,s:number,nx:number,nz:number}[]=[]
  let length=0
  for(let i=0;i<path.length;i+=2){
    const x=path[i],z=path[i+1],a=nodes.at(-1)
    if(a){
      const d=Math.hypot(x-a.x,z-a.z)
      if(!d)continue
      length+=d
    }
    nodes.push({x,z,s:length,nx:0,nz:0})
    points.push([x,z])
  }
  for(const [i,p] of nodes.entries()){
    const a=nodes[i-1]??p,b=nodes[i+1]??p
    const l=p.s-a.s||1,r=b.s-p.s||1
    const dx=(p.x-a.x)/l+(b.x-p.x)/r,dz=(p.z-a.z)/l+(b.z-p.z)/r
    const scale=(a===p||b===p?1:2)/(dx*dx+dz*dz)
    p.nx=-dz*scale;p.nz=dx*scale
  }
  const spans=nodes.slice(1).map((b,i)=>{
    const a=nodes[i],n=Math.ceil((b.s-a.s)/3)
    const at=(t:number,d:number)=>({
      x:a.x+(b.x-a.x)*t+d*(a.nx+(b.nx-a.nx)*t),
      z:a.z+(b.z-a.z)*t+d*(a.nz+(b.nz-a.nz)*t),
      s:a.s+(b.s-a.s)*t
    })
    return {a,b,n,at}
  })
  const rise=(s:number)=>Math.min(1,s/42,(length-s)/48)*(1.94+1.02*Math.sin(s*.034-1.42))
  function locate(x:number,z:number){
    if(x<237||x>650||z<2869||z>3120)return
    let best=10,side=0,s=0
    for(const {a,b} of spans){
      if(x<Math.min(a.x,b.x)-3||x>Math.max(a.x,b.x)+3)continue
      const dx=b.x-a.x,dz=b.z-a.z,l=b.s-a.s
      const u=x-a.x,v=z-a.z,t=(u*dx+v*dz)/(l*l)
      if(t<0&&a.s===0||t>1&&b.s===length)continue
      const k=Math.max(0,Math.min(1,t)),dist=(u-k*dx)**2+(v-k*dz)**2
      if(dist<best){best=dist;side=Math.sign(v*dx-u*dz)*Math.sqrt(dist);s=a.s+k*l}
    }
    if(best<9)return {s,side}
  }
  const benches=spans.flatMap(({a,b,n})=>Array.from({length:n},(_,i)=>a.s+(i+.5)*(b.s-a.s)/n))
    .filter((_,i)=>i%13===6)
  function blocked(x:number,z:number){
    const p=locate(x,z)
    return !!p&&(p.side>=1.13&&p.side<1.97||p.side<=-1.28&&p.side> -2.35||
      p.side<-.75&&p.side>=-1.28&&benches.some(s=>Math.abs(p.s-s)<1.17))
  }
  function lift(x:number,z:number){
    const p=locate(x,z)
    return p&&Math.abs(p.side)<1.75?rise(p.s):0
  }
  return {points,spans,length,rise,blocked,lift,benches}
}
