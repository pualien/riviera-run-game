import * as T from 'three'
import {insideShop,rain} from './life'
import {roofs,roofEdge} from './shelters'
import type {State} from './types'

export function shower(scene:T.Scene,small:boolean){
  const count=small?410:1280
  const lines=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(count*6),3)
  lines.setAttribute('position',positions)
  const raincoat=new T.LineBasicMaterial({transparent:true,opacity:.22,color:0xdaebff,depthWrite:false})
  const drops=new T.LineSegments(lines,raincoat)
  drops.frustumCulled=false;scene.add(drops)
  const nearby:typeof roofs=[]
  return (s:State,eye:T.Vector3)=>{
    const wet=rain(s)
    drops.visible=wet>0&&!insideShop(s)
    if(!drops.visible)return
    const n=Math.floor(wet*count)
    const time=s.worldTick/60
    let seed=s.life.climate.seed
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    // Cull once per frame. Compact the surviving drops without changing
    // their random sequence when the eye passes the edge of a roof.
    nearby.length=0
    for(const roof of roofs)if(Math.abs(roof.x-eye.x)<20&&Math.abs(roof.z-eye.z)<20)nearby.push(roof)
    let vertex=0
    drop:for(let i=0;i<n;i++){
      const x=(random()-.5)*24+eye.x,y=9-(random()*11+time*(11+random()*5))%11+eye.y,z=(random()-.5)*24+eye.z
      for(const r of nearby){
        if(y-.43>r.y+.2)continue
        if(roofEdge(r,x,z)<0)continue drop
      }
      positions.setXYZ(vertex++,x,y,z)
      positions.setXYZ(vertex++,x+.048,y-.43,z+.023)
    }
    positions.needsUpdate=true
    lines.setDrawRange(0,vertex)
  }
}
