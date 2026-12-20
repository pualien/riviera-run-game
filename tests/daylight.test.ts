import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {daylight,stabilize,cascadeChunk} from '../src/daylight'
import {offsets} from '../src/temporal'

test('Daylight travels east to west without a jump at dawn, dusk or midnight',()=>{
  const at=(hour:number)=>daylight((hour+15)%24*60,hour<6||hour>=18,true)
  assert.equal(at(6).east,1)
  assert.equal(at(18).east,0)
  assert.ok(at(12).direction.y>.8)
  for(const hour of [6,18,24]){
    const a=at(hour-.001),b=at(hour+.001)
    assert.ok(a.direction.distanceTo(b.direction)<.004)
    assert.ok(Math.abs(a.amber-b.amber)<.001)
  }
  assert.deepEqual(daylight(0,false,false),daylight(360,false,false))
})
test('Cascade grids are quantized in the light basis and use one source of sunlight',()=>{
  const chunk=cascadeChunk(T.ShaderChunk.lights_fragment_begin)
  assert.ok(chunk.includes('mix(nearVisibility,farVisibility,outer)'))
  const dir=daylight(0,false,false).direction
  const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),dir).normalize()
  const up=new T.Vector3().crossVectors(dir,right)
  const light=new T.DirectionalLight()
  for(const [extent,res] of [[27,3072],[84,1536]]){
    light.shadow.camera.right=extent
    light.shadow.mapSize.setScalar(res)
    stabilize(light,new T.Vector3(2622,1.3,1386),dir,right,up)
    for(const axis of [right,up]){
      const cell=light.target.position.dot(axis)*res/(2*extent)
      assert.ok(Math.abs(cell-Math.round(cell))<1e-8)
    }
  }
})
test('The temporal camera sequence has no drift on either axis',()=>{
  for(const axis of [0,1]){
    assert.ok(Math.abs(offsets.reduce((sum,v)=>sum+v[axis],0))<1e-8)
    assert.ok(offsets.every(v=>Math.abs(v[axis])<.5))
  }
})

test('History resets on a camera cut, resize, time jump or reactivation',async()=>{
  const {temporal}=await import('../src/temporal')
  const target=new T.WebGLRenderTarget(1280,720)
  const camera=new T.PerspectiveCamera()
  const history=temporal(target,'')
  assert.ok(history.begin(camera,1,1/60))
  camera.position.x=.2
  assert.ok(!history.begin(camera,1.02,1/60))
  camera.position.x=100
  assert.ok(history.begin(camera,1.04,1/60))
  camera.rotation.y=1
  assert.ok(history.begin(camera,1.06,1/60))
  target.setSize(640,480)
  assert.ok(history.begin(camera,1.08,1/60))
  assert.ok(history.begin(camera,42,1/60))
  assert.ok(!history.begin(camera,42,0))
  history.reset()
  assert.ok(history.begin(camera,42,0))
  history.dispose();target.dispose()
})

test('Low western sunlight lengthens quay shadows continuously towards sunset',()=>{
  let previous=0
  for(const hour of [16,17,17.5,17.9,18,18.5]){
    const {direction}=daylight((hour-9)*60,false,true)
    assert.ok(direction.x<0&&direction.z>0&&direction.y>0)
    const length=Math.hypot(direction.x,direction.z)/direction.y
    assert.ok(length>previous&&length<32)
    previous=length
  }
  const manual=daylight(0,true,false)
  assert.deepEqual(manual,daylight(540,true,false))
  assert.ok(manual.direction.y>.1&&manual.direction.y<.15)
})
