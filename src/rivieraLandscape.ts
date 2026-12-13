import * as T from 'three'
import {paint} from './surfaces'
import {bounds,imperia,tileKey} from './imperia'

function randomSequence(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// A branched spray, with the darker, older leaves close to the stem.
// The cutout follows the individual leaves, including in the shadow pass.
function spray(){
  const rand=randomSequence(8311)
  return paint(512,512,g=>{
    g.lineCap='round'
    function grow(x:number,y:number,angle:number,length:number,depth:number){
      const u=x+Math.sin(angle)*length,v=y-Math.cos(angle)*length
      g.strokeStyle=depth>2?'#564737':'#5e593c';g.lineWidth=.9+depth**2*.44
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
      if(depth===0){
        for(let i=0;i<18;i++){
          const a=angle+(rand()-.5)*3.1,r=rand()*32
          g.fillStyle='hsl('+(65+rand()*29)+' 27% '+(20+rand()*23+(480-y)*.022)+'%)'
          g.beginPath();g.ellipse(u+Math.sin(a)*r,v-Math.cos(a)*r,3+rand()*3,8+rand()*9,a,0,Math.PI*2);g.fill()
        }
        return
      }
      for(let j=-1;j<=1;j++){
        const t=j?.45+rand()*.5:1
        grow(x+(u-x)*t,y+(v-y)*t,angle+j*(.46+rand()*.53)+(rand()-.5)*.51,length*(.63+rand()*.18),depth-1)
      }
    }
    for(const a of [-.35,.03,.43])grow(256,510,a,134,4)
  })
}

// The same geometry serves olives, potted trees and the island at Piazza Dante.
// Each canopy consists of intersecting sprays with normals pointing outwards.
function crown(count:number,cypress=false){
  const pos:number[]=[],normals:number[]=[],uv:number[]=[],indices:number[]=[],colors:number[]=[]
  const rand=randomSequence(1041)
  for(let i=0;i<count;i++){
    const a=2.39996*i,r=.18+rand()*.52,h=rand()*1.04
    // Uneven lobes leave gaps between sunlit branch tips.
    const lobe=.18*Math.sin(a*3.1)+.14*Math.sin(a*5.+.8)
    const reach=cypress?r*(1.-.72*h):r*(1.17+lobe)
    const base=new T.Vector3(reach*Math.cos(a),cypress?5.8*h:h+lobe,reach*Math.sin(a))
    const y=new T.Vector3(Math.cos(a)*.67,.66+rand()*.69,Math.sin(a)*.67).normalize()
    const x=new T.Vector3(-Math.sin(a),0,Math.cos(a)).applyAxisAngle(y,(rand()-.5)*1.8)
    const w=(1.28+rand()*.48)*(cypress?1.-.66*h:.89+lobe*.37)
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const p=base.clone().addScaledVector(x,(u-.5)*w).addScaledVector(y,v*(cypress?1.95:w))
      const normal=new T.Vector3(p.x,p.y-.46,p.z).normalize()
      pos.push(p.x,p.y,p.z);normals.push(normal.x,normal.y,normal.z);uv.push(u,v)
      const lum=.45+p.y*(cypress?.064:.34)
      colors.push(lum,lum,lum*.92)
    }
    const j=i*4
    indices.push(j,j+1,j+2,j,j+2,j+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  return geo
}

export type Plant=[number,number,number,number,number]
export function greenery(wood:T.MeshStandardMaterial,clock:{value:number}){
  const full=crown(30),spire=crown(140,true),bark=new T.CylinderGeometry(.065,.154,1,7)
  const leaves=new T.MeshStandardMaterial({map:spray(),side:T.DoubleSide,alphaTest:.32,vertexColors:true,roughness:.89})
  const depth=new T.MeshDepthMaterial({map:leaves.map,alphaTest:.32,depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  function wind(s:T.WebGLProgramParametersWithUniforms){
    s.uniforms.breezeTime=clock
    s.vertexShader='uniform float breezeTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 site=instanceMatrix[3].xz;
      float gust=sin(dot(site,vec2(.17,.089))+breezeTime*1.25);
      float flutter=sin(dot(position,vec3(3.7,1.1,2.1))+breezeTime*3.1+site.x);
      transformed.xz+=vec2(.037,.016)*smoothstep(.15,2.,position.y)*(gust+.36*flutter);`)
  }
  depth.onBeforeCompile=wind
  // Give both sides of each spray the same softly lit canopy normal.
  leaves.onBeforeCompile=s=>{
    wind(s)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;`).replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        float through=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);
        outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.12,.17,.06)*through;
      #endif
      #include <opaque_fragment>`)
  }
  return (parent:T.Object3D,plants:Plant[],cypress=false)=>{
    if(!plants.length)return
    const trunks=new T.InstancedMesh(bark,wood,plants.length)
    const crowns=new T.InstancedMesh(cypress?spire:full,leaves,plants.length)
    const o=new T.Object3D()
    plants.forEach(([x,y,z,h,w],i)=>{
      const r=Math.sin(x*87+z*13)
      trunks.setMatrixAt(i,new T.Matrix4().makeScale(w,h+.2,w).setPosition(x,y+h/2-.06,z))
      o.position.set(x,y+h*.78,z)
      o.scale.set(w,cypress?1+.13*r:w*(.88+.21*r),cypress?w:w*(.92+.19*r))
      o.rotation.set((cypress?.012:.07)*r,x*13,(cypress?.016:.16)*r)
      o.updateMatrix()
      crowns.setMatrixAt(i,o.matrix)
      crowns.setColorAt(i,cypress?new T.Color(.48,.74+r*.1,.57):new T.Color(.85+r*.16,.91+r*.12,.91+r*.23))
    })
    crowns.customDepthMaterial=depth
    crowns.castShadow=crowns.receiveShadow=trunks.castShadow=trunks.receiveShadow=true
    parent.add(trunks,crowns)
  }
}

// Group distant silhouettes into 768 m squares. Each proxy is inscribed in
// the oriented footprint and replaced when its exact street cell is resident.
export function skyline(scene:T.Scene){
  const blocks=new Map<number,{matrix:T.Matrix4,tint:T.Color,cell:number}[]>()
  const box=new T.BoxGeometry(),stone=new T.MeshStandardMaterial({roughness:1})
  stone.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 blockPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      blockPoint=(position-vec3(0.,.5,0.))*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));`)
    s.fragmentShader='varying vec3 blockPoint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=vec2(blockPoint.x+blockPoint.z,blockPoint.y)/3.48;
      vec2 f=abs(fract(p)-.5);
      float aperture=(1.-smoothstep(.15,.23,f.x))*(1.-smoothstep(.2,.3,f.y));
      float range=smoothstep(.22,.6,length(fwidth(p)));
      diffuseColor.rgb*=1.-mix(.69*aperture,.18,range);
      if(blockPoint.y>-.51)diffuseColor.rgb*=vec3(.69,.46,.39);`)
  }
  const palette=[0xbb8966,0xc58265,0xd3b487,0xc9a489,0xc1aa87,0xcca493,0xc8ac8c,0xa88b73]
  for(const [h,index,path] of imperia.data.buildings){
    if(h<4)continue
    const [x,z,u,v]=bounds(path)
    if((u-x)*(v-z)<25)continue
    let best=0,yaw=0
    for(let i=2;i<path.length;i+=2){
      const dx=path[i]-path[i-2],dz=path[i+1]-path[i-1],len=dx*dx+dz*dz
      if(len>best){best=len;yaw=Math.atan2(dz,dx)}
    }
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const local=[]
    let top=-Infinity
    for(let i=0;i<path.length;i+=2){
      const a=path[i],b=path[i+1]
      local.push(a*c+b*s,b*c-a*s)
      top=Math.max(top,imperia.height(a,b))
    }
    const [a,b,d,e]=bounds(local),cx=((a+d)*c-(b+e)*s)/2,cz=((a+d)*s+(b+e)*c)/2
    const matrix=new T.Matrix4().makeRotationY(-yaw).scale(new T.Vector3(.91*(d-a),h+37,.91*(e-b)))
    matrix.setPosition(cx,top+h/2-18.5,cz)
    const key=tileKey(cx/4,cz/4)
    if(!blocks.has(key))blocks.set(key,[])
    blocks.get(key)!.push({matrix,tint:new T.Color(palette[index]),cell:tileKey(path[0],path[1])})
  }
  const groups=Array.from(blocks.values(),rows=>{
    const mesh=new T.InstancedMesh(box,stone,rows.length)
    scene.add(mesh)
    return {mesh,rows,x:rows[0].matrix.elements[12],z:rows[0].matrix.elements[14]}
  })
  return (x:number,z:number,loaded:Set<number>)=>{
    for(const {mesh,rows,x:cx,z:cz} of groups){
      mesh.visible=Math.hypot(x-cx,z-cz)<3100
      if(!mesh.visible)continue
      let n=0
      for(const row of rows)if(!loaded.has(row.cell)){
        mesh.setMatrixAt(n,row.matrix);mesh.setColorAt(n++,row.tint)
      }
      mesh.count=n
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
}

// A ridge parallel to the long sides gives four-sided houses a hip roof
// without overhanging the neighboring plot. Keep concave buildings flat.
export function hipRoof(points:T.Vector2[],eave:number,vertices:number[]){
  if(points.length!==4)return false
  let turn=0
  for(let i=0;i<4;i++){
    const a=points[i],b=points[(i+1)%4],c=points[(i+2)%4]
    const cross=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)
    if(Math.abs(cross)<.01||turn*cross<0)return false
    turn=cross
  }
  let [a,b,c,d]=points
  if(a.distanceTo(b)<b.distanceTo(c))[a,b,c,d]=[b,c,d,a]
  const width=Math.min(a.distanceTo(d),b.distanceTo(c))
  const length=Math.min(a.distanceTo(b),d.distanceTo(c))
  if(width<3||length>35||width>23||length<width*.76)return false
  const p=a.clone().lerp(d,.5),q=b.clone().lerp(c,.5)
  const inset=Math.min(.39,.4*width/length)
  const l=p.clone().lerp(q,inset),r=q.clone().lerp(p,inset)
  const rise=Math.min(2.34,width*.169)
  for(const node of [a,b,r,a,r,l,b,c,r,c,d,l,c,l,r,d,a,l]){
    vertices.push(node.x,eave+(node===l||node===r?rise:0),node.y)
  }
  return true
}

