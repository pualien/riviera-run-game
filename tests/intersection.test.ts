import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {grid} from '../src/bake-grid'
import {ironwork} from '../src/wear'

test('Open road receives more sky than a sheltered shop and less red bounce',()=>{
  const [nx,ny,nz]=grid.size
  const n=nx*ny*nz
  const planes=gunzipSync(readFileSync('public/materials/fork.bin'))
  assert.equal(planes.length,4*n)
  function sample(x:number,y:number,z:number){
    const [i,j,k]=[x,y,z].map((p,d)=>Math.floor((p-grid.origin[d])/grid.spacing))
    const offset=i+nx*(j+ny*k)
    return [0,1,2,3].map(plane=>planes[offset+plane*n])
  }
  const shop=sample(-9,1,121),road=sample(3,1,121)
  assert.ok(road[3]>shop[3]+64)
  assert.ok(shop[0]-shop[2]>road[0]-road[2])
})

test('All seven scan pairs ship locally with lossless material channels',()=>{
  for(const name of ['road','render','stone','walk','bark','steel','linen']){
    const base=(name==='linen'?'public/models/':'public/materials/')+name
    assert.equal(readFileSync(base+'.webp').toString('ascii',8,12),'WEBP')
    assert.equal(readFileSync(base+'-nr.webp').toString('ascii',12,16),'VP8L')
  }
  for(const old of ['materials/asphalt.jpg','materials/plaster.jpg','materials/clouds.jpg',
    'materials/oak.png','models/rough.png','models/enamel.png','models/canvas.png']){
    assert.equal(existsSync('public/'+old),false,old)
  }
})

test('Iron covers have raised ribs and fit the instance buffer',()=>{
  const covers=ironwork()
  assert.ok(covers.count>0 && covers.count<=covers.instanceMatrix.count)
  covers.geometry.computeBoundingBox()
  assert.ok(covers.geometry.boundingBox!.max.y>.01)
  covers.geometry.dispose()
  covers.material.dispose()
})
