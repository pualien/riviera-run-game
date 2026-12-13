import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const origin=process.env.BASE_URL||process.env.PREVIEW||'http://127.0.0.1:4173'
const out=process.argv[2]||'output/playwright/shoreline'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.setDefaultTimeout(15000)
const errors=[],checks=[],receipts=new Set()
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('requestfailed',r=>errors.push(r.url()))
const state=()=>page.evaluate(()=>lf.state)
const advance=n=>page.evaluate(n=>lf.advance(n),n)
const shot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:90})
const button=key=>page.locator('[data-action="'+key+'"]').first()
const ready=()=>page.waitForFunction(()=>!lf.status.pending&&!lf.status.failed)
const money=async expected=>{
  await ready()
  assert.equal(await page.evaluate(()=>lf.profile.balance),expected)
}
const choose=async key=>{
  await button('life-'+key).click()
  await advance(2)
  await ready()
}
const key=async (k,n=1)=>{
  await page.keyboard.down(k);await advance(n);await page.keyboard.up(k);await advance(1)
}
const use=async action=>{
  assert.equal(await page.evaluate(()=>lf.action()),action)
  await key('e')
  await ready()
}
// Bookmarks move the courier. All jobs, purchases, vehicle changes and rewards
// go through the running game's prompts, buttons and persistent journal.
const locations={
  board:[-102,-17.4],desk:[-124,-17.3],garage:[-111,-18],yard:[-111,-13,-.65],
  cafe:[-12.2,189.88,-Math.PI/2],kiosk:[-118,22,Math.PI],
  office:[5,-196.82],bench:[-1.6,207.8,Math.PI],workshop:[1.45,209.8,Math.PI],
  screen:[-97.8,26,Math.PI/2],seats:[-104.8,24.5,Math.PI*.55],lights:[-134,9,Math.PI*.61]
}
const stand=async place=>page.evaluate(([x,z,heading=0])=>{
  Object.assign(lf.state.foot,{x,y:0,z,heading,speed:0})
  lf.blockDoors([])
  lf.advance(1)
},locations[place])
const open=async place=>{
  await stand(place)
  await use(({board:'Community jobs',desk:'Boathouse desk',garage:'Garage',screen:'Outdoor cinema',workshop:'Workshop'})[place])
}
const buy=async (item,left)=>{
  await choose('preview-'+item)
  if(item==='lights'||item==='cinema')await choose('toggle')
  await shot('preview-'+item)
  await choose('buy')
  await money(left)
  assert.equal((await state()).life.entries.filter(e=>e.item===item).length,1)
}
const reload=async()=>{
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
  await page.reload()
  await button('start').click()
  await advance(1)
}
const jobs={chairs:['cafe','kiosk',80],projector:['office','bench',110],circuit:['cafe','office',160]}
async function job(kind,before,interrupt=false){
  const [first,last,pay]=jobs[kind],circuit=kind==='circuit'
  await open('board')
  await choose('job-'+kind)
  const j=(await state()).life.job
  assert.equal(j.kind,kind)
  assert.equal(j.pay,pay)
  assert.equal(j.step,circuit?1:0)
  assert.ok(j.id&&!receipts.has(j.id))
  receipts.add(j.id)
  await money(before)
  await stand(first)
  await use(circuit?'Leave first case':'Collect cargo')
  await money(before)
  if(interrupt)await reload()
  assert.deepEqual((await state()).life.job,{...j,step:j.step+1})
  await stand(last)
  if(receipts.size<=2||interrupt)await shot(kind+'-delivery')
  await use('Complete job')
  await money(before+pay)
  const l=(await state()).life
  assert.equal(l.job,null)
  assert.deepEqual(l.entries.filter(e=>e.id===j.id),[{id:j.id,kind,amount:pay}])
}
async function practice(vehicle,ticks){
  await open('garage')
  const other=vehicle==='van'?'trikeBest':'vanBest'
  const prior=(await state()).shore[other]
  await choose('practice')
  const start=await state()
  assert.equal(start.shore.vehicle,vehicle)
  assert.equal(start.shore.course,0)
  assert.ok(start.seated)
  await shot('practice-'+vehicle)
  await key('w',ticks)
  assert.ok((await state()).shore.start>=0)
  // Place the chassis at each gate center to test ordering and score isolation.
  const gates=[[-94,-9,Math.PI],[-103,5,-Math.PI/2],[-121,5,-Math.PI/2],[-134,-7,0],[-134,-24,0]]
  for(const [i,gate] of gates.entries()){
    await page.evaluate(([x,z,heading])=>{
      Object.assign(lf.state.van,{x,z,heading,speed:0})
      lf.advance(1)
    },gate)
    assert.equal((await state()).shore.course,i===4?-1:i+1)
  }
  const h=(await state()).shore
  assert.ok(h.clean&&h[vehicle+'Best']>0)
  assert.equal(h[other],prior)
  await use('Exit '+vehicle);await advance(25)
  assert.ok(!(await state()).seated)
  return h[vehicle+'Best']
}

