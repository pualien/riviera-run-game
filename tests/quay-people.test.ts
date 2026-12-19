import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3} from 'three'
import {person} from '../src/models'
import {locals} from '../src/residents'
import {fixtures,promenade} from '../src/calata'
import {chatPose,meetings,quayLine,rainGear,shopVisit} from '../src/quayLife'

test('A complete shopping trip crosses both thresholds twice with the doors fully open',()=>{
  let prev=shopVisit(0)
  const crossings=[0,0]
  for(let n=1;n<=56*60;n++){
    const q=shopVisit(n/60)
    if((prev.depth-.2)*(q.depth-.2)<=0)crossings[q.door]++
    if(Math.abs(q.depth-.2)<.49)assert.equal(q.open,1)
    if(q.depth>=1.4)assert.ok(!fixtures(q.x,q.z))
    assert.ok(Math.hypot(q.x-prev.x,q.z-prev.z)<.022)
    assert.ok(Math.abs(q.heading-prev.heading)<.05)
    assert.ok(Math.abs(q.open-prev.open)<.04)
    prev=q
  }
  assert.deepEqual(crossings,[2,2])
  assert.deepEqual(prev,shopVisit(0))
})

test('Promenade walkers turn without snapping or sliding at either end',()=>{
  let prev=promenade(0,0)
  for(let i=1;i<=36000;i++){
    const q=promenade(0,i/60)
    assert.ok(Math.abs(q.heading-prev.heading)<.03)
    assert.ok(Math.abs(Math.abs(q.x-prev.x)*60-(q.speed+prev.speed)/2)<.01)
    prev=q
  }
})

test('The three speakers take turns, with one caption per line and no stale lines on seek',()=>{
  for(const [group,points] of meetings.entries()){
    const speakers=new Set()
    for(const p of points)assert.ok(!fixtures(p.x,p.z))
    for(let n=1;n<=3240;n++){
      const line=quayLine(group,n,n-1)
      if(!line)continue
      assert.ok(!speakers.has(line.speaker))
      speakers.add(line.speaker)
      assert.ok(chatPose(group,line.speaker,n/60,false).lift>.1)
      assert.equal(quayLine(group,n,n),undefined)
      assert.equal(quayLine(group,n,n-100),undefined)
      assert.deepEqual(chatPose(group,line.speaker,n/60,true),chatPose(group,line.speaker,0,true))
    }
    assert.equal(speakers.size,3)
  }
})

test('Umbrella handles stay in the palm through a walk and disappear after rain',async()=>{
  const rig=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('public/models/courier.glb')).buffer,'')
  const cover=rainGear(),wardrobe=new Map()
  for(const [id,style] of locals.entries()){
    const actor=person(rig,wardrobe,style),root=actor.root
    root.position.set(2637,1.235,1388)
    root.rotation.y=.85
    for(let n=0;n<45;n++){
      actor.update(1/30,1.3)
      cover(root,id,n/30,.8,false)
      const handle=root.children.at(-1)!
      const hand=root.getObjectByName('HandR')!.localToWorld(new Vector3(.012,-.066,-.012))
      assert.ok(handle.getWorldPosition(new Vector3()).distanceTo(hand)<.015)
    }
    cover(root,id,2,0,false)
    assert.equal(root.children.at(-1)!.visible,false)
  }
})
