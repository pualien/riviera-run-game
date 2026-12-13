import {test} from 'node:test'
import assert from 'node:assert/strict'
import {canopy,stem,type Species} from '../src/mediterranean'

const species:Species[]=['olive','pine','flowers','shrub','cypress']
for(const name of species)test(name+' keeps the same primary silhouette through the distance change',()=>{
  const near=canopy(name,true),far=canopy(name,false)
  const count=far.attributes.position.count
  assert.equal(near.attributes.position.count,count*2)
  for(const key of ['position','normal','color','uv','anchor']){
    const a=near.attributes[key],b=far.attributes[key]
    assert.ok(a.array.every(Number.isFinite))
    assert.deepEqual(a.array.slice(0,b.array.length),b.array)
  }
  for(let i=0;i<count*2;i++){
    const anchor=near.attributes.anchor
    assert.equal(anchor.getW(i),Number(i>=count))
    for(const axis of [0,1,2])assert.equal(anchor.getComponent(i,axis),anchor.getComponent(i-i%5,axis))
  }
  for(const geo of [near,far,stem(name)]){
    assert.ok(geo.index!.array.every(i=>i<geo.attributes.position.count))
    geo.computeBoundingSphere()
    assert.ok(geo.boundingSphere!.radius>0)
    geo.dispose()
  }
})
