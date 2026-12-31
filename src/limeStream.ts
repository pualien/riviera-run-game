import * as T from 'three'
import {scan} from './surfaces'

// Retain the original material during downloads. A generation counter keeps
// an old request from replacing textures after a tier change or teardown.
export function limeStream(wall:T.MeshStandardMaterial,maxSize:number,request8k:boolean){
  const map=wall.map!,normal=wall.normalMap!
  const original=[map.image,normal.image]
  // Cloned meshes and shader uniforms keep references to these textures.
  function replace(texture:T.Texture,image:unknown){
    if(texture.image===image)return
    texture.dispose()
    texture.image=image
    texture.needsUpdate=true
  }
  const loader=new T.TextureLoader()
  let generation=0
  function restore(){
    generation++
    replace(map,original[0]);replace(normal,original[1])
  }
  async function enable(){
    const id=++generation
    try{
      const detail=await scan(loader,'lime4')
      if(generation!==id){detail.map.dispose();detail.normalMap.dispose();return}
      replace(map,detail.map.image);replace(normal,detail.normalMap.image)
      detail.map.dispose();detail.normalMap.dispose()
      if(!request8k||maxSize<8192)return
      const color=await loader.loadAsync('./materials/lime8.webp')
      if(generation!==id){color.dispose();return}
      replace(map,color.image);color.dispose()
    }catch{ /* Keep the last complete tier available offline. */ }
  }
  return {set(on:boolean){if(on)void enable();else restore()},dispose:restore}
}
