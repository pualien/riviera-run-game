import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir, writeFile} from 'node:fs/promises'

// Synthetic conditions test policy and recovery, never use these timings as a performance sample.
const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/graphics'
const report={browser:browser.version(),viewport:'960x540',errors:[],scales:[]}
await mkdir(dir,{recursive:true})
try {
  const page=await browser.newPage({viewport:{width:960,height:540}})
  page.on('pageerror',err=>report.errors.push(err.message))
  report.build=(await (await page.request.get(origin+'/pack.json')).json()).id
  await page.addInitScript(()=>{
    if(location.search.includes('unsupported')){
      const context=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(id,...args){
        return id==='webgl2'?null:context.call(this,id,...args)
      }
    } else {
      const raf=window.requestAnimationFrame.bind(window)
      let last=-1,stamp=100
      window.testInterval=50
      window.requestAnimationFrame=callback=>raf(now=>{
        if(last!==now){last=now;stamp+=window.testInterval}
        callback(stamp)
      })
    }
  })
  await page.goto(origin+'/?unsupported')
  await page.getByText('Riviera Run needs WebGL 2.',{exact:false}).waitFor()
  await page.getByRole('button',{name:'Retry'}).waitFor()
  report.noContextMessage=true
  await page.screenshot({path:dir+'/unsupported.jpg'})
  await page.goto(origin+'/?test&renderer=webgl')
  await page.waitForFunction(()=>window.lf?.ready)
  await page.click('[data-action=settings]')
  await page.locator('[data-setting=diagnostics]').check()
  await page.keyboard.press('Escape')
  await page.click('[data-action=start]')
  const record=()=>page.evaluate(()=>{
    const canvas=document.querySelector('#scene')
    const gl=canvas.getContext('webgl2')
    return {interval:window.testInterval,scale:lf.status.scale,width:canvas.width,
            ticks:lf.state.worldTick,glError:gl.getError(),drawCalls:lf.info.draw.calls}
  })
  report.scales.push(await record())
  await page.waitForFunction(()=>lf.status.scale<=.76)
  report.scales.push(await record())
  await page.evaluate(()=>window.testInterval=16)
  await page.waitForFunction(()=>lf.status.scale>=.79)
  report.scales.push(await record())
  const [start,lower,back]=report.scales
  assert.ok(lower.width<start.width && back.width>lower.width)
  assert.ok(report.scales.every(s=>s.glError===0 && s.drawCalls>0))
  assert.ok(back.ticks>lower.ticks)
  await page.click('#pause')
  await page.click('[data-action=settings]')
  const summary=page.locator('#frame-summary')
  report.diagnostics=await summary.innerText()
  assert.match(report.diagnostics,/In progress.*50.0 ms p95/)
  await page.locator('[data-setting=diagnostics]').uncheck()
  assert.ok(await summary.isHidden())
  await page.locator('[data-setting=diagnostics]').check()
  assert.match(await summary.innerText(),/Play for 10 minutes/)
  await page.keyboard.press('Escape')
  await page.click('[data-action=resume]')
  await page.evaluate(()=>document.querySelector('#scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.getByText('Graphics interrupted.',{exact:false}).waitFor()
  assert.equal(await page.evaluate(()=>lf.playing),false)
  report.contextLossPaused=true
  await page.getByRole('button',{name:'Retry'}).click()
  await page.waitForFunction(()=>window.lf?.ready)
  await page.locator('[data-action=start]').waitFor()
  report.retryRendered=await page.evaluate(()=>lf.info.draw.calls>0)
  assert.ok(report.retryRendered)
  assert.deepEqual(report.errors,[])
  await writeFile(dir+'/graphics.json',JSON.stringify(report,null,2))
  console.log(report)
} finally { await browser.close() }
