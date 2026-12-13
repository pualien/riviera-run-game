/**
 * Browser acceptance route. No fixtures or state writes. Drive the real keyboard
 * and Chrome multitouch inputs, using only observations + the fixed test clock.
 *
 * node tests/drive.mjs [--video] [--matrix] [--dev] [--reload] [--return]
 * node tests/drive.mjs --foot
 * node --import tsx tests/drive.mjs --handling
 */
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { approachPoint, routePilot } from './pilot.mjs'

const dev = process.argv.includes('--dev')
const video = process.argv.includes('--video')
const matrix = process.argv.includes('--matrix')
const handling = process.argv.includes('--handling')
const footOnly = process.argv.includes('--foot')
const origin = process.env.BASE_URL || 'http://127.0.0.1:' + (dev ? 5173 : 4173)
const site = new URL('/?test&manual',origin).href
const reload = process.argv.includes('--reload')
const backtrack = process.argv.includes('--return')
const out = 'output/playwright/' + (backtrack ? 'return' : reload ? 'reload' : dev ? 'dev-drives' : 'drives')
await mkdir(out,{recursive:true})
const browser = await chromium.launch({channel:process.env.CHANNEL || 'chrome'})
const errors = []
const summary = {origin,browser:'Chrome '+browser.version(),drives:[],errors}
let page,context,cdp,control,mode,roads,held,contacts,areas,encoder,frames=0
const selector = action => '[data-action="'+action+'"]'
const snap = name => page.screenshot({path:out+'/'+name+'.png'})
const panel = name => page.waitForSelector('#menu[data-panel="'+name+'"]',{timeout:10000})
const saved = () => page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device',null,{timeout:10000})

async function chrome(touch,offline) {
  mode = touch ? 'touch' : 'keys'
  held = new Set()
  contacts = []
  areas = {}
  page = await context.newPage()
  cdp = await context.newCDPSession(page)
  if (!offline && !dev) summary.build = (await (await page.request.get(origin+'/pack.json')).json()).id
  const viewport = touch ? {width:844,height:390} : {width:1366,height:768}
  await page.setViewportSize(viewport)
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:5})
  if (offline) {
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  }
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',e=>{ if(e.type()==='error')errors.push(e.text()) })
  page.on('requestfailed',request=>errors.push(request.url()+' '+request.failure()?.errorText))
  const response = await page.goto(site,{waitUntil:'domcontentloaded'})
  if (offline) assert.equal(response.fromServiceWorker(),true,'offline shell served from verified pack')
  await page.waitForFunction(()=>window.lf?.ready,null,{timeout:45000})
  await panel('launch')
  roads = await page.evaluate(()=>window.lf.roads)
  if (offline) {
    assert.match(await page.textContent(selector('start')),/Continue/)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    if (summary.drives.length===1) await snap('offline-continue')
  }
  if (touch) await page.tap(selector('start'))
  else await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.lf.playing)
  control = await advance(1)
}

async function advance(ticks) {
  const view = await page.evaluate(async ticks=>{
    const lf = window.lf
    if (ticks) await lf.advance(ticks)
    const {id,phase,van,foot,actors,tick,deadline,receipt,seated,cargo,worldTick,gates} = lf.state
    return {id,phase,foot,van,actors,tick,deadline,receipt,seated,cargo,worldTick,gates,
      offer:lf.action(),yaw:lf.yaw,playing:lf.playing,profile:lf.profile}
  },ticks)
  control = view
  return view
}

async function keys(...next) {
  for (const key of held) if (!next.includes(key)) await page.keyboard.up(key)
  for (const key of next) if (!held.has(key)) await page.keyboard.down(key)
  held = new Set(next)
}

async function touches(points) {
  // A13 packet boundaries are exact, including sub-slop displacements that a
  // browser may coalesce between pointer moves. Start each recorded packet with
  // fresh contacts so the pad sees its full deflection before advancing time.
  const same = !handling && !footOnly && points.length===contacts.length && points.every((p,i)=>p.id===contacts[i].id)
  if (!same && contacts.length) await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  if (points.length && (!same || points.some((p,i)=>Math.abs(p.x-contacts[i].x)>.12 || Math.abs(p.y-contacts[i].y)>.12))) {
    await cdp.send('Input.dispatchTouchEvent',{type:same?'touchMove':'touchStart',touchPoints:points})
    contacts = points
  } else if (!points.length) contacts = []
}

