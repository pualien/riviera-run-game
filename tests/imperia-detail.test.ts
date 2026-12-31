import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeCar,type CarKind} from '../src/motorpool'
import {buildingUse,specialWall} from '../src/imperiaBuildings'

test('Fleet geometry stays finite through steering, damage and repair',()=>{
  const fleet:CarKind[]=['coupe','pickup','police','sedan','military','federal','ambulance']
  for(const kind of fleet){
    const car=makeCar(kind)
    const wheels=car.root.getObjectByName('Road wheels') as T.InstancedMesh
    const shell=car.root.getObjectByName('Coachwork') as T.Mesh
    assert.equal(wheels.count,4)
    assert.ok(shell.geometry.attributes.position.array.every(Number.isFinite))
    const original=wheels.instanceMatrix.array.slice()
    car.update(3,.4,true,1,true,2)
    assert.notDeepEqual(wheels.instanceMatrix.array,original)
    assert.ok(wheels.instanceMatrix.array.every(Number.isFinite))
    assert.ok(shell.geometry.morphAttributes.position![0].array.every(Number.isFinite))
    assert.equal(shell.morphTargetInfluences![0],1)
    car.update(0,0,false,0,false,0)
    assert.deepEqual(wheels.instanceMatrix.array,original)
    assert.equal(shell.morphTargetInfluences![0],0)
  }
})

test('Special building walls keep vertex and texture arrays aligned on either winding',()=>{
  for(const tag of ['chapel','industrial','garage','greenhouse','roof'])for(const sign of [-1,1]){
    const solid:number[]=[],colors:number[]=[],shutters:number[]=[],uv:number[]=[]
    let beams=0
    specialWall(buildingUse(tag)!,new T.Vector2(10,5),new T.Vector2(18,9),sign,14,2,4,true,
      {solid,colors,shutters,uv,put(...args){assert.ok(args.every(Number.isFinite));beams++}})
    assert.ok(beams>0)
    assert.equal(solid.length,colors.length)
    assert.equal(shutters.length*2,uv.length*3)
    assert.ok([...solid,...colors,...shutters,...uv].every(Number.isFinite))
    if(tag==='garage')assert.ok(shutters.length>0)
    if(tag==='roof')assert.equal(solid.length,0)
  }
})

import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

test('Survey channels distinguish land, protected berths and open sea',()=>{
  const shore=gunzipSync(readFileSync('public/materials/imperia-shore.bin'))
  assert.equal(shore.length,4096*2048*2)
  function sample(x:number,z:number){
    const i=2*(Math.floor((x+3456)/2.125)+4096*Math.floor((z-768)/2))
    return [shore[i],shore[i+1]]
  }
  assert.equal(sample(805,2597)[0],0)
  assert.ok(sample(820,2570)[0]>0 && sample(820,2570)[1]<32)
  assert.deepEqual(sample(1000,3100),[255,255])
  const field=readFileSync('public/materials/imperia-sentinel.bin')
  assert.equal(field.length,1024*1024*4)
  assert.ok(field[4*(Math.floor(3100/10.5+512)*1024+Math.floor(1000/10.5+512))+3]<128)
})

test('Two-view survey has ordered capitals and a recessed upper window',()=>{
  const {marks,cloud,levels}=JSON.parse(readFileSync('public/materials/maurizio-survey.json','utf8'))
  assert.ok(cloud.length>=20)
  for(let n=1;n<6;n++)assert.ok(marks['capital'+n][0]<marks['capital'+(n+1)][0])
  assert.ok(marks.windowTL[2]>marks.capital1[2]+2)
  assert.ok(-marks.apex[1]>levels[2])
})

test('Street layers align with the entire district and preserve route geometry',async()=>{
  const {roadFinish,attachStreets,streetObjects}=await import('../src/streetSurvey')
  const {Imperia}=await import('../src/imperia')
  const data=JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString())
  const layer=JSON.parse(gunzipSync(readFileSync('public/materials/street-map.bin')).toString())
  const city=new Imperia(data)
  assert.equal(layer.roadInfo.length,data.roads.length)
  assert.ok(layer.furniture.length>2900&&layer.edges.length>650&&layer.curbs.length>3000)
  assert.ok(Object.keys(layer.heights).length>5500)
  const before=JSON.stringify(data.roads)
  attachStreets(city,layer)
  for(const [index,height] of Object.entries(layer.heights)){
    assert.equal(data.buildings[index][0],height)
    assert.ok(Number(height)>=2.5&&Number(height)<=45)
  }
  let objects=0
  const verify=(...args:(number|undefined)[])=>{assert.ok(args.every(Number.isFinite));objects++}
  for(let i=0;i<layer.furniture.length;i+=75){
    const [,x,z]=layer.furniture[i]
    streetObjects(city,{x,z},114,verify,verify,verify)
  }
  assert.ok(objects>100)
  assert.equal(JSON.stringify(data.roads),before)
  assert.ok(data.roads.some((r:typeof data.roads[number])=>roadFinish(r).dirt))
  assert.ok(data.roads.some((r:typeof data.roads[number])=>roadFinish(r).blocks))
})

test('Street photograph measurements have a bounded footprint',()=>{
  const field=gunzipSync(readFileSync('public/materials/imperia-streets.bin'))
  assert.equal(field.length,1024*1024*4)
  let covered=0
  for(let i=3;i<field.length;i+=4)if(field[i])covered++
  assert.ok(covered>4000&&covered<1024*1024/4)
  const refs=readFileSync('public/materials/street-sources.txt','utf8')
  assert.match(refs,/api.panoramax.xyz/)
  assert.match(refs,/kartaview.org/)
})

