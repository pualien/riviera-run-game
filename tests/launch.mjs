import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const path='output/playwright/launch'
  await mkdir(path,{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  const log=r=>[r.url().split('/').pop(),r.resourceType(),r.failure()?.errorText]
  const resources=[]
  page.on('requestfinished',r=>resources.push(['loaded',...log(r)]))
  page.on('requestfailed',r=>resources.push(['failed',...log(r)]))
  page.on('framenavigated',frame=>resources.push(['navigated',frame.url()]))
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('requestfailed',r=>errors.push(log(r)))
  for(const port of [5173,4173]){
    await page.goto('http://127.0.0.1:'+port+'/',{waitUntil:'networkidle'})
    const start=page.locator('[data-action=start]')
    await start.click()
    await page.keyboard.down('w')
    await page.locator('#action').waitFor({timeout:11000})
    await page.keyboard.up('w')
    await page.keyboard.press('e')
    await page.locator('#speed').waitFor()
    await page.keyboard.down('w')
    await page.waitForFunction(()=>Number(document.querySelector('#kmh').textContent)>25)
    await page.keyboard.up('w')
    await page.keyboard.down('Space')
    await page.waitForFunction(()=>document.querySelector('#kmh').textContent==='0')
    await page.keyboard.up('Space')
    await page.screenshot({path:path+'/'+port+'.jpg',quality:90})
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
    console.log(port,await page.evaluate(()=>[document.title,document.querySelector('canvas').getContext('webgl2').getError(),!!window.lf]))
    if(errors.length)console.log('Resource sequence',resources)
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