async function centres() {
  areas = await page.evaluate(()=>{
    const result = {}
    for (const id of ['pad','brake','gas']) {
      const r = document.getElementById(id).getBoundingClientRect()
      result[id] = {x:r.x+r.width/2,y:r.y+r.height/2,radius:r.width/2}
    }
    return result
  })
  assert.ok(areas.pad.radius>=48,'touch pad visible')
}

function pad(x=0,y=0) {
  const p = areas.pad
  return {id:1,x:p.x+p.radius*x,y:p.y-p.radius*y}
}
async function release() {
  await keys()
  await touches([])
}

async function pedal(gas,brake,steer=0,look=false) {
  if (mode==='keys') {
    const next=[]
    if (gas) next.push('w')
    if (brake) next.push('s')
    if (steer) next.push(steer>0?'d':'a')
    if (look) next.push('l')
    await keys(...next)
  } else {
    // Inverse of the progressive control curve, capped to the hit area.
    const axis = steer ? Math.sign(steer)*(.1+.9*(Math.sqrt(.16+2.4*Math.abs(steer))-.4)/1.2) : 0
    const points = [pad(axis*.996)]
    if (handling) points[0].x=Math.round(pad(axis).x)
    const p = brake ? areas.brake : gas ? areas.gas : null
    if (p) points.push({id:brake?3:2,x:p.x,y:p.y})
    if (look) points.push({id:4,x:408,y:193})
    await touches(points)
    if (look) await touches([...points.slice(0,-1),{id:4,x:464,y:193}])
  }
}

async function interact(expected,ticks) {
  await release()
  assert.equal(control.offer,expected)
  if (mode==='keys') await page.keyboard.press('e')
  else await page.tap('#action')
  await advance(ticks)
}

async function walkTo(point,radius,until) {
  if (mode==='touch') await centres()
  for (let n=0;n<160;n++) {
    const f=control.foot
    if (Math.hypot(f.x-point.x,f.z-point.z)<radius || (until && control.offer===until)) {
      await release()
      return
    }
    const {x,y}=approachPoint(point,f,control.yaw,mode==='touch')
    if (mode==='touch') await touches([pad(x,y)])
    else await keys(...[x>0?'d':x<0?'a':'',y>0?'w':y<0?'s':''].filter(Boolean))
    await advance(9)
  }
  throw new Error('Could not reach '+JSON.stringify(point)+' from '+JSON.stringify(control.foot))
}

async function captureFrame() {
  if (!encoder) {
    encoder = spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','10','-vcodec','mjpeg','-i','-',
      '-an','-vcodec','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',out+'/fork.mp4'],
      {stdio:['pipe','ignore','inherit']})
  }
  if (!encoder.stdin.write(await page.screenshot({type:'jpeg',quality:92}))) await once(encoder.stdin,'drain')
  frames++
}

