import {paint} from './surfaces'

// A narrow repeating relief map for the sidewall. No manufacturer's artwork.
export function sidewall(steel:boolean){
  return paint(2048,64,g=>{
    g.fillStyle='black'
    g.fillRect(0,0,2048,64)
    g.fillStyle='white'
    g.textBaseline='middle'
    g.font='bold 43px Arial'
    const size=steel?'195 / 75 R15 C':'205 / 50 R17'
    for(const start of [0,1024]){
      g.fillText(steel?'PORTO   CARGO':'RIVIERA   SPORT',start+40,33)
      g.font='bold 32px Arial'
      g.fillText(size,start+580,33)
      for(let j=0;j<7;j++)g.fillRect(start+888+11*j,19,6,26)
      g.font='bold 43px Arial'
    }
  })
}

export const tyreFinish=`
  float radius=length(part.yz);
  float axis=abs(part.x);
  float angle=atan(part.z,part.y)*.15915494;
  float px=max(length(dFdx(part)),length(dFdy(part)));
  float nearRubber=1.-smoothstep(.002,.012,px);
  float grain=texture2D(rubber,part.yz*.83+part.x*vec2(.37,.88)).r;
  vec2 stampUV=vec2(.5-angle,.5+(radius-sideRadius)/.034);
  float mark=texture2D(letters,stampUV).r*nearRubber;
  if(radius>bead&&diffuseColor.r<.05){
    float side=smoothstep(.078,.111,axis);
    float ribs=sin(301.*angle+2.*sin(radius*112.));
    float block=abs(fract(angle*54.+axis*8.5+step(.0,part.x)*.5)-.5);
    float slot=abs(fract(axis*27.027)-.5);
    float tread=(1.-smoothstep(.035,.12,min(slot,block)))*(1.-side);
    float shoulder=smoothstep(.075,.098,axis)*(1.-smoothstep(.099,.115,axis));
    float siping=shoulder*(1.-smoothstep(.03,.13,abs(fract(angle*108.+axis*13.)-.5)));
    float rubberTone=.73+.86*grain+.08*side*ribs*nearRubber;
    diffuseColor.rgb*=rubberTone*(1.-nearRubber*(.55*tread+.38*siping));
    diffuseColor.rgb+=vec3(.022)*mark*side;
    roughnessFactor=mix(.69+.16*grain-.14*mark,.38+.13*grain,rain);
  }else if(radius<bead&&diffuseColor.r>.035){
    float rotor=step(.055,part.x)*(1.-step(.066,part.x));
    float machining=.5+.5*cos(radius*1710.);
    diffuseColor.rgb*=1.-rotor*(.17+.12*machining*nearRubber);
    roughnessFactor=mix(.32,.54,rotor)+.08*grain-.08*rain;
  }`

// Signal colours encode the current electrical state. Work in lamp-local
// coordinates so facets stay put as the car turns and the camera passes.
export function lensFinish(truck:boolean){
  return `
    bool head=part.z<0.;
    float x=abs(part.x);
    vec2 uv;
    if(head){
      ${truck?'uv=(vec2(x,part.y)-vec2(.566,.787))/vec2(.1255,.079);':`
      if(part.y<.4)uv=(vec2(x,part.y)-vec2(.645,.269))/vec2(.086,.0355);
      else uv=(vec2(x,part.y)-vec2(x<.597?.524:.669,.59396))/vec2(.0665,.0525);`}
    }else{
      ${truck?'uv=(vec2(x,part.y)-vec2(x<.596?.5425:.6495,.653))/vec2(.0535,.059);':`
      if(x<.25)uv=vec2(part.x/.203,(part.y-.901)/.014);
      else uv=(vec2(x,part.y)-vec2(x<.609?.54:.678,.662))/vec2(.069,.045);`}
    }
    float fine=1.-smoothstep(.045,.28,max(fwidth(uv.x),fwidth(uv.y)));
    float edge=max(abs(uv.x),abs(uv.y));
    float rim=smoothstep(.78,.97,edge);
    float r=length(uv+vec2(.13*normalize(lampEye).x,0.));
    float lit=step(1.2,diffuseColor.r);
    vec2 prism=fract(uv*vec2(8.,5.))-.5;
    float eyeOffset=normalize(lampEye).x;
    float flute=sin(uv.x*49.+.52*sin(uv.y*13.));
    float reflector=.5+.5*cos(atan(uv.y,uv.x)*14.+r*5.+eyeOffset*3.);
    float bowl=.14+.22*reflector+.27*smoothstep(-.06,.08,-uv.y);
    float ring=1.-smoothstep(.022,.067,abs(r-.78));
    float bulb=1.-smoothstep(.12,.29,r);
    float glint=1.-smoothstep(.03,.105,abs(uv.y-.44+.12*uv.x+.14*eyeOffset));
    if(head){
      vec3 silver=vec3(.73,.81,.9)*(bowl+.07*flute+.18*ring);
      silver=mix(silver,vec3(.27,.225,.17),bulb);
      silver+=vec3(.4)*glint+.66*(1.-smoothstep(.04,.112,length(uv-vec2(-.07,.08))));
      vec3 cold=mix(vec3(.205,.235,.259),silver,fine)*(1.-.6*rim*fine);
      vec3 hot=diffuseColor.rgb*(.14+.97*exp(-r*r*3.1)+fine*(.048*flute+.056*reflector+.065*ring));
      diffuseColor.rgb=mix(cold,hot,lit);
    }else{
      float facets=1.-smoothstep(.04,.57,length(prism));
      float lens=.45+.21*(1.-r)+fine*(.47*facets+.08*flute-.23*rim);
      diffuseColor.rgb*=lens+lit*1.14*exp(-r*r*3.);
      diffuseColor.rgb+=fine*(.065*glint+.028*facets)*vec3(1.,.55,.47);
    }`
}
