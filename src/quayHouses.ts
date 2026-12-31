import survey from './quay-survey.json'
import * as T from 'three'
import {batch} from './bikes'

// Interpret the adjoining painted houses in the Papalini and Frisina
// reference photos. Bay numbers run west to east, starting at zero.
export const houses=new Map([
  [7,{paint:0xe4c181,trim:0xf9eac9,iron:0x36413e,shutter:0x304c47,terrace:1,line:3}],
  [8,{paint:0xe2a273,trim:0xffe6bb,iron:0x403631,shutter:0x46534a,terrace:-1,line:-1}],
  [9,{paint:0xf1d4a3,trim:0xfff0d7,iron:0x293d39,shutter:0x244439,terrace:0,line:1}],
  [10,{paint:0xeac88e,trim:0xffe6bc,iron:0x394845,shutter:0x21443d,terrace:0,line:2}],
  [11,{paint:0xd98b82,trim:0xf9e1c4,iron:0x283532,shutter:0x23463a,terrace:1,line:0}],
  [12,{paint:0xf6e5bb,trim:0xfff0d7,iron:0x314547,shutter:0x305956,terrace:-1,line:-1}],
  [13,{paint:0xe8b482,trim:0xffecd3,iron:0x432f2d,shutter:0x424635,terrace:0,line:3}],
  [14,{paint:0xc88165,trim:0xeec59f,iron:0x303636,shutter:0x2d4d46,terrace:2,line:-1}],
  [15,{paint:0xf3ddad,trim:0xfff3db,iron:0x403934,shutter:0x435857,terrace:1,line:-1}]
])
type House=NonNullable<ReturnType<typeof houses.get>>
type Trim=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt?:number)=>void

export function measuredFront(id:number){
  if(id!==10&&id!==11)return
  const slabs=survey[id],levels=slabs.map(s=>s.height)
  // The yellow building has windows but no continuous lower slab.
  if(id===10)levels.unshift(2*levels[0]-levels[1])
  return {slabs,levels}
}

export function frontage(house:House,width:number,height:number,trim:Trim,id:number){
  const front=measuredFront(id)
  const center=width/2
  // Projecting stucco courses, a recessed shadow line and a gutter.
  trim(house.trim,center,height-.42,.86,width,.24,.21)
  trim(0x937760,center,height-.31,.97,width,.05,.22)
  trim(house.trim,center,height-.22,1.04,width,.14,.29)
  trim(house.iron,center,height+.12,1.2,width,.126,.15)
  for(const x of [.21,width-.21])trim(house.trim,x,(height+4.4)/2,.83,.26,height-4.4,.109)
  if(front){
    for(const {left,right,height:y,depth:d} of front.slabs){
      const x=(left+right)/2,w=right-left,z=.79+d
      trim(house.trim,x,y-.09,z-d/2,w,.18,d)
      trim(0xa18573,x,y-.14,z,w,.035,.04)
      const bars=Math.ceil(w/.146)
      for(let i=0;i<=bars;i++){
        const u=left+i*w/bars
        trim(house.iron,u,y+.51,z-.04,i%7?.022:.046,1.02,.027)
        if(i%7===3)trim(house.trim,u,y-.27,.79+d*.39,.145,.19,d*.85,.24)
      }
      for(const h of [.09,.89,1.02]){
        trim(house.iron,x,y+h,z-.04,w,.041,.046)
        for(const u of [left,right])trim(house.iron,u,y+h,.79+d/2,.041,.041,d)
      }
      for(const u of [left,right])for(let t=.13;t<d-.09;t+=.14)
        trim(house.iron,u,y+.51,.79+t,.022,1.02,.027)
    }
    return
  }
  if(house.terrace<0)return
  const y=4.56+house.terrace*3.23,w=width-.62
  trim(house.trim,center,y-.103,1.48,w,.178,1.56)
  trim(0xa18573,center,y-.156,2.26,w,.04,.055)
  for(let i=0;i<Math.floor(w);i++){
    const x=.31+(i+.5)*w/Math.floor(w)
    trim(house.trim,x,y-.306,1.35,.154,.22,1.06,.24)
  }
  for(const dh of [.08,.87,1.01])trim(house.iron,center,y+dh,2.24,w,.037,.039)
  const bars=Math.ceil(w/.156)
  for(let i=0;i<=bars;i++)trim(house.iron,.31+i*w/bars,y+.5,2.24,i%7?.022:.046,1,.028)
  for(const x of [.31,width-.31]){
    for(const dh of [.08,1.01])trim(house.iron,x,y+dh,1.55,.038,.038,1.4)
    for(let i=0;i<8;i++)trim(house.iron,x,y+.5,1.04+i*.151,.022,1,.028)
  }
}

