import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {decodeSplats,projectCPU,width,area,panels} from '../src/maurizioField'

test('San Maurizio survey covers five independent panels with bounded relief',()=>{
  const data=Uint8Array.from(readFileSync('public/materials/maurizio-splats.bin')).buffer
  const samples=decodeSplats(data)
  const field=projectCPU(samples)
  for(let i=0;i<panels;i++){
    const patch=field.slice(i*area,(i+1)*area)
    assert.ok(patch.every(d=>Number.isFinite(d)&&Math.abs(d)<.12))
    assert.ok(patch.some(d=>d===0)&&patch.some(d=>d>.001)&&patch.some(d=>d<-.001))
  }
  assert.throws(()=>decodeSplats(data.slice(0,-1)))
})

test('Surface splats decay in both axes without bleeding across seams or towers',()=>{
  const samples=new Float32Array(area*panels*2)
  samples.set([.08,1],(area-1)*2)
  const d=projectCPU(samples)
  assert.ok(d[area-1]>d[area-2])
  assert.equal(d[area-2],d[area-1-width])
  assert.equal(d[area],0)
  assert.equal(d[area-width],0)
  assert.equal(d[area-7],0)
})
