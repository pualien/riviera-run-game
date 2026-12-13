// Run with the extracted CMU 07_01, 18_08 and 19_08 BVHs, in that order.
// Only the joint channels needed by the game's short rig are exported.
import {readFileSync,writeFileSync} from 'node:fs'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import {AnimationMixer,Vector3} from 'three'
function recording(path){
  const {skeleton,clip}=new BVHLoader().parse(readFileSync(path,'utf8'))
  const root=skeleton.bones[0],mixer=new AnimationMixer(root)
  mixer.clipAction(clip).play()
  const at=name=>root.getObjectByName(name).getWorldPosition(new Vector3())
  return frame=>{
    mixer.setTime(frame/120)
    // Project into the performer's shoulder frame, removing translation and heading.
    const right=at('RightArm').sub(at('LeftArm')).setY(0).normalize()
    const forward=new Vector3(right.z,0,-right.x)
    return (a,b)=>{
      const d=at(b).sub(at(a))
      return [right.dot(d),d.y,forward.dot(d)]
    }
  }
}
const [walking,...speakers]=process.argv.slice(2).map(recording)
const walk=Array.from({length:26},(_,i)=>{
  const delta=walking(117+i*5)
  return ['Right','Left'].flatMap(side=>{
    function pitch(a,b){
      const [,y,z]=delta(side+a,side+b)
      return Math.atan2(z,-y)
    }
    const thigh=pitch('UpLeg','Leg'),arm=pitch('Arm','ForeArm')
    return [thigh,pitch('Leg','Foot')-thigh,arm,pitch('ForeArm','Hand')-arm]
  })
})
const talk=speakers.map(sample=>Array.from({length:206},(_,i)=>{
  const delta=sample(12+i*10)
  const [x,y,z]=delta('RightArm','RightHand')
  const [tilt,,lean]=delta('Spine1','Head')
  return [x,y,z,tilt,lean]
}))
writeFileSync('src/quay-motion.json',JSON.stringify({walk,talk},(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)+'\n')
