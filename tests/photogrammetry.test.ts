import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blocks} from '../src/calata'
import {measuredFront} from '../src/quayHouses'
import {scanGeometry} from '../src/quayScan'

test('survey slabs fit the mapped houses and connect to a door bay',()=>{
  assert.equal(measuredFront(9),undefined)
  for(const id of [10,11]){
    const [x,z,u,v,floors]=blocks[id]
    const w=Math.hypot(u-x,v-z),n=id===10?3:4
    const {slabs,levels}=measuredFront(id)!
    assert.equal(levels.length,floors)
    assert.equal(slabs.length,id===10?2:3)
    for(const [i,y] of levels.entries())assert.ok(i?y-levels[i-1]>3:y>4.4)
    for(const s of slabs){
      assert.ok(s.left>0&&s.right<w&&s.depth>.4&&s.depth<1.8)
      assert.ok(Array.from({length:n},(_,i)=>(i+.5)*w/n).some(a=>a>s.left&&a<s.right))
    }
  }
})

test('compressed car retains valid triangles and normalized texture coordinates',()=>{
  const data=readFileSync('public/models/quay-car.bin')
  const g=scanGeometry(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))
  const {uv,position}=g.attributes
  assert.ok(uv.normalized&&uv.count===position.count)
  assert.ok(g.index!.count>120000&&g.index!.count<=162000&&g.index!.count%3===0)
  assert.ok(g.index!.array.every(i=>i<position.count))
  const {min,max}=g.boundingBox!
  assert.ok(max.y-min.y>1&&max.y-min.y<2)
  assert.ok(max.z-min.z>3&&max.z-min.z<6)
})

import {arcades} from '../src/dante'
import {quayRelief} from '../src/quayRelief'
import grids from '../src/oneglia-depth.json'

test('Dante crowns reproject within two pixels and clear the arcade entrances',()=>{
  const {profile,span}=arcades[0]
  assert.ok(profile)
  assert.equal(profile.crowns.length,7)
  assert.ok(profile.errorPx.every(e=>e>=0&&e<2))
  for(const height of profile.crowns){
    const radius:number=height-profile.spring
    assert.ok(radius>1.5&&2*radius<span&&height<profile.deck)
  }
})

test('Quay stereo relief stays local to the mapped block and preserves party walls',()=>{
  assert.equal(quayRelief(-1,10,12),undefined)
  for(const [key,grid] of Object.entries(grids)){
    const id=Number(key),[x,z,u,v,n]=blocks[id]
    const w=Math.hypot(u-x,v-z),height=4.4+n*3.23
    const relief=quayRelief(id,w,height)!
    assert.equal(grid.length,525)
    assert.ok(grid.some(value=>value!==0))
    for(const [k,value] of grid.entries()){
      const i=k%25,j=Math.floor(k/25)
      const d=relief.sample(i*w/24,j*height/20)
      assert.ok(Math.abs(d-Math.max(-.08,Math.min(.055,value/1000)))<1e-6)
      if(!i||!j||i===24||j===20)assert.equal(value,0)
    }
  }
})

import {Vector2} from 'three'
import {gunzipSync} from 'node:zlib'
import {belgranoEdge,belgranoFront} from '../src/belgrano'
import profiles from '../src/belgrano-survey.json'

test('Belgrano and De Amicis profiles occupy exactly four mapped walls',()=>{
  const city=JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString())
  const found:number[]=[]
  for(const [h,,path] of city.buildings)for(let k=0;k<path.length-2;k+=2){
    const a=new Vector2(path[k],path[k+1]),b=new Vector2(path[k+2],path[k+3])
    const id=belgranoEdge(a,b)
    if(id<0)continue
    found.push(id)
    const p=profiles[id],vertices:number[]=[],uv:number[]=[]
    assert.ok(p.points.every(([,x,y,z,err])=>x>0&&x<a.distanceTo(b)&&-y>p.base&&-y<p.top&&Math.abs(z)<.7&&err<6))
    belgranoFront(id,b,a,-1,0,h,vertices,uv,(...args)=>assert.ok(args.every(Number.isFinite)))
    assert.ok(vertices.length>0&&vertices.every(Number.isFinite))
    assert.ok(uv.length*3===vertices.length*2&&uv.every(t=>t>=0&&t<=1))
  }
  assert.deepEqual(found.sort(),[0,1,2,3])
  assert.deepEqual(profiles.map(p=>p.points.length),[15,12,11,6])
})
