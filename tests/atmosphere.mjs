import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/atmosphere/'+(process.argv[2]||'local')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
    const step=n=>page.evaluate(n=>lf.advance(n),n)
    async function shot(name){
      await page.screenshot({path:dir+'/'+(touch?'touch-':'')+name+'.jpg',quality:95})
      assert.deepEqual(errors,[])
    }
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual'+(touch?'&low=1':'&quality=ultra'))
    await page.waitForFunction(()=>window.lf?.ready,null,{timeout:120000})
    console.log(await page.locator('script[type=module]').first().getAttribute('src'))
    await press('start');await step(3);await press('interact');await step(3)


    async function setting(key,value){
      await press('pause');await press('settings')
      await page.locator('[data-setting="'+key+'"]').setChecked(value)
      await press('close');await press('resume');await step(1)
    }
    await setting('cycle',true)
    async function pose(hour,x,z,heading){
      await page.evaluate(({hour,x,z,heading})=>{
        const v=lf.state.imperia
        v.tick=Math.round(((hour+15)%24)*3600)
        Object.assign(v.foot,{x,z,heading,speed:0})
        v.car={...v.car}
      },{hour,x,z,heading})
      for(let i=0;i<8;i++)await step(1)
    }
    for(const [name,hour] of [['clear',11.5],['front',11.99],['rain',12.5],['sunset',17.87],['blue',19.1],['night',21],['wet',21.8]]){
      await pose(hour,2622,1386.7,-1.47)
      await shot(name)
    }
    await pose(5.8,812,2592,1.31);await shot('dawn')
    await setting('cycle',false)
    await setting('dusk',true)
    await setting('wet',true)
    await pose(9,2622,1386.7,1.5);await shot('manual')
    await page.close()
  }
}finally{await browser.close()}
