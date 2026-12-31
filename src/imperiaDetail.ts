import {danteGlass} from './danteGlass'
import {prepareIsland} from './onegliaView'
import {prepareQuayScan} from './quayScan'
import {prepareTerrace} from './terraceScans'
import {photograph} from './imperiaPhotos'
import {streetObjects} from './streetSurvey'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {imperia,type XY} from './imperia'

const assets=new Map<string,T.Mesh>()
export async function prepareDetails(){
  const loader=new GLTFLoader()
  await Promise.all([prepareIsland(),prepareQuayScan(),prepareTerrace(loader),...['rock_07','planter_pot_clay'].map(async name=>{
    if(assets.has(name))return
    const model=await loader.loadAsync('./materials/scans/'+name+'.gltf')
    assets.set(name,model.scene.children[0] as T.Mesh)
  })])
}

export type Elevation={x:number,z:number,dx:number,dz:number,sign:number,width:number,
  roof:number,base:number,index:number,plaster:boolean}
export type DetailCell={faces:Elevation[],stones:XY[]}

// Reuse fixed-size instance buffers across travel and block streaming. Geometry
// follows the same edge directions and facade atlas spacing as the far walls.
export function streetDetails(scene:T.Scene,small:boolean,late:{value:number}){
  const transform=new T.Object3D(),color=new T.Color()
  function pool(source:T.Mesh,limit:number){
    const mesh=new T.InstancedMesh(source.geometry,source.material,limit)
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
    const put=(x:number,y:number,z:number,yaw:number,w:number,h:number,d:number,tint:number,pitch=0)=>{
      if(mesh.count>=limit)return
      transform.position.set(x,y,z);transform.rotation.set(pitch,yaw,0,'YXZ')
      transform.scale.set(w,h,d);transform.updateMatrix()
      mesh.setMatrixAt(mesh.count,transform.matrix)
      mesh.setColorAt(mesh.count++,color.setHex(tint))
    }
    function publish(){
      mesh.visible=mesh.count>0
      if(!mesh.visible)return
      // Three otherwise uploads the entire capacity, even for sparse pools.
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor!]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,mesh.count*attr.itemSize)
      }
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.needsUpdate=true
      mesh.computeBoundingSphere()
    }
    return {mesh,put,publish}
  }
  const masonry=pool(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.78})),small?2400:6400)
  const pots=pool(assets.get('planter_pot_clay')!,small?12:28)
  const rocks=pool(assets.get('rock_07')!,small?24:60)
  const fixtures=pool(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.72})),small?1200:3200)
  const posts=pool(new T.Mesh(new T.CylinderGeometry(.45,.5,1,10),new T.MeshStandardMaterial({roughness:.5,metalness:.27})),small?340:930)
  // Rectify the receding masonry courses in the two roadside photographs.
  function masonryStrip(name:string,far:number,near:number,ratio:number,top:number,endTop:number,base:number,endBase:number){
    const g=new T.BoxGeometry(1,1,1,1,1,12)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      const t=u/(ratio+(1-ratio)*u)
      const y=(1-v)*(base+(endBase-base)*t)+v*(top+(endTop-top)*t)
      uv.setXY(i,(far+(near-far)*t)/370,1-y/277)
    }
    const mat=photograph(name)
    mat.side=T.FrontSide
    return pool(new T.Mesh(g,mat),small?200:520)
  }
  const dressed=masonryStrip('civezza',265,367,1.93,140,68,227,262)
  const rough=masonryStrip('cavassi',129,4,2.7,116,82,151,241)
  const glass=new T.MeshStandardMaterial({emissive:0xffbb69})
  const bulbs=pool(new T.Mesh(new T.CylinderGeometry(.54,.42,1,8),glass),128)
  bulbs.mesh.castShadow=false
  // Independent of the cached stonework so the nearest glazing wins
  // even when a cell changes order. Reuse the portico reflection shader.
  const panes=pool(new T.Mesh(new T.PlaneGeometry(),danteGlass(late)),small?120:420)
  panes.mesh.castShadow=false
  function windows(f:Elevation){
    if(!f.plaster)return
    const {x,z,sign,dx,dz,width,roof,base}=f
    const count=Math.max(1,Math.round(width/3.45)),bay=width/count
    for(let j=0;j<count;j++){
      const u=(j+.5)*bay-width*.5
      for(let top=roof;top>base+2.8;top-=3.25){
        if(j===Math.floor(count*.5)&&top<base+5.6&&width>=4.2||j%3===2)continue
        panes.put(x+dx*u-dz*sign*.062,top-1.64,z+dz*u+dx*sign*.062,
          -Math.atan2(dz,dx)+(sign<0?Math.PI:0),bay*.41,1.8,1,0xffffff)
      }
    }
  }
  const batches=[panes,masonry,pots,rocks,fixtures,bulbs,posts,dressed,rough]
  // Place the rock scan at the waterline along Le Ratteghe. Use a
  // separate budget so cliff details do not evict the inland stones.
  const reef=pool(assets.get('rock_07')!,small?48:112)
  batches.push(reef)
  const ledges:XY[]=[]
  const shore:XY[]=[],q=imperia.sea
  for(let i=2;i<q.length-8;i+=2){
    const dx=q[i+2]-q[i],dz=q[i+3]-q[i+1],length=Math.hypot(dx,dz)
    for(let d=0;d<length;d+=2.2){
      const x=q[i]+dx*d/length,z=q[i+1]+dz*d/length
      if(x>292&&x<613&&z>2935&&z<3123)ledges.push({x,z})
      else if(imperia.height(x,z)>1.65)shore.push({x,z})
    }
  }
  function facade(f:Elevation):Parameters<typeof pots.put>|undefined{
    const {x,z,dx,dz,sign,width,base,roof,index}=f
    const nx=-dz*sign,nz=dx*sign,yaw=-Math.atan2(dz,dx)
    const box=(u:number,y:number,recess:number,w:number,h:number,d:number,c:number,pitch=0)=>
      masonry.put(x+dx*u+nx*recess,y,z+dz*u+nz*recess,yaw,w,h,d,c,pitch*sign)
    const stone=0xdecdb4,iron=0x363e3c,wood=[0x35554c,0x483a30,0x42625b,0x655144][index%4]
    const edge=width*.5-.25
    // Zinc rainwater heads, eaves, leader and mounting collars.
    box(0,roof-.13,.15,width,.14,.18,0x776b59)
    box(edge,roof-.27,.15,.23,.26,.23,0x615c4c)
    const foot=imperia.height(x+edge*dx,z+edge*dz)
    box(edge,(roof+foot)/2,.115,.092,roof-foot,.104,0x756354)
    for(let y=foot+.61;y<roof-.4;y+=2.84)box(edge,y,.12,.143,.067,.145,iron)
    const count=Math.max(1,Math.round(width/3.45)),bay=width/count
    if(f.plaster){
      for(let j=0;j<count;j++){
        const u=(j+.5)*bay-width*.5
        for(let top=roof;top>base+2.8;top-=3.25){
          if(j===Math.floor(count*.5)&&top<base+5.6&&width>=4.2)continue
          const sill=top-2.59
          box(u,sill,.117,bay*.56,.125,.32,stone)
          box(u,top-.69,.071,bay*.49,.14,.19,stone)
          for(const s of [-1,1]){
            box(u+s*bay*.212,top-1.65,.04,.091,1.88,.117,stone)
            const a=u+s*bay*(j%3===2?.09:.31)
            box(a,top-1.64,.11,bay*.174,1.89,.083,wood)
            for(let k=0;k<8;k++)box(a,sill+.16+k*.217,.166,bay*.148,.052,.061,0x263e36,.23)
          }
        }
      }
    }
    // Doors sit on the grade at the selected bay, even on steep lanes.
    const u=(Math.floor(count*.5)+.5)*bay-width*.5
    const y=imperia.height(x+u*dx,z+u*dz)
    if(roof-y<3.12||width<4.2)return
    box(u,y+1.38,.014,Math.min(bay*.9,2.95),2.88,.045,0xb7a692)
    box(u,y+1.29,.046,1.59,2.64,.12,iron)
    box(u,y+2.66,.135,1.99,.23,.31,stone)
    box(u,y+.046,.17,1.94,.125,.47,0x978c7a)
    for(const s of [-1,1]){
      box(u+s*.81,y+1.29,.129,.19,2.55,.252,stone)
      box(u+s*.357,y+1.28,.116,.694,2.31,.066,wood)
      for(let k=0;k<3;k++){
        box(u+s*.357,y+.52+.726*k,.157,.552,.581,.04,0x241f1a)
        box(u+s*.357,y+.52+.726*k,.181,.482,.515,.035,wood)
      }
      box(u+s*.098,y+1.15,.22,.043,.31,.06,0xc3a369)
    }
    // Recessed brass letter slots and entry phones stay within the jambs.
    if(width>5.2){
      const side=index%2?1:-1
      box(u+side*.36,y+.84,.214,.29,.076,.033,0xb29762)
      box(u+side*.36,y+.85,.232,.235,.021,.01,0x231e19)
      box(u+side*.812,y+1.49,.272,.139,.275,.04,0x635749)
      for(let j=0;j<3;j++){
        box(u+side*.8,y+1.405+j*.052,.295,.073,.028,.012,0xf1e3ba)
        box(u+side*.862,y+1.405+j*.052,.297,.023,.023,.018,0xbc9553)
      }
      for(let j=0;j<3;j++)box(u+side*.812,y+1.565+j*.018,.294,.094,.008,.01,0x211c17)
    }
    if(index%2===0&&roof-y>3.9){
      const w=Math.min(width*.69,3.54)
      box(u,y+3.06,.59,w,.078,1.27,index===2?0xa95136:0x426657,.28)
      box(u,y+2.78,1.17,w,.23,.061,index===2?0x863c28:0x2a4d47)
      for(const s of [-1,1])box(u+s*w*.45,y+2.76,.59,.041,.045,1.24,iron,-.18)
    }
    if(width>5&&index%3!==2){
      const a=u-1.24,px=x+a*dx+nx*.32,pz=z+a*dz+nz*.32
      if(!imperia.blocked(px,pz))return [px,imperia.height(px,pz)-.03,pz,yaw,2,2.42,2,0xffffff]
    }
  }
  // Only keep the previous window. Reordering nearby walls changes which
  // instances fit, so replay complete spans in the new distance order.
  type Span={matrices:Float32Array,colors:Float32Array,pot:ReturnType<typeof facade>}
  let previous=new Map<Elevation,Span>()
  let lastX=Infinity,lastZ=Infinity
  function update(p:XY,cells:Iterable<DetailCell>,dusk:boolean){
    glass.emissiveIntensity=dusk?3.5:0
    if(Math.hypot(p.x-lastX,p.z-lastZ)<4)return
    lastX=p.x;lastZ=p.z
    for(const b of batches)b.mesh.count=0
    const range=small?38:66,faces:Elevation[]=[],stones:XY[]=[]
    const d=(v:XY)=>(v.x-p.x)**2+(v.z-p.z)**2
    for(const c of cells){
      for(const f of c.faces)if(d(f)<range*range)faces.push(f)
      for(const v of c.stones)if(d(v)<range*range)stones.push(v)
    }
    for(const v of shore)if(d(v)<range*range)stones.push(v)
    const next=new Map<Elevation,Span>(),mesh=masonry.mesh
    const capacity=mesh.instanceMatrix.count
    for(const f of faces.sort((a,b)=>d(a)-d(b))){
      const start=mesh.count
      if(start===capacity)break
      windows(f)
      const cached=previous.get(f)
      if(cached){
        const n=Math.min(capacity-start,cached.matrices.length/16)
        mesh.instanceMatrix.array.set(cached.matrices.subarray(0,n*16),start*16)
        mesh.instanceColor!.array.set(cached.colors.subarray(0,n*3),start*3)
        mesh.count+=n
        if(cached.pot)pots.put(...cached.pot)
        next.set(f,cached)
      }else{
        const pot=facade(f)
        if(pot)pots.put(...pot)
        // The last wall may have been truncated. Rebuild it on the next pass.
        if(mesh.count<capacity)next.set(f,{
          matrices:new Float32Array(mesh.instanceMatrix.array.subarray(start*16,mesh.count*16)),
          colors:new Float32Array(mesh.instanceColor!.array.subarray(start*3,mesh.count*3)),pot
        })
      }
    }
    previous=next
    for(const {x,z} of ledges.filter(v=>d(v)<range*range).sort((a,b)=>d(a)-d(b))){
      const size=12+3.1*Math.sin(x*11+z)
      reef.put(x,-.38,z,x*2,size*1.35,size*1.15,size,0xcac0b1)
    }
    for(const v of stones.sort((a,b)=>d(a)-d(b))){
      const {x,z}=v,h=imperia.height(x,z),s=5.1+2.9*Math.sin(x*92+z)
      rocks.put(x,h-s*.048,z,x+z,s,s*.86,s,0xd7d1c5)
    }
    streetObjects(imperia,p,small?67:114,fixtures.put,bulbs.put,posts.put,dressed.put,rough.put)
    for(const b of batches)b.publish()
  }
  return {update,wall:(dressed.mesh.material as T.MeshStandardMaterial).map!}
}
