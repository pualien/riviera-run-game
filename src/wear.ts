import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {ground,roads,side} from './roads'

// Cast access covers following the street grade. The ribs have physical relief,
// so the sun never flashes off an entire perfectly flat cap at once.
export function coverGeometry(){
  const parts:T.BufferGeometry[]=[]
  function add(g:T.BufferGeometry,colour:number){
    const c=new T.Color(colour),rgb=[]
    for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b)
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    parts.push(g)
  }
  add(new T.CylinderGeometry(.375,.391,.046,32).translate(0,-.018,0),0x241e1b)
  add(new T.CylinderGeometry(.318,.326,.011,32).translate(0,.007,0),0x484742)
  add(new T.TorusGeometry(.35,.008,5,32).rotateX(Math.PI/2).translate(0,.006,0),0x665f53)
  for(let i=-5;i<=5;i++){
    const length=2*Math.sqrt(.286**2-(i*.053)**2)
    add(new T.BoxGeometry(length,.009,.017).translate(0,.014,i*.053),0x625e55)
  }
  return mergeGeometries(parts)
}

export function ironwork(){
  const geo=coverGeometry()
  const capacity=Object.values(roads).reduce((sum,path)=>sum+Math.ceil(path[path.length-1].s/26),0)
  const covers=new T.InstancedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.5,roughness:.79}),capacity)
  const pose=new T.Object3D()
  let count=0
  for(const path of Object.values(roads)){
    let next=2.5
    for(const point of path){
      if(point.s<next)continue
      next+=26
      if(point.z>193||point.z< -181||Math.abs(point.z-110)<9||Math.abs(point.z+135)<9)continue
      const {x,y,z}=side(point,-.93)
      pose.position.set(x,y+.005,z)
      pose.rotation.set(ground(x,z-.5)-ground(x,z+.5),0,ground(x+.5,z)-ground(x-.5,z))
      pose.rotateY(-point.heading+.62)
      pose.updateMatrix()
      covers.setMatrixAt(count++,pose.matrix)
    }
  }
  covers.count=count
  covers.receiveShadow=true
  return covers
}

