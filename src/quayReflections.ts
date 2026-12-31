import * as T from 'three'

// One local environment shared by the vehicles in the same stretch of quay.
// Publish a filtered cube only after all six directions have been rendered.
export function quayReflections(scene:T.Scene,renderer:T.WebGLRenderer,walker:T.Object3D,marker:T.Object3D){
  const cars:{root:T.Group,paint:T.MeshStandardMaterial,glass:T.MeshStandardMaterial}[]=[]
  let camera:T.CubeCamera|undefined
  let face=0,level=Infinity,wet=false
  const centre=new T.Vector3(Infinity,0,0)
  function register(root:T.Group){
    const material=(name:string)=>(root.getObjectByName(name) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material
    cars.push({root,paint:material('Coachwork'),glass:root.getObjectByName('Glazing')?material('Glazing'):material('Coachwork')})
  }
  function update(p:{x:number,z:number},enabled:boolean,light:number,rain:boolean){
    let closest:T.Group|undefined,range=18
    for(const {root,paint,glass} of cars){
      const distance=Math.hypot(p.x-root.position.x,p.z-root.position.z)
      const nearby=enabled&&root.visible&&distance<22&&centre.distanceTo(root.position)<17
      const map=nearby&&camera?camera.renderTarget.texture:null
      if(paint.envMap!==map){
        paint.envMap=glass.envMap=map
        paint.needsUpdate=glass.needsUpdate=true
      }
      if(enabled&&root.visible&&distance<range){closest=root;range=distance}
    }
    if(!closest){face=0;return}
    if(!face&&centre.distanceTo(closest.position)<8&&Math.abs(light-level)<.19&&wet===rain)return
    if(!camera){
      camera=new T.CubeCamera(.35,4900,new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType}))
      camera.coordinateSystem=renderer.coordinateSystem
      camera.updateCoordinateSystem()
    }
    if(face===0){
      camera.position.copy(closest.position)
      camera.position.y+=1.24
      camera.updateMatrixWorld()
    }
    const target=renderer.getRenderTarget(),side=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    const shadows=renderer.shadowMap.autoUpdate
    const hidden=[walker,marker,...cars.map(c=>c.root)].filter(o=>o.visible)
    try{
      for(const object of hidden)object.visible=false
      renderer.shadowMap.autoUpdate=false
      renderer.setRenderTarget(camera.renderTarget,face)
      renderer.render(scene,camera.children[face] as T.Camera)
      face=(face+1)%6
      if(!face){
        camera.renderTarget.texture.needsPMREMUpdate=true
        centre.copy(camera.position)
        level=light;wet=rain
      }
    }finally{
      renderer.setRenderTarget(target,side,mip)
      renderer.shadowMap.autoUpdate=shadows
      for(const object of hidden)object.visible=true
    }
  }
  return {register,update,dispose(){camera?.renderTarget.dispose()}}
}
