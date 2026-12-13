// A feedback controller for repeatable test drives. Reads road samples and poses
// from the public test view. It can only request ordinary key / finger positions.
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x))
const angle = x => Math.atan2(Math.sin(x),Math.cos(x))
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)

export function routePilot(route,roads,touch) {
  const way = [...roads.start,...roads[route],...roads.end].map(p=>{
    // Leave the outside tire more room on the narrow Market hairpin.
    // The test driver's keyboard steering uses full-lock pulses.
    const offset=!touch&&route==='market'&&p.x< -10?1.65:1.85
    return {x:p.x+offset*Math.cos(p.heading),z:p.z+offset*Math.sin(p.heading)}
  })
  let progress=0
  return ({van:v,actors})=>{
    const distanceToPier = v.z+190
    const arrive = distanceToPier<38
    for (let i=progress+1; i<Math.min(way.length,progress+10);i++)
      if (distance(v,way[i])<distance(v,way[progress])) progress=i
    const look = Math.max(5.5,v.speed*.83)
    let target=way[progress]
    for (let i=progress+1;i<way.length && distance(target,v)<look;i++) target=way[i]
    const bearing = angle(Math.atan2(target.x-v.x,v.z-target.z)-v.heading)
    const lock = Math.min(.611,Math.atan(8.7*2.7/Math.max(1,v.speed**2)))
    const demand = bearing*2.6-v.steer*.66
    const steer = touch ? clamp(demand/lock,-1,1) : Math.abs(demand)>.085 ? Math.sign(demand) : 0
    const fork = v.z<133 && v.z>80
    const approach = v.z<-107 && v.z>-146
    const slow = route==='market' && v.z<74 && !arrive
    let speed = arrive ? 6.8 : slow ? 6.2 : fork || approach ? 7.3 : 11.6
    // Maintain clearance from cars sharing the route and pedestrians on the zebra.
    for (const a of actors) {
      const dx=a.x-v.x,dz=a.z-v.z
      const gap=dx*Math.sin(v.heading)-dz*Math.cos(v.heading)
      const off=Math.abs(dx*Math.cos(v.heading)+dz*Math.sin(v.heading))
      if (gap>0 && gap<26 && off<(a.kind==='car'?2.4:1.55)) {
        const lead=Math.max(0,Math.cos(v.heading-a.heading)*a.speed)
        speed=Math.min(speed,Math.max(0,(gap-(a.kind==='car'?7:4))*.51+lead*.39))
      }
    }
    const stopping = distanceToPier <= 0.34 + v.speed*v.speed/12.8
    const brake = stopping || v.speed>speed+.55
    return {steer,gas:!brake && v.speed<speed,brake,done:distanceToPier<1.6 && !v.speed,
      progress,arrive,remaining:distanceToPier}
  }
}

export function approachPoint(point,foot,yaw,touch) {
  const direction=angle(Math.atan2(point.x-foot.x,foot.z-point.z)-yaw)
  return touch ? {x:.63*Math.sin(direction),y:.63*Math.cos(direction)}
    : {x:Math.round(Math.sin(direction)),y:Math.round(Math.cos(direction))}
}
