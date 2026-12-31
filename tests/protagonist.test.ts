import {lampoDriver,lampoWheel} from '../src/lampo'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3,SkinnedMesh} from 'three'
import {person} from '../src/models'
import {courierMotion} from '../src/courier'

const rig=new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('public/models/courier.glb')).buffer,'')
test('Courier changes leave the shared rig, other outfits and blink intact',async()=>{
  const gltf=await rig,wardrobe=new Map()
  const original=(gltf.scene.getObjectByName('Jacket') as SkinnedMesh).geometry
  const rest=original.attributes.position.array.slice()
  const player=person(gltf,wardrobe),other=person(gltf,wardrobe,'olive')
  const jacket=player.root.getObjectByName('Jacket') as SkinnedMesh
  assert.notDeepEqual(jacket.geometry.attributes.position.array,rest)
  assert.deepEqual(original.attributes.position.array,rest)
  assert.ok(jacket.morphTargetDictionary?.Blink!==undefined)
  const colors=jacket.geometry.attributes.color.array.slice()
  player.jacket('#225d7b')
  assert.notDeepEqual(jacket.geometry.attributes.color.array,colors)
  player.jacket('')
  assert.deepEqual(jacket.geometry.attributes.color.array,colors)
  courierMotion(player.root)
  assert.equal(other.root.getObjectByName('Dispatch bag'),undefined)
})

test('Both planted soles follow uphill and downhill grades',async()=>{
  const actor=person(await rig,new Map())
  for(const grade of [-.14,.14]){
    const ground=(_:number,z:number)=>grade*z
    for(let i=0;i<180;i++){
      actor.update(1/60,2.7,'idle',0,ground)
      for(const [side,k] of [['R',0],['L',.5]] as const){
        if((actor.phase()+k)%1>.43)continue
        const boot=actor.root.getObjectByName('Boot'+side)!
        for(const z of [-.202,.081]){
          const p=boot.localToWorld(new Vector3(0,-.097,z))
          assert.ok(Math.abs(p.y-ground(p.x,p.z))<.012,side+' at '+i+' '+(p.y-ground(p.x,p.z)))
        }
      }
    }
  }
})

test('Landing bends the legs, preserves ankle contact and recovers without accumulating pose offsets',async()=>{
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const hips=actor.root.getObjectByName('Hips')!,foot=actor.root.getObjectByName('BootL')!
  const bag=actor.root.getObjectByName('Dispatch bag')!
  const sample=(jump:number,dt=1/60,swim=false)=>{
    motion.reset()
    actor.update(dt,0)
    motion.update(3,dt,0,0,.4,0,jump,swim,false,false,false)
  }
  sample(0)
  const rest=hips.position.y,ankle=foot.getWorldPosition(new Vector3())
  sample(.6)
  const thigh=actor.root.getObjectByName('ThighL')!,pose=thigh.quaternion.clone()
  for(let i=0;i<12;i++)sample(.6,0)
  assert.ok(thigh.quaternion.angleTo(pose)<.00001)
  for(let i=0;i<27;i++){
    sample(0)
    if(i===5)assert.ok(hips.position.y<rest-.05)
    assert.ok(ankle.distanceTo(foot.getWorldPosition(new Vector3()))<.001)
  }
  assert.equal(hips.position.y,rest)
  sample(0,1/60,true)
  assert.equal(bag.visible,false)
  sample(0)
  assert.equal(bag.visible,true)
})

