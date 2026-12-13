import assert from 'node:assert/strict'
import test from 'node:test'
import {chassisSpec,intersects} from '../src/incidents'
import {localOffer,marketOpen,places} from '../src/life'
import {cartCenter,distance,pose} from '../src/motion'
import {underCover} from '../src/shelters'
import {createSim,freshState,idleInput} from '../src/sim'

test('Unattended van on either approach leaves a continuous route for all six vehicles',async t=>{
  for(const x of [2.6,-2.6]){
    const s=freshState(),sim=await createSim(s)
    t.after(()=>sim.dispose())
    Object.assign(s.van,pose(x,139))
    const cars=s.actors.filter(a=>a.kind==='car'),passed=new Set<string>()
    const {width,length}=chassisSpec(s)
    for(let i=1;i<=18000;i++){
      const last=cars.map(a=>({x:a.x,z:a.z}))
      sim.step(idleInput)
      for(const [j,a] of cars.entries()){
        if(a.bypass)passed.add(a.id)
        assert.ok(distance(last[j],a)<.16)
        assert.ok(!intersects(s.van,width,length,a))
      }
      if(i>=7200&&i%3600===0)assert.equal(cars.filter(a=>a.speed<.01).length,0)
    }
    assert.equal(passed.size,6)
  }
})

test('A pedestrian blocks each passing line. Removing the obstruction drains the queue',async t=>{
  const s=freshState(),sim=await createSim(s)
  t.after(()=>sim.dispose())
  const [lead,,walker]=s.actors
  Object.assign(s.van,pose(2.6,139))
  s.foot=pose(.3,139)
  Object.assign(walker,pose(4.49,139),{dwell:4000})
  for(let i=0;i<3600;i++){
    sim.step(idleInput)
    assert.ok(!lead.bypass&&lead.z>145)
  }
  assert.ok(lead.speed<.01)
  Object.assign(s.van,pose(1.45,203))
  s.foot=pose(0,211)
  Object.assign(walker,freshState().actors[2])
  const queued=s.actors.filter(a=>a.kind==='car'&&a.z>139)
  assert.ok(queued.length>=4)
  for(let i=0;i<2400;i++)sim.step(idleInput)
  assert.ok(queued.every(a=>a.z<118))
})

test('Traffic takes the clear side of a pedestrian and keeps its arc over a reload',async t=>{
  const s=freshState(),sim=await createSim(s)
  t.after(()=>sim.dispose())
  Object.assign(s.van,pose(2.6,139))
  s.foot=pose(.3,139)
  for(let i=0;i<420;i++)sim.step(idleInput)
  assert.ok(s.actors[0].bypass!.offset>0)
  const resumed=await createSim(structuredClone(s))
  t.after(()=>resumed.dispose())
  for(let i=0;i<600;i++){
    sim.step(idleInput)
    resumed.step(idleInput)
    assert.deepEqual(resumed.state.actors[0],s.actors[0])
  }
  assert.ok(s.actors[0].z<139&&!s.actors[0].bypass)
})

test('Two showers pause both walkers under cover, allow crossing and leave returns open at closing',async t=>{
  const start=freshState()
  let sim=await createSim(start)
  t.after(()=>sim.dispose())
  for(let cycle=0;cycle<2;cycle++){
    const sheltered=new Set<string>(),resumed=new Set<string>()
    for(let i=0;i<18000;i++){
      sim.step(idleInput)
      const s=sim.state
      for(const a of s.actors.filter(a=>a.kind==='walker')){
        if(a.task==='shelter'){
          assert.ok(!sim.traffic.paths.edges.get(a.edge)?.conflict)
          assert.ok(underCover(a.x,a.z)&&!a.speed&&!a.request)
          sheltered.add(a.id)
        }else if(sheltered.has(a.id)&&a.speed>0)resumed.add(a.id)
      }
      if(!cycle&&sheltered.size===2&&sim.state===start){
        sim.dispose()
        sim=await createSim(structuredClone(s))
      }
      if(i===14780){
        assert.equal(marketOpen(s),false)
        const closed=structuredClone(s)
        closed.phase='explore';closed.cargo='delivered'
        closed.life.job={id:'return',kind:'return',step:1,pay:80}
        closed.foot=pose(places.box.x,places.box.z)
        assert.equal(localOffer(closed),'Deliver crate')
      }
    }
    assert.deepEqual([...resumed].sort(),['03','04'])
    assert.equal(marketOpen(sim.state),true)
  }
})

test('A departing cart yields at the zebra crossing and to both directions of board traffic',async t=>{
  const idle=await createSim()
  t.after(()=>idle.dispose())
  // Start Explore at three different points along the walkers' round trip.
  for(const second of [137,192,203]){
    while(idle.state.worldTick<=second*60)idle.step(idleInput)
    const s=structuredClone(idle.state)
    s.phase='explore';s.cargo='delivered'
    const sim=await createSim(s)
    t.after(()=>sim.dispose())
    for(let i=0;i<6200;i++){
      sim.step(idleInput)
      const p=s.programs!
      for(const a of s.actors)if(a.kind==='walker'){
        assert.ok(distance(a,p)>.61&&distance(a,cartCenter(p))>.63)
      }
    }
    assert.ok(s.programs!.z> -140)
  }
})

for(const mode of ['watch','follow','help']){
  test('Ferry programs · '+mode+' gives one persistent delivery without a charge',async t=>{
    const s=freshState()
    s.phase='explore';s.cargo='delivered'
    if(mode!=='watch')s.foot=pose(7.4,-199.7,Math.PI)
    const sim=await createSim(s)
    t.after(()=>sim.dispose())
    sim.step(idleInput)
    const p=s.programs!
    if(mode!=='watch')assert.equal(sim.action(),'Help load programs')
    if(mode==='help'){
      assert.ok(sim.step({...idleInput,interact:true}).includes('save'))
      assert.ok(p.loading<=90&&!sim.action())
    }
    for(let i=0;i<27000&&!p.delivered;i++){
      const d=distance(s.foot,p)
      if(mode==='follow')assert.ok(d<2.1)
      const events=sim.step(mode==='follow'&&d>1.82?
        {...idleInput,forward:1,yaw:Math.atan2(p.x-s.foot.x,s.foot.z-p.z)}:idleInput)
      if(p.delivered)assert.ok(events.includes('save'))
    }
    assert.ok(p.delivered&&distance(p,places.cafe)<1)
    assert.equal(p.helped,mode==='help')
    assert.deepEqual(s.life.entries,[])
    const result=structuredClone(p)
    for(let i=0;i<120;i++)sim.step(idleInput)
    assert.deepEqual(s.programs,result)
    assert.deepEqual(freshState(s).programs,result)
  })
}
