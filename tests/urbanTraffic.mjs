import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const dir='output/playwright/urban-traffic/'+(process.argv[2]||'local')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:5194')+'/?test&manual'+(touch?'&low=1':'&quality=ultra'))
    await page.waitForFunction(()=>window.lf?.ready,null,{timeout:120000})
    console.log(await page.locator('script[type=module]').first().getAttribute('src'))
    for(const action of ['start','interact']){
      await page.locator('button[data-action="'+action+'"]:visible').first().click()
      await page.evaluate(()=>lf.advance(3))
    }
    const shot=name=>page.screenshot({path:dir+'/'+(touch?'touch-':'')+name+'.jpg',quality:94})
    const parked=await page.evaluate(()=>{
      const v=lf.state.imperia
      v.car={...v.car}
      Object.assign(v.foot,{x:2624,z:1378,heading:.76,speed:0})
      lf.advance(1)
      for(let i=0;i<20&&!v.quayTraffic[2].wait;i++)lf.advance(45)
      return v.quayTraffic[2]
    })
    console.log(touch?'touch':'desktop',parked.x,parked.wait)
    assert.ok(parked.wait&&parked.braking&&parked.speed===0)
    await shot('bay')
    const left=await page.evaluate(()=>{lf.advance(880);return lf.state.imperia.quayTraffic[2].x})
    assert.ok(left<parked.x-12)
    await page.evaluate(()=>{
      const v=lf.state.imperia
      Object.assign(v.foot,{x:2609,z:1389,heading:-.69,speed:0})
      v.car={...v.car,x:2400,z:1380}
      v.quayWalk=0
      v.delivery=122
      v.deliverySpeed=0
      delete v.quayTraffic
      lf.advance(610)
    })
    await shot('crossing')
    const waiting=await page.evaluate(()=>{
      lf.advance(280)
      return lf.state.imperia.quayTraffic[0]
    })
    assert.ok(waiting.braking&&waiting.speed===0&&waiting.x<2602)
    await shot('yield')
    await page.evaluate(()=>{
      const v=lf.state.imperia
      lf.advance(200)
      if(v.quayTraffic[0].x<=2601)throw Error('Traffic did not resume')
      v.car={...v.car}
      Object.assign(v.foot,{x:2572,z:1381.7,heading:-.03})
      delete v.quayTraffic
      v.delivery=122
      lf.advance(1)
      for(let i=0;i<60&&!v.quayTraffic[3].wait;i++)lf.advance(10)
      if(!v.quayTraffic[3].wait)throw Error('No scooter at the bay')
      lf.advance(v.quayTraffic[3].wait-80)
      lf.advance((48-v.tick%48)%48)
    })
    await shot('scooter')
    for(const [name,tick] of [['green',120],['amber',380],['red',460]]){
      await page.evaluate(tick=>{
        const v=lf.state.imperia
        v.car={...v.car}
        Object.assign(v.foot,{x:2772,z:570,heading:-3.03,speed:0})
        v.tick=tick
        lf.advance(3)
      },tick)
      await shot(name)
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
