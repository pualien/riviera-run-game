import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {SkinnedMesh,Mesh} from 'three'
import {faceRelief} from '../src/streetPortrait'
import {person} from '../src/models'
import {makeCar} from '../src/motorpool'

const field=readFileSync('public/models/relief.bin')
test('Depth transfer protects the eye sockets, mouth and nape',()=>{
  assert.equal(field.length,128*128)
  assert.ok(field[64+57*128]>226)
  for(const x of [-.032,.032])assert.equal(Math.abs(faceRelief(field,x,1.651,-.112)),0)
  assert.equal(Math.abs(faceRelief(field,0,1.595,-.119)),0)
  assert.equal(faceRelief(field,.02,1.64,.1),0)
})
test('Relief modifies the facial surface while retaining skin weights and expression targets',async()=>{
  const rig=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('public/models/courier.glb')).buffer,'')
  const face=(map?:Uint8Array)=>(person(rig,new Map(),'olive',undefined,map).root.getObjectByName('Jacket') as SkinnedMesh).geometry
  const a=face(),b=face(field)
  assert.deepEqual(a.attributes.skinWeight.array,b.attributes.skinWeight.array)
  assert.equal(a.morphAttributes.position!.length,b.morphAttributes.position!.length)
  let changed=0
  for(let i=0;i<a.attributes.position.count;i++){
    const delta=Math.abs(a.attributes.position.getZ(i)-b.attributes.position.getZ(i))
    assert.ok(delta<.007)
    if(delta>.0001)changed++
  }
  assert.ok(changed>90)
})
test('Quay saloon glazing is subdivided and finite normals',()=>{
  const car=makeCar('sedan',0x782d32,false,true)
  const glass=car.root.getObjectByName('Glazing') as Mesh
  assert.ok(glass.geometry.attributes.position.count>1000)
  for(const name of ['Coachwork','Glazing']){
    const mesh=car.root.getObjectByName(name) as Mesh
    for(const key of ['position','normal'])assert.ok(mesh.geometry.attributes[key].array.every(Number.isFinite))
  }
})
test('Bright linen keeps red in gamut at the collar',async()=>{
  const rig=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('public/models/courier.glb')).buffer,'')
  const mesh=person(rig,new Map(),'linen').root.getObjectByName('Jacket') as SkinnedMesh
  const {color,position,uv}=mesh.geometry.attributes
  for(let i=0;i<position.count;i++){
    if(position.getY(i)<1.39||uv.getY(i)<0||color.getY(i)<.6)continue
    assert.ok(color.getX(i)>.4)
  }
})

test('Corneal coordinates survive facial proportions and fine strands share the head LOD',async()=>{
  const rig=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('public/models/courier.glb')).buffer,'')
  const wardrobe=new Map()
  const actor=person(rig,wardrobe,'olive',undefined,field)
  const coat=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const iris=coat.geometry.attributes.optics
  const other=person(rig,wardrobe,'courier',undefined,field)
  const reference=(other.root.getObjectByName('Jacket') as SkinnedMesh).geometry.attributes.optics
  let count=0
  for(let i=0;i<iris.count;i++)if(coat.geometry.attributes.uv.getY(i)===-4){
    count++
    assert.equal(iris.getX(i),reference.getX(i))
    assert.equal(iris.getY(i),reference.getY(i))
  }
  assert.ok(count>250)
  const hair=actor.root.getObjectByName('Fine hair')!
  assert.equal(hair.parent?.name,'Head')
  const near=hair.children[0] as Mesh
  assert.ok(near.geometry.attributes.position.array.every(Number.isFinite))
  const copy=person(rig,wardrobe,'olive',undefined,field)
  assert.equal(near.geometry,(copy.root.getObjectByName('Fine hair')!.children[0] as Mesh).geometry)
})
