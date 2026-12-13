import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {showLettering} from '../src/models'

test('Sign changes only its lettering below 8 or above 12 projected pixels',()=>{
  let visible=true
  assert.deepEqual([15,12,8,7.99,8,10,12,12.01,8].map(px=>visible=showLettering(visible,px)),
    [true,true,true,false,false,false,false,true,true])
})

test('Sculta signs have the same silhouette, mast and arrow after export',()=>{
  function load(name:string){
    const source=readFileSync('public/models/'+name+'.glb')
    const scene=JSON.parse(source.toString('utf8',20,20+source.readUInt32LE(12)))
    const parts:Record<string,{min:number[],max:number[],triangles:number}>={}
    for(const node of scene.nodes){
      const shape=scene.meshes[node.mesh].primitives[0]
      const {min,max}=scene.accessors[shape.attributes.POSITION]
      parts[node.name]={min,max,triangles:scene.accessors[shape.indices].count/3}
    }
    return parts
  }
  const near=load('quay'),far=load('quay-far')
  const {label,...common}=near
  assert.deepEqual(common,far)
  assert.equal(label.triangles,588)
  assert.equal(far.foot.min[1],0)
  assert.ok(Math.abs(far.mast.max[1]-3.53)<1e-5)
  assert.ok(far.arrow.min[2]>0)
})

test('Courier skeleton, clip durations, socket names and scale survive GLB export',()=>{
  const rig=JSON.parse(readFileSync('docs/rig.json','utf8'))
  const raw=readFileSync('public/models/courier.glb')
  const scene=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)))
  assert.equal(scene.skins.length,1)
  assert.deepEqual(scene.skins[0].joints.map((i:number)=>scene.nodes[i].name),rig.bones)
  for(const name of ['Grip','HandR','SeatContact','BootL','BootR'])assert.ok(rig.bones.includes(name))
  const shape=scene.meshes[0].primitives[0].attributes
  assert.ok(shape.JOINTS_0!=null&&shape.WEIGHTS_0!=null&&shape.TEXCOORD_0!=null)
  const {min,max}=scene.accessors[shape.POSITION]
  assert.ok(min[1]>=0&&min[1]<.002&&max[1]>1.7&&max[1]<1.9)
  const clips=['idle','walk','run','carry','seated','enter','exit','handoff']
  assert.deepEqual(scene.animations.map((a:{name:string})=>a.name),clips)
  for(const animation of scene.animations){
    const definition=rig.clips.find((a:{label:string})=>a.label===animation.name)
    for(const sampler of animation.samplers){
      const times=scene.accessors[sampler.input]
      assert.equal(times.min[0],0)
      assert.ok(Math.abs(times.max[0]-definition.duration)<1e-5)
    }
    if(['walk','run'].includes(animation.name)){
      assert.equal(definition.markers.length,2)
      assert.equal(definition.markers[0].heelStrike,0)
      assert.equal(definition.markers[1].heelStrike,.5)
    }
  }
})