async function reloadDrive(tag) {
  await release()
  if (mode==='touch') await page.tap('#pause')
  else await page.keyboard.press('Escape')
  await panel('pause')
  await saved()
  const before = await page.evaluate(()=>({state:lf.state,profile:lf.profile}))
  assert.ok(before.state.seated && before.state.van.speed>0 && before.state.cargo==='van')
  const response = await page.reload({waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.lf?.ready)
  await panel('launch')
  assert.match(await page.textContent(selector('start')),/Continue/)
  assert.deepEqual(await page.evaluate(()=>({state:lf.state,profile:lf.profile})),before)
  const offline = await page.evaluate(()=>!navigator.onLine)
  if (offline) assert.ok(response.fromServiceWorker())
  await snap(tag+'-continue')
  if (mode==='touch') await page.tap(selector('start'))
  else await page.keyboard.press('Enter')
  await page.waitForFunction(()=>lf.playing)
  await advance(0)
  if (mode==='touch') await centres()
  summary.reloads ??= []
  summary.reloads.push({tag, offline, tick:control.tick, kmh:control.van.speed*3.6,
    balance:control.profile.balance, restoredStateAndProfile:true})
}

async function delivery(route,late=false) {
  const touch = mode==='touch'
  const tag=mode+'-'+route+(summary.drives.length>=4?'-clean':'')
  const started=Date.now()
  console.log('Starting',tag,'at',site)
  assert.equal(control.phase,'outbound')
  assert.equal(control.tick,0)
  assert.equal(control.cargo,'hand')
  const id=control.id
  await snap(tag+'-start')
  if (touch) { await centres(); await touches([pad(0,.96)]) }
  else await keys('w','Shift')
  await advance(116)
  await release()
  await advance(8)
  await interact('Enter van',30)
  assert.equal(control.seated,true)
  assert.equal(control.cargo,'van')
  if (touch) await centres()
  const pilot=routePilot(route,roads,touch)
  let peak=0,turned=false,simultaneous=false,stall=0,looked=false,shot=0
  for (let n=0;n<1200;n++) {
    const {steer,gas,brake,done} = pilot(control)
    if (done) break
    const look = !looked && (gas || brake) && steer!==0 && control.van.speed>2
    const before = control.yaw
    await pedal(gas,brake,steer,look)
    await advance(6)
    if (look) {
      looked=true
      assert.ok(Math.abs(control.yaw-before)>.06,'drag or J/L changes view while driving')
      if (touch) { await release(); await page.tap('#center') }
      else await page.keyboard.press('c')
    }
    if (video && tag==='keys-waterfront' && n>=55 && n<155) await captureFrame()
    const {van:v}=control
    peak=Math.max(peak,v.speed)
    turned ||= Math.abs(v.heading)>.4
    simultaneous ||= brake && steer!==0 && v.braking && Math.abs(v.steer)>.002
    stall = v.speed<.01 ? stall+1 : 0
    if (stall>145 || v.gear==='R') throw new Error('Vehicle stuck or reversed at '+JSON.stringify(v))
    if (shot===0 && v.z<154) { await snap(tag+'-fork'); shot++ }
    if (shot===1 && v.z<19) {
      await snap(tag+'-midpoint')
      if (reload) await reloadDrive(tag)
      shot++
    }
    if (shot===2 && v.z<-141) { await snap(tag+'-ramp'); shot++ }
    if (n%200===0) console.log(tag,n,Math.round(v.x),Math.round(v.z),Math.round(v.speed*3.6),'km/h')
  }
  await release()
  assert.ok(looked && turned && peak>9)
  assert.ok(control.van.z<-188 && Math.abs(control.van.speed)<.1,'stopped before the attendant')
  assert.deepEqual(control.gates,[route==='market'?'Market':'Waterfront'])
  await interact('Exit van',30)
  assert.equal(control.cargo,'hand')
  assert.equal(control.seated,false)
  await walkTo({x:1,z:-202.1},.35,'Hand over reel')
  assert.equal(control.offer,'Hand over reel')
  const readyTick=control.tick
  if (late) await advance(control.deadline-control.tick+3)
  await snap(tag+'-handoff')
  await interact('Hand over reel',78)
  await panel('result')
  await saved()
  await advance(0)
  const r = control.receipt
  assert.equal(r.id,id)
  assert.equal(r.route.toLowerCase(),route)
  assert.equal(r.onTime,!late)
  assert.equal(r.bonus,late?0:25)
  assert.equal(r.base,100)
  assert.equal(control.cargo,'delivered')
  assert.ok(control.profile.stamps.includes(r.route))
  await snap(tag+'-result')
  const report={route,mode,viewport:page.viewportSize(),readyTick,receiptTicks:r.ticks,bonus:r.bonus,
    balance:control.profile.balance,stamps:control.profile.stamps,curbHits:control.van.curbHits,
    maxKmh:Math.round(peak*3.6),simultaneous,looked,wallSeconds:(Date.now()-started)/1000}
  summary.drives.push(report)
  console.log('Delivered',report)
  if (touch) await page.tap(selector('explore'))
  else await page.keyboard.press('Enter')
  await advance(3)
  assert.equal(control.phase,'explore')
  await walkTo({x:1.75,z:-196.75},.22)
  await walkTo({x:5,z:-196.75},.3,'Read poster')
  await interact('Read poster',2)
  await panel('poster')
  assert.equal(await page.textContent('h3'),late?'Booked for next sailing':'Reel aboard')
  await snap(tag+'-poster')
  if (touch) await page.tap('.poster button[data-action=close]:not(.square)')
  else await page.keyboard.press('Escape')
  await advance(1)
  if (touch) await page.tap('#pause')
  else await page.keyboard.press('Escape')
  await panel('pause')
  await saved()
  if (touch) await page.tap(selector('save'))
  else {
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.action),'save')
    await page.keyboard.press('Enter')
  }
  await saved()
  await snap(tag+'-saved')
  return control
}