test('Free fingers relax at rest, tense on a sprint and release the overlay for a handoff',async()=>{
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const indices=mesh.morphTargetDictionary!,values=mesh.morphTargetInfluences!
  const open=indices['Relax fingers'],close=indices['Close grip']
  const delta=mesh.geometry.morphAttributes.position![open]
  const fingers=[0,0,0,0]
  for(let i=0;i<delta.count;i++){
    if(!delta.getY(i))continue
    const {position,skinIndex}=mesh.geometry.attributes
    assert.equal(mesh.skeleton.bones[skinIndex.getX(i)].name,'HandR')
    fingers[Math.round((position.getZ(i)+.033)/.02)] += 7
    // Sections rotate as the digit flexes. Their centres stay on the
    // same finger even when the outside edge moves farther than the pad.
    for(let k=1;k<7;k++)assert.ok(Math.abs(delta.getY(i+k)-delta.getY(i))<.021)
    i+=6
  }
  assert.deepEqual(fingers,[42,42,42,42])
  motion.update(0,1/60,0,0,0,0,0,false,false,false,false)
  assert.ok(values[open]>.8&&values[close]<.2)
  motion.reset()
  motion.update(1,1/60,6,0,0,.2,0,false,false,false,false)
  assert.ok(values[open]<.5&&values[close]>.5)
  motion.reset()
  actor.update(1/60,0,'handoff',.5)
  assert.equal(values[open]+values[close],0)
})

test('Sprint effort recovers gradually, holds on pause and respects reduced motion',async()=>{
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  let t=0
  function frame(speed:number,dt=1/60,reduced=false){
    motion.reset()
    actor.update(dt,speed)
    motion.update(t+=dt,dt,speed,0,0,actor.phase(),0,false,false,reduced,false)
    return mesh.morphTargetInfluences![mesh.morphTargetDictionary!.Exertion]
  }
  assert.equal(frame(0),0)
  for(let i=0;i<90;i++)frame(6)
  const peak=frame(6)
  assert.ok(peak>.65)
  assert.equal(frame(6,0),peak)
  const recovery=frame(0)
  assert.ok(recovery>.6)
  for(let i=0;i<300;i++)frame(0)
  assert.ok(frame(0)<.05)
  assert.equal(frame(6,1/60,true),0)
})

test('Acceleration and braking shift weight without disturbing the planted shoes',async()=>{
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const joint=(name:string)=>actor.root.getObjectByName(name)!
  const boots=[joint('BootL'),joint('BootR')]
  const ground=(x:number,z:number)=>.045*x-.075*z
  let time=0
  function frame(speed:number,dt=1/60,reduced=false,cut=false){
    motion.reset()
    motion.face(dt,.8,cut||reduced)
    actor.update(dt,speed,'idle',0,ground)
    const rest=joint('Hips').position.y,pitch=joint('Spine').rotation.x
    const ankles=boots.map(b=>b.getWorldPosition(new Vector3()))
    const soles=boots.map(b=>b.localToWorld(new Vector3(0,-.097,-.202)))
    motion.update(time+=dt,dt,speed,.8,.8,actor.phase(),0,false,false,reduced,cut)
    boots.forEach((b,i)=>{
      assert.ok(ankles[i].distanceTo(b.getWorldPosition(new Vector3()))<.001)
      assert.ok(soles[i].distanceTo(b.localToWorld(new Vector3(0,-.097,-.202)))<.001)
    })
    return {drop:rest-joint('Hips').position.y,pitch:joint('Spine').rotation.x-pitch,
      bag:joint('Dispatch bag').rotation.x}
  }
  frame(0,1/60,false,true)
  for(let i=1;i<=16;i++)frame(.36*i)
  const start=frame(6)
  assert.ok(start.drop>.01&&start.pitch<-.08)
  for(let i=0;i<60;i++)frame(6)
  for(let i=1;i<=16;i++)frame(6-.36*i)
  const stop=frame(0)
  assert.ok(stop.pitch>.05&&stop.drop>.025&&stop.bag>start.bag)
  assert.equal(frame(0,0).drop,stop.drop)
  for(let i=0;i<60;i++)frame(0)
  assert.ok(frame(0).drop<.0001)
  assert.equal(frame(6,1/60,true).drop,0)
  assert.equal(frame(0,1/60,false,true).drop,0)
})

test('Visual heading crosses the angle seam smoothly and freezes on pause',async()=>{
  for(const fps of [30,60,120]){
    const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
    const yaw=Math.PI-.13,goal=-Math.PI+.17
    motion.face(0,yaw,true)
    for(let i=0;i<fps/10;i++)motion.face(1/fps,goal,false)
    const facing=actor.root.rotation.y
    assert.ok(Math.abs(facing+goal-.3*Math.exp(-1.6))<1e-6)
    motion.face(0,goal,false)
    assert.equal(actor.root.rotation.y,facing)
    motion.face(0,1,true)
    assert.equal(actor.root.rotation.y,-1)
  }
})

