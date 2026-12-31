import {arcades} from './dante'

// Align the stops and the footways with Belgrano's one-way carriageway.
export const stop={x:2396.74,z:1249}
export const routeWalks=[
  [[2379,1191],[2380.6,1202],[2391.75,1244],[2392.95,1247],[2394.35,1252],[2394.4,1254]],
  [[2388.3,1202],[2402.2,1254],[2405.7,1267]],
  [[2407.25,1275],[2419.88,1318.6],[2422.1,1326]],
  [[2400.1,1276],[2412.7,1319],[2414.5,1326]],
  [[2425,1332],[2437.8,1343.7],[2451,1343.2]],
  [[2426.6,1374.6],[2438,1359.9],[2442,1353]],
  [[2427,1386.6],[2442,1385.5],[2461,1384.1]]
]
export const bays=[
  {x:2416.6,z:1339.2,heading:2.86},
  {x:2418.25,z:1345,heading:2.86},
  {x:2427.6,z:1377,heading:-.13}
]
// Small groups off the carriageway, beside squares and seafront walks.
// Coordinates are designed planting positions, not surveyed tree trunks.
export const districtTrees=[
  [-542,3315,.67],[-532,3315,.73], // Prino
  [810,2604,.72],[820,2602,.82],[833,2597,.68], // Marina
  [404,2902,.58],[414,2898,.63],[424,2894,.61], // Parasio
  [395,2719,.76],[395,2741,.76],[400,2721,.81],[400,2739,.83], // San Maurizio
  [2810,655,.9],[2810,665,.76],[352,2965,.64],[362,2971,.69],
  [1042,2414,.81],[1045,2426,.73],[1048,2438,.8], // Porto Turistico
  [2857,1356,.68],[2867,1356,.72],[2877,1358,.84],[2887,1358,.78],
  [1299,1778,.83],[1304,1774,.71],[1309,1768,.81],[2271,733,.73]
]
export const planting=[
  ...districtTrees,
  [2352.7,1169.1,.94],[2393.2,1145.2,.87],
  [2377.8,1185.6,.65],[2388.25,1200.6,.64],[2386.65,1231.2,.67],
  [2398.05,1280.7,.62],
  [2411.5,1336.1,1.1],[2428.7,1332.8,.9],[2437.8,1341.4,.88],
  [2415.8,1361,1.03],[2437,1367.8,1.1],[2434,1385,.88],[2452,1383.3,.86]
]
export function routeObstacle(x:number,z:number){
  if(districtTrees.some(([a,b])=>Math.abs(x-a)<.6&&(x-a)**2+(z-b)**2<.34))return true
  if(x<2340||x>2454||z<1138||z>1386)return false
  const sx=x-stop.x+3.85,sz=z-stop.z-1
  if(Math.abs(sx*.966-sz*.257+.37)<.4&&Math.abs(sx*.257+sz*.966)<1.55)return true
  if(planting.some(([a,b])=>(x-a)**2+(z-b)**2<.34))return true
  return bays.some(b=>{
    const dx=x-b.x,dz=z-b.z,c=Math.cos(b.heading),s=Math.sin(b.heading)
    return Math.abs(dx*c+dz*s)<1.02&&Math.abs(dx*s-dz*c)<2.24
  })
}

// Transform into the local frame of each portico, including pier spacing.
export const shelterGLSL=arcades.map(({x,z,dx,dz,length,span})=>`
  {
    vec2 delta=rvPoint-vec2(${x.toFixed(2)},${z.toFixed(2)});
    vec2 along=vec2(${dx.toFixed(6)},${dz.toFixed(6)});
    float run=dot(delta,along),depth=dot(delta,vec2(-along.y,along.x));
    float edge=max(-run,run-${length.toFixed(3)});
    float cover=(1.-smoothstep(-.1,.27,edge))*(1.-smoothstep(1.95,2.52,depth))*step(0.,depth);
    float pitch=${span.toFixed(4)};
    vec2 pier=vec2(mod(run+pitch*.5,pitch)-pitch*.5,depth-2.1);
    float foot=(1.-smoothstep(.26,.87,length(pier)))*(1.-smoothstep(.05,.81,edge));
    diffuseColor.rgb*=1.-.39*foot-.16*cover;
    surfaceMask*=1.-cover;
    retention+=.17*(1.-smoothstep(.0,.32,abs(depth-2.57)))*step(edge,0.);
  }`).join('')
