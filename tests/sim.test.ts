import test from 'node:test'
import assert from 'node:assert/strict'
import { attendant, createSim, freshState, idleInput, poster } from '../src/sim'
import type { Simulation, Input, State, Route, Actor } from '../src/sim'
import { pose, distance } from '../src/motion'
import { roads, side } from '../src/roads'

const press = {...idleInput, interact:true}
const walk = {...idleInput,forward:1}
function advance(sim:Simulation,n:number,control:Input=idleInput) {
  while (n-- > 0) sim.step(control)
}
function seated():State {
  const s = freshState()
  s.seated = true
  s.cargo = 'van'
  return s
}

test('A1 · intentional movement starts the 60 Hz clock, interruption and restore keep it', async t=>{
  const sim = await createSim()
  t.after(()=>sim.dispose())
  sim.step({...idleInput,skip:true})
  advance(sim,1800,{...idleInput,yaw:1.75})
  sim.step(press) // No valid target in the doorway
  assert.equal(sim.state.started,false)
  assert.equal(sim.state.tick,0)
  advance(sim,61,walk)
  assert.equal(sim.state.tick,60)
  sim.interrupt()
  const frozen = JSON.stringify(sim.state)
  const restored = await createSim(JSON.parse(frozen))
  t.after(()=>restored.dispose())
  assert.equal(restored.state.worldTick,sim.state.worldTick)
  assert.equal(restored.state.deadline,sim.state.deadline)
  assert.equal(restored.state.tick,60)
  restored.step(idleInput)
  assert.equal(restored.state.tick,61)
})

test('A2 · interrupted seat contact, blocked exits, alternate side, no repeated action', async t=>{
  const sim = await createSim()
  t.after(()=>sim.dispose())
  advance(sim,320,walk)
  assert.equal(sim.action(),'Enter van')
  advance(sim,24,press)
  assert.equal(sim.state.cargo,'hand')
  assert.equal(sim.action(),'')
  sim.interrupt()
  assert.equal(sim.state.seated,false)
  const previous = await createSim(structuredClone(sim.state))
  t.after(()=>previous.dispose())
  assert.equal(previous.state.seated,false)
  advance(previous,50,press)
  previous.interrupt()
  assert.equal(previous.state.seated,true)
  assert.equal(previous.state.cargo,'van')
  const walls = [-1,1].map(side=>({x:1.45+1.53*side,y:1,z:202.2,w:.35,h:2,d:4.5}))
  const blocked = await createSim(structuredClone(previous.state),walls)
  t.after(()=>blocked.dispose())
  assert.equal(blocked.action(),'')
  assert.match(blocked.hint(),/blocked/)
  assert.ok(blocked.step(press).includes('blocked'))
  assert.equal(blocked.state.cargo,'van')
  assert.equal(blocked.state.seated,true)
  const free = await createSim(structuredClone(blocked.state),walls.slice(0,1))
  t.after(()=>free.dispose())
  assert.equal(free.action(),'Exit van')
  advance(free,50,press)
  assert.equal(free.state.seated,false)
  assert.equal(free.state.cargo,'hand')
  assert.ok(free.state.foot.x>2.8)
})

test('A2 · obstruction appearing at contact cancels transfer atomically',async t=>{
  const s = seated()
  const sim = await createSim(s)
  t.after(()=>sim.dispose())
  advance(sim,24,press)
  Object.assign(s.actors[2],pose(-.03,202.19),{dwell:80})
  assert.ok(sim.step(press).includes('blocked'))
  assert.deepEqual([s.seated,s.cargo],[true,'van'])
})

