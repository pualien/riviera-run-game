import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/materials'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
  const step=n=>page.evaluate(n=>lf.advance(n),n)
  async function shot(name){
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:95})
    assert.deepEqual(errors,[])
  }
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&quality=ultra')
  await page.waitForFunction(()=>window.lf?.ready)
  await press('start');await step(3);await press('interact');await step(3)

  const views=[
    ['street',2622,1386.7,1.5],['wall',2626,1371,-.23],['beach',835,2653,2.41],['city',2385,1148,0]
  ]
  async function weather(showers){
    await press('pause');await press('settings')
    await page.locator('[data-setting="showers"]').setChecked(showers)
    await press('close');await press('resume');await step(1)
  }
  for(const [phase,tick] of [['dry',120],['rain',150],['drying',1062],['clear',2350]]){
    if(phase==='rain'||phase==='drying')await weather(phase==='rain')
    for(const [index,[name,x,z,heading]] of views.entries()){
      await page.evaluate(({x,z,heading,tick})=>{
        const v=lf.state.imperia
        v.tick=tick
        Object.assign(v.foot,{x,z,heading,speed:0})
        v.car={...v.car}
      },{x,z,heading,tick:tick+index*3})
      await step(3)
      await shot(name+'-'+phase)
    }
  }
}finally{await browser.close()}
