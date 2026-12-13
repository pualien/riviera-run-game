import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {tireWater} from '../src/drainage'
import {roofs,shelters,exposureDistance} from '../src/shelters'
import {paving} from '../src/surfaces'
import {spray} from '../src/spray'
import {headlights} from '../src/headlights'
import {Sound,spatial} from '../src/audio'
import {freshState} from '../src/sim'
import {stock,quote} from '../src/life'

test('10 · a saved crate return increases the visible bundle count and lowers the quote',()=>{
  const l=freshState().life
  l.entries.push({id:'reel',kind:'reel',amount:0})
  assert.deepEqual([stock(l),quote(l)],[1,80])
  l.entries.push({id:'return',kind:'return',amount:80})
  const restored=structuredClone(l)
  assert.deepEqual([stock(restored),quote(restored)],[3,40])
})

test('M9 · roof footprints keep the walkway and tire contacts dry through rain',()=>{
  for(const p of [...shelters,...roofs]){
    assert.ok(exposureDistance(p.x,p.z)<0)
    assert.equal(tireWater(p.x,p.z,1,true),0)
  }
  for(const roof of roofs){
    const {x,z,c,s,w}=roof
    // Measure both sides of the actual rotated eave.
    for(const delta of [-.3,.3]){
      const d=exposureDistance(x+(w+delta)*c,z+(w+delta)*s)
      assert.ok(Math.abs(d-delta)<1e-6)
    }
  }
  assert.ok(tireWater(-7.9,-149,1,true)>0)
  const {geometry,material}=paving(new T.MeshBasicMaterial())
  const {lane,position}=geometry.attributes
  assert.equal(lane.itemSize,4)
  const samples=new Set()
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)
    for(const [index,p] of shelters.entries()){
      if(Math.hypot(x-p.x,z-p.z)<.65){
        assert.ok(lane.getW(i)<0)
        samples.add(index)
      }
    }
  }
  assert.equal(samples.size,shelters.length)
  geometry.dispose()
  material.dispose()
})

test('12 · wet contacts follow the same road field in both tire layouts',()=>{
  assert.equal(tireWater(1.43,121,1,true),1)
  assert.ok(tireWater(3.05,121,1,true)<.04)
  assert.equal(tireWater(1.43,121,0,true),0)
  assert.equal(tireWater(1.43,121,.5,true),.5)
  assert.equal(tireWater(1.43,121,1,false),.12)
  assert.equal(tireWater(1.43,211,1,true),0)
  const noop=()=>{},ctx={beginPath:noop,arc:noop,stroke:noop}
  const scene=new T.Scene(),s=freshState()
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>ctx})}})
  let update
  try{update=spray(scene,false)}finally{Reflect.deleteProperty(globalThis,'document')}
  const drops=scene.children[0] as T.InstancedMesh
  Object.assign(s.van,{x:2.24,z:122.35,speed:14,heading:0})
  s.seated=s.wet=true
  update(s,1)
  const m=new T.Matrix4()
  let left=0,right=0
  for(let i=0;i<drops.count;i++){
    drops.getMatrixAt(i,m)
    if(m.elements[14]<123)m.elements[12]<2.24?left++:right++
  }
  assert.ok(left>50&&right<4)
  for(const vehicle of ['trike','van'] as const){
    s.life.vehicle=vehicle
    s.van.z=122.35
    s.van.speed=14
    update(s,1)
    assert.ok(drops.visible&&drops.count>0&&drops.count<=270)
    update(s,0)
    assert.equal(drops.visible,false)
    s.van.z=211
    update(s,1)
    assert.equal(drops.count,0)
    s.van.speed=0
    update(s,1)
    assert.equal(drops.visible,false)
  }
})

test('13 · both quality tiers cast a shaped, shadowed beam ahead of the bumper',()=>{
  for(const small of [true,false]){
    const scene=new T.Scene(),vehicle=new T.Group(),beam=headlights(scene,small)
    const lamp=scene.children.find(o=>o instanceof T.SpotLight) as T.SpotLight
    vehicle.position.set(1,0,147)
    beam.update(vehicle,false,true)
    assert.ok(lamp.visible&&lamp.map&&lamp.castShadow)
    assert.equal(lamp.shadow.mapSize.x,small?256:512)
    assert.ok(lamp.position.z<145&&lamp.target.position.z<lamp.position.z)
    assert.ok(lamp.target.position.y<lamp.position.y)
    vehicle.rotation.y=Math.PI/2
    beam.update(vehicle,true,true)
    assert.ok(lamp.position.x<0&&lamp.target.position.x<lamp.position.x)
    beam.update(vehicle,false,false)
    assert.equal(lamp.visible,false)
    beam.dispose()
  }
})

test('15 · listener orientation, wall attenuation and silent fallback for scooter and bakery',()=>{
  const p={x:0,z:0},q={x:5,z:0}
  const open=spatial(p,0,q)
  assert.equal(open.pan,1)
  assert.equal(spatial(p,Math.PI,q).pan,-1)
  assert.ok(spatial(p,0,q,true).volume<open.volume*.2)
  assert.equal(spatial(p,0,{x:35,z:0}).volume,0)
  const s=freshState(),sound=new Sound()
  const lines:string[]=[]
  const update=()=>sound.update(s,0,0,false,line=>{lines.push(line);return true})
  Object.assign(s.foot,{x:-5,z:113})
  update();update()
  assert.equal(lines.length,1)
  assert.match(lines[0],/Forno/)
  Object.assign(s.foot,p)
  Object.assign(s.actors.find(a=>a.id==='06')!,{x:-3,z:2,heading:0,speed:5})
  update();update()
  assert.deepEqual(lines.slice(1),['[Scooter on the left]'])
  sound.pause();sound.clear()
  Object.assign(s.foot,{x:-5,z:113})
  s.life.climate.rain=.4
  update();assert.equal(lines.length,2)
  s.life.climate.rain=0
  update();assert.equal(lines.length,3)
})
