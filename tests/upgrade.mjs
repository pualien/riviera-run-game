// Run the archived M1+ client and current build on a single origin. Only the
// old client files are intercepted. The same browser database survives reload.
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]||'output/playwright/upgrade'
await mkdir(out,{recursive:true})
const origin='http://127.0.0.1:4173'
const url=origin+'/?test&manual'
const browser=await chromium.launch({channel:'chrome'})
const ctx=await browser.newContext({serviceWorkers:'block'})
const page=await ctx.newPage(),errors=[]
page.setDefaultTimeout(15000)
page.on('pageerror',e=>errors.push(String(e)))
const old='releases/last-ferry-m1-plus-0.1.1.zip'
const read=name=>execFileSync('unzip',['-p',old,name],{maxBuffer:10*1024*1024})
const click=a=>page.locator('[data-action="'+a+'"]').first().click()
const saved=()=>page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
const status=()=>page.evaluate(()=>({id:lf.state.id,balance:lf.profile.balance,stamps:lf.profile.stamps,phase:lf.state.phase,actors:lf.state.actors.length}))
async function slot(n){
  await click('life-profiles');await click('life-slot-'+n)
  await Promise.all([page.waitForNavigation(),click('life-use-'+n)])
  await click('start')
}
try{
  const {id:build}=await (await page.request.get(origin+'/pack.json')).json()
  const files=new Set(execFileSync('unzip',['-Z1',old],{encoding:'utf8'}).split('\n'))
  await page.route(origin+'/**',async route=>{
    const f=new URL(route.request().url()).pathname.slice(1)||'index.html'
    if(!files.has(f))return route.abort()
    const contentType={js:'text/javascript',css:'text/css',html:'text/html',jpg:'image/jpeg',png:'image/png',json:'application/json',webmanifest:'application/manifest+json'}[f.split('.').pop()]||'application/octet-stream'
    await route.fulfill({contentType,body:read(f)})
  })
  await page.goto(url);await click('start')
  await page.evaluate(()=>{lf.fixture('handoff');lf.state.gates=['Market'];lf.advance(1)})
  await page.keyboard.press('e')
  await page.evaluate(()=>lf.advance(79))
  await click('explore');await click('pause');await saved()
  const before=await status()
  assert.equal(before.balance,125);assert.deepEqual(before.stamps,['Market'])
  await page.unrouteAll({behavior:'wait'})
  await page.goto(url);await click('start');await page.evaluate(()=>lf.advance(30))
  const restored=await status()
  assert.deepEqual(restored,before)
  await click('pause');await saved();await click('replay');await page.evaluate(()=>lf.advance(2))
  const replay=await status()
  assert.equal(replay.balance,125);assert.equal(replay.actors,9)
  await click('pause');await saved()
  await page.reload();await slot(2)
  const second=await status()
  assert.equal(second.balance,0);assert.deepEqual(second.stamps,[])
  await click('pause');await saved()
  // Damage only the most recent snapshot of the isolated second courier.
  await page.evaluate(async()=>{
    const db=await new Promise(resolve=>{const r=indexedDB.open('last-ferry-2');r.onsuccess=()=>resolve(r.result)})
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('local','readwrite')
      tx.objectStore('local').put({checksum:-1},'current')
      tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)
    })
    db.close()
  })
  await page.reload();await click('start')
  assert.deepEqual(await status(),second)
  await page.reload();await slot(1)
  assert.deepEqual(await status(),replay)
  assert.deepEqual(errors,[])
  const report={from:JSON.parse(read('pack.json')).id,build,before,restored,replay,second,recoveredSecond:true,errors}
  await writeFile(out+'/upgrade.json',JSON.stringify(report,null,2))
  console.log(report)
}finally{await browser.close()}