try{
  const dev=origin.includes(':5173')
  if(dev)await page.routeWebSocket('**/*',()=>{})
  await page.goto(origin+'/?test&manual')
  const build=dev?'dev':(await (await page.request.get(origin+'/pack.json')).json()).id
  await button('start').click()
  assert.ok((await state()).shore.enabled,'Shoreline pack must be loaded')
  // Spend a late reel payment on the workshop frame to start C3 at zero.
  await page.evaluate(()=>{lf.fixture('late');lf.advance(1)})
  await use('Hand over reel');await advance(76)
  await button('explore').click()
  await money(100)
  await open('workshop');await buy('frame',0)
  await open('board')
  assert.equal(await button('life-job-circuit').count(),0)
  await shot('public-board')
  await choose('job-chairs')
  const cancelled=(await state()).life.job.id
  await open('board')
  assert.ok(await button('life-job-projector').isDisabled())
  await choose('cancel');await choose('drop');await money(0)
  assert.equal((await state()).life.job,null)
  await job('chairs',0);await job('projector',80)
  await job('chairs',190);await job('projector',270)
  assert.ok(!receipts.has(cancelled))
  assert.ok(!(await state()).life.entries.some(e=>e.id===cancelled))
  await open('board');await buy('boathouse',80)
  await job('circuit',80)
  assert.equal(receipts.size,5)
  checks.push('C3 · 380 earned, boathouse 300, first circuit paid once, balance 240')
  console.log(checks.at(-1))

  await job('chairs',240)
  await open('garage')
  const parked=(await state()).van
  await choose('trial');await key('w',30);await use('End trial')
  assert.deepEqual((await state()).van,parked)
  await open('garage');await buy('trike',70)
  await open('garage');await choose('retrieve-van')
  const atBay=(await state()).van
  assert.deepEqual([atBay.x,atBay.z],[-117,-16])
  await open('garage')
  await page.evaluate(()=>lf.blockDoors([0]))
  await choose('retrieve-trike')
  assert.equal((await state()).life.vehicle,'van')
  assert.deepEqual((await state()).van,atBay)
  await stand('yard')
  assert.match(await page.locator('#app').innerText(),/Bay blocked/i)
  await shot('blocked-bay')
  await open('garage');await choose('retrieve-trike')
  assert.equal((await state()).life.vehicle,'trike')
  await open('board')
  assert.equal(await button('life-job-circuit').count(),0)
  assert.ok(await button('life-retrieve-van').isEnabled())
  await page.keyboard.press('Escape');await advance(1)
  const trikeBest=await practice('trike',20)
  await open('garage');await choose('retrieve-van')
  assert.equal((await state()).life.vehicle,'van')
  const vanBest=await practice('van',40)
  assert.notEqual(trikeBest,vanBest)
  await money(70)
  checks.push('C4 · trial restored, blocked swap preserved van, both practice records independent, balance 70')
  console.log(checks.at(-1))

  // Reach C5's starting balance through work and a separate van paint purchase.
  await job('circuit',70);await job('projector',230)
  await open('workshop');await buy('paint',190)
  await job('circuit',190,true)
  await open('desk');await buy('lights',200)
  await open('desk');await buy('cinema',0)
  await open('screen')
  assert.match(await page.locator('#menu').innerText(),/show begins at dusk/i)
  await choose('rest');await choose('sleep')
  await reload();await money(0)
  const final=await state()
  assert.ok(final.dusk)
  assert.equal(final.shore.trikeBest,trikeBest)
  assert.equal(final.shore.vanBest,vanBest)
  assert.equal(final.life.entries.filter(e=>receipts.has(e.id)).length,receipts.size)
  await stand('lights');await shot('promenade-dusk')
  await stand('seats');await advance(90);await shot('screening-dusk')
  await stand('screen');await advance(180);await shot('screening-close')
  await use('Outdoor cinema')
  assert.match(await page.locator('#menu').innerText(),/Now playing/)
  await page.keyboard.press('Escape');await advance(1)
  await open('desk')
  for(const kind of Object.keys(jobs))assert.ok(await button('life-job-'+kind).isEnabled())
  await shot('reopened-desk')
  checks.push('C5 · first stop survived normal reload, 190 + 160 funded both stages, dusk screening and jobs available')
  assert.deepEqual(errors,[])
  await writeFile(out+'/shoreline.json',JSON.stringify({build,checks,errors,trikeBest,vanBest,entries:final.life.entries},null,2))
  console.log('PASS',build,checks)
}catch(error){
  console.log(errors,checks,await page.locator('#app').innerText())
  await shot('failed');throw error
}finally{await browser.close()}
