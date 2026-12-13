// A public touch-control fare with a real service worker. Only the clock
// and state observations use the test API. No teleport or seeded save.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const root=process.env.BASE_URL||'http://127.0.0.1:4173'
const out='output/playwright/phone-fare'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const report={browser:browser.version(),device:'Chrome desktop touch emulation',errors:[]}
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
page.setDefaultTimeout(15000)
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
const snap=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:92})
const press=key=>page.locator('button[data-action="'+key+'"]:visible').first().tap()
const step=n=>page.evaluate(n=>lf.advance(n),n)
const use=async()=>{await press('interact');await step(2)}
const saved=()=>page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
const state=()=>page.evaluate(()=>({tick:lf.state.city.tick,job:lf.state.city.job,car:lf.state.city.cars[0],balance:lf.profile.balance}))
const session=await page.context().newCDPSession(page)
const release=()=>session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
const touch=touchPoints=>session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints})
const point=async(selector,id)=>{
  const b=await page.locator(selector).boundingBox()
  assert.ok(b)
  return {x:b.x+b.width/2,y:b.y+b.height/2,id}
}
try{
  report.id=(await (await page.request.get(root+'/pack.json')).json()).id
  await page.goto(root+'/?test&manual')
  await press('alba-enter');await step(2);await use()
  await press('alba-map');await press('alba-jobs');await press('alba-job-fare')
  await step(2);await use()
  assert.equal((await state()).job.stage,1)
  await touch([await point('#gas',1)])
  await step(60)
  const moving=await state()
  assert.ok(moving.car.speed>0)
  await snap('portrait')
  await page.setViewportSize({width:844,height:390})
  await saved()
  await release()
  await step(60)
  assert.deepEqual(await state(),moving)
  await press('resume');await step(6)
  const paused=await state()
  assert.ok(paused.car.speed<moving.car.speed)
  await press('pause');await saved();await press('offline')
  await page.waitForFunction(()=>document.querySelector('#pack')?.textContent==='Ready offline')
  await page.context().setOffline(true)
  assert.ok((await page.reload()).fromServiceWorker())
  await press('start')
  assert.deepEqual(await state(),paused)
  report.restored=paused
  await step(1)
  const gas=await point('#gas',1),brake=await point('#brake',1)
  const pad=await point('#pad',2),radius=(await page.locator('#pad').boundingBox()).width/2
  // Keep the right lane until past the clinic, then approach the fish market.
  for(let i=0;i<200;i++){
    const {car:v}=await state()
    assert.equal(v.damage,0)
    if(v.z< -34&&Math.abs(v.speed)<.4)break
    const x=v.z>49?3:v.z> -4?0:-2.15
    const error=Math.atan2(x-v.x,9)-v.heading
    const slow=v.speed*v.speed/22+.05*v.speed>v.z+35&&v.speed>0
    const contacts=slow?[brake]:v.speed<15&&v.z> -34?[gas]:[]
    if(Math.abs(error)>.032)contacts.push({...pad,x:pad.x+Math.sign(error)*(radius-1)})
    if(contacts.length)await touch(contacts)
    await step(6)
    if(contacts.length)await release()
  }
  report.arrival=await state()
  assert.equal(await page.evaluate(()=>lf.action()),'Drop off')
  await snap('dropoff')
  await use()
  await page.waitForFunction(()=>lf.profile.balance===45)
  await press('pause');await saved()
  await page.reload();await press('start')
  const done=await state()
  assert.equal(done.balance,45)
  assert.ok(!done.job)
  report.finalBalance=done.balance
  assert.deepEqual(report.errors,[])
  console.log('PASS touch fare, rotation, offline passenger restore and one payment after reload',report.id)
}catch(error){
  console.error(await state().catch(()=>null),report.errors)
  await snap('failed')
  throw error
}finally{
  await browser.close()
  await writeFile(out+'/evidence.json',JSON.stringify(report,null,2))
}