// The red parapet and pale balusters west of the covered roof terrace,
// and the steel frame above the pink house, follow the two harbour photos.
export function roofline(id:number,w:number,y:number,trim:Trim){
  if(id===9||id===14){
    trim(0xc87861,w/2,y+.46,.9,w,.58,.21)
    for(const dy of [.78,1.51])trim(0xf1dfc2,w/2,y+dy,.9,w,.12,.33)
    const n=Math.floor(w/.29)
    for(let i=0;i<n;i++){
      const x=w*(i+.5)/n
      trim(0xede2c9,x,y+1.14,.9,.103,.68,.13)
      trim(0xdfceb3,x,y+1.09,.9,.17,.29,.17)
    }
  }else if(id===10||id===11){
    const c=id===10?0x514539:0x46534c,left=w*.19,right=w*.83
    trim(id===10?0xeac88e:0xd98b82,w/2,y+.64,.58,w,.94,.24)
    trim(0xf2e5cf,w/2,y+1.14,.58,w,.106,.34)
    for(const x of [left,(left+right)/2,right]){
      trim(c,x,y+1.76,.17,.085,1.8,.085)
      trim(c,x,y+1.49,-2.61,.085,2.52,.085)
      trim(c,x,y+2.7,-1.23,.09,.11,3.18,.052)
    }
    trim(c,w/2,y+2.62,.24,right-left+.4,.12,.12)
    if(id===10)trim(0x978369,w/2,y+2.8,-1.23,right-left+.49,.105,3.32,.052)
  }
}

// A striped blind runs from a roller to a weighted hem on two stays.
export function sunBlind(trim:Trim,x:number,top:number,drop:number,ink:number){
  const reach=.26+drop*.27,angle=-Math.atan2(reach,drop)
  const length=Math.hypot(reach,drop)
  trim(0xe5ddc8,x,top+.035,1.16,1.66,.14,.18)
  for(let i=-6;i<=6;i++){
    const c=i%2?ink:0xf5ebd3
    trim(c,x+i*.118,top-drop/2,1.16+reach/2,.118,length,.028,angle)
    trim(c,x+i*.118,top-drop-.057,1.16+reach,.118,.123,.032)
  }
  trim(0x675e51,x,top-drop,1.16+reach,1.62,.046,.054)
  for(const side of [-1,1])trim(0x514f46,x+side*.79,top-drop,1+reach/2,.035,.038,reach+.32)
}

// A wall socket at either end carries a shallow catenary. Fabric follows
// the line across its top edge and ripples more freely towards the hem.
export function fittings(parent:T.Group,frame:T.Matrix4,house:House,width:number,id:number){
  const p=batch(),v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
  const utility=(t:number)=>v(.07+t*(width-.14),4.24-.17*4*t*(1-t),1.322)
  function wire(point:(t:number)=>T.Vector3,r:number){
    for(let k=0;k<12;k++)p.rail(0x362e28,r,point(k/12),point((k+1)/12))
  }
  wire(utility,.018)
  for(const t of [0,.5,1]){
    const a=utility(t)
    p.box(0x595449,.11,.14,.22,a.x,a.y,1.23)
  }
  // The Calata photo shows shallow dishes clamped outside the rail.
  if(id===13&&house.terrace>=0){
    const x=width*.79,y=4.56+house.terrace*3.23
    const centre=v(x,y+1.18,2.52)
    const rotation=new T.Euler(-.48,.45,0,'YXZ')
    const dish=new T.LatheGeometry(Array.from({length:9},(_,i)=>
      new T.Vector2(.046*i,.0015*i*i)),32).rotateX(Math.PI/2)
    dish.applyMatrix4(new T.Matrix4().makeRotationFromEuler(rotation))
    p.append(dish,0xd3cfc3,centre.x,centre.y,centre.z)
    const feed=centre.clone().add(v(0,-.071,.39).applyEuler(rotation))
    p.rail(house.iron,.024,v(x,y+.22,2.29),v(x,y+1.16,2.29))
    p.rail(house.iron,.032,v(x,y+1.11,2.29),centre)
    p.rail(0xa6a196,.013,v(x,y+.85,2.52),feed)
    p.oval(0xdacdb6,.043,.039,.061,feed.x,feed.y,feed.z)
    for(let i=1;i<width-1;i+=1.36){
      p.rail(house.iron,.023,v(i,y-.83,.84),v(i,y-.21,2.13))
      p.box(house.iron,.096,.18,.069,i,y-.8,.84)
    }
  }
  // Salt-stained condenser cabinets mounted between the upper bays.
  if(id%2&&width>8){
    const bays=id===11?4:Math.round(width/3.5),x=width/bays,y=9.95
    p.box(0xdacfb7,.79,.53,.39,x,y,1.12)
    p.box(0xa89876,.82,.055,.42,x,y+.27,1.12)
    const drum=new T.CylinderGeometry(.206,.206,.035,16).rotateX(Math.PI/2)
    p.append(drum,0x443f38,x-.09,y,1.322)
    for(let n=-5;n<=5;n++)p.box(0xc9bea8,.42,.014,.026,x-.09,y+n*.036,1.35)
    for(const side of [-1,1]){
      const u=x+side*.3
      p.box(house.iron,.045,.055,.53,u,y-.295,1.1)
      p.rail(house.iron,.017,v(u,y-.31,1.27),v(u,y-.61,.84))
    }
    p.rail(0xb9a689,.026,v(x+.35,y,1.17),v(x+.45,y-.12,.78))
  }
  if(house.line<0){
    // Sloping striped shades on façades without drying racks.
    const count=Math.max(1,Math.round(width/3.5)),span=width/count
    for(let i=0;i<count;i++){
      const x=span*(i+.5),y=6.98
      for(let j=-5;j<=5;j++){
        const c=j%2?house.shutter:0xf9eccd
        p.box(c,.161,.032,1.51,x+j*.16,y,1.78,0,.405)
        p.box(c,.161,.15,.035,x+j*.16,y-.37,2.47)
      }
      for(const side of [-.83,.83]){
        p.rail(house.iron,.02,v(x+side,y-.69,.8),v(x+side,y-.3,2.46))
      }
    }
  }else{
    const base=measuredFront(id)?.levels[house.line]??4.52+house.line*3.23
    const start=(width-3.5)*.5
    const laundry=(t:number)=>v(start+3.5*t,base+2.17-.16*4*t*(1-t),1.82)
    for(const t of [0,1]){
      const a=laundry(t)
      p.rail(house.iron,.024,v(a.x,a.y,.78),a)
      p.rail(house.iron,.016,v(a.x,a.y-.41,.78),a)
    }
    wire(laundry,.011)
    const cloth=[0xfff2d4,0x538da1,0xe7d2aa,0xb64937,0xf7eccf]
    let left=.064
    for(let i=0;i<4;i++){
      const w=i===1?.26:.18,h=.54+((i*3+id)%5)*.112
      const fabric=new T.PlaneGeometry(1,1,16,6),pos=fabric.attributes.position
      for(let n=0;n<pos.count;n++){
        const u=pos.getX(n)+.5,drop=.5-pos.getY(n),a=laundry(left+w*u)
        const fold=Math.sin(u*19+i)+.4*Math.cos(u*32)
        pos.setXYZ(n,a.x+.045*drop*fold,a.y+.018-h*drop+.023*drop*fold,a.z+.038*fold+drop*(.113+.059*fold))
      }
      fabric.computeVertexNormals()
      p.append(fabric,cloth[(i+id)%cloth.length])
      for(const t of [left+.012,left+w-.012]){
        const a=laundry(t)
        p.box(0xab754f,.034,.099,.085,a.x,a.y+.021,a.z)
      }
      left+=w+.036
    }
  }
  const mesh=p.add(parent,.91,0)
  mesh.material.side=T.DoubleSide
  mesh.applyMatrix4(frame)
}

