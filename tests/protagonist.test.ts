import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3,SkinnedMesh} from 'three'
import {person} from '../src/models'
import {courierMotion} from '../src/courier'

const rig=new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('public/models/courier.glb')).buffer,'')
test('Courier changes leave the shared rig, other outfits and blink intact',async()=>{
  const gltf=await rig,wardrobe=new Map()
  const original=(gltf.scene.getObjectByName('Jacket') as SkinnedMesh).geometry
  const rest=original.attributes.position.array.slice()
  const player=person(gltf,wardrobe),other=person(gltf,wardrobe,'olive')
  const jacket=player.root.getObjectByName('Jacket') as SkinnedMesh
  assert.notDeepEqual(jacket.geometry.attributes.position.array,rest)
  assert.deepEqual(original.attributes.position.array,rest)
  assert.ok(jacket.morphTargetDictionary?.Blink!==undefined)
  const colors=jacket.geometry.attributes.color.array.slice()
  player.jacket('#225d7b')
  assert.notDeepEqual(jacket.geometry.attributes.color.array,colors)
  player.jacket('')
  assert.deepEqual(jacket.geometry.attributes.color.array,colors)
  courierMotion(player.root)
  assert.equal(other.root.getObjectByName('Dispatch bag'),undefined)
})

test('Both planted soles follow uphill and downhill grades',async()=>{
  const actor=person(await rig,new Map())
  for(const grade of [-.14,.14]){
    const ground=(_:number,z:number)=>grade*z
    for(let i=0;i<180;i++){
      actor.update(1/60,2.7,'idle',0,ground)
      for(const [side,k] of [['R',0],['L',.5]] as const){
        if((actor.phase()+k)%1>.43)continue
        const boot=actor.root.getObjectByName('Boot'+side)!
        for(const z of [-.202,.081]){
          const p=boot.localToWorld(new Vector3(0,-.097,z))
          assert.ok(Math.abs(p.y-ground(p.x,p.z))<.012,side+' at '+i+' '+(p.y-ground(p.x,p.z)))
        }
      }
    }
  }
})

test('Landing bends the legs, preserves ankle contact and recovers without accumulating pose offsets',async()=>{
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const hips=actor.root.getObjectByName('Hips')!,foot=actor.root.getObjectByName('BootL')!
  const bag=actor.root.getObjectByName('Dispatch bag')!
  const sample=(jump:number,dt=1/60,swim=false)=>{
    motion.reset()
    actor.update(dt,0)
    motion.update(3,dt,0,0,.4,0,jump,swim,false,false,false)
  }
  sample(0)
  const rest=hips.position.y,ankle=foot.getWorldPosition(new Vector3())
  sample(.6)
  const thigh=actor.root.getObjectByName('ThighL')!,pose=thigh.quaternion.clone()
  for(let i=0;i<12;i++)sample(.6,0)
  assert.ok(thigh.quaternion.angleTo(pose)<.00001)
  for(let i=0;i<27;i++){
    sample(0)
    if(i===5)assert.ok(hips.position.y<rest-.05)
    assert.ok(ankle.distanceTo(foot.getWorldPosition(new Vector3()))<.001)
  }
  assert.equal(hips.position.y,rest)
  sample(0,1/60,true)
  assert.equal(bag.visible,false)
  sample(0)
  assert.equal(bag.visible,true)
})

test('Free fingers relax at rest, tense on a sprint and release the overlay for a handoff',async()=>{
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const indices=mesh.morphTargetDictionary!,values=mesh.morphTargetInfluences!
  const open=indices['Relax fingers'],close=indices['Close grip']
  const delta=mesh.geometry.morphAttributes.position![open]
  const fingers=[0,0,0,0]
  for(let i=0;i<delta.count;i++){
    if(!delta.getY(i))continue
    const {position,skinIndex}=mesh.geometry.attributes
    assert.equal(mesh.skeleton.bones[skinIndex.getX(i)].name,'HandR')
    fingers[Math.round((position.getZ(i)+.033)/.02)] += 7
    for(let k=1;k<7;k++)assert.equal(delta.getY(i+k),delta.getY(i))
    i+=6
  }
  assert.deepEqual(fingers,[42,42,42,42])
  motion.update(0,1/60,0,0,0,0,0,false,false,false,false)
  assert.ok(values[open]>.8&&values[close]<.2)
  motion.reset()
  motion.update(1,1/60,6,0,0,.2,0,false,false,false,false)
  assert.ok(values[open]<.5&&values[close]>.5)
  motion.reset()
  actor.update(1/60,0,'handoff',.5)
  assert.equal(values[open]+values[close],0)
})

test('Sprint effort recovers gradually, holds on pause and respects reduced motion',async()=>{
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  let t=0
  function frame(speed:number,dt=1/60,reduced=false){
    motion.reset()
    actor.update(dt,speed)
    motion.update(t+=dt,dt,speed,0,0,actor.phase(),0,false,false,reduced,false)
    return mesh.morphTargetInfluences![mesh.morphTargetDictionary!.Exertion]
  }
  assert.equal(frame(0),0)
  for(let i=0;i<90;i++)frame(6)
  const peak=frame(6)
  assert.ok(peak>.65)
  assert.equal(frame(6,0),peak)
  const recovery=frame(0)
  assert.ok(recovery>.6)
  for(let i=0;i<300;i++)frame(0)
  assert.ok(frame(0)<.05)
  assert.equal(frame(6,1/60,true),0)
})