test('Stereo samples deform rendered facades and keep boundary vertices fixed',async()=>{
  const {StreetFronts}=await import('../src/imperiaPhotos')
  const {gable,plaster,annex}=JSON.parse(readFileSync('public/materials/survey-relief.json','utf8'))
  assert.equal(gable.length,23*23)
  assert.equal(plaster.length,33*33)
  assert.ok(annex[1]>annex[0]&&annex[0]>annex[2])
  const buildings=JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString()).buildings
  const scans=JSON.parse(readFileSync('public/materials/facade-relief.json','utf8'))
  assert.ok(scans.length>0)
  for(const [index,edge,depth] of scans){
    assert.ok(buildings[index][2].length>=edge*2+4)
    assert.equal(depth.length,25*21)
    const wall=new StreetFronts()
    wall.wall(new T.Vector2(0,0),new T.Vector2(12,0),0,11,0,false,{depth,outward:1,grade:0})
    assert.equal(wall.vertices.length/3,wall.uvs.length/2)
    assert.ok(wall.vertices.every(Number.isFinite))
    const offsets=wall.vertices.filter((_,i)=>i%3===2)
    assert.ok(offsets.some(z=>Math.abs(z)>.001))
    assert.ok(offsets.every(z=>Math.abs(z)<=.136))
    for(let i=0;i<wall.vertices.length;i+=3){
      const [x,y,z]=wall.vertices.slice(i,i+3)
      if(x===0||x===12||y===0||y===11)assert.ok(Math.abs(z)<1e-6)
    }
  }
})

test('Mapillary light samples blend by position and clear after travel',async()=>{
  const {lightField}=await import('../src/streetLight')
  const stride=8+48*12*3
  const buffer=new ArrayBuffer(stride*2),view=new DataView(buffer)
  for(const [i,x] of [[0,-10],[1,10]]){
    view.setFloat32(i*stride,x,true)
    new Uint8Array(buffer,i*stride+8,stride-8).fill(i?200:50)
  }
  const field=lightField(buffer)
  const pixels=field.texture.image.data!
  field.move(-10,0)
  const left=pixels[0]
  assert.equal(pixels[3],255)
  field.move(0,0)
  const mid=pixels[0]
  field.move(10,0)
  assert.ok(left<mid&&mid<pixels[0])
  field.move(1300,500)
  assert.ok(pixels.every(n=>n===0))
  assert.throws(()=>lightField(new ArrayBuffer(17)))
  const data=gunzipSync(readFileSync('public/materials/imperia-light.bin'))
  assert.ok(data.length>=stride*60)
  assert.equal(data.length%stride,0)
  assert.match(readFileSync('public/materials/street-sources.txt','utf8'),/Mapillary https:\/\/www.mapillary.com\/app\/\?pKey=/)
})

import {blocks} from '../src/calata'
import {houses,fittings} from '../src/quayHouses'
import {shopEdge,furnish} from '../src/quayShops'
import {lighting} from '../src/rivieraLight'

test('Calata shop interiors coincide with exactly one surveyed edge and stay behind the panes',()=>{
  const {buildings}=JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString())
  let matches=0
  for(const [,,path] of buildings){
    for(let i=0;i<path.length-2;i+=2){
      const a=new T.Vector2(path[i],path[i+1]),b=new T.Vector2(path[i+2],path[i+3])
      if(shopEdge(a,b)){
        assert.ok(shopEdge(b,a))
        matches++
      }
    }
  }
  assert.equal(matches,1)
  for(const [id,house] of houses){
    const [x,z,end,last,floors]=blocks[id]
    const w=Math.hypot(end-x,last-z)
    assert.ok(house.terrace<floors&&house.line<floors)
    const group=new T.Group(),frame=new T.Matrix4()
    fittings(group,frame,house,w,id)
    if(id===10||id===11){
      const mesh=furnish(group,frame,w,Math.round(w/3.5),id===10,lighting())
      const bounds=new T.Box3().setFromObject(mesh)
      assert.ok(bounds.max.z<.197&&bounds.min.z>=-3.11)
      assert.ok(bounds.min.x>=-.01&&bounds.max.x<=w+.01)
    }
    group.traverse(mesh=>{
      if(mesh instanceof T.Mesh)for(const attr of ['position','normal','color'])
        assert.ok(mesh.geometry.attributes[attr].array.every(Number.isFinite))
    })
  }
})

test('Piazza arches span the entire ground floor and meet the sloping pavement',async()=>{
  const {StreetFronts}=await import('../src/imperiaPhotos')
  const wall=new StreetFronts('piazza')
  wall.wall(new T.Vector2(0,0),new T.Vector2(17,0),8,24,1,true,undefined,t=>9-t)
  const count=wall.vertices.length/3
  assert.equal(wall.uvs.length,count*2)
  assert.ok(wall.uvs.every(u=>u>=0&&u<=1))
  for(const start of [0,count/2]){
    const base=wall.vertices[start*3+1]
    assert.equal(base,9-start/count)
    assert.equal(wall.vertices[(start+2)*3+1],13.3)
    assert.ok(wall.uvs[start*2+1]<.33)
    assert.ok(wall.uvs[(start+2)*2+1]>.47)
  }
})
