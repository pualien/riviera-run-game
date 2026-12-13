import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {ground} from '../src/roads.ts'
const out=process.argv[2]||'output/playwright/cove'
const url='http://127.0.0.1:4173'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const ctx=await browser.newContext({hasTouch:true,viewport:{width:1366,height:768}})
const page=await ctx.newPage(),errors=[]
const report={checks:[],errors}
page.setDefaultTimeout(11000)
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text())})
const play=async()=>{await page.goto(url+'/?test&manual');await click('start');await advance(1)}
const advance=(n=1)=>page.evaluate(n=>lf.advance(n),n)
const click=(a)=>page.locator('[data-action="'+a+'"]').first().click()
const snap=(name)=>page.screenshot({path:out+'/'+name+'.jpg',quality:92})
const st=()=>page.evaluate(()=>lf.state)
const balance=()=>page.evaluate(()=>lf.profile.balance)
const use=async()=>{console.log('interaction',await page.evaluate(()=>lf.action()));await click('interact');await advance(3)}
const pos=async(x,z,heading=0)=>{
  await page.evaluate(p=>{Object.assign(lf.state.foot,p);lf.advance(2)},{x,y:ground(x,z),z,heading,speed:0})
  await page.keyboard.down('c');await advance(1);await page.keyboard.up('c')
}
const flush=()=>page.waitForFunction(()=>!lf.status.pending&&!lf.status.failed)
const pause=async()=>{await click('pause');await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')}
try{
  const pack=await (await page.request.get(url+'/pack.json')).json()
  report.build=pack.id
  await play()
  await page.evaluate(()=>{lf.fixture('handoff');lf.advance(1)})
  await use();await advance(77);await flush();await click('explore')
  await page.evaluate(()=>{lf.state.worldTick=100})
  await pos(-9.24,-193,-Math.PI/2)
  await snap('shuttle-stop');await use();assert.equal((await st()).shore.ride,true)
  await advance(825);await snap('shuttle')
  await use();await advance(551)
  assert.ok(!(await st()).shore.ride)
  assert.ok(Math.abs((await st()).foot.x+54)<.3)
  await use();await use();await advance(1450)
  assert.ok(Math.abs((await st()).foot.x+129)<.3)
  report.checks.push('office → Market → cove in two rides')
  await pos(-116,34,Math.PI);await snap('beach')
  await pos(-119,56,1.76)
  assert.equal((await st()).shore.lap,1)
  await page.keyboard.down('w');await advance(210);await page.keyboard.up('w')
  await snap('swim')
  await pos(-102,61)
  await pos(-92,48);await use()
  assert.ok((await st()).shore.swimBest>0)
  await pos(-111,54);await pause();await click('recover');await advance(4)
  assert.ok((await st()).foot.z<40)
  report.checks.push('swim, buoys, ladder and dry recovery')
  await pos(-12.2,178.76,-Math.PI/2)
  await use();await click('life-preview-marine');await snap('outfit')
  await click('life-buy');await flush();assert.equal(await balance(),75)
  assert.equal((await st()).life.outfit,'marine')
  report.checks.push('jacket')
  // Seed the open property, then take a circuit using the regular contract menu.
  await page.evaluate(()=>{lf.state.life.entries.push({id:'buy/boathouse',kind:'purchase',item:'boathouse',amount:0})})
  await pos(-102,-19);await use();await click('life-job-circuit');await advance()
  await pos(-12.2,189.88,-Math.PI/2);await use();await advance(3)
  const job=(await st()).life.job
  assert.equal(job.step,2)
  await pause();await click('offline')
  await page.waitForFunction(()=>document.querySelector('#pack')?.textContent==='Ready offline')
  const file=pack.files.find(f=>f.url.includes('/cove-')).url
  assert.ok(await page.evaluate(async ({name,file})=>(await caches.open('last-ferry-'+name)).delete(file),{name:pack.id,file}))
  await ctx.setOffline(true)
  await play()
  assert.equal((await st()).shore.enabled,false)
  assert.deepEqual((await st()).life.suspended,job)
  await pause();await click('life-guide');await snap('suspended')
  await ctx.setOffline(false);await play()
  assert.equal((await st()).shore.enabled,true)
  await pause();await click('life-guide');await click('life-resume-contract')
  assert.deepEqual((await st()).life.job,job)
  await pos(5,-196.82);await use();await flush()
  assert.equal(await balance(),235)
  await pause();await play()
  assert.equal(await balance(),235)
  assert.equal((await st()).life.job,null)
  assert.equal((await st()).life.outfit,'marine')
  report.checks.push('offline missing cove chunk, suspended circuit, base save, online restore, single final payment')
  assert.deepEqual(errors,[])
  await writeFile(out+'/cove.json',JSON.stringify(report,null,2))
  console.log(report)
}catch(e){
  console.log(report,await page.locator('#app').innerText())
  await snap('error')
  throw e
}finally{await browser.close()}
