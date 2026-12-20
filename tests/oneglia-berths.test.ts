import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fishingBerths} from '../src/marina'
import {lip} from '../src/calata'
import {swell} from '../src/tide'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {person} from '../src/models'
import {landingCycle,quayCrew} from '../src/quayCrew'

test('Oneglia hawsers stay on the apron and follow each moving deck',()=>{
  const group=new T.Group(),update=fishingBerths(group,lip,swell)
  const boats=group.children.filter(b=>b.name==='Oneglia fishing boat')
  const ropes=group.getObjectByName('Fishing hawsers') as T.InstancedMesh
  assert.equal(boats.length,10)
  const steps=ropes.count/(boats.length*2)
  function end(i:number,side:number){
    const matrix=new T.Matrix4()
    ropes.getMatrixAt(i,matrix)
    return new T.Vector3(0,side*.5,0).applyMatrix4(matrix)
  }
  update(0)
  const ties=boats.flatMap(boat=>[boat,boat]).map((boat,i)=>({
    boat,post:end(i*steps,-1),cleat:boat.worldToLocal(end((i+1)*steps-1,1))
  }))
  const initial=ropes.instanceMatrix.array.slice()
  for(const time of [1,3,7,18]){
    update(time)
    assert.notDeepEqual(ropes.instanceMatrix.array,initial)
    ties.forEach(({boat,post,cleat},i)=>{
      assert.ok(lip(post.x)-post.z>1.3)
      assert.ok(post.distanceTo(end(i*steps,-1))<.001)
      assert.ok(boat.localToWorld(cleat.clone()).distanceTo(end((i+1)*steps-1,1))<.001)
      for(let j=1;j<steps;j++){
        const index=i*steps+j
        assert.ok(end(index-1,1).distanceTo(end(index,-1))<.003)
        const p=end(index,-1)
        if(lip(p.x)-p.z>=1.07)assert.ok(p.y>1.24)
        assert.ok(p.y>.5)
      }
    })
  }
  update(0)
  assert.deepEqual(ropes.instanceMatrix.array,initial)
})

test('Catch follows the rolling deck, clears the quay and stays in the hands at the bench',async()=>{
  const rig=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('public/models/courier.glb')).buffer,'')
  const group=new T.Group(),update=fishingBerths(group,lip,swell)
  const wardrobe=new Map(),worker=person(rig,wardrobe,'crew')
  const models={coatWet:{value:0},person:(style?:Parameters<typeof person>[2])=>
    style==='crew'?worker:person(rig,wardrobe,style)}
  const unload=quayCrew(group,models,new T.MeshBasicMaterial())
  const tray=group.getObjectByName('Catch tray')!,pickup=group.getObjectByName('Catch pickup')!
  const fish=tray.parent!.children.filter(o=>o.name==='Fresh fish')
  assert.equal(fish.length,3)
  const previous=new T.Vector3()
  let worst=0
  for(let n=0;n<=32*30;n++){
    const t=n/30
    update(t)
    unload(1/30,t,true,false)
    const p=tray.getWorldPosition(new T.Vector3())
    if(n)assert.ok(p.distanceTo(previous)<.075)
    previous.copy(p)
    if(t<=1||t>=31)assert.ok(p.distanceTo(pickup.getWorldPosition(new T.Vector3()))<.001)
    if(t>=4&&t<=8||t>=24&&t<=28)assert.ok(p.y>3.4)
    if(t>=11&&t<=21){
      for(const s of [-1,1]){
        const wrist=worker.root.getObjectByName(s<0?'HandL':'HandR')!
        const grip=worker.root.worldToLocal(wrist.localToWorld(new T.Vector3(.012*s,-.066,-.012)))
        const target=tray.position.clone().add(new T.Vector3(s*.21,0,0))
        if(s<0&&t>=13&&t<19){
          const u=(t-13)/2,index=Math.floor(u),phase=u-index
          if(phase<.24||phase>.8)continue
          target.copy(fish[index].position)
          target.x+=.065*T.MathUtils.smoothstep(phase,.24,.8)
          target.y+=.026
        }
        worst=Math.max(worst,target.distanceTo(grip))
      }
    }
  }
  assert.ok(worst<.015,'hand error '+worst)
  assert.deepEqual(landingCycle(0),landingCycle(32))
  assert.deepEqual(landingCycle(2,true),landingCycle(22,true))
})

test('Fishing boats and bollards still cast shadows when switching detail levels',()=>{
  const group=new T.Group()
  fishingBerths(group,lip,swell)
  for(const name of ['Oneglia fishing boat','Quay bollards']){
    const objects=group.children.filter(b=>b.name===name)
    assert.equal(objects.length,10)
    for(const obj of objects){
      assert.ok(obj instanceof T.LOD)
      assert.equal(obj.levels.length,2)
      assert.ok(obj.levels.every(level=>level.object.castShadow))
    }
  }
})

test('The quay waterline follows the district edge and the berths leave room for the rebound',async()=>{
  const {quayEdge,berthX,stations}=await import('../src/berths')
  const {gunzipSync}=await import('node:zlib')
  const boundary:number[]=JSON.parse(gunzipSync(readFileSync('public/imperia.bin')).toString()).boundary
  const {x,z,u,v}=quayEdge
  assert.ok(boundary.some((a,i)=>i%2===0&&a===x&&boundary[i+1]===z&&boundary[i+2]===u&&boundary[i+3]===v))
  const radius=Math.max(...stations.map(([a])=>Math.abs(a)))
  for(const [i,centre] of berthX.entries()){
    if(i>0)assert.ok(centre-berthX[i-1]>2*(radius+2))
    const wall=z+(centre-x)*(v-z)/(u-x)
    assert.ok(lip(centre)+3.6-wall>3.5)
  }
})
