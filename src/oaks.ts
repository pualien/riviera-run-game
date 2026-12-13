import * as T from 'three'
import {ground} from './roads'
import type {Obstacle} from './types'

const {sin,cos}=Math
const up=new T.Vector3(0,1,0)

// The trunk and sprays use the same tapered cross sections. Join adjacent
// rings, keeping a longitudinal furrow on each darker strip of bark.
function woodwork(){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[]
  function vertex(p:T.Vector3,c:T.Color,light=1){
    positions.push(p.x,p.y,p.z)
    colors.push(c.r*light,c.g*light,c.b*light)
    return positions.length/3-1
  }
  function bough(path:T.Vector3[],radii:number[],sides:number){
    const along=path.at(-1)!.clone().sub(path[0]).normalize()
    const right=new T.Vector3().crossVectors(along,Math.abs(along.y)>.94?new T.Vector3(1,0,0):up).normalize()
    const across=new T.Vector3().crossVectors(along,right)
    const bark=new T.Color(0x624f3c)
    path.forEach((p,row)=>{
      const start=positions.length/3
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides+.06*row
        const ridge=sides>4?sin(j*3.94+row*.35):0
        const r=radii[row]*(1+.105*ridge)
        vertex(p.clone().addScaledVector(right,r*cos(a)).addScaledVector(across,r*sin(a)),
          bark,(.8+.28*ridge)*(row===0?.73:1))
        if(row){
          const i=start+j,k=start+(j+1)%sides
          indices.push(i-sides,k-sides,i,i,k-sides,k)
        }
      }
    })
  }
  function geometry(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(indices);geo.computeVertexNormals()
    return geo
  }
  return {vertex,bough,indices,geometry}
}

// A metre of woody shoot with alternate side twigs. Individual folded leaf
// silhouettes and their shadows need no opacity map or alpha threshold.
function spray(rand:()=>number,far=false){
  const {vertex,bough,indices,geometry}=woodwork()
  bough([new T.Vector3(),new T.Vector3(0,.96,0)],[.024,.005],4)
  for(let i=0;i<8;i++){
    const a=2.4*i,r=.24+rand()*.21
    const base=new T.Vector3(0,.065+i*.095,0)
    const end=i===7?new T.Vector3(0,1,0):base.clone().add(new T.Vector3(r*sin(a),.24+rand()*.21,r*cos(a)))
    bough([base,end],[.009,.003],3)
    for(let j=0;j<(far?3:7);j++){
      const t=.1+(far?.43:.15)*j,angle=a+2.4*j+rand()*.6
      const root=base.clone().lerp(end,t)
      const length=(.145+rand()*.096)*(far?1.36:1)
      const stem=new T.Vector3(sin(angle),rand()*.99-.19,cos(angle)).normalize().multiplyScalar(length)
      const width=new T.Vector3(cos(angle),rand()*.76-.38,-sin(angle)).multiplyScalar(length*.27)
      const tint=new T.Color(0x364425).lerp(new T.Color(0x8c9c4a),rand()**3*.47+.19*t)
      const start=vertex(root,tint,.39)
      for(const f of [.33,.74])for(const side of [-1,1]){
        const edge=root.clone().addScaledVector(stem,f).addScaledVector(width,side*(f<.5?1:.8))
        edge.y+=.018
        vertex(edge,tint,.58+f*.42+side*.07)
      }
      const tip=root.clone().add(stem);tip.y-=.03
      vertex(tip,tint,1.08)
      indices.push(start,start+1,start+2,start+1,start+3,start+2,start+3,start+4,start+2,start+3,start+5,start+4)
    }
  }
  return geometry()
}

export async function oaks(scene:T.Scene,obstacles:Obstacle[],extra:number[][]=[]){
  let seed=2988
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const foliage=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88})
  const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:.95})
  const cluster=spray(rand),wood=woodwork()
  let distantSeed=1103
  const sparse=spray(()=>((distantSeed=Math.imul(distantSeed,1664525)+1013904223>>>0)/4294967296),true)
  const o=new T.Object3D(),color=new T.Color()
  const roadside=[[-7.03,161.4,5.7],[-7.03,133,5.2],[-7.64,109.7,5.1],
    [-52.5,26,6.6],[-54,21,5.7],[-55,15,7.3],[-32,-11,5.3],[-31,-22,6],[-25,-24,5.2],
    [-10.2,-182,6.4],[-10.4,-153,6.9],[-10.4,-146,6.1],[12.6,90.3,5.5],[17.7,86.2,5.3]]
  for(const [index,[x,z,height]] of [...roadside,...extra].entries()){
    const base=new T.Vector3(x,ground(x,z),z)
    if(index<roadside.length)obstacles.push({x,y:base.y+1.6,z,w:.4,h:3.2,d:.4})
    // Alternate broad, wind-pruned crowns and upright trees on the climb.
    // Keep the trunk foot and all shared near/far spray transforms aligned.
    const form=index<roadside.length?index%3:1
    const spread=[.82,1,1.26][form],rise=[1.43,1,.71][form]
    const tint=[0xefeab9,0xcde1dc,0xc0e1bd][form]
    const crown=base.clone().add(new T.Vector3(rand()*.22-.11,height*.47,rand()*.26-.13))
    const knee=base.clone().lerp(crown,.56);knee.x+=rand()*.11-.055
    wood.bough([base,base.clone().lerp(crown,.1),knee,crown],[.32,.21,.17,.19],20)
    const sprays=Math.hypot(x,z-110)<=30?7:4
    const leaves=new T.InstancedMesh(cluster,foliage,13*sprays)
    leaves.castShadow=true;leaves.receiveShadow=true
    for(let i=0;i<13;i++){
      const a=i*2.399+rand()*.48,h=i/13
      const radius=height*(.18+rand()*.116)*Math.sqrt(1-h)*spread
      const end=crown.clone().add(new T.Vector3(radius*sin(a)+height*h*.063*sin(x),
        (.105+h*.258*rise)*height,radius*cos(a)*(1+.17*sin(a*3+z))))
      const elbow=crown.clone().lerp(end,.54)
      elbow.y+=rand()*.41-.19;elbow.z+=rand()*.35-.17
      wood.bough([crown,elbow,end],[.113,.073,.028],7)
      for(let j=0;j<sprays;j++){
        o.position.subVectors(end,crown)
        o.rotation.set(.41+rand()*1.04,a+j*2.4,rand()-.5,'YXZ')
        o.scale.setScalar(height*(.163+rand()*.102)*(sprays===4?1.13:1))
        o.updateMatrix();leaves.setMatrixAt(i*sprays+j,o.matrix)
        leaves.setColorAt(i*sprays+j,color.setHex(tint).multiplyScalar(.68+.55*rand()+h*.32))
      }
    }
    const levels=new T.LOD(),far=new T.InstancedMesh(sparse,foliage,leaves.count)
    levels.position.copy(crown)
    far.castShadow=far.receiveShadow=true
    far.instanceMatrix=leaves.instanceMatrix;far.instanceColor=leaves.instanceColor
    levels.addLevel(leaves,0);levels.addLevel(far,50,.12)
    scene.add(levels)
  }
  const stems=new T.Mesh(wood.geometry(),bark)
  stems.receiveShadow=stems.castShadow=true;scene.add(stems)
}