// A single atlas for wind-bent grass, seed heads and the darker base of each clump.
export function vergePlants(){
  const rand=randomSequence(6817)
  const map=paint(512,256,g=>{
    for(let i=0;i<860;i++){
      const x=24+464*rand(),base=257-rand()*26
      const h=(26+rand()**2*169)*Math.sin(Math.PI*x/512)**.62,lean=rand()*65-14
      const tip=x+lean
      const light=22+rand()*25
      g.fillStyle='hsl('+(48+rand()*34)+' 30% '+light+'%)'
      g.beginPath();g.moveTo(x-3,base);g.quadraticCurveTo(x-3,base-h*.74,tip,base-h)
      g.quadraticCurveTo(x+2,base-h*.65,x+3,base);g.fill()
      if(h>140&&rand()>.42){
        g.fillStyle='#beab77'
        g.beginPath();g.ellipse(tip,base-h,1.6,8,lean*.014,0,Math.PI*2);g.fill()
      }
    }
  })
  const mat=new T.MeshStandardMaterial({map,alphaTest:.39,side:T.DoubleSide,roughness:.98})
  mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      objectNormal=vec3(0.,1.,.15);`)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;`).replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        float through=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);
        outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.12,.17,.06)*through;
      #endif
      #include <opaque_fragment>`)
  }
  const geo=new T.PlaneGeometry(1,1).translate(0,.37,0)
  return (parent:T.Object3D,plants:Plant[])=>{
    if(!plants.length)return
    const mesh=new T.InstancedMesh(geo,mat,plants.length*2),o=new T.Object3D()
    plants.forEach(([x,y,z,h,w],i)=>{
      o.position.set(x,y,z);o.scale.set(w,h,w)
      for(let j=0;j<2;j++){
        o.rotation.set(.16,x*87+z*13+j*1.57,0,'YXZ')
        o.updateMatrix();mesh.setMatrixAt(2*i+j,o.matrix)
        mesh.setColorAt(2*i+j,new T.Color(.89,.93,.84).multiplyScalar(.68+.19*Math.sin(x*5)))
      }
    })
    mesh.receiveShadow=true
    parent.add(mesh)
  }
}
