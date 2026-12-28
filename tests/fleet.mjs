import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/fleet'
await mkdir(dir,{recursive:true})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:880,height:550},hasTouch:touch})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const shot=name=>page.screenshot({path:dir+'/'+name+'.jpg'})
    const click=async key=>{
      const b=page.locator('[data-action="'+key+'"]:visible').first()
      if(touch)await b.tap()
      else await b.click()
    }
    const step=n=>page.evaluate(n=>lf.advance(n),n)
    const ready=()=>page.waitForFunction(()=>window.lf?.ready)
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual')
    await ready()
    await click('start')
    await step(2)
    if(touch){
      await click('pause')
      await click('settings')
      await page.locator('[data-setting="cockpit"]').tap()
      await click('close')
      await click('resume')
      await step(1)
      assert.ok(await page.locator('#app.first-person').count())
      await shot('mobile-driver')
    }else{
      await page.keyboard.press('v')
      await step(1)
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('last-ferry/preferences')).cockpit),true)
      await shot('driver')
      await page.keyboard.press('v')
      await step(1)
    }
    const menu=async()=>{await click('pause');await click('im-fleet')}
    const start=await page.evaluate(()=>({...lf.state.imperia.car}))
    await menu()
    const ids=await page.locator('.fleet button').evaluateAll(bs=>bs.map(b=>b.dataset.action.slice(8)))
    assert.equal(new Set(ids).size,24)
    await page.locator('.fleet img').first().evaluate(img=>img.decode())
    await shot(touch?'mobile':'vehicles')
    for(const id of touch?['utility']:ids){
      await click('im-ride-'+id)
      // Each land vehicle needs the same clear approach. Chaining right
      // turns across selections drives the third car into the beachfront.
      if(ids.indexOf(id)<8||['road','mtb','town','cargo'].includes(id))
        await page.evaluate(start=>Object.assign(lf.state.imperia.car,start),start)
      await step(1)
      assert.equal(await page.evaluate(()=>lf.state.imperia.vehicle),id)
      await page.keyboard.down('d')
      await page.keyboard.down('w')
      await step(32)
      await page.keyboard.up('w')
      await page.keyboard.up('d')
      assert.ok(await page.evaluate(()=>lf.state.imperia.steer>0))
      const speed=await page.evaluate(()=>lf.state.imperia.car.speed)
      console.log(id,speed)
      assert.ok(speed>0)
      await shot(touch?'mobile-flight':id)
      if(!touch){
        await page.keyboard.press('v')
        await step(1)
        assert.ok(await page.locator('#app.first-person').count())
        await shot('seat-'+id)
        await page.keyboard.press('v')
        await step(1)
        assert.equal(await page.locator('#app.first-person').count(),0)
      }
      await menu()
    }
    await page.reload()
    await ready()
    assert.equal(await page.evaluate(()=>lf.state.imperia.vehicle),'utility')
    await click('start')
    await step(2)
    await click('interact')
    await step(2)
    assert.equal(await page.evaluate(()=>lf.state.imperia.vehicle),undefined)
    await menu()
    await click('im-ride-lampo')
    await step(1)
    assert.equal(await page.evaluate(()=>lf.state.imperia.vehicle),undefined)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