export const asphaltGLSL=`
  vec2 st=vSite.xz;
  float edge=vLane.x;
  float fromCenter=vLane.y;
  float lineAA=max(.009,.55*fwidth(edge));
  vec3 gravel=texture2D(map,vMapUv).rgb;
  float noiseLF=texture2D(lime,vMapUv*.49).g;
  // A low-frequency maintenance mask varies the binder between resurfacing runs.
  float wear=.72+.27*(noise(st*.24)-.5);
  vec3 asphalt=gravel*vec3(.48,.51,.55)*(.42+.8*wear);
  // Sawn service trenches and patched joints seen along the Porto Maurizio quay.
  // Feather boundaries at distance. Keep repairs in the lane, out of the junction.
  float saw=abs(st.x+2.55+.026*(wear-.65)+.016*gravel.g);
  float trench=(1.-smoothstep(.59-lineAA,.61+lineAA,saw))*
    smoothstep(116.,116.1,st.y)*(1.-smoothstep(128.,128.03,st.y));
  float strip=(1.-smoothstep(.36-lineAA,.4+lineAA,abs(st.y-116.+.07*gravel.r)))*
    (1.-smoothstep(4.6,4.67,abs(st.x+1.)));
  float repair=max(trench,strip);
  asphalt*=1.-.29*repair;
  float roadEdge=abs(fromCenter);
  float track=abs(abs(roadEdge-2.24)-.83);
  float rubbed=(1.-smoothstep(.07,.53,track))*(1.-smoothstep(-2.,-.36,edge));
  asphalt*=1.-rubbed*.108;
  // Granular paint loss and irregular resurfacing expose the original aggregate.
  float grit=gravel.g*.58;
  float marks=1.-smoothstep(.054-lineAA,.076+lineAA,abs(edge+.36+grit*.042));
  float dash=abs(mod(vLane.z+1.65,6.)-3.);
  float dashAA=min(.85,max(.009,.5*fwidth(vLane.z)));
  marks=max(marks,(1.-smoothstep(.038-lineAA,.075+lineAA,roadEdge))*(1.-smoothstep(1.35-dashAA,1.35+dashAA,dash)));
  marks*=smoothstep(8.,16.,min(abs(st.y-110.),abs(st.y+135.)))*smoothstep(-193.,-183.,st.y)*(1.-smoothstep(196.,201.,st.y));
  if(abs(st.y+160.)<1.6 && abs(st.x)<7.7)marks=step(.51,fract(st.x*.82));
  float loss=smoothstep(.04,.137,grit)*smoothstep(.32,.54,noiseLF)*smoothstep(.31,.73,wear);
  asphalt=mix(asphalt,vec3(.62,.54,.42),marks*loss*(1.-repair));
  float salt=texture2D(lime,vMapUv.yx*2.7).g;
  asphalt*=.9+.12*salt;
  // Subtle warm grit and edge filth collect in the gutter.
  float rim=exp(-abs(edge)*7.);
  asphalt=mix(asphalt,vec3(.12,.078,.036),rim*.51*(1.-noiseLF*.53));
  vec3 walk=texture2D(pavers,st*.5).rgb*vec3(1.05,1.32,1.61);
  float apron=step(207.98,st.y);
  float curb=smoothstep(-.046,.05,edge);
  float stripe=1.-smoothstep(.225-lineAA,.244+lineAA,edge);
  float kerb=.5-abs(fract(vLane.z*.93)-.5);
  vec3 block=vec3(.44,.398,.333)*(.61+salt*.46+grit*.74);
  block*=.76+.24*smoothstep(.002,.021+lineAA,kerb);
  walk=mix(walk,block,stripe)*(1.-.52*smoothstep(1.34,3.12,edge));
  float shelter=max(max(apron,smoothstep(.45,2.,edge)),1.-smoothstep(0.,.28,vLane.w));
  // Shallow hollows follow the wheel tracks and drainage channel. Dry
  // aggregate interrupts their edges while the centres reflect the sky.
  float basin=.5;
  if(uWet>.001){
    float pocket=texture2D(drainage,st/64.).r;
    basin=pocket-.046*rubbed-.104*exp(-abs(edge+.23)*1.76);
  }
  float rain=uWet*(1.-shelter)*(1.-.83*smoothstep(.43,.64,basin));
  float puddle=uPool*rain*(1.-smoothstep(.325,.393,basin+(grit-.1)*.142));
  diffuseColor.rgb=mix(asphalt,walk,curb)*(1.-.51*rim);
  vec2 slot=vec2(edge+.178,mod(vLane.z+3.1,14.2)-7.1);
  float inlet=(1.-smoothstep(.117,.14+lineAA,abs(slot.x)))*(1.-smoothstep(.31,.34+lineAA,abs(slot.y)));
  diffuseColor.rgb*=1.-inlet*(.42+.5*step(.4,fract(slot.y*15.)))/(1.+lineAA*13.);
  diffuseColor.rgb*=1.-rain*.33-puddle*.24;
  vec2 board=st*vec2(4.63,.465);
  float plank=floor(board.x);
  board.y+=fract(plank*.3791);
  vec2 gap=.5-abs(fract(board)-.5);
  float grainBoard=texture2D(lime,vec2(board.x*.49+.024*noiseLF,board.y*.123)).g;
  float curl=sin(board.x*41.+grainBoard*9.+sin(board.y*4.+plank)*1.4);
  float varnish=clamp(grainBoard*.85+curl*.071+.22*fract(plank*.733+floor(board.y)*.46),0.,1.);
  vec3 interior=mix(vec3(.057,.025,.014),vec3(.355,.206,.109),varnish)*(.69+wear*.47);
  interior*=.47+.53*smoothstep(.001,.027+lineAA,gap.x)*smoothstep(.0,.004+lineAA*.37,gap.y);
  interior*=mix(1.,.34,smoothstep(1.56,1.914,abs(st.x))*smoothstep(209.,209.86,st.y));
  diffuseColor.rgb=mix(diffuseColor.rgb,interior,apron);
  diffuseColor.rgb*=1.-.61*smoothstep(208.,210.,st.y);
`