test('A4 · two cars and two walkers yield at a parked crossing and resume in order',async t=>{
  const s = seated()
  Object.assign(s.van,pose(3.45,-160,Math.PI/2))
  const sim = await createSim(s)
  t.after(()=>sim.dispose())
  const {lanes,paths,reservations} = sim.traffic
  function approach(a:Actor,edge:string,destination:string,left:number) {
    const graph = a.kind === 'car' ? lanes : paths
    const e = graph.edges.get(edge)!
    const [p,q] = e.points
    Object.assign(a,pose(q.x,q.z,Math.atan2(q.x-p.x,p.z-q.z)),{
      edge,destination,progress:e.length-left,path:graph.path(e.to,destination),targetSpeed:e.speed,
    })
    a.x -= Math.sin(a.heading)*left
    a.z += Math.cos(a.heading)*left
  }
  const [a,b,c,d] = s.actors
  approach(a,'join+>crossing+','office-',4)
  approach(b,'office->waiting-','market-',6)
  approach(c,'join+>west+','board',1.7)
  approach(d,'office->east-','market',2.4)
  let first = Infinity
  const granted = new Set<string>()
  for (let i=0;i<60*75;i++) {
    if (i === 900) Object.assign(s.van,pose(0,203))
    const last = s.actors.map(p=>({x:p.x,z:p.z}))
    sim.step(idleInput)
    const owner = reservations.get('crossing')
    if (i<900) assert.equal(owner,undefined)
    if (owner) granted.add(owner)
    const crossing = s.actors.filter(p=>(p.kind==='car'?lanes:paths).edges.get(p.edge)?.conflict==='crossing')
    assert.ok(crossing.length<=1)
    if (crossing.length) {
      first = Math.min(first,i)
      assert.equal(crossing[0].id,owner)
    }
    for (const [j,p] of s.actors.entries()) assert.ok(distance(last[j],p)<.16,'continuous actor motion')
  }
  assert.ok(first-900<=300)
  assert.equal(granted.size,4)
  console.info('A4 first entry after clearing (s)',(first-900)/60,'grants',Array.from(granted))
})

test('A4 · blocked lane replans via open fork and restores in-flight reservations',async t=>{
  const sim = await createSim()
  t.after(()=>sim.dispose())
  const a = sim.state.actors[0]
  a.destination = 'office-'
  a.path = sim.traffic.lanes.path('fork+',a.destination)
  assert.ok(a.path.includes('fork+>waterfront+'))
  sim.traffic.setOpen('car','fork+>waterfront+',false)
  assert.ok(a.path.includes('fork+>market+'))
  advance(sim,520)
  const restored = await createSim(structuredClone(sim.state))
  t.after(()=>restored.dispose())
  assert.equal(restored.traffic.reservations.get('fork'),a.id)
  advance(sim,60)
  advance(restored,60)
  assert.deepEqual(restored.state,sim.state)
})

test('A4 · a lead van parked in-lane stops the follower, who moves again after clearance',async t=>{
  const s=seated()
  Object.assign(s.van,pose(2.6,133))
  const sim=await createSim(s)
  t.after(()=>sim.dispose())
  const car=s.actors[0]
  advance(sim,900)
  const held=car.z
  assert.ok(held>139 && held<145,'kept a bumper buffer')
  assert.ok(car.speed<0.1)
  Object.assign(s.van,pose(1.45,203))
  advance(sim,300)
  assert.ok(car.z<held-2 && car.speed>1)
})

test('UX2 · guidance follows either viable approach after the fork and disappears in Explore',async t=>{
  const s=seated()
  const sim=await createSim(s)
  t.after(()=>sim.dispose())
  assert.match(sim.guidance(),/Market.*Waterfront/)
  for (const route of [roads.market,roads.waterfront]) {
    let remaining=Infinity
    for (const p of [route[24],route[52],route[78]]) {
      Object.assign(s.van,pose(p.x,p.z,p.heading))
      const guide=sim.guidance()
      assert.doesNotMatch(guide,/Turn around/)
      const metres=Number(guide.match(/(\d+) m/)?.[1])
      assert.ok(metres<remaining)
      remaining=metres
    }
    s.van.heading+=Math.PI
    assert.match(sim.guidance(),/Turn around/)
  }
  Object.assign(s.van,pose(1.5,-190))
  assert.match(sim.guidance(),/finish on foot/)
  s.phase='explore'
  assert.equal(sim.guidance(),'')
})

for (const tick of [7199,7200,7201]) {
  test('A5 · deadline order at '+tick+' ticks, handoff skip, freeze and single horn',async t=>{
    const s = freshState()
    const sim = await createSim(s)
    t.after(()=>sim.dispose())
    s.foot = pose(1,-202)
    s.started = true
    s.tick = 7198
    const events:string[] = []
    while(s.tick<tick-1) events.push(...sim.step(idleInput))
    events.push(...sim.step(press))
    assert.equal(s.receipt?.ticks,tick)
    assert.equal(s.receipt!.base+s.receipt!.bonus,tick<7200?125:100)
    assert.equal(s.receipt!.onTime,tick<7200)
    if (tick >= 7200) assert.ok(events.indexOf('departure') < events.indexOf('handoff'))
    const saved = structuredClone(s)
    advance(sim,10,press)
    assert.ok(sim.step({...press,skip:true}).includes('results'))
    advance(sim,1800,press)
    assert.deepEqual(s,saved)
    const restored = await createSim(saved)
    t.after(()=>restored.dispose())
    restored.explore()
    events.push(...restored.step(press),...restored.step(idleInput),...restored.step(press))
    assert.equal(events.filter(x=>x==='departure').length,1)
    assert.equal(events.filter(x=>x==='handoff').length,1)
    assert.equal(saved.cargo,'delivered')
    assert.equal(saved.tick,tick)
    assert.equal(saved.departure,true)
  })
}

