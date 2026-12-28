import * as T from 'three'
import {ground} from './roads'

// Project the overlap of two low beams with a single shadow camera. The two
// hotspots share the same cutoff on the asphalt, vehicles and building fronts.
export function headlights(scene:T.Scene,small:boolean,height=ground){
  const n=96, mask=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=Math.abs((2*x+1)/n-1),v=(2*y+1)/n-1
    const lens=Math.exp(-((u-.23)**2)*6.5-v*v*8)
    const cutoff=1-T.MathUtils.smoothstep(v,.04,.28)
    const level=Math.round(255*cutoff*lens)
    mask.set([level,level,level,255],(y*n+x)*4)
  }
  const cookie=new T.DataTexture(mask,n,n)
  cookie.minFilter=cookie.magFilter=T.LinearFilter
  cookie.needsUpdate=true
  const lamp=new T.SpotLight(0xffe3b2,190,29,.57,.53,1.52)
  lamp.map=cookie
  lamp.visible=false
  lamp.castShadow=true
  lamp.shadow.mapSize.setScalar(small?256:512)
  lamp.shadow.camera.near=.23
  lamp.shadow.normalBias=.018
  lamp.shadow.bias=-.0002
  lamp.shadow.radius=1.6
  scene.add(lamp,lamp.target)
  function update(car:T.Object3D,trike:boolean,active:boolean,beam=0){
    lamp.visible=active
    if(!active)return
    const {x,y,z}=car.position
    const dx=-Math.sin(car.rotation.y),dz=-Math.cos(car.rotation.y)
    const nose=trike?1.64:2.33
    const grade=(height(x+dx,z+dz)-height(x-dx,z-dz))*.5
    lamp.position.set(x+dx*nose,y+(trike?.79:.86)+nose*grade,z+dz*nose)
    lamp.target.position.set(x+dx*13-dz*beam*1.35,y+13*grade+.31,z+dz*13+dx*beam*1.35)
    lamp.intensity=trike?119:beam?95:190
  }
  return {update,dispose(){cookie.dispose();lamp.dispose()}}
}
