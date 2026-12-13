import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const width of [1366,390]){
    const page=await browser.newPage({viewport:{width,height:800},hasTouch:width<600})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('requestfailed',r=>{if(!r.url().endsWith('.mp4'))errors.push(r.url())})
    await page.goto('http://127.0.0.1:5173/docs/intersection/compare.html')
    const slider=page.getByRole('slider')
    await slider.press('ArrowLeft')
    assert.equal(await slider.inputValue(),'41')
    const buttons=page.locator('nav').first().getByRole('button')
    assert.equal(await buttons.count(),8)
    for(let i=0;i<8;i++){
      await buttons.nth(i).click()
      await page.waitForFunction(()=>[...document.images].every(img=>img.complete&&img.naturalWidth>0))
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    }
    for(let i=0;i<10;i++){
      await page.selectOption('#right',{index:i})
      await page.waitForFunction(()=>document.querySelector('#after').complete&&document.querySelector('#after').naturalWidth>0)
    }
    for(const key of ['Drive','Walk','Waterfront']){
      await page.getByRole('button',{name:key,exact:true}).click()
      await page.waitForFunction(()=>document.querySelector('video').currentTime>.08)
    }
    assert.deepEqual(errors,[])
    console.log('PASS',width,'8 views, 10 stages, keyboard slider and 3 clips')
    await page.close()
  }
}finally{await browser.close()}
