import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/quay-people/'+(process.argv[2]||'local')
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
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:5194')+'/?test&manual'+(touch?'&low=1':'&quality=ultra'))
    await page.waitForFunction(()=>window.lf?.ready,null,{timeout:120000})
    console.log(await page.locator('script[type=module]').first().getAttribute('src'))
    await press('start');await step(3);await press('interact');await step(3)
    async function setting(key,value){
      await press('pause');await press('settings')
      await page.locator('[data-setting="'+key+'"]').setChecked(value)
      await press('close');await press('resume');await step(1)
    }

    async function pose(name,time,x,z,heading){
      await page.evaluate(({time,x,z,heading})=>{
        const v=lf.state.imperia
        v.tick=Math.round(time*60)-5
        Object.assign(v.foot,{x,z,heading,speed:0})
        v.car={...v.car}
      },{time,x,z,heading})
      for(let i=0;i<5;i++)await step(1)
      await shot(name)
    }
    for(const [name,time] of [['deck',1],['lift',5.5],['land',10],['sort',14],['return',26]]){
      await pose(name,time,2621,1387.5,2.38)
    }
    await pose('winch',6.5,2628,1387.3,-2.36)
    await pose('counter',14,2626.7,1391.45,.03)
    await pose('chat',.65,2637.2,1386.35,2.7)
    assert.ok(await page.getByText('Sono appena rientrate.',{exact:false}).first().isVisible())
    await pose('exit',5.65,2615.8,1372.6,-.38)
    await pose('enter',23.35,2627.4,1372,-.32)
    await pose('inside',25,2627.4,1372,-.32)
    await setting('showers',true)
    await pose('rain',2,2637.2,1386.35,2.7)
    await pose('walk',1,2628,1386.7,1.52)
    await pose('cascione',3,366,2595,-2.28)
    await pose('marina',2,810,2592,1.18)
    await setting('reduced',true)
    await pose('reduced',3,2637.2,1386.35,2.7)
    await setting('showers',false)
    await pose('clear',3,2637.2,1386.35,2.7)
    await page.close()
  }
}finally{await browser.close()}
