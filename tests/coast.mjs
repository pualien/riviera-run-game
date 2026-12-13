import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/coast'
await mkdir(dir,{recursive:true})
try{
  for(const touch of [true,false]){
    const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch})
    const errors=[]
    await page.addInitScript(()=>{
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.loop&&this.buffer?.numberOfChannels===2&&this.buffer.sampleRate===22050){
          window.stationStarted=this.buffer.getChannelData(0).some(sample=>Math.abs(sample)>.1)
        }
        return start.apply(this,args)
      }
    })
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(18000)
    const snap=n=>page.screenshot({path:dir+'/'+(touch?'phone-':'')+n+'.jpg'})
    const step=(n=2)=>page.evaluate(n=>lf.advance(n),n)
    const flush=()=>page.waitForFunction(()=>!lf.status.pending&&!lf.status.failed)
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
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4196')+'/?test&manual')
    await page.waitForFunction(()=>window.lf?.ready)
    await press('start')
    if(touch){await press('pause');await snap('pause');await press('atlas')}
    else await page.keyboard.press('m')
    await snap('map');await press('mark-ferry');await snap('route')
    assert.equal(await page.evaluate(()=>lf.state.pin),'ferry')
    if(touch){
      await page.setViewportSize({width:844,height:390});await step();await snap('wide')
      await page.setViewportSize({width:390,height:844});await step()
    }
    await press('pause');await press('tune');await press('station-2');await snap('radio');await press('resume')
    await page.evaluate(()=>lf.fixture('fork'));await step(10)
    await page.waitForFunction(()=>window.stationStarted)
    await page.evaluate(()=>lf.fixture('handoff'));await use();await step(90);await flush()
    await press('explore')
    await page.evaluate(()=>{Object.assign(lf.state.foot,{x:-7.1,z:112.48,y:0,speed:0});lf.advance(1)})
    await use();await flush()
    assert.ok(await page.evaluate(()=>lf.state.life.entries.some(e=>e.id==='mail/send/0')))
    await press('pause');await press('atlas')
    assert.ok(await page.locator('[data-action="mark-launch"]').isVisible())
    await page.locator('[data-action="mark-launch"]').scrollIntoViewIfNeeded()
    await snap('timetable');await press('close')
    await press('pause');await press('challenges');await snap('record');await press('close')
    await press('pause');await press('alba-enter');await step(5)
    assert.equal(await page.evaluate(()=>lf.state.city.mail),0)
    await snap('city');await press('alba-map');await press('atlas');await snap('island')
    await press('close')
    await page.evaluate(()=>{
      const c=lf.state.city,p=c.street.people[0]
      Object.assign(c.foot,{x:p.x,z:p.z+.8,speed:0})
      lf.advance(1)
    })
    await use();await flush()
    assert.equal(await page.evaluate(()=>lf.profile.balance),160)
    // A previous fare plus today's reel unlock the paired reward.
    await page.evaluate(()=>lf.state.life.entries.push({id:'alba/fare/test',kind:'alba',amount:45}))
    await press('pause');await flush();await press('challenges');await press('claim-courier')
    await flush()
    assert.equal(await page.evaluate(()=>lf.profile.balance),265)
    assert.equal(await page.locator('[data-action="claim-courier"]').count(),0)
    await press('close')
    await press('pause');await page.waitForFunction(()=>document.querySelector('#status').textContent==='Saved on this device')
    await page.reload();await press('start')
    assert.equal(await page.evaluate(()=>lf.state.city.mail),undefined)
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('last-ferry/preferences')).station),2)
    assert.deepEqual(errors,[])
    await page.close()
    console.log(touch?'Touch passed':'Desktop passed')
  }
}finally{await browser.close()}
