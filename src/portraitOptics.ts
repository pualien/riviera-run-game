import * as T from 'three'

// Record the corneal frame before individual jaw, brow and gaze changes.
// The iris moves with its own vertices. The white of the eye stays fixed.
export function opticalCoordinates(g:T.BufferGeometry,seed:number,rest:T.BufferGeometry['attributes'][string]){
  const {position:p,uv,color,normal}=g.attributes
  const attr=new T.BufferAttribute(new Int16Array(p.count*3),3,true)
  const radial=new T.Vector3(),n=new T.Vector3()
  let hair=0
  for(let i=0;i<p.count;i++){
    const region=uv.getY(i)
    if(region===-4){
      const r=color.getX(i)
      const x=(Math.abs(rest.getX(i))-.032)/.015,y=(rest.getY(i)-1.6521)/.015
      // Negative tag for sclera, positive for all layers of the iris.
      attr.setXYZ(i,x*Math.sign(p.getX(i)),y,r>.12&&r<.72?-1:.12+.84*seed)
    }
    if(region!==-3)continue
    const k=hair++-504
    if(k>=0){
      const j=k%21,row=Math.floor(j/3)
      attr.setXYZ(i,(j%3-1)*.86+.08*Math.sin(row*.9+Math.floor(k/21)),row/6,1)
    }
    radial.set(p.getX(i)*1.3,p.getY(i)-1.677,(p.getZ(i)+.009)*.81).normalize()
    n.fromBufferAttribute(normal,i).lerp(radial,.69).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  g.setAttribute('optics',attr)
}

// Written after the individual clothing and portrait layers, before lighting.
export const opticsFragment=`
  vec2 irisXY=opticalLF.xy*3.;
  float eyeRadius=length(irisXY);
  float irisAA=clamp(length(fwidth(irisXY)),.024,.46);
  float hairAA=1.-smoothstep(.00045,.0028,length(fwidth(bindPoint)));
  if(regionLF>3.5){
    float edgeEye=smoothstep(.86,2.7,abs(irisXY.x));
    float lidEye=smoothstep(-.36,.71,irisXY.y+.11*abs(irisXY.x));
    vec3 whiteEye=mix(vec3(.59,.536,.461),vec3(.39,.185,.144),edgeEye);
    if(opticalLF.z<0.){
      // Warm inner canthus and a narrow wet strip along the lower lid.
      float meniscus=1.-smoothstep(.02,.18,abs(irisXY.y+.9-.085*irisXY.x*irisXY.x));
      diffuseColor.rgb=whiteEye*(.79-.38*lidEye)+.068*meniscus;
      roughnessFactor=.24-.13*meniscus;
    }else{
      float theta=atan(irisXY.y,irisXY.x+.00001);
      float streaks=sin(43.*theta+3.*sin(19.*theta)+eyeRadius*8.)+.52*sin(81.*theta-7.*eyeRadius);
      float apertureLF=mix(.365,.515,quayLight);
      float pupil=smoothstep(apertureLF-irisAA*.53,apertureLF+irisAA*.53,eyeRadius);
      float rim=1.-smoothstep(.74,1.,eyeRadius);
      vec3 pigment=mix(vec3(.144,.063,.021),vec3(.056,.139,.135),smoothstep(.48,.89,opticalLF.z));
      pigment+=vec3(.07,.031,.004)*(1.-smoothstep(.44,.67,eyeRadius));
      diffuseColor.rgb=vec3(.005,.003,.003)+pupil*(vec3(.011)+rim*pigment*(.93+.26*hairAA*streaks));
      diffuseColor.rgb*=1.-.52*lidEye;
      roughnessFactor=.15;
    }
  }else if(regionLF>2.5&&opticalLF.z>.5){
    float acrossHair=opticalLF.x+.046*sin(8.*opticalLF.y+4.*opticalLF.x);
    float fibres=sin(39.*acrossHair)+.54*sin(78.*acrossHair+1.6)+.32*sin(119.*acrossHair);
    float rootShade=smoothstep(.02,.58,opticalLF.y);
    diffuseColor.rgb*=mix(.72,1.04,rootShade);
    float silk=hairAA*fibres;
    diffuseColor.rgb*=.91+.28*silk;
    roughnessFactor=clamp(roughnessFactor-.119-.067*silk,.29,.71);
  }
  #include <normal_fragment_begin>
`

export const cornealReflection=`
  #include <lights_fragment_end>
  if(regionLF>2.5&&regionLF<3.5&&opticalLF.z>.5){
    float sheen=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    reflectedLight.indirectSpecular+=sheen*vec3(.036,.027,.02)*(1.-.72*quayLight);
  }
  if(regionLF>3.5&&opticalLF.z>0.){
    vec2 shiftEye=normalize(vViewPosition).xy*.28;
    float sunEye=length(irisXY-vec2(.26,.32)-shiftEye);
    float skyEye=length((irisXY-vec2(-.21,.38)-shiftEye)*vec2(.58,1.8));
    float glintEye=1.-smoothstep(.055,.105+irisAA*.38,sunEye);
    glintEye+=.24*(1.-smoothstep(.03,.17+irisAA*.24,skyEye));
    vec3 lightEye=reflectedLight.indirectDiffuse+reflectedLight.directDiffuse;
    totalEmissiveRadiance+=vec3(.81,.91,1.)*glintEye*clamp(length(lightEye)*39.,.035,1.5);
  }
`

// A single close-range mesh per hairstyle. Each tapered ribbon follows the
// authored seven-section lock after tailoring, in the head bone's local frame.
const fibres=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
const strandMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.52})
export function groom(mesh:T.SkinnedMesh,head:T.Object3D,cut?:string){
  const g=mesh.geometry
  let ribbons=fibres.get(g)
  if(!ribbons){
    const inverse=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(head as T.Bone)]
    const {position,uv,color}=g.attributes
    let first=0
    while(first<uv.count&&uv.getY(first)!==-3)first++
    const points:number[]=[],colors:number[]=[],indices:number[]=[],normals:number[]=[]
    const point=(i:number)=>new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(inverse)
    const tint=new T.Color()
    function ribbon(guide:T.Vector3[],seed:number,thickness:number){
      const curve=new T.CatmullRomCurve3(guide)
      const base=points.length/3
      const n=new T.Vector3(),width=new T.Vector3(),q=new T.Vector3()
      for(let j=0;j<=10;j++){
        const t=j/10
        curve.getPoint(t,q)
        n.set(q.x*1.35,q.y-.105,(q.z-.013)*.79).normalize()
        curve.getTangent(t,width).cross(n).normalize().multiplyScalar(thickness*(1-.95*t*t))
        q.addScaledVector(n,.0003+.0019*Math.sin(Math.PI*t)+.00058*Math.sin(seed+t*12))
        if(j===10)q.addScaledVector(curve.getTangent(1),.0035+.003*Math.cos(seed))
        for(const s of [-1,1]){
          points.push(q.x+s*width.x,q.y+s*width.y,q.z+s*width.z)
          normals.push(n.x,n.y,n.z)
          colors.push(tint.r,tint.g,tint.b)
        }
        const a=base+j*2
        if(j)indices.push(a-2,a-1,a,a,a-1,a+1)
      }
    }
    for(let start=first+504;start+20<uv.count&&uv.getY(start)===-3;start+=21){
      for(let f=0;f<6;f++){
        const seed=start*3.1+f*92.4
        const flank=f%2?1:-1
        const guide=Array.from({length:7},(_,k)=>{
          const center=start+3*k+1,mid=point(center)
          const axis=point(center+flank).sub(mid)
          const delta=(.12+.32*Math.floor(f/2)+.09*Math.sin(seed+k*.71))
          return mid.addScaledVector(axis,delta)
        })
        tint.fromBufferAttribute(color,start+1).multiplyScalar(1.34+.87*Math.cos(seed))
        ribbon(guide,seed,.00037)
      }
    }
    if(g.attributes.garment){
      // Follow the courier's swept scalp grid down to its outer ring.
      // Interleave finer tips between the broader sculpted locks.
      for(let i=0;i<324;i++){
        const seed=i*7.31,j=Math.floor(i/9)
        const f=(i%9+.5+.4*Math.sin(seed))/9
        const guide=[3,2,1,0].map(row=>{
          const start=first+36*row
          return point(start+j).lerp(point(start+(j+1)%36),f)
        })
        tint.fromBufferAttribute(color,first+j).multiplyScalar(1.65+.95*Math.cos(seed))
        ribbon(guide,seed,.00031)
      }
    }
    if(cut==='bob'||cut==='curls'){
      for(let i=0;i<420;i++){
        const seed=i*7.31,angle=i*2.4,r=Math.sqrt(i/420)
        tint.fromBufferAttribute(color,first+505).multiplyScalar(1.52+.91*Math.cos(seed))
        const guide=Array.from({length:10},(_,k)=>{
          const t=k/9
          if(cut==='bob'){
            const a=(i/420-.5)*3.94+.08*Math.sin(5*t+angle)
            const radius=.072+.035*Math.sin(Math.PI*t)+.003*Math.sin(7*t+seed)
            return new T.Vector3(radius*Math.sin(a),.183-t*(.179+.014*Math.sin(seed)),.018+(.102+.031*Math.sin(Math.PI*t))*Math.cos(a)-.014*(1-2*t))
          }
          const u=angle+.21*t+.105*Math.cos(seed+t*6.4)
          const q=r*.88+.15*t+.041*Math.sin(seed+t*6.4)
          return new T.Vector3(.109*q*Math.cos(u),.166+.076*Math.sqrt(Math.max(0,1-q*q))+.009*Math.sin(seed+t*6.4),.016+.137*q*Math.sin(u))
        })
        ribbon(guide,seed,.00073)
      }
    }
    ribbons=new T.BufferGeometry().setIndex(indices)
    for(const [name,values] of Object.entries({position:points,normal:normals,color:colors}))
      ribbons.setAttribute(name,new T.Float32BufferAttribute(values,3))
    fibres.set(g,ribbons)
  }
  const lod=new T.LOD()
  lod.name='Fine hair'
  lod.addLevel(new T.Mesh(ribbons,strandMaterial),0)
  lod.addLevel(new T.Object3D(),2.6,.12)
  head.add(lod)
}
