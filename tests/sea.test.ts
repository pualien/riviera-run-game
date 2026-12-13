import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {fleet} from '../src/fleet'
import {visit} from '../src/imperia'
import {boatMotion,hullPose,seaLevel} from '../src/boatMotion'
import {beachField,localWaves,offshore,windClock} from '../src/seaState'

const shore=new T.DataTexture(new Uint8Array(gunzipSync(readFileSync('public/materials/imperia-shore.bin'))),4096,2048,T.RGFormat)
test('Five waterline samples follow a tilted surface in either direction',()=>{
  const plane=(x:number,z:number)=>.1*x-.2*z
  for(const sign of [-1,1]){
    const pose=hullPose(plane,0,0,sign*Math.PI/2,0,3.8,1.2)
    assert.ok(Math.abs(Math.tan(pose.pitch)-sign*.1)<1e-6)
    assert.ok(Math.abs(Math.tan(pose.roll)+sign*.2)<1e-6)
    assert.ok(Math.abs(pose.y)<1e-6)
  }
})
test('Open sea amplifies wind and the mapped breakwater shelters Calata Cuneo',()=>{
  function rms(x:number,z:number,wind:number){
    const level=(a:number,b:number,t:number)=>seaLevel(shore,a,b,t,wind)
    let energy=0
    for(let i=0;i<1800;i++)energy+=hullPose(level,x,z,0,i/30,2.85,1).y**2
    return Math.sqrt(energy/1800)
  }
  const berth=rms(2620,1450,1),open=rms(1050,2860,0),storm=rms(1050,2860,1)
  console.log('60 s RMS heave, metres',{berth,open,storm})
  assert.ok(open>2*berth&&storm>1.6*open)
})
test('A half-texel sample blends exposure and sand adds a local crest',()=>{
  const map=new T.DataTexture(new Uint8Array([255,0,255,255]),2,1,T.RGFormat)
  const x=896,z=2816
  assert.ok(Math.abs(localWaves(map,x,z,2,1)-.5*offshore(x,z,2,1))<1e-8)
  const near=new T.DataTexture(new Uint8Array([10,255]),1,1,T.RGFormat)
  const sand=beachField()
  sand.mark(x,z)
  assert.ok(Math.abs(localWaves(near,x,z,1,1,sand.map))>.001)
  assert.equal(localWaves(near,x+30,z,1,1,sand.map),0)
  sand.map.dispose()
})
test('Wind ramps up gradually and freezes at the paused tick',()=>{
  const wind=windClock(),dry=wind(60,0)
  assert.equal(wind(60,1),dry)
  assert.ok(wind(61,1)<dry+.02)
  assert.ok(wind(500,1)>.75)
})
test('The wake touches the stern and spray resets on reduced motion and exit',()=>{
  const scene=new T.Scene(),update=boatMotion(scene,shore)
  const v=visit(),boat=fleet.find(f=>f.id==='speed')!
  Object.assign(v.car,{x:1050,z:2860,heading:0,speed:26})
  const spray=scene.getObjectByName('Bow spray') as T.Points
  const trail=scene.getObjectByName('Prop wash') as T.Mesh
  for(let tick=0;tick<48;tick++){
    v.tick=tick;v.car.z-=26/60
    update(v,boat,false)
    if(tick>0)assert.ok(Math.abs(trail.geometry.attributes.position.getZ(4)-v.car.z-3.42)<.001)
  }
  assert.ok(spray.visible&&trail.visible)
  update(v,boat,false,true)
  assert.ok(!spray.visible)
  v.tick+=2;update(v,boat,false)
  assert.ok(spray.visible)
  update(v,undefined,false)
  assert.ok(!spray.visible&&!trail.visible)
  update.dispose()
  assert.equal(scene.children.length,0)
})