async function stopAndReverse() {
  await page.tap(selector('resume'))
  await advance(1)
  await walkTo({x:3.18,z:-190.9},.45,'Enter van')
  await interact('Enter van',30)
  assert.equal(control.cargo,'delivered')
  await centres()
  await pedal(true,false)
  await advance(45)
  assert.ok(control.van.speed>1)
  await pedal(false,true,.1)
  await advance(100)
  assert.equal(control.van.speed,0)
  assert.equal(control.van.gear,'D')
  await release()
  await advance(3)
  await pedal(false,true)
  await advance(35)
  assert.equal(control.van.gear,'R')
  assert.ok(control.van.speed<0)
  await pedal(true,false)
  await advance(90)
  assert.equal(control.van.speed,0)
  assert.equal(control.van.gear,'R')
  await release()
  await advance(3)
  await pedal(true,false)
  await advance(25)
  assert.equal(control.van.gear,'D')
  assert.ok(control.van.speed>0)
  await release()
  summary.reverse='touch stop / release / reverse / stop / release / forward'
}

async function pair(first,late) {
  context=await browser.newContext({hasTouch:true})
  await chrome(false,false)
  const before=await delivery(first,late)
  if (!dev) {
    await page.click(selector('offline'))
    await page.waitForFunction(()=>document.querySelector('#pack')?.textContent==='Ready offline',null,{timeout:30000})
    if (summary.drives.length===1) await snap('ready-offline')
  }
  await page.close()
  if (!dev) await context.setOffline(true)
  await chrome(true,!dev)
  assert.equal(control.id,before.id)
  assert.equal(control.phase,'explore')
  assert.equal(control.tick,before.tick)
  assert.equal(control.profile.balance,before.profile.balance)
  assert.equal(control.receipt.route,before.receipt.route)
  assert.ok(Math.hypot(control.foot.x-before.foot.x,control.foot.z-before.foot.z)<.1)
  await interact('Read poster',1)
  await panel('poster')
  assert.equal(await page.textContent('h3'),late?'Booked for next sailing':'Reel aboard')
  if (summary.drives.length===1) await snap('restored-poster')
  await page.tap('.poster button[data-action=close]:not(.square)')
  await page.tap('#pause')
  await page.tap(selector('replay'))
  await page.waitForFunction(id=>window.lf.state.id!==id,before.id)
  await advance(1)
  assert.equal(control.receipt,null)
  assert.equal(control.profile.balance,before.profile.balance)
  const after = await delivery(first==='market'?'waterfront':'market')
  assert.deepEqual(after.profile.stamps.slice().sort(),['Market','Waterfront'])
  assert.equal(after.profile.balance,late?225:250)
  if (reload) {
    await page.close()
    await chrome(true,!dev)
    assert.equal(control.id,after.id)
    assert.equal(control.tick,after.tick)
    assert.equal(control.phase,'explore')
    assert.deepEqual(control.receipt,after.receipt)
    assert.deepEqual(control.profile,after.profile)
    summary.finalBalanceAfterRelaunch=control.profile.balance
    await page.tap('#pause')
    await panel('pause')
  }
  if (backtrack) await backToShop(after)
  else await stopAndReverse()
  await context.close()
}

