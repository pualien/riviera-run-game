import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const root=process.env.BASE_URL||'http://127.0.0.1:4188'
const folder='output/playwright/alba'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[]
async function run(touch=false){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1366,height:768},hasTouch:touch})
  page.setDefaultTimeout(13000)
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text())}})
  const snap=id=>page.screenshot({path:folder+'/'+(touch?'phone-':'')+id+'.jpg',quality:90})
  const press=async action=>{
    const button=page.locator('button[data-action="'+action+'"]:visible').first()
    if(touch)await button.tap()
    else await button.click()
  }
  const advance=n=>page.evaluate(n=>lf.advance(n),n)
  const key=async (k,n)=>{await page.keyboard.down(k);await advance(n);await page.keyboard.up(k);await advance(1)}
  const use=async()=>{if(touch){await press('interact');await advance(2)}else await key('e',1)}
  const ready=()=>page.waitForFunction(()=>window.lf?.ready)
  const city=()=>page.evaluate(()=>lf.state.city)
  await page.goto(root+'/?test&manual')
  await ready()
  await snap('launch')
  await press('alba-enter')
  await advance(6)
  await snap('quay')
  console.log(touch?'Phone':'Desktop',await page.evaluate(()=>[lf.action(),document.querySelector('#objective').textContent,lf.info.draw.calls]))
  assert.equal(await page.evaluate(()=>lf.action()),'Drive Lampo')
  await use()
  assert.equal((await city()).driving,0)
  await snap('car')
  if(touch)await press('alba-map')
  else await page.keyboard.press('m')
  await press('alba-jobs')
  await snap('jobs')
  await press('alba-job-taxi')
  await advance(5)
  assert.equal((await city()).job.kind,'taxi')
  if(touch){
    const button=await page.locator('#gas').boundingBox()
    assert.ok(button)
    const session=await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:button.x+10,y:button.y+12}]})
    await advance(85)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else await key('w',85)
  assert.ok((await city()).cars[0].z<82)
  await snap('approach')
  await press('pause')
  await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
  const before=await city()
  await page.reload();await ready();await press('start')
  assert.deepEqual(await city(),before)
  await advance(2)
  if(touch){
    await page.setViewportSize({width:844,height:390})
    await advance(4);await snap('landscape')
    await page.close()
    return
  }
  const place=async(x,z,heading,drive=-1)=>{
    await page.evaluate(({x,z,heading,drive})=>{
      const c=lf.state.city
      c.driving=drive
      Object.assign(c.cars[drive]??c.foot,{x,z,heading,speed:0})
    },{x,z,heading,drive})
    await key('c',1)
  }
  await place(3,59,0,0);await use()
  assert.equal((await city()).job.stage,1)
  await place(-3,23,Math.PI,0);await use()
  await page.waitForFunction(()=>lf.profile.balance===35)
  await place(-8,51,-1.57)
  await use();await snap('garage')
  await press('alba-paint-0');await advance(1)
  await place(0,-33,1.57)
  await snap('fort')
  await place(18,-33,1.57)
  assert.equal((await city()).wanted,3)
  await advance(15);await snap('pursuit')
  await press('alba-map');await press('alba-surrender')
  await advance(5)
  assert.equal((await city()).arrests,1)
  await place(-8,5,-1.57);await use();await press('alba-box');await advance(5);await snap('bout')
  for(let i=0;i<5;i++){await use();await advance(26)}
  await page.waitForFunction(()=>lf.profile.balance===55)
  await press('alba-map');await press('alba-return');await advance(3)
  assert.equal((await city()).active,false)
  assert.equal(await page.evaluate(()=>lf.state.tick),0)
  await snap('returned')
  await page.close()
}
// Cold launch through the public UI, with no simulation hooks or fixtures.
async function live(){
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
  const offer=label=>page.waitForFunction(label=>document.querySelector('#offer')?.textContent===label,label)
  await page.goto(root+'/')
  await press('alba-enter')
  await offer('Drive Lampo')
  await page.keyboard.press('e')
  await offer('Exit Lampo')
  await page.keyboard.press('m')
  await press('alba-jobs')
  await press('alba-job-fare')
  await offer('Pick up')
  await page.keyboard.press('e')
  await page.waitForFunction(()=>document.querySelector('#objective').textContent.includes('Fish market'))
  const sample=await page.evaluate(async()=>{
    const gl=document.querySelector('canvas').getContext('webgl2')
    const gpu=gl.getExtension('WEBGL_debug_renderer_info')
    const now=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const times=[]
    let previous=await now()
    for(let i=0;i<150;i++){
      const mark=await now()
      times.push(mark-previous)
      previous=mark
    }
    return {gpu:gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):'Unknown',frames:times.length,p95:times.sort((a,b)=>a-b)[142]}
  })
  await page.keyboard.down('w')
  await page.waitForFunction(()=>Number(document.querySelector('#kmh').textContent)>15)
  await page.keyboard.up('w')
  await press('pause')
  await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
  await press('offline')
  await page.waitForFunction(()=>document.querySelector('#pack')?.textContent==='Ready offline')
  await page.context().setOffline(true)
  await page.reload()
  await press('start')
  await page.waitForFunction(()=>document.querySelector('#objective').textContent.includes('Fish market'))
  await page.waitForFunction(()=>document.querySelector('#direction').textContent.includes('drop-off'))
  await page.screenshot({path:folder+'/offline.jpg',quality:90})
  console.log('Live fare and offline reload',sample)
  await writeFile(folder+'/live.json',JSON.stringify({...sample,version:browser.version(),viewport:page.viewportSize(),offline:true},null,2))
  await page.close()
}
try{
  if(!process.argv.includes('--live')){await run();await run(true)}
  await live()
  assert.deepEqual(errors,[])
  console.log('Porto Alba browser checks passed')
}finally{await browser.close()}
