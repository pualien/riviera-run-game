import * as T from 'three'

// Gulls over the tidal basin. Flight arcs have independent periods. The inner
// wing rotates first and the tips trail on each beat before a longer glide.
export function seabirds(scene:T.Object3D){
  const palette=new T.Color(),body:number[]=[],colors:number[]=[]
  function face(color:number,...points:number[][]){
    palette.set(color)
    for(const v of points){body.push(...v);colors.push(palette.r,palette.g,palette.b)}
  }
  const grey=0x9ca5ae,white=0xf5ebda,tip=0x373939
  for(const s of [-1,1]){
    const a=[0,.03,-.21],b=[s*.087,-.044,.034],c=[0,.022,.346],d=[0,.101,.038],e=[0,-.077,-.064]
    face(white,a,b,c,a,b,d,b,d,c,a,b,e,b,c,e)
    face(white,a,[s*.04,.039,-.18],[0,.027,-.316])
    const f=[s*.422,.146,-.147],g=[s*.376,.129,.074],h=[s*.716,.052,.11],i=[s*.589,.087,.113]
    face(white,a,f,g,a,g,b)
    face(grey,g,f,i)
    face(tip,f,h,i)
    face(white,c,[s*.14,.021,.32],b)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(body,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92})
  const time={value:0}
  mat.onBeforeCompile=s=>{
    s.uniforms.clockBird=time
    s.vertexShader='uniform float clockBird;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float seed=float(gl_InstanceID)*1.47;
      float phase=clockBird*17.4+seed;
      float span=abs(position.x);
      float flaps=smoothstep(.34,.79,sin(clockBird*1.14+seed));
      float a=flaps*.65*sin(phase-span*1.26);
      transformed.y+=sin(a)*max(0.,span-.089);
      transformed.x*=cos(a);
    `)
  }
  const flock=new T.InstancedMesh(geo,mat,11)
  const pose=new T.Object3D()
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage)
  flock.frustumCulled=false
  scene.add(flock)
  return (t:number)=>{
    time.value=t
    for(let i=0;i<flock.count;i++){
      const radius=18+(i*11)%26
      const phase=t*(5.78+i%4)/radius+i*2.39
      pose.position.set((i<6?31:99)+radius*Math.cos(phase),10+i%5*1.66+1.6*Math.sin(phase*1.79),116-i*28+radius*Math.sin(phase))
      pose.rotation.set(.061*Math.cos(phase*1.79),Math.PI-phase,-.214+.15*Math.sin(phase*1.4),'YXZ')
      pose.updateMatrix()
      flock.setMatrixAt(i,pose.matrix)
    }
    flock.instanceMatrix.needsUpdate=true
  }
}
