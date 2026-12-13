// A9. Real local service worker, independent origin and candidate release. Never touches a player save.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile, writeFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'

const dir = await mkdtemp(join(tmpdir(), 'ferry-pack-'))
let drop = false
let quota = false
async function pack(version) {
  await writeFile(join(dir,'index.html'), '<title>Harbor ' + version + '</title><script>window.historyLog=[];navigator.serviceWorker.onmessage=e=>window.historyLog.push(e.data)</script><script src="/boot.js"></script>')
  await writeFile(join(dir,'boot.js'), 'window.booted='+version)
  await writeFile(join(dir,'a.bin'), Buffer.alloc(2048,version))
  await writeFile(join(dir,'b.bin'), Buffer.alloc(1024,version))
  execFileSync(process.execPath,['scripts/pack.mjs',dir])
  return JSON.parse(await readFile(join(dir,'pack.json'),'utf8')).id
}
const first = await pack(1)
const server = createServer(async (req,res) => {
  const name = req.url==='/'?'index.html':req.url.slice(1)
  if (!['index.html','sw.js','boot.js','a.bin','b.bin'].includes(name)) {res.writeHead(404).end();return}
  if (name==='b.bin' && drop) {req.socket.destroy();return}
  let content = await readFile(join(dir,name))
  // Deterministic simulation of the browser denying required space at the storage estimate boundary.
  if (name==='sw.js' && quota) content = "navigator.storage.estimate=async()=>({usage:1,quota:1})\n"+content
  res.setHeader('content-type', name.endsWith('.js')?'text/javascript':name==='index.html'?'text/html':'application/octet-stream')
  res.setHeader('cache-control','no-store')
  res.end(content)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try {
  const origin = 'http://127.0.0.1:'+server.address().port
  browser = await chromium.launch({channel:process.env.CHANNEL || 'chrome'})
  console.log('Chrome',browser.version())
  const context = await browser.newContext()
  let page = await context.newPage()
  await page.goto(origin)
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready
    await new Promise((resolve,reject)=>{
      const request = indexedDB.open('last-ferry',1)
      request.onupgradeneeded = ()=>request.result.createObjectStore('local')
      request.onsuccess = ()=>{
        const tx=request.result.transaction('local','readwrite')
        tx.objectStore('local').put('fixture save','current')
        tx.oncomplete=resolve
        tx.onerror=reject
      }
    })
  })
  const wait = (status,detail='')=>page.waitForFunction(([status,detail])=>historyLog.some(m=>m.status===status && m.detail===detail),[status,detail],{timeout:10000})
  const update = ()=>page.evaluate(async()=>{window.historyLog=[]; await (await navigator.serviceWorker.getRegistration()).update()})
  await wait('ready')
  await page.evaluate(async()=>{
    const [key]=await caches.keys()
    const cache=await caches.open(key)
    await cache.put('/a.bin', new Response(new Uint8Array(2048).fill(9)))
    window.historyLog=[]
    navigator.serviceWorker.controller.postMessage({action:'verify'})
  })
  await wait('error','incomplete')
  await page.evaluate(()=>navigator.serviceWorker.controller.postMessage({action:'repair'}))
  await wait('ready')
  console.log('PASS equal-length corrupt bytes detected and repaired')
  const damage = path=>page.evaluate(async path=>{
    const [key]=await caches.keys()
    const cache=await caches.open(key)
    const old=await cache.match(path)
    const bytes=await old.arrayBuffer()
    await cache.put(path,new Response(new Uint8Array(bytes.byteLength).fill(32),{headers:old.headers}))
  },path)
  for (const path of ['/index.html','/boot.js']) {
    await damage(path)
    await context.setOffline(true)
    await page.reload()
    assert.match(await page.textContent('body'), /damaged.*Retry/s)
    assert.equal(await page.evaluate(()=>window.booted),undefined)
    await context.setOffline(false)
    await page.click('a')
    await page.waitForFunction(()=>window.booted===1)
    await context.setOffline(true)
    await page.reload()
    assert.equal(await page.evaluate(()=>window.booted),1)
    await context.setOffline(false)
    console.log('PASS damaged',path,'showed offline recovery, verified retry and offline relaunch')
  }
  const second = await pack(2)
  drop = true
  await update()
  await wait('error','incomplete')
  assert.deepEqual(await page.evaluate(()=>caches.keys()),['last-ferry-'+first])
  console.log('PASS dropped candidate retained',first)
  drop = false
  quota = true
  await update()
  await wait('error','quota')
  assert.deepEqual(await page.evaluate(()=>caches.keys()),['last-ferry-'+first])
  assert.equal(await page.evaluate(()=>historyLog.some(m=>m.status==='ready')),false)
  console.log('PASS quota fixture did not displace verified cache or declare Ready')
  await page.close()
  await context.setOffline(true)
  page = await context.newPage()
  await page.goto(origin)
  assert.equal(await page.title(),'Harbor 1')
  const saved = () => page.evaluate(()=>new Promise((resolve,reject)=>{
    const request = indexedDB.open('last-ferry',1)
    request.onerror=reject
    request.onsuccess=()=>{
      const read=request.result.transaction('local').objectStore('local').get('current')
      read.onsuccess=()=>resolve(read.result)
      read.onerror=reject
    }
  }))
  assert.equal(await saved(),'fixture save')
  await page.evaluate(async()=>{
    const [key]=await caches.keys()
    const cache = await caches.open(key)
    await cache.delete('/a.bin')
    navigator.serviceWorker.controller.postMessage({action:'verify'})
  })
  await wait('error','incomplete')
  await page.reload()
  assert.match(await page.textContent('body'), /incomplete.*Retry/s)
  console.log('PASS offline relaunch, eviction and recovery message')
  await context.setOffline(false)
  await page.reload()
  assert.match(await page.textContent('body'), /damaged.*Retry/s)
  assert.equal(await page.evaluate(()=>window.booted),undefined)
  console.log('PASS rejected incompatible replacement bytes during repair')
  await context.setOffline(true)
  // Restore the missing old bytes so the next navigation starts a known-good prior release.
  await page.evaluate(async()=>{
    const [key]=await caches.keys()
    await (await caches.open(key)).put('/a.bin', new Response(new Uint8Array(2048).fill(1)))
  })
  await page.reload()
  assert.equal(await page.title(),'Harbor 1')
  await context.setOffline(false)
  quota = false
  await update()
  await wait('waiting')
  assert.equal(await page.title(),'Harbor 1')
  await page.close()
  page = await context.newPage()
  await page.goto(origin)
  await page.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration()).active?.state==='activated')
  await page.reload()
  assert.equal(await page.title(),'Harbor 2')
  assert.equal(await saved(),'fixture save')
  assert.deepEqual(await page.evaluate(()=>caches.keys()),['last-ferry-'+second])
  console.log('PASS successful replacement after close',second)
} finally {
  await browser?.close()
  server.close()
}
