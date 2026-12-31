import * as T from 'three'
import {decodeSplats,projectSurvey,width,height,area,panels} from './maurizioField'

async function reconstruct(){
  const response=await fetch('./materials/maurizio-splats.bin')
  if(!response.ok)throw Error('Missing stereo samples')
  const samples=decodeSplats(await response.arrayBuffer())
  return projectSurvey(samples)
}

let cache:Promise<Awaited<ReturnType<typeof reconstruct>>>|undefined
export function surveyPanels(parent:T.Object3D,original:T.Mesh[],front:number,wall:number,lintel:number,eave:number){
  let active=false,started=false,disposed=false
  const group=new T.Group()
  group.visible=false
  parent.add(group)
  const material=new T.MeshStandardMaterial({roughness:.86})
  async function load(){
    const map=await new T.TextureLoader().loadAsync('./materials/maurizio-panels.webp')
    if(disposed){map.dispose();return}
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    material.map=map
    const {depth,backend}=await (cache??=reconstruct())
    if(disposed)return
    const atlasHeight=3776
    function panel(id:number,x:number,z:number,w:number,bottom:number,h:number){
      const g=new T.PlaneGeometry(w,h,width-1,height-1)
      const pos=g.attributes.position,uv=g.attributes.uv
      for(let i=0;i<area;i++){
        const v=uv.getY(i)
        // The existing building remains solid behind recessed measurements.
        pos.setZ(i,.121+depth[id*area+i])
        uv.setY(i,1-(id+.004+(1-v)*.992)*640/atlasHeight)
      }
      g.computeVertexNormals()
      const mesh=new T.Mesh(g,material)
      mesh.rotation.y=-Math.PI/2;mesh.position.set(x,bottom+h/2,z)
      mesh.receiveShadow=true
      group.add(mesh)
    }
    panel(0,wall,0,23.9,lintel,eave-lintel)
    for(const [i,z] of [-16.1,16.1].entries()){
      panel(1+i,front,z,8,lintel,eave-lintel)
      panel(3+i,front-.05,z,7.8,eave+.29,7.9)
    }
    // Project the unpaired inset photographs only on their own planes.
    const vertices:number[]=[],uv:number[]=[]
    function vertex(x:number,y:number,z:number,u:number,v:number){
      vertices.push(x,y,z);uv.push(u/960,1-(3200+v)/atlasHeight)
    }
    vertex(wall-.19,eave,-10.22,43,196)
    vertex(wall-.19,eave,10.22,913,196)
    vertex(wall-.19,eave+4.25,0,480,32)
    const columns=[-8.99,-5.63,-2.30,2.26,5.6,9.07]
    for(let i=0;i<5;i++){
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        vertex(-1.26,v*9.27,columns[i+u],i*192+2+188*u,574-348*v)
      }
    }
    const insets=new T.BufferGeometry()
    insets.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    insets.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    insets.computeVertexNormals()
    const detail=new T.Mesh(insets,material)
    detail.receiveShadow=true;group.add(detail)
    document.documentElement.dataset.duomo=backend
    show(active)
  }
  function show(near:boolean){
    active=near
    if(near&&!started){
      started=true
      load().catch(()=>{cache=undefined;document.documentElement.dataset.duomo='original'})
    }
    group.visible=near&&group.children.length===panels+1
    for(const mesh of original)mesh.visible=!group.visible
  }
  return {show,dispose(){
    disposed=true
    for(const mesh of group.children)if(mesh instanceof T.Mesh)mesh.geometry.dispose()
    material.map?.dispose();material.dispose()
  }}
}
