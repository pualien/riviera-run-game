import {parking,carStopX,stopX,crossingX} from './calata'

// Metres east of the start of the apron, distance inland from the water.
export const covers=[[14,14.4],[37,10.6],[69,13.8],[92,10.3],[121,15.2],[151,10.5],
  [167,14.9],[198,9.7],[218,13.9],[249,15.4],[277,10.4],[299,14.1]]

// Roll over the rounded rim rather than stepping up at the edge.
export function coverContact(u:number,d:number){
  if(u<0||u>308||d<9||d>16)return 0
  for(const [x,y] of covers){
    if(Math.abs(x-u)>.48)continue
    return Math.max(0,Math.min(1,(.48-Math.hypot(x-u,y-d))/.21))
  }
  return 0
}

// One simulation clock across streamed chunks. Rewinding a visit clears its history.
export function moistureClock(){
  let last=-1,soaked=-Infinity
  return (tick:number,wet:boolean)=>{
    if(tick<last)soaked=-Infinity
    last=tick
    if(wet)soaked=tick
    return Math.max(0,1-(tick-soaked)/(60*36))
  }
}

// Metres along/across the quay. Keep the recessed channel above the base terrain.
const entrances=[...parking.map(a=>[a.x,a.kind==='scooter'?1.1:3.3]),[carStopX,7],[stopX,5]]
export function kerbRise(x:number,d:number){
  const lane=Math.abs(d-12.4)
  if(lane<=6||lane>=6.78)return 0
  let clearance=Math.abs(x+2465-crossingX)-1.9
  if(d>12.4)for(const [center,half] of entrances){
    clearance=Math.min(clearance,Math.abs(x+2465-center)-half)
  }
  const ramp=Math.min(1,Math.max(0,clearance/1.4))
  return .079*ramp*Math.min(1,(lane-6)/.055,(6.78-lane)/.5)
}

export function apronHeight(x:number,d:number){
  const lane=Math.abs(d-12.4)
  const crown=.014*Math.max(0,1-lane/5.6)
  const drain=Math.max(0,1-Math.abs(lane-5.67)/.34)
  const fall=.5+.5*Math.cos((x-156)*Math.PI/9)
  return 1.216+kerbRise(x,d)+crown-drain*(.005+.005*fall)
}

// Shared by the mapped beach and the sloped extension under the water.
// Wind ripples are 19 cm apart. Fade the slopes before the crests alias.
export const sandRelief=`
  void dune(in vec2 site,in float mask,in float moisture,inout vec3 albedo,inout float surfaceRoughness,inout vec3 n){
    vec2 axis=vec2(.6,.8);
    float along=dot(site,axis),across=dot(site,vec2(-.8,.6));
    float angle=along*33.+1.9*sin(across*2.7+sin(along*1.6))+.6*sin(across*6.);
    float detail=1.-smoothstep(.65,3.,fwidth(angle));
    float drift=.5+.25*sin(along*1.9+sin(across*1.7))+.25*sin(across*.9+along*2.3);
    float ridges=detail*smoothstep(.15,.83,drift);
    float wet=smoothstep(.04,.94,moisture*(.72+.54*drift));
    albedo*=1.+mask*(.19*(drift-.5)+.095*ridges*sin(angle)-.38*wet);
    surfaceRoughness=mix(surfaceRoughness,.91-.35*wet,mask);
    float slope=.17*ridges*cos(angle)*mask;
    n=normalize(n+mat3(viewMatrix)*vec3(-axis.x*slope,0.,-axis.y*slope));
  }
`