test('Courier garment panels survive dye changes and stay off skin and accessories with reserved UVs',async()=>{
  const gltf=await rig,wardrobe=new Map()
  const actor=person(gltf,wardrobe)
  const jacket=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const {garment,uv,position}=jacket.geometry.attributes
  assert.equal(garment.count,position.count)
  const panels=garment.array.slice()
  assert.ok(panels.includes(1)&&panels.includes(2))
  for(let i=0;i<position.count;i++){
    if(uv.getY(i)<0)assert.equal(garment.getX(i),0)
  }
  actor.jacket('#225d7b')
  assert.deepEqual(jacket.geometry.attributes.garment.array,panels)
  const passerby=person(gltf,wardrobe,'olive').root.getObjectByName('Jacket') as SkinnedMesh
  assert.equal(passerby.geometry.attributes.garment,undefined)
})

test('Each boot has two crossed lace pairs and keeps the original outsole and skin weights',async()=>{
  const gltf=await rig,actor=person(gltf,new Map())
  const original=(gltf.scene.getObjectByName('Jacket') as SkinnedMesh).geometry
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const {position,uv,skinIndex,skinWeight}=mesh.geometry.attributes
  assert.deepEqual(skinWeight.array,original.attributes.skinWeight.array)
  assert.deepEqual(skinIndex.array,original.attributes.skinIndex.array)
  const laces={BootL:[] as number[],BootR:[] as number[]}
  for(let i=0;i<position.count;i++){
    if(uv.getY(i)!==-2)continue
    const rest=original.attributes.position
    if(position.getY(i)===rest.getY(i)&&position.getZ(i)===rest.getZ(i))continue
    assert.ok(position.getY(i)>.09&&position.getY(i)<.15)
    const bone=mesh.skeleton.bones[skinIndex.getX(i)].name
    assert.ok(bone==='BootL'||bone==='BootR')
    laces[bone].push(i)
  }
  for(const ids of Object.values(laces)){
    assert.equal(ids.length,168)
    for(const start of [0,84]){
      const height=(offset:number)=>position.getY(ids[start+offset])
      assert.ok(height(0)<height(42)&&height(36)>height(78))
    }
  }
})

test('A greeting moves pupils before the head, keeps the whites still and releases after two seconds',async()=>{
  const {CourierFocus}=await import('../src/courierFocus')
  const focus=new CourierFocus()
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const indices=mesh.morphTargetDictionary!,values=mesh.morphTargetInfluences!
  const delta=mesh.geometry.morphAttributes.position![indices.Glance]
  let moved=0,whites=0
  for(let i=0;i<delta.count;i++){
    if(mesh.geometry.attributes.uv.getY(i)===-4&&!delta.getX(i))whites++
    if(!delta.getX(i))continue
    assert.equal(mesh.geometry.attributes.uv.getY(i),-4)
    moved++
  }
  assert.equal(whites,20)
  assert.equal(moved,282)
  let t=0
  function frame(dt=1/60,reduced=false,closed=false){
    focus.begin({x:0,z:0,heading:0},.8)
    focus.notice(4,{x:1.6,z:-2},'greeting')
    motion.reset()
    motion.face(dt,0,false)
    actor.update(dt,0)
    if(closed)values[indices.Blink]=1
    motion.update(t+=dt,dt,0,0,0,0,0,false,false,reduced,false,focus)
    return {eyes:values[indices.Glance],smile:values[indices.Smile],squint:values[indices.Squint]}
  }
  const first=frame()
  assert.ok(first.eyes>.2&&first.smile===0)
  for(let i=0;i<45;i++)frame()
  const happy=frame()
  assert.ok(happy.smile>.8&&happy.squint>.7)
  assert.deepEqual(frame(0),happy)
  const blink=frame(1/60,false,true)
  assert.equal(blink.eyes,0)
  assert.equal(blink.squint,0)
  for(let i=0;i<160;i++)frame()
  assert.ok(frame().smile<.01)
  assert.deepEqual(frame(1/60,true),{eyes:0,smile:0,squint:0})
})

