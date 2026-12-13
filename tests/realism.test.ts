import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityTraffic} from '../src/cityTraffic'
import {Imperia,visit,sights} from '../src/imperia'
import {advanceTraffic,trafficPose,carGap} from '../src/piazzaTraffic'
import {boatMotion,seaLevel} from '../src/boatMotion'
import {fleet} from '../src/fleet'
import {swell} from '../src/tide'
import {attachStreets,pavementLight} from '../src/streetSurvey'

test('Piazza Dante traffic clears the island, queues for the player and resumes',()=>{
  const city=new Imperia(JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString()))
  const v=visit()
  Object.assign(v.car,trafficPose(0))
  for(let i=0;i<180;i++){
    const a=trafficPose(i*Math.PI/5)
    assert.ok(city.clearRoad(a.x,a.z,a.heading))
  }
  for(let i=0;i<1800;i++){
    advanceTraffic(v)
    for(const car of v.traffic!){
      assert.ok(carGap(v.car,trafficPose(car.travel))>2)
      for(const other of v.traffic!)if(other!==car)
        assert.ok(carGap(trafficPose(other.travel),trafficPose(car.travel))>3)
    }
  }
  assert.ok(v.traffic!.every(c=>c.speed<.01))
  v.car.x+=30
  for(let i=0;i<600;i++)advanceTraffic(v)
  assert.ok(v.traffic!.every(c=>c.speed>4))
})

test('Wake follows the stern and clears on a vessel change or exit',()=>{
  const scene=new T.Scene(),v=visit()
  const shore=new T.DataTexture(new Uint8Array([0,0]),1,1,T.RGFormat)
  const update=boatMotion(scene,shore)
  const foam=scene.getObjectByName('Prop wash')!
  const boat=fleet.find(f=>f.id==='speed')!
  v.car.speed=12
  for(let i=0;i<60;i++){
    v.tick++;v.car.x+=.2
    update(v,boat,false)
  }
  assert.ok(foam.visible)
  assert.equal(seaLevel(shore,1,2,3),swell(1,2,3))
  v.car={...v.car,x:1200}
  update(v,boat,false)
  assert.ok(!foam.visible)
  v.tick+=5;v.car.x++
  update(v,boat,false)
  assert.ok(foam.visible)
  update(v,undefined,false)
  assert.ok(!foam.visible)
})

test('A mapped lamp lights both sides of a streaming seam',()=>{
  const city=new Imperia(JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString()))
  attachStreets(city,{roadInfo:city.data.roads.map(()=>['','','','','','']),curbs:[],heights:{},edges:[],furniture:[['street_lamp',192,51]]})
  const left=pavementLight(0,0),right=pavementLight(192,0)
  assert.ok(left[70*96+95]>180)
  assert.equal(left[70*96+95],right[70*96])
  assert.equal(left[70*96+80],0)
})

test('District traffic follows clear lanes without jumping at road joins',()=>{
  const read=(name:string)=>JSON.parse(gunzipSync(readFileSync('public/'+name+'.bin')).toString())
  const city=new Imperia(read('imperia'))
  attachStreets(city,read('materials/street-map'))
  const network=cityTraffic(city)
  assert.ok(network.count>30000)
  for(const p of [sights[0],sights[4],sights[6],sights[8]]){
    const v=visit()
    Object.assign(v.car,p)
    for(let i=0;i<480;i++){
      const before=new Map(v.motorists?.map(c=>[c,{x:c.x,z:c.z}]))
      v.tick++
      network.advance(v,p)
      assert.ok(v.motorists!.length<=5)
      for(const c of v.motorists!){
        assert.ok(city.clearRoad(c.x,c.z,c.heading))
        assert.ok(carGap(v.car,c)>=1.9)
        const prev=before.get(c)
        if(prev)assert.ok(Math.hypot(c.x-prev.x,c.z-prev.z)<.17)
      }
    }
    assert.ok(v.motorists!.some(c=>c.travel>32),p.name)
  }
})

test('Street bounce atlas has open sky, occluded streets and warm reflected light',()=>{
  const data=gunzipSync(readFileSync('public/materials/imperia-bounce.bin'))
  assert.equal(data.length,2048*4096*4)
  const half=data.length/2
  let directional=0
  for(let i=0;i<half;i+=4){
    if(data[i+3]!==data[i+half+3])throw Error('Sky coverage changed with sunlight')
    if(Math.abs(data[i]-data[i+half])>10)directional++
  }
  assert.ok(directional>10000)
  let warm=0,open=0
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])open++
    if(data[i+3]>65&&data[i]>data[i+2]+10)warm++
  }
  assert.ok(open>1000000&&warm>10000)
})

test('Coastal water follows the sky through a storm and nightfall without rebuilding the ocean',async()=>{
  const {bay}=await import('../src/tide')
  const scene=new T.Scene(),map=new T.Texture(),overcast={value:0},night={value:0}
  const ocean=bay(scene,{value:0},{value:0},new T.Vector3(0,1,0),
    {shore:map,satellite:map,clouds:map,overcast,night})
  overcast.value=.75
  night.value=1
  assert.equal(ocean.material.uniforms.overcast.value,.75)
  assert.equal(ocean.material.uniforms.night.value,1)
  ocean.material.dispose()
  ocean.geometry.dispose()
  map.dispose()
})