// Additional wear follows the outboard wall, even when the facade is split
// into separate spandrel, jamb and lintel instances. Keep the district bake.
export function portRender(source:T.MeshStandardMaterial,scan:T.Texture){
  const wall=source.clone()
  wall.customProgramCacheKey=()=>source.customProgramCacheKey()+'-salt'
  wall.onBeforeCompile=(s,r)=>{
    source.onBeforeCompile(s,r)
    s.uniforms.saltRelief={value:scan}
    s.fragmentShader='uniform sampler2D saltRelief;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec2 siteM=vMapUv*2.23;
      float storey=mod(heightLF-4.4,3.23);
      float ledge=1.-smoothstep(.0,.68,storey);
      float lintel=smoothstep(2.07,3.13,storey);
      vec4 cracks=texture2D(saltRelief,siteM/4.7);
      float streak=texture2D(saltRelief,siteM*vec2(.72,.053)).a;
      float deposit=(1.-smoothstep(.19,.42,streak))*(.27+.54*lintel+.18*wallWet);
      float missing=(1.-smoothstep(.16,.29,cracks.a))*(.4+.42*ledge);
      diffuseColor.rgb*=1.-vec3(.18,.22,.24)*deposit-.095*lintel-.08*ledge;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.205,.157),missing);
      roughnessFactor=clamp(roughnessFactor+.1*missing-.12*deposit*wallWet,.45,1.);`)
  }
  return wall
}

export function paintTrim(material:T.MeshStandardMaterial,wood:T.Texture){
  material.onBeforeCompile=s=>{
    s.uniforms.joinery={value:wood}
    const vars='varying vec3 trimSite; varying float longEdge;\n'
    s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      trimSite=(instanceMatrix*vec4(position,1.)).xyz;
      longEdge=step(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));`)
    s.fragmentShader=vars+'uniform sampler2D joinery;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 plank=vec2(trimSite.x+.57*trimSite.z,trimSite.y);
      float veins=texture2D(joinery,mix(plank.yx,plank,longEdge)*vec2(.84,.43)).r;
      float painted=1.-smoothstep(.12,.48,diffuseColor.g);
      diffuseColor.rgb*=mix(1.,clamp(.65+veins*6.8,.72,1.37),.29+.48*painted);
      diffuseColor.rgb+=vec3(.032,.023,.013)*smoothstep(.116,.19,veins)*painted;`)
  }
}
