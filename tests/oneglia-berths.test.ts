import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fishingBerths} from '../src/marina'
import {lip} from '../src/calata'
import {swell} from '../src/tide'

test('Oneglia hawsers stay on the apron and follow each moving deck',()=>{
  const group=new T.Group(),update=fishingBerths(group,lip,swell)
  const boats=group.children.filter(b=>b.name==='Oneglia fishing boat')
  const ropes=group.getObjectByName('Fishing hawsers') as T.InstancedMesh
  assert.equal(boats.length,10)
  const steps=ropes.count/(boats.length*2)
  function end(i:number,side:number){
    const matrix=new T.Matrix4()
    ropes.getMatrixAt(i,matrix)
    return new T.Vector3(0,side*.5,0).applyMatrix4(matrix)
  }
  update(0)
  const ties=boats.flatMap(boat=>[boat,boat]).map((boat,i)=>({
    boat,post:end(i*steps,-1),cleat:boat.worldToLocal(end((i+1)*steps-1,1))
  }))
  const initial=ropes.instanceMatrix.array.slice()
  for(const time of [1,3,7,18]){
    update(time)
    assert.notDeepEqual(ropes.instanceMatrix.array,initial)
    ties.forEach(({boat,post,cleat},i)=>{
      assert.ok(lip(post.x)-post.z>1.3)
      assert.ok(post.distanceTo(end(i*steps,-1))<.001)
      assert.ok(boat.localToWorld(cleat.clone()).distanceTo(end((i+1)*steps-1,1))<.001)
      for(let j=1;j<steps;j++){
        const index=i*steps+j
        assert.ok(end(index-1,1).distanceTo(end(index,-1))<.003)
        const p=end(index,-1)
        if(lip(p.x)-p.z>=1.07)assert.ok(p.y>1.24)
        assert.ok(p.y>.5)
      }
    })
  }
  update(0)
  assert.deepEqual(ropes.instanceMatrix.array,initial)
})
