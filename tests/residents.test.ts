import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3,SkinnedMesh} from 'three'
import {crowdDetail,person} from '../src/models'
import {conversation,locals,reach,promenadeStyle} from '../src/residents'
import {tableService,fixtures,promenade,sortingBench,lap} from '../src/calata'
import {trayPose} from '../src/quayCrew'

const file=readFileSync('public/models/courier.glb')
const rig=new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'')
test('Both hands stay on the tray through a full sorting cycle',async()=>{
  const {root,update}=person(await rig,new Map(),'crew')
  const left=reach(root,-1),right=reach(root,1)
  for(let i=0;i<360;i++){
    update(1/30,0)
    const {x,y}=trayPose(i/30)
    root.getObjectByName('Spine')!.rotation.set(-.205,-x*.62,0)
    left(x-.21,y,-.418);right(x+.21,y,-.418)
    for(const side of [-1,1]){
      const wrist=root.getObjectByName(side===1?'HandR':'HandL')!
      const grip=wrist.localToWorld(new Vector3(.012*side,-.066,-.012))
      const error=grip.distanceTo(new Vector3(x+side*.21,y,-.418))
      assert.ok(error<.012,'handle error '+error)
    }
  }
  assert.deepEqual(trayPose(8,true),trayPose(0))
})
test('Guest grips remain above the cup and residents share only matching geometry',async()=>{
  const wardrobe=new Map(),assets=await rig
  for(const name of locals){
    const actor=person(assets,wardrobe,name),other=person(assets,wardrobe,name)
    const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
    assert.equal(mesh.geometry,(other.root.getObjectByName('Jacket') as SkinnedMesh).geometry)
    actor.root.scale.y=.96
    actor.update(0,0,'seated')
    const pose=conversation(actor.root)
    for(let i=0;i<172;i++){
      pose(i*.1,5,1,false)
      const hand=actor.hand.getWorldPosition(new Vector3())
      assert.ok(hand.distanceTo(new Vector3(.18,.946,-.52))<.026, name+' grip '+hand.toArray())
    }
    pose(0,5,1,true)
    const head=actor.root.getObjectByName('Head')!
    const rest=head.quaternion.clone()
    pose(8,5,1,true)
    assert.ok(rest.equals(head.quaternion))
  }
  assert.equal(wardrobe.size,locals.length)
})

test('All fourteen promenade walkers have distinct outfits',()=>{
  assert.equal(new Set(Array.from({length:14},(_,i)=>promenadeStyle(i))).size,14)
})
test('The sorting station blocks entry but keeps both walking lanes clear',()=>{
  assert.ok(fixtures(sortingBench.x,sortingBench.z+.5))
  for(let i=0;i<14;i++)for(let time=0;time<lap/2.55;time+=.5){
    const {x,z}=promenade(i,time)
    assert.ok(!fixtures(x,z))
  }
})
test('Resident shoes stay above the pavement with a planted foot during a walk',async()=>{
  for(const name of locals){
    const actor=person(await rig,new Map(),name)
    const shoes=['BootL','BootR'].map(id=>actor.root.getObjectByName(id)!)
    for(let i=0;i<120;i++){
      actor.update(1/60,1.25,'idle',0,()=>0)
      const height=Math.min(...shoes.flatMap(boot=>[.081,-.202].map(z=>boot.localToWorld(new Vector3(0,-.097,z)).y)))
      assert.ok(height>-.01&&height<.015,name+' at frame '+i+' sole height '+height)
    }
  }
})

test('Distant residents share topology and keep their own pose and wardrobe',async()=>{
  const indices=new Uint16Array(Uint8Array.from(readFileSync('public/models/courier-far.bin')).buffer)
  const select=crowdDetail(indices),wardrobe=new Map(),gltf=await rig
  const actor=person(gltf,wardrobe,'crew',select),peer=person(gltf,wardrobe,'crew',select)
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const other=peer.root.getObjectByName('Jacket') as SkinnedMesh
  const near=mesh.geometry,skin=mesh.skeleton
  assert.ok(indices.length>0&&indices.length<=18000)
  assert.equal(indices.length%3,0)
  const region=(i:number)=>Math.max(0,Math.round(-near.attributes.uv.getY(i)))
  for(let i=0;i<indices.length;i++){
    assert.ok(indices[i]<near.attributes.position.count)
    assert.equal(region(indices[i]),region(indices[i-i%3]))
  }
  actor.detail(22)
  assert.equal(mesh.geometry,near)
  actor.detail(23)
  const far=mesh.geometry
  assert.equal(far.index!.array,indices)
  assert.equal(other.geometry,near)
  assert.equal(far.attributes.position,near.attributes.position)
  assert.equal(far.attributes.skinWeight,near.attributes.skinWeight)
  assert.equal(far.morphAttributes,near.morphAttributes)
  actor.update(1/60,1)
  actor.detail(19)
  assert.equal(mesh.geometry,far)
  peer.detail(30)
  assert.equal(other.geometry,far)
  actor.detail(17)
  assert.equal(mesh.geometry,near)
  assert.equal(mesh.skeleton,skin)
  assert.equal(other.geometry,far)
})

test('Serving hands follow the tray and crockery touches down once per cycle',async()=>{
  const {root,update}=person(await rig,new Map(),'crew')
  const left=reach(root,-1),right=reach(root,1)
  let contacts=0,previous=0
  for(let n=0;n<390;n++){
    const {serve,y,z}=tableService(n/30,0)
    if(serve>=.98&&previous<.98)contacts++
    previous=serve
    update(1/30,0)
    root.getObjectByName('Spine')!.rotation.x=-.14-.35*serve
    left(-.21,y,z);right(.21,y,z)
    for(const side of [-1,1]){
      const wrist=root.getObjectByName(side===1?'HandR':'HandL')!
      const grip=wrist.localToWorld(new Vector3(.012*side,-.066,-.012))
      const error=grip.distanceTo(new Vector3(side*.21,y,z))
      assert.ok(error<.02,'tray error '+error)
    }
  }
  assert.equal(contacts,1)
})
