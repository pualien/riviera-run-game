import * as T from 'three'
import type {Span} from './crossings'
import type {Imperia} from './imperia'

type Node=Span['points'][number]
const offset=(p:Node,d:number,h:number)=>[p.x+p.nx*d,p.y+h,p.z+p.nz*d]
export function crossingView(scene:T.Scene,city:Imperia,tar:T.Texture){
  const concrete=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88})
  // Project weathering and panel seams in metres. The warm bounce
  // beneath each luminaire is baked into the bore, avoiding dozens of lights.
  concrete.onBeforeCompile=s=>{
    s.vertexShader='attribute vec2 station; varying vec2 passage; varying vec3 surfacePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      passage=station;surfacePoint=position;`)
    s.fragmentShader='varying vec2 passage; varying vec3 surfacePoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 cell=floor(surfacePoint*36.);
      float grain=fract(52.982*fract(dot(cell,vec3(.06711,.005837,.0216))));
      float joint=1.-smoothstep(.012,.036,abs(fract(passage.x/4.)-.5));
      diffuseColor.rgb*=(.88+.20*grain)*(1.-joint*.28);
      `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float pool=pow(.5+.5*cos(passage.x*.5235988),2.);
      totalEmissiveRadiance+=vec3(.24,.17,.085)*pool*passage.y;`)
  }
  const asphalt=new T.MeshStandardMaterial({map:tar,color:0x858585,side:T.DoubleSide,roughness:.8})
  const glow=new T.MeshBasicMaterial({color:0xffe6bc,side:T.DoubleSide})
  const chunks=new Map<number,{x:number,z:number,group:T.Group}>()
  const bins=new Map<number,{span:Span,a:Node,b:Node}[]>()
  for(const span of city.crossings?.spans??[])for(let i=1;i<span.points.length;i++){
    const a=span.points[i-1],b=span.points[i],key=Math.floor(a.x/384)*1000+Math.floor(a.z/384)
    if(!bins.has(key))bins.set(key,[])
    bins.get(key)!.push({span,a,b})
  }
  function build(key:number){
    const group=new T.Group(),legs=bins.get(key)!
    const station:number[]=[],wall:number[]=[],colors:number[]=[],road:number[]=[],uv:number[]=[],bulbs:number[]=[]
    for(const {a,b,span} of legs){
      const r=span.width/2+.36
      function strip(u:number,y:number,v:number,h:number,c:number,target=wall){
        const l=offset(a,u,y),m=offset(a,v,h),n=offset(b,v,h),o=offset(b,u,y)
        target.push(...l,...m,...n,...l,...n,...o)
        if(target===wall){
          const color=new T.Color(c)
          for(let k=0;k<6;k++){
            colors.push(color.r,color.g,color.b)
            station.push(k===0||k===1||k===3?a.d:b.d,span.tunnel?Math.max(.05,(k===0||k===3||k===5?y:h)/5.6):0)
          }
        }
      }
      strip(-r,0,r,0,0,road)
      const s=a.d*.22,t=b.d*.22,w=r*.44
      uv.push(0,s,w,s,w,t,0,s,w,t,0,t)
      if(r>3&&Math.floor((a.d+b.d)/9)%2===0)strip(-.067,.014,.067,.014,0xd7d1b3)
      for(const sign of [-1,1]){
        const side=sign*r
        strip(side-sign*.49,.015,side-sign*.37,.015,0xe7dcb9)
        strip(side,0,side,.34,0x787468)
        strip(side,.34,side-sign*.22,.34,0xbbb5a3)
        if(span.tunnel){
          strip(side,.34,side,1.3,0xaaa799)
          strip(side,1.3,side,1.53,0xab6330)
          strip(side,1.53,side,3.35,0x746e64)
          for(let k=0;k<8;k++){
            const l=k*Math.PI/16,h=(k+1)*Math.PI/16
            strip(side*Math.cos(l),3.35+2.25*Math.sin(l),side*Math.cos(h),3.35+2.25*Math.sin(h),0x494647)
          }
          if(Math.floor(a.d/12)!==Math.floor(b.d/12))strip(side*.69,4.82,side*.63,4.91,0,bulbs)
        }else{
          strip(side,0,side,-.84,0x766e64)
          strip(side,.61,side,.81,0xa9aba8)
          strip(side,.98,side,1.08,0x7d8381)
          const post={...a,x:a.x+(b.x-a.x)*.04,z:a.z+(b.z-a.z)*.04}
          wall.push(...offset(a,side,.3),...offset(post,side,.3),...offset(post,side,1.08),...offset(a,side,.3),...offset(post,side,1.08),...offset(a,side,1.08))
          for(let k=0;k<6;k++){colors.push(.23,.23,.22);station.push(a.d,0)}
        }
      }
      if(!span.tunnel){
        strip(-r,-.84,r,-.84,0x514c46)
        if(Math.floor(a.d/28)!==Math.floor(b.d/28)){
          const depth=a.y-city.height(a.x,a.z)+2
          if(depth>1)for(let k=0;k<8;k++){
            const p=(n:number,y:number)=>[a.x+Math.cos(n*Math.PI/4)*1.1,a.y+y,a.z+Math.sin(n*Math.PI/4)*1.1]
            wall.push(...p(k,-depth),...p(k,-.5),...p(k+1,-.5),...p(k,-depth),...p(k+1,-.5),...p(k+1,-depth))
            for(let j=0;j<6;j++){colors.push(.29,.26,.23);station.push(a.d,0)}
          }
        }
      }
    }
    for(const [positions,mat] of [[wall,concrete],[road,asphalt],[bulbs,glow]] as const){
      if(!positions.length)continue
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      if(positions===wall)geometry.setAttribute('station',new T.Float32BufferAttribute(station,2))
      if(positions===wall)geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      if(positions===road)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geometry.computeVertexNormals()
      const mesh=new T.Mesh(geometry,mat)
      mesh.castShadow=mesh.receiveShadow=mat!==glow
      group.add(mesh)
    }
    scene.add(group)
    chunks.set(key,{group,x:legs[0].a.x,z:legs[0].a.z})
  }
  let lastX=Infinity,lastZ=Infinity
  return (x:number,z:number)=>{
    if(Math.abs(x-lastX)+Math.abs(z-lastZ)<45)return
    lastX=x;lastZ=z
    for(const [key,c] of chunks)if(Math.hypot(x-c.x,z-c.z)>1550){
      scene.remove(c.group)
      for(const mesh of c.group.children)(mesh as T.Mesh).geometry.dispose()
      chunks.delete(key)
    }
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const key=(Math.floor(x/384)+i)*1000+Math.floor(z/384)+j
      if(bins.has(key)&&!chunks.has(key))build(key)
    }
  }
}
