import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/ultra'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(/shader|webgl|texture/i.test(msg.text())&&msg.type()==='error')errors.push(msg.text())})
  const open=async query=>{
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual'+query)
    await page.waitForFunction(()=>window.lf?.ready)
  }
  const press=async action=>{
    await page.locator('button[data-action="'+action+'"]:visible').first().click()
    await page.evaluate(()=>lf.advance(0))
  }
  await open('')
  await press('start')
  await press('im-map')
  await page.locator('input[type="search"]').fill('Calata Cuneo')
  await page.locator('.imp-results button').first().click()
  await page.locator('[data-imp="go"]').click()
  await page.evaluate(()=>lf.advance(10))
  for(const ultra of [false,true]){
    await press('pause')
    await press('settings')
    await page.locator('[data-setting="ultra"]').setChecked(ultra)
    await press('close')
    await press('resume')
    assert.equal(await page.evaluate(()=>lf.info.ultra),ultra)
    assert.equal(await page.locator('#scene').evaluate(c=>c.width),ultra?1920:1280)
    const result=await page.evaluate(async()=>{
      const gl=document.querySelector('#scene').getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      const times=[]
      for(let i=0;i<36;i++){
        const start=performance.now()
        lf.advance(0)
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
        if(i>=6)times.push(performance.now()-start)
        await new Promise(requestAnimationFrame)
      }
      times.sort((a,b)=>a-b)
      return [ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),lf.info,times[15],times[28]]
    })
    console.log(result)
    await page.screenshot({path:dir+'/'+(ultra?'ultra':'adaptive')+'.png'})
    assert.deepEqual(errors,[])
  }
  await press('pause')
  await press('settings')
  for(const key of ['wet','dusk'])await page.locator('[data-setting="'+key+'"]').check()
  await press('close')
  await press('resume')
  await page.screenshot({path:dir+'/wet-dusk.png'})
  await page.setViewportSize({width:960,height:540})
  await page.waitForFunction(()=>document.querySelector('#scene').width===1440)
  await open('')
  assert.equal(await page.evaluate(()=>lf.info.ultra),true)
  await press('settings')
  await page.locator('[data-setting="ultra"]').uncheck()
  assert.equal(await page.locator('#scene').evaluate(c=>c.width),960)
  await open('&quality=ultra')
  assert.equal(await page.evaluate(()=>lf.info.ultra),true)
  await open('&low=1&quality=ultra')
  assert.equal(await page.evaluate(()=>lf.info.ultra),false)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
