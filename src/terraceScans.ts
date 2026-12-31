import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const ids=['painted_wooden_chair_01','round_wooden_table_01','wine_barrel_01',
  '3DApple001','3DLemon001','3DBread001','3DBread011','3DPastry001'] as const
type Id=typeof ids[number]
const assets=new Map<Id,T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>>()

export async function prepareTerrace(loader:GLTFLoader){
  await Promise.all(ids.map(async id=>{
    if(assets.has(id))return
    const {scene}=await loader.loadAsync('./materials/scans/'+id+'.gltf')
    // Open the cask for the flowers planted in it.
    const pieces=scene.children.filter(m=>!m.name.endsWith("_Lid")) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]
    const material=pieces[0].material
    // Each asset has a single UV atlas, including the bolts and barrel hoops.
    const geometry=pieces.length===1?pieces[0].geometry:mergeGeometries(pieces.map(m=>m.geometry))
    for(const t of [material.map,material.normalMap,material.aoMap,material.roughnessMap])if(t)t.anisotropy=4
    assets.set(id,new T.Mesh(geometry,material))
  }))
}

// Stage in metres. Only the four tables by the bakery and restaurant need
// the turned legs, carved backs and individual place settings at street level.
export function terraceScans(){
  const placements=new Map<Id,T.Matrix4[]>()
  function place(id:Id,x:number,y:number,z:number,yaw=0,w=1,h=w,frame?:T.Matrix4){
    const m=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,w)).setPosition(x,y,z)
    if(frame)m.premultiply(frame)
    if(!placements.has(id))placements.set(id,[])
    placements.get(id)!.push(m)
  }
  function publish(parent:T.Object3D){
    const group=new T.Group()
    parent.add(group)
    for(const [id,matrices] of placements){
      const asset=assets.get(id)!
      const mesh=new T.InstancedMesh(asset.geometry,asset.material,matrices.length)
      mesh.name=id
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
      mesh.receiveShadow=true
      mesh.castShadow=!id.startsWith('3D')
      group.add(mesh)
    }
    return group
  }
  return {place,publish}
}
export type Staging=ReturnType<typeof terraceScans>
