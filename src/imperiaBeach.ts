import * as T from 'three'
import {seabirds} from './seabirds'
import {palmRows} from './coast'
import {imperia} from './imperia'
import type {surfaces} from './surfaces'

// Place trees relative to mapped road edges, never through an arcade or
// outside the municipality. Palm spacing and the beach concessions are artistic.
export function beach(scene:T.Scene,tex:Awaited<ReturnType<typeof surfaces>>){
  const {palms,breeze}=palmRows(scene,tex.wood,(x,z)=>imperia.height(x,z))
  const {rows,items:beachItems}=imperia.beach
  const flights=[[853,2672],[-558,3367],[2640,1435]].map(([x,z])=>{
    const group=new T.Group()
    group.position.set(x-40,0,z);scene.add(group)
    return {group,fly:seabirds(group),x,z}
  })
  for(let i=0;i<rows.length;i+=6)palms(rows.slice(i,i+6))
  for(let k=0;k<2;k++)palms(Array.from({length:5},(_,i)=>{
    const n=k*5+i
    return [2841+n*13,1368.35+n*.3,6.6+Math.sin(n*2)]
  }))
  const pole=new T.CylinderGeometry(.026,.039,2.38,7)
  const canvas=new T.ConeGeometry(1.34,.57,10,1,true)
  const cloth=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.86})
  const chair=new T.BoxGeometry()
  // Separate batches prevent drawing two beaches a kilometre apart together.
  for(const side of [-1,1]){
    const items=beachItems.filter(p=>p.x*side>0)
    if(!items.length)continue
    const stems=new T.InstancedMesh(pole,cloth,items.length)
    const shade=new T.InstancedMesh(canvas,cloth,items.length)
    const loungers=new T.InstancedMesh(chair,cloth,items.length*4)
    for(const obj of [stems,shade,loungers]){
      obj.castShadow=obj.receiveShadow=true;scene.add(obj)
    }
    const o=new T.Object3D()
    items.forEach(({x,z,heading,tint},i)=>{
      const y=imperia.height(x,z)
      stems.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+1.12,z))
      stems.setColorAt(i,new T.Color(0x986944))
      shade.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+2.26,z))
      shade.setColorAt(i,new T.Color(tint))
      for(let k=0;k<4;k++){
        const back=k%2,side=k<2?-.79:.79,d=back?-.28:.65
        o.position.set(x+side*Math.cos(heading)+d*Math.sin(heading),y+.29+back*.22,z-side*Math.sin(heading)+d*Math.cos(heading))
        o.rotation.set(back?.59:0,heading,0,'YXZ')
        o.scale.set(.67,.105,back?.77:1.28);o.updateMatrix()
        loungers.setMatrixAt(i*4+k,o.matrix);loungers.setColorAt(i*4+k,new T.Color(0xe4d9c1))
      }
    })
  }
  return (time:number,px:number,pz:number,windTime:number)=>{
    breeze.value=windTime
    for(const {group,fly,x,z} of flights){
      group.visible=Math.hypot(x-px,z-pz)<310
      if(group.visible)fly(time+x)
    }
  }
}
