import * as T from 'three'
import {paint} from './surfaces'
import {bounds,roofLevel,imperia,tileKey} from './imperia'
import {canopy,stem,gustGLSL,randomSequence,type Species} from './mediterranean'

// A branched spray, with the darker, older leaves close to the stem.
// The cutout follows the individual leaves, including in the shadow pass.
function spray(species:Species){
  const rand=randomSequence(8311)
  return paint(512,512,g=>{
    const bracts:number[][]=[]
    g.translate(56,44);g.scale(.78,.91)
    g.lineCap='round'
    function grow(x:number,y:number,angle:number,length:number,depth:number){
      const u=x+Math.sin(angle)*length,v=y-Math.cos(angle)*length
      g.strokeStyle=depth>2?'#564737':'#5e593c';g.lineWidth=.9+depth**2*.44
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
      if(depth===0){
        const pine=species==='pine',olive=species==='olive',flower=species==='flowers'
        const count=pine?35:olive?15:16
        for(let i=0;i<count;i++){
          const a=angle+(rand()-.5)*(pine?2.45:3.1),r=rand()*(pine?22:32)
          const light=18+rand()*24+(480-y)*.023
          g.fillStyle=pine?`hsl(${83+rand()*27} 37% ${light*.79}%)`:
            olive?`hsl(${74+rand()*33} 19% ${light+rand()*11}%)`:
            `hsl(${65+rand()*29} 36% ${light}%)`
          const w=pine?1.6:olive?3.2:5.7
          const length=pine?19+rand()*14:olive?13+rand()*8:9+rand()*8
          g.beginPath();g.ellipse(u+Math.sin(a)*r,v-Math.cos(a)*r,w,length,a,0,Math.PI*2);g.fill()
        }
        if(flower&&rand()<.36)bracts.push([u,v,angle])
        return
      }
      for(let j=-1;j<=1;j++){
        const t=j?.45+rand()*.5:1
        grow(x+(u-x)*t,y+(v-y)*t,angle+j*(.46+rand()*.53)+(rand()-.5)*.51,length*(.63+rand()*.18),depth-1)
      }
    }
    for(const a of [-.35,.03,.43])grow(256,510,a,134,4)
    for(const [u,v,angle] of bracts){
      for(let petal=0;petal<3;petal++){
        const a=angle+petal*2.094
        g.fillStyle=['#b41759','#ff4796','#eb1966'][petal]
        g.beginPath();g.ellipse(u+Math.sin(a)*13,v-Math.cos(a)*13,12,19,a,0,Math.PI*2);g.fill()
      }
      g.fillStyle='#ffdbab';g.beginPath();g.arc(u,v,3,0,Math.PI*2);g.fill()
    }
    // Taper stray leaf tips instead of exposing a straight cutout border.
    g.resetTransform()
    g.globalCompositeOperation='destination-in'
    for(const strip of [g.createLinearGradient(0,0,512,0),g.createLinearGradient(0,0,0,512)]){
      strip.addColorStop(0,'transparent');strip.addColorStop(.075,'black')
      strip.addColorStop(.925,'black');strip.addColorStop(1,'transparent')
      g.fillStyle=strip;g.fillRect(0,0,512,512)
    }
  })
}

