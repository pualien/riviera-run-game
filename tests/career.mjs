import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/career'
await mkdir(dir,{recursive:true})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1100,height:670},hasTouch:touch})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(16000)
    const shot=name=>page.screenshot({path:dir+'/'+(touch?'phone-':'')+name+'.jpg'})
    const step=(n=2)=>page.evaluate(n=>lf.advance(n),n)
    async function click(key){
      const b=page.locator('[data-action="'+key+'"]:visible').first()
      if(touch)await b.tap()
      else await b.click()
      await step()
    }
    const state=()=>page.evaluate(()=>lf.state.imperia)
    async function drive(key,n){
      await page.keyboard.down(key);await step(n);await page.keyboard.up(key)
    }
    const ready=()=>page.waitForFunction(()=>window.lf?.ready)
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual')
    await ready()
    await click('start')
    await shot('marina')
    await click('im-work');await shot('dispatch')
    await click('im-job-delivery');await click('interact')
    assert.ok((await state()).career.job.loaded)
    await shot('job')
    // Isolate handoff checks from driving by parking at each selected marker.
    async function arrive(){
      await page.evaluate(()=>{
        const v=lf.state.imperia
        Object.assign(v.car,{x:v.goal.x,z:v.goal.z,speed:0})
      })
      await step();await click('interact')
    }
    await arrive()
    assert.equal((await state()).career.cash,220)
    await click('im-work');await click('im-job-taxi')
    await arrive();await arrive()
    assert.equal((await state()).career.cash,395)
    await click('im-map')
    await page.locator('input[type="search"]').fill('Borgo Marina')
    await page.locator('.imp-results button').first().click()
    await page.locator('[data-imp="go"]').click()
    await step()
    await click('interact')
    await drive('Space',14);assert.ok((await state()).jump);await step(45)
    await click('im-work');await click('im-enter')
    await shot('garage')
    await drive('w',66)
    await click('im-work');await click('im-buy-rosso')
    assert.equal((await state()).career.cash,195)
    await shot('counter');await click('im-leave');await click('pause')
    await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
    await page.reload();await ready();await click('start')
    assert.deepEqual((await state()).career.owned,['rosso'])
    await click('pause');await click('im-fleet');await click('im-ride-utility')
    await drive('z',310);assert.equal((await state()).altitude,0)
    await drive('q',100);assert.ok((await state()).altitude>12)
    await shot('flight')
    await click('interact')
    await click('pause');await click('im-fleet');await click('im-ride-speed')
    await page.evaluate(()=>Object.assign(lf.state.imperia.car,{x:835,z:2676,speed:0,heading:0}))
    await step()
    await shot('dock')
    assert.match(await page.locator('#offer').textContent(),/Dock/)
    await click('interact');assert.equal((await state()).vehicle,undefined)
    await click('interact')
    await page.evaluate(()=>Object.assign(lf.state.imperia.foot,{x:835,z:2654,heading:Math.PI}))
    await page.keyboard.press('c');await step()
    await drive('w',45)
    assert.ok((await state()).swimming)
    await shot('swim')
    await drive('w',260)
    await shot('open-water')
    await click('pause');await click('recover')
    await click('pause');await click('settings')
    await page.locator('[data-setting="cycle"]').setChecked(true)
    await click('close');await click('resume')
    await page.evaluate(()=>lf.state.imperia.tick=43200)
    await step()
    assert.equal(await page.evaluate(()=>lf.state.dusk),true)
    await shot('night')
    await page.evaluate(()=>{
      const v=lf.state.imperia
      v.tick=10800
      v.career.speeding=179
      Object.assign(v.car,{x:805,z:2597.4,heading:Math.PI/2,speed:25})
    })
    await step()
    assert.ok((await state()).career.patrol)
    await drive('Space',120)
    await shot('patrol')
    await step(320)
    assert.equal((await state()).career.patrol,undefined)
    assert.equal((await state()).career.cash,145)
    console.log(touch?'Touch':'Desktop',await page.evaluate(()=>lf.info.draw))
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
