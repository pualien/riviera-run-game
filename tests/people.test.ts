import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Mesh,Scene,SkinnedMesh,Vector3} from 'three'
import {handoff} from '../src/handoff'
import {person} from '../src/models'
import {screening} from '../src/cast'
import {createSim,freshState,idleInput} from '../src/sim'
import {door,pose} from '../src/motion'
import {stopPosition,stops} from '../src/rides'

const press={...idleInput,interact:true}
const actorFile=readFileSync('public/models/courier.glb')
const rig=new GLTFLoader().parseAsync(Uint8Array.from(actorFile).buffer,'')

test('M9 · Teo curls four fingers only during the catch and resets on the next idle frame',async()=>{
  const gltf=await rig,wardrobe=new Map()
  const courier=person(gltf,wardrobe),teo=person(gltf,wardrobe,'Teo'),guest=person(gltf,wardrobe,'Teo')
  const mesh=teo.root.getObjectByName('Jacket') as SkinnedMesh
  const other=guest.root.getObjectByName('Jacket') as SkinnedMesh
  const {geometry}=mesh,delta=geometry.morphAttributes.position![0]
  const fingers=new Set<number>()
  for(let i=0;i<delta.count;i++){
    if(delta.getY(i)<.03)continue
    assert.equal(mesh.skeleton.bones[geometry.attributes.skinIndex.getX(i)].name,'HandL')
    fingers.add(Math.round((geometry.attributes.position.getZ(i)+.033)/.02))
  }
  assert.deepEqual([...fingers].sort(),[0,1,2,3])
  const transfer=handoff(courier.root,teo.root)
  for(const [t,expected] of [[.28,0],[.4125,.5],[.5,1],[.85,1]]){
    courier.root.position.set(0,0,1)
    courier.update(1/60,0,'handoff',t)
    teo.update(1/60,0)
    transfer.pose(t)
    assert.ok(Math.abs(mesh.morphTargetInfluences![0]-expected)<1e-6)
    assert.equal(other.morphTargetInfluences![0],0)
  }
  teo.update(1/60,0)
  assert.equal(mesh.morphTargetInfluences![0],0)
})

test('01 · both palms stay on the handle through the transfer at 30 and 60 fps',async()=>{
  const gltf=await rig
  for(const fps of [30,60]){
    let fastest=0,error=0
    for(const distance of [.6,.8,1.08,1.5])for(const heading of [0,Math.PI/2,Math.PI]){
      const actor=person(gltf,new Map()),teo=person(gltf,new Map(),'Teo')
      actor.root.position.set(1,0,-203+distance)
      actor.root.rotation.y=-heading
      teo.root.position.set(1,0,-203);teo.root.rotation.y=Math.PI
      const transfer=handoff(actor.root,teo.root)
      const palm=teo.root.getObjectByName('ReceivingGrip')!
      for(let i=0;i<fps;i++){
        actor.update(1/fps,0,'carry')
        teo.update(1/fps,0)
      }
      const last=actor.hand.getWorldPosition(new Vector3())
      for(let tick=0;tick<72;tick+=60/fps){
        const progress=tick/72
        actor.root.position.set(1,0,-203+distance)
        actor.root.rotation.y=-heading
        teo.root.position.set(1,0,-203);teo.root.rotation.y=Math.PI
        actor.update(1/fps,0,'handoff',progress)
        teo.update(1/fps,0)
        const reel=transfer.pose(progress)
        fastest=Math.max(fastest,last.distanceTo(reel.position))
        if(tick>=34&&tick<=39){
          for(const [grip,z] of [[actor.hand,.034],[palm,-.034]] as const){
            const contact=reel.localToWorld(new Vector3(0,0,z))
            error=Math.max(error,grip.getWorldPosition(new Vector3()).distanceTo(contact))
          }
        }
        last.copy(reel.position)
      }
    }
    console.log({fps,maxStepMetres:fastest,maxContactErrorMetres:error})
    assert.ok(error<.002,'palms must share the reel handle')
    assert.ok(fastest<6/fps,'reel jumped between frames')
  }
})

