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
