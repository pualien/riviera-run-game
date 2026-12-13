import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/sunday'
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
    const ready=()=>page.waitForFunction(()=>window.lf?.ready)
    async function story(){
      await click('pause');await click('im-page-Story')
    }
    async function park(){
      await page.evaluate(()=>{
        const v=lf.state.imperia
        Object.assign(v.car,{x:v.goal.x,z:v.goal.z,speed:0})
      })
      await step()
    }
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual')
    await ready()
    await click('start')
    await click('im-work');await click('im-page-Story');await shot('story')
    assert.ok(await page.locator('.story-tabs [aria-pressed=true]').evaluate(b=>getComputedStyle(b).color!==getComputedStyle(b).backgroundColor))
    await click('im-chapter-charts');await click('interact');await park();await click('interact')
    await story();await click('im-chapter-ride')
    await click('interact');await park();await click('interact')
    assert.ok((await state()).career.album.ride)
    for(const name of ['Logge di Santa Chiara','Piazza San Giovanni','Villa Grock','Spianata Borgo Peri']){
      await click('im-map')
      await page.locator('input[type="search"]').fill(name)
      await page.locator('.imp-results button').first().click()
      await page.locator('[data-imp="go"]').click()
      await step()
      if(name==='Villa Grock')await shot('tin')
      assert.equal(await page.locator('#offer').textContent(),'Open film tin',name)
      await click('interact')
    }
    assert.equal((await state()).career.album.found.length,4)
    await story();await click('im-page-Album');await shot('album');await click('im-jacket-lemon')
    await click('pause');await click('recover')
    const ending=touch?'quay':'theatre'
    await story();await click('im-chapter-'+ending)
    await park();await click('interact');await park();await click('interact')
    assert.equal((await state()).career.album.ending,ending)
    await story();await shot('ending');await click('im-screening');await shot('poster')
    await story();await click('im-page-Property')
    await click('im-purchase-0');await click('im-purchase-1');await shot('property')
    assert.deepEqual((await state()).career.album.properties,[0,1])
    await click('im-page-Districts');await click('im-trial-run')
    await shot('race')
    await click('pause')
    await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
    const before=await state()
    await page.reload();await ready();await shot('continue');await click('start')
    assert.deepEqual((await state()).career.album,before.career.album)
    await click('im-work');await click('im-cancel-trial')
    await story();await click('im-page-Districts');await click('im-trial-boat')
    await shot('boat')
    for(let i=0;i<4;i++)await park()
    assert.ok((await state()).career.album.best.boat)
    assert.deepEqual(errors,[])
    console.log(ending,'passed')
    await page.close()
  }
}finally{await browser.close()}
