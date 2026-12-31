import * as T from 'three'
import {batch} from './bikes'

// Fan palms at the edge of the planted area. The existing tree locations
// keep the trunk bases off the road and out of the walking paths.
export function palmStand(parent:T.Group,ground:(x:number,z:number)=>number){
  const detail=batch()
  const leaves:number[]=[],colors:number[]=[]
  for(const [x,z,height] of [[2428.7,1332.8,7.36],[2437.8,1341.4,5.83]]){
    const y=ground(x,z)
    detail.append(new T.CylinderGeometry(.166,.28,height,12),0x755541,x,y+height/2,z)
    for(let i=1;i<height/.17;i++){
      const radius=.28-.11*i*.17/height
      detail.append(new T.CylinderGeometry(radius+.028,radius,.066,10).rotateZ(.09*Math.sin(i)),i%3?0x604735:0x906f4c,x,y+i*.17,z)
    }
    const crown=new T.Vector3(x,y+height,z)
    for(let i=0;i<38;i++){
      const a=i*2.39996+x,t=i/38,reach=.61+.37*Math.sin(t*Math.PI)
      const direction=new T.Vector3(Math.cos(a),1.8-2.95*t,Math.sin(a)).normalize()
      const side=new T.Vector3(-Math.sin(a),0,Math.cos(a))
      const hinge=crown.clone().addScaledVector(direction,reach)
      detail.rail(t>.86?0x936832:0x6d733c,.023,crown,hinge)
      const color=new T.Color(t>.86?0x936332:i%2?0x61803b:0x47612e)
      function vertex(v:T.Vector3,b:number){
        leaves.push(v.x,v.y,v.z)
        colors.push(color.r*b,color.g*b,color.b*b)
      }
      for(let j=-10;j<=10;j++){
        const point=(k:number,r:number)=>{
          const phi=k*.099
          const v=hinge.clone().addScaledVector(direction,r*Math.cos(phi)).addScaledVector(side,r*Math.sin(phi))
          v.y-=.42*r*r
          return v
        }
        const l=point(j-.49,.63),r=point(j+.49,.63),tip=point(j,1.08+.11*Math.cos(i*13+j))
        vertex(hinge,.47);vertex(l,.82);vertex(r,1.19)
        vertex(l,.82);vertex(r,1.19);vertex(tip,1.03)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const foliage=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.71}))
  foliage.castShadow=foliage.receiveShadow=true
  parent.add(foliage)
  const wood=detail.add(parent,.88)
  return {update(x:number,z:number){wood.visible=foliage.visible=Math.hypot(x-2433,z-1337)<100},
    dispose(){for(const mesh of [wood,foliage]){mesh.geometry.dispose();mesh.material.dispose()}}}
}
