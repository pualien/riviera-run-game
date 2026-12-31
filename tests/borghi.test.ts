import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {area,projectCPU} from '../src/maurizioField'
import {coastalSamples,quayIds} from '../src/coastalSurvey'
import grids from '../src/oneglia-depth.json'

test('Coastal relief preserves independent support per building and never invents missing stereo',()=>{
  const data=Uint8Array.from(readFileSync('public/materials/pietro-splats.bin')).buffer
  const samples=coastalSamples(data)
  assert.deepEqual(quayIds,Object.keys(grids).map(Number))
  const field=projectCPU(samples)
  assert.equal(field.length,(4+quayIds.length)*area)
  for(let id=0;id<=quayIds.length+3;id++){
    const patch=field.slice(id*area,id*area+area)
    assert.ok(patch.every(d=>Number.isFinite(d)&&Math.abs(d)<.135))
    assert.ok(patch.some(d=>d!==0)&&patch.some(d=>d===0))
  }
  assert.throws(()=>coastalSamples(data.slice(0,-2)))
})

test('Foce stair and covered hulls leave the arch and waterfront gaps open',async()=>{
  const {foceObstacle,foceBoats}=await import('../src/landmarkStops')
  assert.equal(foceObstacle(163.1,3086.3),false)
  assert.equal(foceObstacle(166.9,3086.7),true)
  assert.equal(foceObstacle(165,3099),false)
  for(const [i,b] of foceBoats.entries()){
    assert.ok(foceObstacle(b.x,b.z))
    if(i>0){
      const prev=foceBoats[i-1]
      assert.ok(!foceObstacle((b.x+prev.x)/2,(b.z+prev.z)/2))
    }
  }
})
