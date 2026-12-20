// Shared with the yard mesh. Stations are longitudinal position, half beam
// and gunwale height in the local frame of each Oneglia trawler.
export const quayEdge={x:2461.6,z:1403.5,u:2785.7,v:1380.8}
const slope=(quayEdge.z-quayEdge.v)/(quayEdge.u-quayEdge.x)
const scale=1/Math.hypot(1,slope)
export const berthX=[2495,2513,2551,2571,2607,2623,2643,2663,2699,2718]
export const fishingYaw=-Math.PI/2+.069
export const stations=[[-5.7,.04,1.51],[-4.7,1,1.38],[-3.4,1.55,1.21],[-1,1.76,1.05],[2.5,1.72,.97],[4.9,1.41,.94]]

// The nearest mooring changes in the gaps, beyond the ripple envelope.
// Evaluate the tapered waterline with the same linear sections as the mesh.
const f=(n:number)=>n.toFixed(7)
const nearest=berthX.slice(1).map((x,i)=>
  `if(p.x>${f((x+berthX[i])*.5)})centre=${f(x)};`).join('\n')
const width=stations.slice(1).map(([z,w],i)=>{
  const [start,a]=stations[i]
  return `beam+=${f(w-a)}*clamp((q.y-(${f(start)}))*${f(1/(z-start))},0.,1.);`
}).join('\n')

export const berthGLSL=`
  const vec2 wallNormal=vec2(${f(slope*scale)},${f(scale)});
  // x = distance from the mapped quay (not the mooring baseline),
  // y = hull clearance, zw = outward waterline normal in world space.
  vec4 berthDistances(vec2 p){
    float wall=dot(p-vec2(${f(quayEdge.x)},${f(quayEdge.z)}),wallNormal);
    float centre=${f(berthX[0])};
    ${nearest}
    vec2 side=vec2(${f(Math.cos(fishingYaw))},${f(-Math.sin(fishingYaw))});
    vec2 axis=vec2(-side.y,side.x);
    vec2 delta=p-vec2(centre,1403.9-.069*(centre-2465.)+3.6);
    vec2 q=vec2(dot(delta,side),dot(delta,axis));
    float beam=${f(stations[0][1])};
    ${width}
    // Interpolate the chine between keel (-.52) and boot stripe (+.18).
    vec2 gap=vec2(abs(q.x)-.931*beam,max(-5.7-q.y,q.y-4.9));
    vec2 outer=max(gap,vec2(0.));
    float dist=length(outer)+min(max(gap.x,gap.y),0.);
    vec2 n=gap.x>gap.y?side*sign(q.x):axis*sign(q.y);
    if(min(outer.x,outer.y)>0.)n=normalize(side*sign(q.x)*outer.x+axis*sign(q.y)*outer.y);
    return vec4(wall,dist,n);
  }
  vec2 rebound(vec2 p,vec4 edge,float seconds,float windSpeed){
    vec2 phase=phaseAt(p,seconds);
    float slap=.55+.35*sin(phase.x)+.1*sin(phase.y);

    float wall=sin(14.*edge.x-4.56*seconds+.7*sin(phase.x))*exp(-1.75*abs(edge.x));
    float hull=sin(11.*edge.y-3.04*seconds+phase.y)*exp(-1.38*abs(edge.y));
    return (.052+.036*windSpeed)*(.48+slap)*(wall*wallNormal+hull*edge.zw);
  }
`