test('Courier locks follow the scalp and both eyes close on the lid line',async()=>{
  const actor=person(await rig,new Map())
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const {position,normal,uv}=mesh.geometry.attributes
  const blink=mesh.geometry.morphAttributes.position![mesh.morphTargetDictionary!.Blink]
  const eyes=new Set<number>()
  let locks=0
  for(let i=0;i<position.count;i++){
    if(uv.getY(i)===-3&&uv.getX(i)!==0){
      assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5)
      locks++
    }
    if(uv.getY(i)!==-4)continue
    const x=position.getX(i)
    eyes.add(Math.sign(x))
    const closed=1.649+(Math.abs(x)-.032)*.0785
    assert.ok(Math.abs(position.getY(i)+blink.getY(i)-closed)<1e-6)
  }
  assert.equal(eyes.size,2)
  assert.ok(locks>2000)
})

test('Both hands have rounded tips and release the driving pose before handoff',async()=>{
  const actor=person(await rig,new Map())
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const {position,uv,skinIndex}=mesh.geometry.attributes
  const ids=mesh.morphTargetDictionary!,values=mesh.morphTargetInfluences!
  for(const side of ['L','R']){
    const hand=mesh.skeleton.bones.findIndex(b=>b.name==='Hand'+side)
    const delta=mesh.geometry.morphAttributes.position![ids[side==='R'?'Relax fingers':'Close grip']]
    let count=0
    for(let i=0;i<position.count;i++){
      if(!delta.getY(i))continue
      assert.equal(skinIndex.getX(i),hand)
      const height=(k:number)=>position.getY(k)+(side==='R'?delta.getY(k):0)
      if(count%6===0){
        const tip=Array.from({length:7},(_,k)=>height(i+k))
        assert.ok(Math.max(...tip)-Math.min(...tip)>.002)
        assert.ok(uv.getX(i+(side==='R'?7:10))>.8)
      }
      count++
      i+=6
    }
    assert.equal(count,24)
  }
  actor.update(.016,0,'seated')
  assert.ok(values[ids['Close grip']]>.8)
  actor.update(.016,0,'handoff',.5)
  assert.equal(values[ids['Close grip']],0)
})

test('Lampo driver reaches the rim with both hands and releases the pose in other vehicles',async()=>{
  const actor=person(await rig,new Map()),root=actor.root
  root.position.set(-.37,.13,0)
  root.scale.setScalar(.85)
  const pose=lampoDriver(root)
  actor.update(0,0,'seated')
  const rest=root.getObjectByName('ArmL')!.quaternion.clone()
  for(let i=0;i<5;i++){
    actor.update(.016,0,'seated')
    pose(true)
    for(const side of [-1,1]){
      const wrist=root.getObjectByName(side===1?'HandR':'HandL')!
      const grip=wrist.localToWorld(new Vector3(side*.012,-.066,-.012))
      const {x,y,z,radius}=lampoWheel
      assert.ok(grip.distanceTo(new Vector3(x+side*radius,y,z))<.003)
    }
  }
  pose(false)
  assert.ok(root.getObjectByName('ArmL')!.quaternion.equals(rest))
})

test('Idle fixations hold on pause and respect blinking and reduced motion',async()=>{
  const actor=person(await rig,new Map()),motion=courierMotion(actor.root)
  const mesh=actor.root.getObjectByName('Jacket') as SkinnedMesh
  const indices=mesh.morphTargetDictionary!,values=mesh.morphTargetInfluences!
  function idle(time:number,dt=1/60,reduced=false,blink=0){
    motion.reset()
    motion.face(dt,0,false)
    actor.update(dt,0)
    values[indices.Blink]=blink
    motion.update(time,dt,0,0,0,0,0,false,false,reduced,false)
    return values[indices.Glance]
  }
  const first=idle(.8)
  assert.ok(first>.24)
  assert.equal(idle(.8,0),first)
  assert.ok(idle(4.55)<-.38)
  assert.equal(Math.abs(idle(4.55,1/60,false,1)),0)
  assert.equal(Math.abs(idle(4.55,1/60,true)),0)
})