test('A11 / A14 · reading range, obstructed view, no cargo recreation in Explore',async t=>{
  const sim = await createSim()
  t.after(()=>sim.dispose())
  const s = sim.state
  s.foot = pose(poster.x,poster.z+1.45)
  assert.equal(sim.action(),'Read poster')
  assert.ok(sim.step(press).includes('poster'))
  assert.ok(!sim.step(press).includes('poster'))
  s.foot.z = poster.z+1.6
  assert.equal(sim.action(),'')
  assert.equal(sim.hint(),'Step closer')
  s.foot.z = poster.z+1.85
  assert.equal(sim.action(),'')
  assert.equal(sim.hint(),'')
  s.foot = pose(1,-202)
  const wall = await createSim(structuredClone(s),[{x:1,y:1,z:-202.55,w:2,h:2,d:.08}])
  t.after(()=>wall.dispose())
  assert.equal(wall.action(),'')
  sim.step(idleInput)
  sim.step(press)
  advance(sim,72)
  sim.explore()
  s.foot = pose(0,202.19)
  advance(sim,30,press)
  assert.ok(s.seated)
  assert.equal(s.cargo,'delivered')
  sim.step(idleInput)
  advance(sim,30,press)
  assert.equal(s.seated,false)
  assert.equal(s.cargo,'delivered')
  const replay = freshState(s)
  assert.notEqual(replay.id,s.id)
  assert.deepEqual(replay.gates,[])
  assert.equal(replay.receipt,null)
  assert.equal(replay.cargo,'hand')
  assert.equal(replay.worldTick,s.worldTick)
})

function runPath(sim:Simulation,points:{x:number;z:number}[]) {
  const foot = sim.state.foot
  for (const p of points) {
    let n=0
    while(distance(foot,p)>0.42) {
      if (++n>1500) assert.fail('walker stuck near '+JSON.stringify(foot)+' aiming for '+JSON.stringify(p))
      sim.step({...walk,run:true,yaw:Math.atan2(p.x-foot.x,foot.z-p.z)})
    }
  }
}

for (const route of ['Waterfront','Market','Mixed','Other'] as Route[]) {
  test('A12 · pedestrian handoff '+route+', fixed route and time on backtrack',async t=>{
    const sim = await createSim()
    t.after(()=>sim.dispose())
    const s = sim.state
    runPath(sim,roads.start.slice(1).map(p=>side(p,p.z>198?0:1.2)))
    if (route === 'Mixed') {
      const first = roads.market.slice(0,Math.floor(roads.market.length*.6))
      runPath(sim,first)
      runPath(sim,first.reverse())
      assert.deepEqual(s.gates,['Market'])
      assert.deepEqual(freshState(s).gates,[])
    }
    if (route === 'Other') {
      runPath(sim,roads.market.filter(p=>p.s<130))
      runPath(sim,[{x:-32,z:-8},{x:-30,z:-14},{x:-26,z:-20}])
      runPath(sim,roads.market.filter(p=>p.s>157))
      assert.deepEqual(s.gates,[])
    } else {
      const path = route === 'Market' ? roads.market : roads.waterfront
      runPath(sim,path.map(p=>side(p,0.3)))
    }
    runPath(sim,roads.end.filter(p=>p.z>=-202))
    runPath(sim,[{x:1,z:-201.95}])
    assert.ok(distance(s.foot,attendant)<=1.5)
    assert.ok(sim.step(press).includes('handoff'))
    assert.equal(s.receipt?.route,route)
    const receipt = structuredClone(s.receipt)
    advance(sim,72)
    sim.explore()
    runPath(sim,[{x:1,z:-196},{x:1,z:-190}])
    assert.deepEqual(s.receipt,receipt)
    console.info('A12',route,receipt!.ticks,'ticks',receipt!.base+receipt!.bonus,'credits')
  })
}
