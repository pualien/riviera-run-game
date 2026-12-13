import {offshoreGLSL,beachField} from './seaState'
import {sandRelief} from './surfaceWeather'
import * as T from 'three'
import {imperia,inside,tileKey} from './imperia'
import {repeatScan} from './imperiaPhotos'

// Continue only mapped sandy shorelines below the tide. Stop the strip
// at piers and seawalls. The original ground and collision limits stay put.
export function foreshore(scene:T.Scene,time:{value:number},moisture:{value:number},wind:{value:number}){
  const beaches=beachField()
  const q=imperia.sea,vertices:number[]=[],uv:number[]=[]
  const wet=(x:number,z:number)=>imperia.tiles.get(tileKey(x,z))?.land.some(([kind,ring])=>kind==='sand'&&inside(ring,x,z))
  for(let i=2;i<q.length-8;i+=2){
    const dx=q[i+2]-q[i],dz=q[i+3]-q[i+1],length=Math.hypot(dx,dz)
    if(length<.01)continue
    const nx=-dz/length,nz=dx/length,count=Math.ceil(length/1.7)
    for(let j=0;j<count;j++){
      const u=(j+.5)/count,x=q[i]+u*dx,z=q[i+1]+u*dz
      if(!wet(x-nx*1.6,z-nz*1.6)||imperia.height(x,z)>1.65)continue
      beaches.mark(x,z)
      const emit=(end:number,t:number)=>{
        const along=(j+end)/count
        const a=q[i]+along*dx,b=q[i+1]+along*dz
        // Smooth bends at OSM vertices using the adjacent edge direction.
        let mx=nx,mz=nz
        if(along===0||along===1){
          const k=along===0?i-2:i+2
          const ex=q[k+2]-q[k],ez=q[k+3]-q[k+1],l=Math.hypot(ex,ez)||1
          const div=Math.max(1,1+(ex*dx+ez*dz)/(l*length))
          mx=(nx-ez/l)/div;mz=(nz+ex/l)/div
        }
        const offset=t<0?-.63:.59+t*5.8
        const px=a+offset*mx,pz=b+offset*mz
        const h=imperia.height(a,b)
        vertices.push(px,t<0?h+.019:(1-t)*(h+.043)-t*.41,pz)
        uv.push(px*.28,pz*.28)
      }
      // Bridge the anti-aliased terrain cut before descending to the surf.
      for(const row of [-1,0]){
        emit(0,row);emit(1,row);emit(1,row+1);emit(0,row);emit(1,row+1);emit(0,row+1)
      }
    }
  }
  if(!vertices.length)return beaches.map
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh.computeVertexNormals()
  const sand=new T.MeshStandardMaterial({map:repeatScan('beach'),roughness:.89,side:T.DoubleSide})
  sand.onBeforeCompile=s=>{
    s.uniforms.windForce=wind
    s.uniforms.surfClock=time
    s.uniforms.surfWet=moisture
    s.vertexShader='varying vec3 bank;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bank=position;`)
    s.fragmentShader=offshoreGLSL+sandRelief+'varying vec3 bank; uniform float windForce,surfClock,surfWet;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float t=surfClock*1.42;
      float grain=texture2D(map,bank.zx*.63).r;
      float phase=breakerPhase(bank.xz,4.8,surfClock);
      float froth=.114+(.158+.094*windForce)*(.5+.5*cos(phase-.54))+.10*grain+.048*sin(bank.x*5.+bank.z*2.+t);
      float damp=1.-smoothstep(.27,.72,bank.y-.065*cos(phase-1.42)-.12*grain-.08*windForce);
      roughnessFactor=mix(.88,.29,damp);
      diffuseColor.rgb*=mix(vec3(1.32,1.23,1.13),vec3(1.43,1.31,1.2),smoothstep(.88,1.2,bank.y))*(1.-.55*damp);
      float edge=1.-smoothstep(.015,.117,abs(bank.y-froth));
      float wash=1.-smoothstep(froth-.03,froth+.015,bank.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.35,.33),wash*.69);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.97,.99),edge*(.54+.35*sin(37.*grain+phase)));
    `).replace('#include <lights_physical_fragment>',`
      dune(bank.xz,1.-damp,surfWet,diffuseColor.rgb,roughnessFactor,normal);
      #include <lights_physical_fragment>`)
  }
  const beach=new T.Mesh(mesh,sand)
  beach.receiveShadow=true
  scene.add(beach)
  return beaches.map
}
