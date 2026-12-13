import * as T from 'three'

// Shared offshore wave trains. Amplitude in metres, wave vector in radians
// per metre and angular frequency in radians per simulation second.
const trains=[
  [.212,.073,.242,1.57],
  [.096,-.35,.17,1.96],
  [.048,.31,.59,2.56]
]
const {clamp,smoothstep}=T.MathUtils
export function offshore(x:number,z:number,t:number,wind:number){
  let y=0
  for(const [a,k,l,w] of trains)y+=a*Math.sin(k*x+l*z+w*t)
  return y*(1+.87*wind)
}
export const offshoreGLSL=`
  vec2 seaUV(vec2 p){return (p-vec2(-3456.,768.))/vec2(8704.,4096.);}
  float fetchGain(vec2 mask,float windForce){
    return smoothstep(.06,.68,mask.r)*mask.g*(1.+.87*windForce);
  }
  float offshoreHeight(vec2 p,float t){
    return ${trains.map(([a,k,l,w])=>`${a}*sin(dot(p,vec2(${k},${l}))+${w}*t)`).join('+')};
  }
  vec2 offshoreSlope(vec2 p,float t){
    return ${trains.map(([a,k,l,w])=>`-${a}*vec2(${k},${l})*cos(dot(p,vec2(${k},${l}))+${w}*t)`).join(' ')};
  }
  float breakerPhase(vec2 p,float shoreDist,float t){
    return shoreDist*.86+t*1.42+.76*sin(dot(p,vec2(.31,.18)))+.24*sin(p.x*1.13-p.y*.31);
  }
`

// Match the clamped, linear RG texture including its half-texel origin.
function sample(shore:T.DataTexture,x:number,z:number,channels:number,offset:number){
  const {width,height,data}=shore.image
  if(!data)return 0
  const u=clamp((x+3456)*width/8704-.5,0,width-1)
  const v=clamp((z-768)*height/4096-.5,0,height-1)
  const i=Math.floor(u),j=Math.floor(v),dx=i+1<width?channels:0,dy=j+1<height?width*channels:0
  const k=channels*(i+j*width)+offset
  const a=data[k]+(u-i)*(data[k+dx]-data[k])
  const b=data[k+dy]+(u-i)*(data[k+dy+dx]-data[k+dy])
  return (a+(v-j)*(b-a))/255
}
export function localWaves(shore:T.DataTexture,x:number,z:number,t:number,wind:number,beaches?:T.DataTexture){
  const distance=sample(shore,x,z,2,0),open=sample(shore,x,z,2,1)
  let height=smoothstep(distance,.06,.68)*open*offshore(x,z,t,wind)
  if(beaches&&distance<.17){
    const sand=sample(beaches,x,z,1,0),metres=distance*127.5
    const front=.86*metres+t*1.42+.76*Math.sin(.31*x+.18*z)+.24*Math.sin(x*1.13-z*.31)
    height+=sand*open*Math.exp(-.108*metres)*(.14+.12*wind)*(Math.cos(front)+.24*Math.cos(2*front))
  }
  return height
}

// Rasterize only sandy sections that actually meet the water. Feather the
// last few metres at headlands so a pier does not inherit a beach breaker.
export function beachField(){
  const width=2048,height=1024,bytes=new Uint8Array(width*height)
  const map=new T.DataTexture(bytes,width,height,T.RedFormat)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  function mark(x:number,z:number){
    const u=(x+3456)/4.25-.5,v=(z-768)/4-.5
    for(let i=Math.max(0,Math.floor(u)-5);i<=Math.min(width-1,u+6);i++)
      for(let j=Math.max(0,Math.floor(v)-5);j<=Math.min(height-1,v+6);j++){
        const d=Math.hypot((u-i)*4.25,(v-j)*4)
        const id=i+j*width
        bytes[id]=Math.max(bytes[id],Math.round(255*(1-smoothstep(d,6,20))))
      }
  }
  return {map,mark}
}

// Short gusts disturb open water even in fair weather. Ease shower changes
// in simulation time so toggling rain cannot teleport a vessel vertically.
export function windClock(){
  let last=-1,storm=0
  return (tick:number,intensity:number)=>{
    const elapsed=tick-last
    if(last<0||elapsed<0)storm=intensity
    else storm+=(intensity-storm)*(1-Math.exp(-elapsed/96))
    last=tick
    return .08+.045*Math.sin(tick/226)+.035*Math.sin(tick/81)+.84*storm
  }
}