export type Plant=[number,number,number,number,number,Species?]
export function greenery(wood:T.MeshStandardMaterial,clock:{value:number},force:{value:number},wet:{value:number}){
  const focus={value:new T.Vector2()}
  const distantStem=new T.CylinderGeometry(.076,.147,1,6)
  const batches=new Set<(x:number,z:number)=>void>()
  const variants=new Map<Species,ReturnType<typeof variant>>()
  function variant(species:Species){
    const full=canopy(species,true),far=canopy(species,false),bark=stem(species)
    const leaves=new T.MeshStandardMaterial({map:spray(species),side:T.DoubleSide,alphaTest:.29,vertexColors:true,roughness:.89})
    const depth=new T.MeshDepthMaterial({map:leaves.map,alphaTest:.29,depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
    function wind(s:T.WebGLProgramParametersWithUniforms){
      s.uniforms.breezeTime=clock
      s.uniforms.coastForce=force
      s.uniforms.plantFocus=focus
      s.vertexShader=gustGLSL+'attribute vec4 anchor;uniform vec2 plantFocus;uniform float breezeTime,coastForce;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 site=instanceMatrix[3].xz;
        float gust=seaBreeze(site,breezeTime);
        float lod=anchor.w*smoothstep(36.,68.,distance(site,plantFocus));
        transformed=mix(transformed,anchor.xyz,lod);
        float flutter=sin(dot(position,vec3(3.7,1.1,2.1))+breezeTime*3.1+site.x);
        float bend=uv.y*(1.-lod)*(.58+1.24*coastForce);
        float flex=(gust+.31*flutter)*bend;
        transformed.xz+=vec2(.061,.028)*flex;
        transformed.y-=.013*flex*flex;`)
    }
    depth.onBeforeCompile=wind
    // Give both sides of each spray the same softly lit canopy normal.
    leaves.onBeforeCompile=s=>{
      wind(s)
      s.uniforms.leafFilm=wet
      s.fragmentShader='uniform float leafFilm;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.37,leafFilm);
        diffuseColor.rgb*=1.-leafFilm*.16;
      `).replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal*=faceDirection;`).replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          float through=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);
          float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          float sunlit=clamp(dot(normal,directionalLights[0].direction)*.5+.5,0.,1.);
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*
            (vec3(.17,.22,.07)*through+vec3(.066,.082,.038)*rim*sunlit);
        #endif
        #include <opaque_fragment>`)
    }
    return {full,far,leaves,depth,bark}
  }
  function plant(parent:T.Object3D,plants:Plant[],fallback:Species='olive'){
    const groups=new Map<Species,Plant[]>()
    for(const row of plants){
      const species=row[5]??(row[3]<.4?'shrub':fallback)
      if(!groups.has(species))groups.set(species,[])
      groups.get(species)!.push(row)
    }
    for(const [species,rows] of groups){
      if(!variants.has(species))variants.set(species,variant(species))
      const {bark,leaves,depth,full,far}=variants.get(species)!
      const pine=species==='pine',spire=species==='cypress',flower=species==='flowers'
      const trunks=new T.InstancedMesh(bark,wood,rows.length)
      const crowns=new T.InstancedMesh(far,leaves,rows.length)
      const o=new T.Object3D()
      rows.forEach(([x,y,z,h,w],i)=>{
        const r=Math.sin(x*87+z*13)
        if(pine){h*=2.02;w*=1.24}
        o.rotation.set(0,x*13,0)
        o.position.set(x,y+h/2-.06,z)
        o.scale.set(w,h+.2,w)
        o.updateMatrix();trunks.setMatrixAt(i,o.matrix)
        o.position.set(x,y+h*(pine?.93:.78),z)
        o.scale.set(w,spire?1+.13*r:w*(flower?1.16:.83+.18*r),spire?w:w*(.92+.19*r))
        o.rotation.set((spire?.012:.07)*r,x*13,(spire?.016:.12)*r)
        o.updateMatrix()
        crowns.setMatrixAt(i,o.matrix)
        crowns.setColorAt(i,spire?new T.Color(.48,.74+r*.1,.57):new T.Color(.85+r*.16,.91+r*.12,.91+r*.23))
      })
      // Use full bounds for culling both variants, including in the shadow pass.
      crowns.geometry=full;crowns.computeBoundingSphere();crowns.boundingSphere!.radius+=.4
      const select=(x:number,z:number)=>{
        const near=rows.some(([a,,b])=>(x-a)**2+(z-b)**2<72*72)
        crowns.geometry=near?full:far
        trunks.geometry=near||spire||flower?bark:distantStem
      }
      batches.add(select)
      crowns.addEventListener('dispose',()=>batches.delete(select))
      crowns.customDepthMaterial=depth
      crowns.castShadow=crowns.receiveShadow=trunks.castShadow=trunks.receiveShadow=true
      parent.add(trunks,crowns)
    }
  }
  return {plant,update(x:number,z:number){
    focus.value.set(x,z)
    for(const select of batches)select(x,z)
  },dispose(){
    batches.clear();distantStem.dispose()
    for(const {full,far,bark,leaves,depth} of variants.values()){
      full.dispose();far.dispose();bark.dispose();leaves.map!.dispose();leaves.dispose();depth.dispose()
    }
  }}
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
    matrix.setPosition(cx,roofLevel(path,top,h)-h/2-18.5,cz)
    const key=tileKey(cx/4,cz/4)
    if(!blocks.has(key))blocks.set(key,[])
    blocks.get(key)!.push({matrix,tint:new T.Color(palette[index]),cell:tileKey(path[0],path[1])})
  }
  const groups=Array.from(blocks.values(),rows=>{
    const mesh=new T.InstancedMesh(box,stone,rows.length)
    scene.add(mesh)
    return {mesh,rows,cells:new Set(rows.map(r=>r.cell)),dirty:true,x:rows[0].matrix.elements[12],z:rows[0].matrix.elements[14]}
  })
  let previous=new Set<number>()
  return (x:number,z:number,loaded:Set<number>)=>{
    const changed=[...[...previous].filter(k=>!loaded.has(k)),...[...loaded].filter(k=>!previous.has(k))]
    previous=new Set(loaded)
    for(const group of groups){
      const {mesh,rows,x:cx,z:cz}=group
      group.dirty ||= changed.some(k=>group.cells.has(k))
      mesh.visible=Math.hypot(x-cx,z-cz)<3100
      if(!mesh.visible||!group.dirty)continue
      group.dirty=false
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
export function vergePlants(clock:{value:number},force:{value:number}){
  const rand=randomSequence(6817)
  const patches=new Set<T.InstancedMesh>()
  const focus={value:new T.Vector2()}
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
    s.uniforms.grassTime=clock
    s.uniforms.coastForce=force
    s.uniforms.grassFocus=focus
    s.vertexShader=gustGLSL+'uniform vec2 grassFocus;uniform float grassTime,coastForce;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 site=instanceMatrix[3].xz;
      float gust=seaBreeze(site,grassTime);
      float tip=sin(grassTime*3.4+site.x+site.y*.67+position.x*5.);
      transformed.xz+=uv.y*uv.y*(.072*gust+.026*tip)*vec2(1.,.43)*(.65+1.33*coastForce);
      transformed.y-=uv.y*.062*abs(gust);
      transformed.y=mix(transformed.y,-.13,smoothstep(56.,93.,distance(site,grassFocus)));`).replace('#include <beginnormal_vertex>',`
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
  const geo=new T.PlaneGeometry(1,1,1,2).translate(0,.37,0)
  function add(parent:T.Object3D,plants:Plant[]){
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
    mesh.computeBoundingSphere()
    patches.add(mesh)
    mesh.addEventListener('dispose',()=>patches.delete(mesh))
    parent.add(mesh)
  }
  return {add,update(x:number,z:number){
    focus.value.set(x,z)
    for(const mesh of patches){
      const {center,radius}=mesh.boundingSphere!
      mesh.visible=(center.x-x)**2+(center.z-z)**2<(radius+94)**2
    }
  },dispose(){patches.clear();geo.dispose();map.dispose();mat.dispose()}}
}