test('08 · the public film, reserved seats and print retain separate conditions on reload',async()=>{
  const gltf=await rig,wardrobe=new Map(),scene=new Scene()
  // The scene uses canvas only for the printed cards. Exercise actual rig
  // placement and visibility in Node without needing a graphics context.
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document')
  const getContext=()=>({fillRect(){},strokeRect(){},fillText(){},arc(){},beginPath(){},fill(){}})
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext})}})
  let update:ReturnType<typeof screening>
  try{
    update=screening(scene,{person:style=>person(gltf,wardrobe,style)})
  }finally{
    if(prior)Object.defineProperty(globalThis,'document',prior)
    else Reflect.deleteProperty(globalThis,'document')
  }
  const s=freshState()
  s.foot.x=-103;s.dusk=true
  const row=scene.getObjectByName('Cinema guests')!
  const crowd=()=>row.children.filter(o=>o.type==='Group'&&o.visible).length
  const visible=(id:string)=>row.getObjectByName(id)!.visible
  for(const invited of [false,true])for(const printed of [false,true]){
    s.life.invited=invited
    s.life.entries=[{id:'reel-a',kind:'reel',amount:0,program:printed}]
    update(structuredClone(s),true,1/60)
    assert.equal(crowd(),invited?4:2)
    for(const name of ['Lina','Teo']){
      assert.equal(visible(name),invited)
      assert.equal(visible(name+' · reserved'),invited)
    }
    assert.equal(visible('Programs by Lina'),printed)
  }
  s.dusk=false
  update(s,true,1/60)
  assert.equal(crowd(),0)
  assert.ok(visible('Lina · reserved'))
  update(s,false,1/60)
  assert.equal(row.visible,false)
})

test('11 · named characters keep distinct profiles attached to the animated head',async()=>{
  const gltf=await rig,wardrobe=new Map(),profiles=new Set()
  for(const name of ['Lina','Teo','Emi','Nico'] as const){
    const actor=person(gltf,wardrobe,name)
    const profile=actor.root.getObjectByName(name+' · profile') as Mesh
    assert.equal(profile.parent?.name,'Head')
    profile.geometry.computeBoundingBox()
    const size=profile.geometry.boundingBox!.getSize(new Vector3())
    profiles.add(size.toArray().map(n=>n.toFixed(2)).join(','))
    actor.update(1/60,0,'seated')
    assert.ok(profile.getWorldPosition(new Vector3()).toArray().every(Number.isFinite))
    const duplicate=person(gltf,wardrobe,name)
    assert.equal((actor.root.getObjectByName('Jacket') as Mesh).geometry,(duplicate.root.getObjectByName('Jacket') as Mesh).geometry)
  }
  assert.equal(profiles.size,4)
})

for(const from of [0,1])test('02 · '+stops[from].rider+' checks the curb and walkway on pickup, dropoff and restore',async()=>{
  const s=freshState()
  s.seated=true;s.cargo='van'
  for(const leaving of [false,true]){
    const n=leaving?1-from:from
    const curb=stopPosition(n,leaving)
    const start=pose(2,stops[n].z)
    Object.assign(s.van,start)
    const step=door(s.van,1,1.48)
    const midway={x:(step.x+curb.x)/2,z:(step.z+curb.z)/2}
    for(const obstruction of [step,midway]){
      const obstacle={...obstruction,w:.45,h:1.72,d:.45,y:.9}
      const blocked=await createSim(s,[obstacle])
      assert.equal(blocked.action(),'')
      assert.match(blocked.hint(),/Passenger path blocked/)
      blocked.step(press)
      assert.equal(blocked.transition,null)
      assert.equal(s.ride?.stage,leaving?'aboard':undefined)
      assert.equal(s.cargo,'van')
      blocked.dispose()
    }
    const clear=await createSim(s)
    s.van.heading=Math.PI
    assert.match(clear.hint(),/door to curb/)
    assert.equal(clear.action(),'')
    s.van.heading=0
    assert.equal(clear.action(),(leaving?'Drop off ':'Pick up ')+stops[from].rider)
    clear.step(press)
    for(let i=0;i<20;i++)clear.step(idleInput)
    assert.equal(s.ride?.stage,leaving?'leaving':'boarding')
    const changed=await createSim(structuredClone(s),[{...midway,w:.45,h:1.72,d:.45,y:.9}])
    assert.ok(changed.step(idleInput).includes('blocked'))
    assert.equal(changed.state.ride?.stage,leaving?'aboard':undefined)
    assert.equal(changed.state.cargo,'van')
    changed.dispose()
    for(let i=0;i<230;i++)clear.step(idleInput)
    assert.equal(s.ride?.stage,leaving?'done':'aboard')
    assert.equal(s.cargo,'van')
    clear.dispose()
  }
})

test('02 · a pedestrian passing behind the ferry dropoff leaves enough room to alight',async()=>{
  const s=freshState()
  s.seated=true;s.cargo='van'
  const posts=stops.map(stop=>({x:stop.x+.45,y:1.41,z:stop.z-1,w:.13,d:.13,h:2.82}))
  const sim=await createSim(s,posts)
  for(const [i,stop] of stops.entries()){
    Object.assign(s.van,pose(4.2,stop.z))
    sim.step(idleInput)
    sim.step(press)
    const ticks=s.ride!.duration
    for(let n=0;n<=ticks;n++)assert.ok(!sim.step(idleInput).includes('blocked'))
    assert.equal(s.ride?.stage,i?'done':'aboard')
  }
  sim.dispose()
})
