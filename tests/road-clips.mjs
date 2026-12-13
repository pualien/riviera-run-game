// A10 participant stimuli. A fixed game clock produces reproducible muted clips.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { routePilot } from './pilot.mjs'

const origin = process.env.BASE_URL || 'http://127.0.0.1:4173'
const browser = await chromium.launch({channel:process.env.CHANNEL || 'chrome',args:['--enable-unsafe-swiftshader']})
const out = 'output/playwright/study'
await mkdir(out,{recursive:true})
const report = { browser:browser.version(), clips:[], errors:[] }
async function clip(label, route, start) {
  const page = await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',err=>report.errors.push(err.message))
  await page.goto(origin+'/?test&manual')
  await page.waitForFunction(()=>window.lf?.ready,undefined,{timeout:60000})
  const pack = await page.evaluate(async ()=>(await (await fetch('/pack.json')).json()).id)
  await page.locator('[data-action=start]').click()
  // Suppress overlays only. Preserve world geometry, markings, clock and actors.
  await page.addStyleTag({content:'#app,output{visibility:hidden!important}'})
  const roads = await page.evaluate(()=>{
    lf.fixture('seated')
    return lf.roads
  })
  const file = 'view-'+label+'.mp4'
  const video = spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','-',
      '-an','-vcodec','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',out+'/'+file],
      {stdio:['pipe','ignore','inherit']})
  const pilot = routePilot(route,roads,false)
  const held = new Set()
  let frames=0, from, last
  try {
    let state = await page.evaluate(()=>lf.state)
    for (let n=0;n<start+80;n++) {
      const {steer,gas,brake} = pilot(state)
      for (const [k,v] of [['w',gas],['s',brake],['a',steer<0],['d',steer>0]]) {
        if (v && !held.has(k)) { await page.keyboard.down(k); held.add(k) }
        if (!v && held.has(k)) { await page.keyboard.up(k); held.delete(k) }
      }
      if (n<start) {
        state = await page.evaluate(()=>{lf.advance(6);return lf.state})
        continue
      }
      for (let f=0;f<2;f++) {
        state = await page.evaluate(()=>{lf.advance(3);return lf.state})
        assert.equal(state.seated,true)
        assert(state.van.speed>1,'van stopped')
        if (!from) from = state.tick
        last = state.tick
        if (!video.stdin.write(await page.screenshot({type:'jpeg',quality:92}))) await once(video.stdin,'drain')
        frames++
      }
    }
  } finally {
    video.stdin.end()
    assert.equal((await once(video,'exit'))[0],0)
    await page.close()
  }
  assert.equal(last-from,477)
  assert.equal(frames,160)
  const summary = { label,route,from,last,frames,pack,file }
  report.clips.push(summary)
  console.log(summary)
}
try {
  await clip(1,'market',160)
  await clip(2,'waterfront',185)
  assert.deepEqual(report.errors,[])
} finally {
  await browser.close()
  await writeFile(out+'/evidence.json',JSON.stringify(report,null,2))
}
