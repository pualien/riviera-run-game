import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync,readdirSync} from 'node:fs'
import {districtWindow,groundPixels} from '../src/streaming'

function route(){
  const stream=districtWindow(192),live=new Set<number>()
  return (x:number,z:number)=>{
    let builds=0
    const changed=stream.update(x,z,k=>assert.ok(live.delete(k)),(k,i,j)=>{
      assert.equal(k,i*1000+j)
      assert.ok(!live.has(k))
      live.add(k)
      assert.ok(live.size<=25)
      builds++
    })
    assert.equal(changed,builds>0)
    assert.equal(live.size,25)
    assert.deepEqual(live,stream.resident)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      assert.ok(live.has((Math.floor(x/192)+i)*1000+Math.floor(z/192)+j))
    }
    return builds
  }
}

test('A drive exchanges one outer cell per frame and ignores seam jitter',()=>{
  const move=route()
  assert.equal(move(180,48),25)
  for(const x of [193,190,197,189])assert.equal(move(x,48),0)
  for(let i=0;i<5;i++)assert.equal(move(210+i,48),1)
  assert.equal(move(220,48),0)
})

test('Diagonal reversal cancels stale work and fast travel fills the destination',()=>{
  const move=route()
  move(90,90)
  assert.equal(move(-14,-14),1)
  assert.equal(move(14,14),1)
  assert.equal(move(16,16),0)
  assert.equal(move(2700,1360),25)
  assert.equal(move(2700,1360),0)
})

test('Mipmapped ground and distribution images stay within their budgets',()=>{
  for(const small of [true,false]){
    const bytes=25*(groundPixels(small)**2*4*4/3+96**2)
    assert.ok(bytes<=(small?34:76)*1024**2)
  }
  let bytes=0
  for(const [dir,ext,target] of [['assets/vehicles','.png','assets/vehicles'],['assets/architecture','.jpg','public/materials']]){
    for(const file of readdirSync(dir).filter(f=>f.endsWith(ext)))
      bytes+=statSync(target+'/'+file.slice(0,-4)+'.webp').size
  }
  assert.ok(bytes<7*1024**2)
})
