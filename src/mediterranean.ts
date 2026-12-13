import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export type Species='olive'|'pine'|'flowers'|'cypress'|'shrub'
export function randomSequence(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// A shared travelling gust, evaluated in metres. Shadow and colour passes
// sample the same phase, even when the light camera faces the opposite way.
export const gustGLSL=`
  float seaBreeze(vec2 site,float time){
    return sin(dot(site,vec2(.17,.089))-time*1.25)*.68+
           sin(dot(site,vec2(.043,-.092))-time*.71)*.32;
  }`

// Bark is instanced in trunk-height units, with the fork below the sprays.
export function stem(species:Species){
  if(species!=='olive'&&species!=='pine')return new T.CylinderGeometry(.065,.154,1,7)
  const parts:T.BufferGeometry[]=[]
  const up=new T.Vector3(0,1,0)
  function limb(a:T.Vector3,b:T.Vector3,r:number,end:number,sides=5){
    const dir=b.clone().sub(a),mid=a.clone().lerp(b,.5)
    const tube=new T.CylinderGeometry(end,r,dir.length()+.025,sides,1,true)
    tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
    parts.push(tube.translate(mid.x,mid.y,mid.z))
  }
  const pine=species==='pine'
  const root=new T.Vector3(0,-.5,0),fork=new T.Vector3(.056,pine?.25:-.03,-.05)
  const knee=new T.Vector3(pine?.026:-.08,pine?-.11:-.26,.033)
  limb(root,knee,pine?.118:.21,.128,8)
  limb(knee,fork,.132,.095,8)
  for(let i=0;i<5;i++){
    const a=2.4*i,r=pine?.64:.52
    const bend=new T.Vector3(Math.cos(a)*r*.54,fork.y+.105+i*.024,Math.sin(a)*r*.54)
    const end=new T.Vector3(Math.cos(a)*r,pine?.54+i*.029:.38+i*.052,Math.sin(a)*r)
    limb(fork,bend,pine?.044:.075,.043)
    limb(bend,end,.046,.017)
  }
  return mergeGeometries(parts)
}

// The first ring defines the distant silhouette. Secondary sprays shrink
// toward their attachment point before the renderer drops them.
export function canopy(species:Species,near:boolean){
  const pos:number[]=[],normals:number[]=[],uv:number[]=[],indices:number[]=[],colors:number[]=[],anchors:number[]=[]
  const rand=randomSequence(1041)
  const pine=species==='pine',spire=species==='cypress',flowers=species==='flowers'
  const core=spire?65:pine?29:flowers?16:species==='shrub'?12:22
  const count=near?core*2:core
  for(let i=0;i<count;i++){
    const a=2.39996*i,r=Math.sqrt(rand()),h=rand()
    const lobe=.18*Math.sin(a*3.1)+.14*Math.sin(a*5.+.8)
    const reach=spire?.67*r*(1.-.72*h):r*(pine?1.26:flowers?.52:.94)*(1.+lobe)
    const height=spire?5.8*h:pine?.38+h*.71-.32*r*r:flowers?.32*h:.11+h*.8+lobe
    const base=new T.Vector3(reach*Math.cos(a),height,reach*Math.sin(a))
    const lean=spire?.56:pine?1.13:.94
    const y=new T.Vector3(Math.cos(a)*lean,.46+rand()*.91,Math.sin(a)*lean).normalize()
    if(flowers&&i%3===0)y.y*=-.86
    const x=new T.Vector3(-Math.sin(a),0,Math.cos(a)).applyAxisAngle(y,(rand()-.5)*1.8)
    const w=(1.28+rand()*.48)*(spire?1.-.66*h:flowers?.74:.96+lobe*.37)
    // Bow the spray around a raised midrib so a grazing view retains volume.
    const rib=new T.Vector3().crossVectors(x,y).normalize()
    const bend=(.13+.05*Math.sin(a*7))*w
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1],[.5,.5]]){
      const p=base.clone().addScaledVector(x,(u-.5)*w).addScaledVector(y,v*(spire?1.95:pine?w*.79:w))
      if(u===.5)p.addScaledVector(rib,bend)
      const n=new T.Vector3(p.x,p.y*(pine?1.7:1)-.34,p.z).normalize()
      pos.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);uv.push(u,v)
      anchors.push(base.x,base.y,base.z,Number(i>=core))
      const lum=flowers?.75+.36*v:.49+p.y*(spire?.064:.35)
      colors.push(lum,lum,lum*.95)
    }
    const j=i*5
    indices.push(j,j+1,j+4,j+1,j+2,j+4,j+2,j+3,j+4,j+3,j,j+4)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('anchor',new T.Float32BufferAttribute(anchors,4))
  geo.setIndex(indices)
  return geo
}
