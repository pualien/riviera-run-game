import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import test from 'node:test'
import assert from 'node:assert/strict'
import {installDistrict,imperia,inside} from '../src/imperia'
import {streetCue,spatial} from '../src/audio'
import {marinaBell,theatreCafe,fountainSite,districtWalker,districtWalks,terraces} from '../src/neighbourhoods'

const read=(file:string)=>JSON.parse(gunzipSync(readFileSync('public/'+file+'.bin')).toString())
installDistrict(read('imperia'),read('materials/street-map'))

for(const [i,path] of districtWalks.entries()){
  test('Pedestrian clearance on district route '+i,()=>{
    let previous=districtWalker(i,0,0)
    for(let n=1;n<=(path.length*2+12)*10;n++){
      const p=districtWalker(i,0,n/10)
      assert.ok(inside(imperia.data.boundary,p.x,p.z)&&!imperia.blocked(p.x,p.z),JSON.stringify(p))
      assert.ok(Math.hypot(p.x-previous.x,p.z-previous.z)<.33,JSON.stringify(p))
      previous=p
    }
  })
}
test('Cascione tables and chairs share their collision positions',()=>{
  for(const {x,z,yaw} of terraces)for(const d of [-.72,0,.72])
    assert.ok(imperia.blocked(x+d*Math.cos(yaw),z-d*Math.sin(yaw)))
})

test('Local sound cues cross frame boundaries once and ignore seeks',()=>{
  assert.equal(streetCue(marinaBell,210,207),'bell')
  assert.equal(streetCue(marinaBell,211,210),undefined)
  assert.equal(streetCue(marinaBell,531,530),'gull')
  assert.equal(streetCue(marinaBell,208,0),undefined)
  assert.equal(streetCue(marinaBell,208,210),undefined)
  assert.equal(streetCue(theatreCafe,208,207),undefined)
  assert.ok(theatreCafe.occupied)
  assert.equal(streetCue(theatreCafe,98,97),'coffee')
  assert.equal(streetCue(theatreCafe,2014,2011),'question')
  assert.equal(streetCue(theatreCafe,385,384),'reply')
  assert.equal(streetCue({...theatreCafe,x:theatreCafe.x+8},385,384),undefined)
})

test('Fountain spray changes sides and falls silent outside the square',()=>{
  const listener={...fountainSite,x:fountainSite.x-12}
  assert.equal(spatial(listener,0,fountainSite).pan,1)
  assert.equal(spatial(listener,Math.PI,fountainSite).pan,-1)
  assert.equal(spatial(marinaBell,0,fountainSite).volume,0)
})