// Travel back via the opposite route in Explore. The trip clock and
// classification must stay frozen even after crossing the other gate.
async function backToShop(after) {
  await page.tap(selector('resume'))
  await advance(1)
  await centres()
  const path=[
    {x:1.75,z:-196.75},{x:0,z:-194},
    ...roads.end.filter(p=>p.z>=-192).reverse(),
    ...roads.waterfront.slice().reverse(),
    ...roads.start.filter(p=>p.z<=206).reverse(),
    {x:-.65,z:207},{x:-1.6,z:209}
  ]
  for (const point of path){
    let attempts=0
    while(Math.hypot(point.x-control.foot.x,point.z-control.foot.z)>.72){
      if(++attempts>35) throw Error('Return path blocked at '+JSON.stringify(point))
      const {x,y}=approachPoint(point,control.foot,control.yaw,true)
      // A sustained run can circle a waypoint after a late touchMove.
      // Release and switch to small walking steps when a correction is needed.
      const correcting=attempts>=4
      if(correcting) await release()
      const gain=correcting?1:1.52
      await touches([pad(x*gain,y*gain)])
      await advance(correcting?6:14)
    }
  }
  await release()
  await walkTo({x:-1.86,z:209},.11,'Check stamps')
  await advance(8)
  // Face the physical courier log on the left wall before opening its reading panel.
  for (const [view,yaw] of [['workshop-return',-1.08],['workshop-wall',-1.58],['workshop-door',-2.04]]){
    await touches([{id:4,x:615,y:151}])
    await touches([{id:4,x:615+Math.round((yaw-control.yaw)/.005),y:151}])
    await release()
    await advance(20)
    await snap(view)
  }
  await interact('Check stamps',2)
  await panel('stamps')
  assert.equal(await page.locator('#menu .inked').count(),2)
  assert.deepEqual(control.receipt,after.receipt)
  assert.deepEqual(control.profile,after.profile)
  assert.equal(control.tick,after.tick)
  assert.equal(control.cargo,'delivered')
  await snap('both-stamps')
  summary.workshop={worldTicks:control.worldTick-after.worldTick,tick:control.tick,
    unchangedReceipt:true,profile:control.profile,offline:await page.evaluate(()=>!navigator.onLine)}
}

// Walking the routes in a single profile exercises actual scenery colliders,
// opposing traffic, gate classification and backtracking. No fixture poses.
async function walking() {
  context=await browser.newContext({hasTouch:true})
  await chrome(true,false)
  let credits=0
  for (const route of ['Waterfront','Market','Mixed','Other']) {
    if (credits) {
      await page.tap(selector('replay'))
      await advance(1)
    }
    await centres()
    const path = roads.start.slice(1).map(p=>({x:p.z>198?0:1.2,z:p.z}))
    if (route==='Mixed') {
      const partial=roads.market.slice(0,Math.floor(roads.market.length*.6))
      path.push(...partial,...partial.slice().reverse())
    }
    if (route==='Other') {
      path.push(...roads.market.filter(p=>p.s<130),{x:-32,z:-8},{x:-30,z:-14},{x:-26,z:-20},
        ...roads.market.filter(p=>p.s>157))
    } else {
      const road=route==='Market'?roads.market:roads.waterfront
      path.push(...road.map(p=>({x:p.x+.3*Math.cos(p.heading),z:p.z+.3*Math.sin(p.heading)})))
    }
    path.push(...roads.end.filter(p=>p.z>=-202),{x:1,z:-202})
    let court=false, minDistance=Infinity
    for (const p of path) {
      let stalled=0
      while (true) {
        const f=control.foot
        const remaining=Math.hypot(p.x-f.x,p.z-f.z)
        if (remaining<.78 || control.offer==='Hand over reel') break
        const bearing=Math.atan2(p.x-f.x,f.z-p.z)-control.yaw
        const turning=Math.cos(bearing+control.yaw-f.heading)<.75
        const extent=turning?.65:.95
        await touches([pad(extent*Math.sin(bearing),extent*Math.cos(bearing))])
        await advance(turning?5:Math.min(25,Math.max(4,Math.floor(remaining/.075))))
        if (++stalled>40) throw Error('Pedestrian path blocked at '+JSON.stringify(control.foot))
        if (!court && route==='Other' && Math.hypot(f.x+30,f.z+14)<1.5) {
          court=true
          await snap('courtyard')
        }
        for (const a of control.actors) {
          if (a.kind==='car') minDistance=Math.min(minDistance,Math.hypot(a.x-f.x,a.z-f.z))
        }
      }
    }
    await release()
    if (route==='Other') assert.ok(court)
    if (control.offer!=='Hand over reel') await walkTo({x:1,z:-202.1},.32,'Hand over reel')
    await interact('Hand over reel',78)
    await panel('result')
    await saved()
    await advance(0)
    const r=control.receipt
    assert.equal(r.route,route)
    credits+=r.base+r.bonus
    assert.equal(control.profile.balance,credits)
    await snap('on-foot-'+route.toLowerCase())
    const report={route,tick:r.ticks,credits,closestCarCentreM:minDistance,gates:control.gates}
    console.log('Walk',report)
    summary.drives.push(report)
  }
  assert.deepEqual(control.profile.stamps.slice().sort(),['Market','Waterfront'])
  assert.deepEqual(Object.keys(control.profile.best).sort(),['Market','Mixed','Other','Waterfront'])
  await context.close()
}

