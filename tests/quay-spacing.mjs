import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/quay-spacing/'+(process.argv[2]||'local')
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
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:5194')+'/?test&manual&quality=ultra')
    await page.waitForFunction(()=>window.lf?.ready)
    console.log(await page.locator('script[src*="index-"]').first().getAttribute('src'))
    await press('start');await step(3);await press('interact');await step(3)
    const shot=async name=>{
      await page.screenshot({path:dir+'/'+name+(touch?'-touch':'')+'.jpg',quality:94})
      assert.deepEqual(errors,[])
    }
    const pose=async (x,z,heading,time)=>{
      await page.evaluate(({x,z,heading,time})=>{
        const v=lf.state.imperia
        v.tick=Math.round(time*60)
        Object.assign(v.foot,{x,z,heading,speed:0})
        v.car={...v.car}
      },{x,z,heading,time})
      await step(1)
    }
    const lip=x=>1403.9-(x-2465)*.069
    const z=lip(2633)-1.04
    await pose(2633,z-2,Math.PI,12)
    await page.keyboard.down('w')
    for(let i=0;i<12;i++)await step(5)
    await page.keyboard.up('w')
    const p=await page.evaluate(()=>lf.state.imperia.foot)
    const gap=Math.hypot(p.x-2633,p.z-z)
    console.log(touch?'touch':'desktop',gap)
    assert.ok(Math.abs(gap-.68)<.01)
    await shot('stop')
    await pose(2631.65,1391.05,.48,180)
    await step(8);await shot('fisher')
    await pose(2634,lip(2634)-5,1.34,180)
    await step(8);await shot('conversation')
    await pose(2610.5,1372.51,1.74,2)
    for(let i=0;i<30;i++)await step(6)
    await shot('terrace')
    await page.close()
  }
}finally{await browser.close()}
