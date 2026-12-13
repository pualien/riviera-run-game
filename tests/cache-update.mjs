// Run after npm run build. Simulate a Pages subpath and a deployment while
// playing, without writing to dist or touching the player's browser profile.
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const scope='/riviera-run-game/'
const pack=JSON.parse(await readFile('dist/pack.json','utf8'))
let next=false,requests=0
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname
  const file=path.slice(scope.length)||'index.html'
  if(!path.startsWith(scope)||!['sw.js','pack.json',...pack.files.map(f=>f.url.slice(1))].includes(file)){
    res.writeHead(404).end();return
  }
  let bytes=await readFile('dist/'+file)
  if(file==='sw.js'&&next)bytes=bytes.toString().replace(pack.id,'nextversion')
  if(file==='imperia.bin')requests++
  res.setHeader('content-type',file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'application/octet-stream')
  res.setHeader('cache-control','no-store')
  res.end(bytes)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
  const url='http://127.0.0.1:'+server.address().port+scope
  browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const page=await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
  const tap=action=>page.locator('[data-action="'+action+'"]:visible').first().tap()
  const ready=()=>page.waitForFunction(()=>navigator.serviceWorker.controller&&document.querySelector('[data-action=start]'))
  page.on('pageerror',err=>console.error(err.message))
  await page.goto(url+"?test&manual")
  await ready()
  await page.evaluate(async()=>{
    localStorage.setItem('test-pref','kept')
    await caches.open('another-game')
  })
  await tap('start')
  next=true
  await page.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update()})
  await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting)
  assert.equal(await page.locator('[data-action=pause]:visible').count(),1)
  await Promise.all([page.waitForEvent('load'),tap('pause')])
  await ready()
  assert.match(await page.locator('[data-action=start]').innerText(),/Continue/i)
  const keys=()=>page.evaluate(()=>caches.keys())
  assert.deepEqual((await keys()).sort(),['another-game','riviera-run:'+scope+':nextversion'])
  console.log('PASS automatic switch after pause save, separate cache preserved')
  await tap('settings')
  const before=requests
  await tap('refresh-pack')
  await page.waitForURL(url)
  await ready()
  assert.ok(requests>before)
  assert.equal(await page.evaluate(()=>localStorage.getItem('test-pref')),'kept')
  assert.match(await page.locator('[data-action=start]').innerText(),/Continue/i)
  console.log('PASS refresh redownloaded game files and kept progress')
  await context.setOffline(true)
  await tap('settings')
  await tap('refresh-pack')
  await page.getByText('Retry',{exact:true}).waitFor()
  await page.getByText('Back to game').tap()
  await ready()
  assert.match(await page.locator('[data-action=start]').innerText(),/Continue/i)
  console.log('PASS offline retry retained the working game')
  await context.setOffline(false)
  const recovery=await context.newPage()
  await recovery.goto(url+'refresh.html')
  next=false
  await recovery.locator('button').tap()
  await recovery.getByText('Close other Riviera Run windows and retry.').waitFor()
  assert.ok((await keys()).some(k=>k.endsWith('nextversion')))
  await page.close()
  await recovery.locator('button').tap()
  await recovery.waitForURL(url)
  await recovery.waitForFunction(()=>document.querySelector('[data-action=start]'))
  assert.match(await recovery.locator('[data-action=start]').innerText(),/Continue/i)
  assert.deepEqual((await recovery.evaluate(()=>caches.keys())).sort(),['another-game','riviera-run:'+scope+':'+pack.id])
  console.log('PASS second tab protected and standalone recovery switched versions')
}finally{
  await browser?.close()
  server.close()
}
