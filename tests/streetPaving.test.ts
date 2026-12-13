import {carliX,carli,cascione} from '../src/streetApproaches'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {Imperia,size} from '../src/imperia'
import {lane,pavementHeight,terrainStep,via} from '../src/streetPaving'

const city=new Imperia(JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString()))

test('Via Parasio drainage follows the mapped six-metre carriageway',()=>{
  const road=city.data.roads.find(([kind,width,name])=>kind===0&&width===6&&name==='Via Parasio')
  assert.ok(road)
  assert.deepEqual(via.slice().reverse().flat(),road[4])
  assert.equal(11*3.1/2,lane.halfLength)
})

test('Street fixtures sit on the rendered terrain on both sides of each diagonal and cell seam',()=>{
  assert.equal(size%terrainStep,0)
  const ray=new T.Raycaster()
  const material=new T.MeshBasicMaterial()
  for(const [x,z] of [[192,2880],[384,2880],[384,2688],[2304,960],[-3840,1152]]){
    const geo=new T.PlaneGeometry(size,size,size/terrainStep,size/terrainStep).rotateX(-Math.PI/2)
    const pos=geo.attributes.position
    for(let i=0;i<pos.count;i++){
      pos.setY(i,city.height(x+size/2+pos.getX(i),z+size/2+pos.getZ(i)))
    }
    const mesh=new T.Mesh(geo,material)
    mesh.position.set(x+size/2,0,z+size/2)
    mesh.updateMatrixWorld()
    const probes=[[.001,.001],[size-.001,size-.001],[1,1],[7,7],[6,2],[97.8,120.2]]
    for(const [u,v] of [...via,[415.2,2885.8],[393,2917],[2341,1140]]){
      if(u>=x&&u<x+size&&v>=z&&v<z+size)probes.push([u-x,v-z])
    }
    for(const [dx,dz] of probes){
      ray.set(new T.Vector3(x+dx,1000,z+dz),new T.Vector3(0,-1,0))
      const [hit]=ray.intersectObject(mesh)
      assert.ok(hit)
      assert.ok(Math.abs(hit.point.y-pavementHeight(city,x+dx,z+dz))<.0001)
    }
    geo.dispose()
  }
  material.dispose()
})

test('Villa Grock approach and Cascione paving follow mapped stations',()=>{
  for(const [name,path] of [['Via Fanny Roncati Carli',carli],['Via Felice Cascione',cascione]] as const){
    const road=city.data.roads.find(r=>r[2]===name&&r[4].includes(path[1][0]))!
    for(const [x,z] of path)assert.ok(road[4].some((u,i)=>i%2===0&&u===x&&road[4][i+1]===z))
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[a,b]=path[i]
      for(let j=0;j<=100;j++)assert.ok(!city.blocked(x+(a-x)*j/100,z+(b-z)*j/100),name)
    }
  }
  for(let z=587;z<726;z++)assert.ok(city.clearRoad(carliX(z),z,.2))
  for(const side of [-1,1])assert.ok(city.blocked(carliX(650)+side*3.36,650))
  for(let i=0;i<=60;i++)assert.ok(!city.blocked(2755+i*.5,657.6+i*.04))
})
