import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/lunch'
await mkdir(dir,{recursive:true})
try{
  for(const touch of [true,false]){
    const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(15000)
    const snap=name=>page.screenshot({path:dir+'/'+(touch?'phone-':'')+name+'.jpg'})
    const step=()=>page.evaluate(()=>lf.advance(3))
    const press=async action=>{
      const b=page.locator('button[data-action="'+action+'"]:visible').first()
      if(touch)await b.tap()
      else await b.click()
      await step()
    }
    const use=async()=>{
      if(touch)return press('interact')
      await page.keyboard.down('e');await step();await page.keyboard.up('e');await step()
    }
    // Place at stops to exercise the actual prompts and menus independently of driving.
    const place=async(x,z)=>{
      await page.evaluate(([x,z])=>Object.assign(lf.state.city.foot,{x,z,speed:0,heading:-Math.PI/2}),[x,z])
      await step()
    }
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4196')+'/?test&manual')
    await page.waitForFunction(()=>window.lf?.ready)
    await press('alba-enter')
    await place(-8,-35);await use();await snap('market')
    await press('alba-job-lemons');await use()
    await place(3,92);await use()
    await place(-8,23);await use()
    await page.waitForFunction(()=>lf.profile.balance===75)
    await use();await snap('special')
    await press('alba-counter')
    await page.waitForFunction(()=>lf.profile.balance===25)
    await place(-5,24)
    await page.keyboard.press('c');await step();await snap('shop')
    await page.evaluate(()=>lf.state.city.health=50)
    await press('alba-map');await press('alba-eat')
    assert.deepEqual(await page.evaluate(()=>[lf.state.city.health,lf.state.city.packed]),[100,false])
    assert.deepEqual(errors,[])
    await page.close()
    console.log(touch?'Touch passed':'Desktop passed')
  }
}finally{await browser.close()}