// A13 is intentionally separate from the two deliveries. Only the four
// controlled starting poses and empty lanes are fixtures. The commands go
// through the same browser keyboard / pointer system as ordinary trips.
async function comparison() {
  const {setup,record} = await import('./traces.ts')
  const {createSim} = await import('../src/sim.ts')
  const {nearest} = await import('../src/roads.ts')
  const results=[]
  for (const touch of [false,true]) {
    context=await browser.newContext({hasTouch:touch})
    await chrome(touch,false)
    for (const exercise of ['stop','hairpin','curb','overturned']) {
      for (let repeat=1;repeat<=3;repeat++) {
        const fixture = setup(exercise)
        const sim = await createSim(structuredClone(fixture))
        const trace = record(sim,exercise,mode)
        sim.dispose()
        let changes=0,previous=0
        const runs=[]
        for (const fps of [30,60]) {
          await release()
          await page.evaluate(fixture=>{
            const lf=window.lf
            lf.reset()
            lf.fixture('seated')
            Object.assign(lf.state,fixture)
            lf.advance(0)
          },fixture)
          if (touch) await centres()
          let frames=0
          for (let k=0;k<trace.length;) {
            const {input,recover} = trace[k]
            const {steer,forward,brake} = input
            if (fps===30 && Math.abs(steer)>.1) {
              const dir=Math.sign(steer)
              if (previous && dir!==previous) changes++
              previous=dir
            }
            if (recover) {
              if (touch) { await page.tap('#pause'); await page.tap(selector('recover')) }
              else { await keys('r'); await page.waitForTimeout(1020) }
            } else await pedal(Boolean(forward),Boolean(brake),steer)
            let end=k+1
            while (end<trace.length && trace[end].input.steer===steer &&
              trace[end].input.forward===forward && trace[end].input.brake===brake) end++
            const count=end-k
            frames+=await page.evaluate(([count,step])=>{
              let draws=0
              for (let tick=0;tick<count;tick+=step) {
                window.lf.advance(Math.min(step,count-tick))
                draws++
              }
              return draws
            },[count,60/fps])
            k=end
          }
          await release()
          await advance(0)
          const v=control.van
          assert.equal(control.cargo,'van')
          assert.equal(control.seated,true)
          assert.equal(control.tick,trace.length)
          assert.equal(v.gear,'D')
          assert.equal(v.curbHits,0)
          if (exercise==='stop') assert.ok(v.speed===0 && v.travel>9 && v.travel<10)
          if (exercise==='hairpin') assert.ok(nearest(v.x,v.z).s>205)
          if (exercise==='curb') assert.ok(Math.abs(v.x-1.7)<1 && Math.abs(v.heading)<.25)
          if (exercise==='overturned') assert.ok(v.roll===0 && v.z===158 && v.x===1.2)
          runs.push({fps,frames,travel:v.travel,x:v.x,z:v.z,gear:v.gear,cargo:control.cargo,curbHits:v.curbHits})
        }
        const [a,b]=runs
        const err=Math.abs(a.travel-b.travel)
        assert.ok(err<=.1 && Math.hypot(a.x-b.x,a.z-b.z)<=.1,'same trace at both render rates')
        results.push({mode,exercise,repeat,ticks:trace.length,changes,err,runs})
        console.log('A13',mode,exercise,repeat,'delta',err,'m',a.travel.toFixed(4),'m')
      }
    }
    await context.close()
  }
  summary.results=results
}

try {
  console.log(summary.browser)
  if (handling) await comparison()
  else if (footOnly) await walking()
  else {
    await pair('waterfront',true)
    if (matrix) {
      await pair('market',false)
      await pair('waterfront',false)
    }
    assert.ok(summary.drives.some(d=>d.mode==='touch' && d.simultaneous),'simultaneous steering and braking on touch')
  }
  assert.deepEqual(errors,[])
  summary.passed=true
} catch (error) {
  console.error('Last control',control && {van:control.van,foot:control.foot,offer:control.offer,yaw:control.yaw},errors)
  await snap(handling?'handling-failure':footOnly?'walking-failure':'failure').catch(()=>{})
  throw error
} finally {
  if (encoder) {
    encoder.stdin.end()
    summary.video={frames,exit:(await once(encoder,'exit'))[0]}
  }
  await browser.close()
  await writeFile(out+(handling?'/handling.json':footOnly?'/foot.json':'/evidence.json'),JSON.stringify(summary,null,2))
}
