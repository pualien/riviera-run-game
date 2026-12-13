// UX1, UX3 and A7. This checks layouts and state, never human comprehension.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
const origin = process.argv[2] || process.env.BASE_URL || 'http://127.0.0.1:4173'
const url = origin + '/?test&manual'
const out = 'output/playwright/'+(origin.includes(':5173')?'ux-dev':'ux')
await mkdir(out,{recursive:true})
const browser = await chromium.launch({channel:process.env.CHANNEL || 'chrome',args:['--enable-unsafe-swiftshader']})
const report = { url, browser:browser.version(), screens:[], checks:[], errors:[] }
const pass = label => { report.checks.push(label); console.log('PASS',label) }

async function run(width,height,touch,interaction) {
  const context = await browser.newContext({viewport:{width,height}, hasTouch:touch, isMobile:touch, deviceScaleFactor:1})
  const page = await context.newPage()
  page.on('console',message=>{if(message.type()==='error') report.errors.push(message.text())})
  page.on('pageerror',error=>report.errors.push(error.message))
  page.on('requestfailed',request=>report.errors.push('Network '+request.url()+' '+request.failure()?.errorText))
  const action = key => page.locator('[data-action="'+key+'"]')
  const pref = key => page.locator('[data-setting="'+key+'"]')
  const advance = ticks => page.evaluate(t=>window.lf.advance(t),ticks)
  const fixture = key => page.evaluate(k=>window.lf.fixture(k),key)
  const press = async key => {
    const target = action(key).first()
    if (touch) await target.tap()
    else await target.click()
  }
  async function shot(label) {
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    const issues = await page.evaluate(()=>{
      const issues = []
      const items = [...document.querySelectorAll('#app button,#pad,#task,#direction,#clock,#speed,#messages>div')].filter(el=>el.offsetWidth>0)
      for (const [i,el] of items.entries()) {
        const a = el.getBoundingClientRect()
        const label = el.id || el.dataset.action
        const interact = el.matches('button,#pad')
        if (interact && (a.width<47.9 || a.height<47.9)) issues.push([label,'small'])
        if (a.x<0 || a.right>innerWidth+.5 || a.y<0 || a.bottom>innerHeight+.5) issues.push([label,'offscreen',a.toJSON()])
        if (el.scrollWidth>el.clientWidth+1) issues.push([label,'clipped text'])
        for (const other of items.slice(i+1)) {
          const b = other.getBoundingClientRect()
          const dist = Math.max(a.left-b.right,b.left-a.right,a.top-b.bottom,b.top-a.bottom)
          if (dist<-.5 || interact && other.matches('button,#pad') && dist<7.9) {
            issues.push([label,other.id || other.dataset.action,'overlap or small gap',dist])
          }
        }
      }
      return issues
    })
    const size = page.viewportSize()
    const file = size.width+'x'+size.height+'-'+label+'.jpg'
    await page.screenshot({path:out+'/'+file,type:'jpeg',quality:92,animations:'disabled'})
    report.screens.push({file,issues})
    if (issues.length) console.log(file,issues)
  }
  try {
    page.setDefaultTimeout(20000)
    await page.goto(url)
    await page.waitForFunction(()=>window.lf?.ready,undefined,{timeout:60000})
    if (!origin.includes(':5173')) {
      const pack = await page.evaluate(async ()=>(await (await fetch('/pack.json')).json()).id)
      report.pack = report.pack || pack
      assert.equal(pack,report.pack,'keep one pack throughout the viewport run')
    }
    await press('settings')
    for (const key of ['large','reduced','muted','opaque','captions']) await pref(key).check()
    await page.keyboard.press('Escape')
    await shot('start')
    if (touch) await press('start')
    else { await action('start').focus(); await page.keyboard.press('Enter') }
    await advance(2)
    assert.equal(await page.evaluate(()=>lf.state.tick),0)
    if (interaction) {
      await press('skip')
      await advance(3)
      assert.equal(await page.evaluate(()=>lf.state.started),false)
      assert.equal(await page.locator('#skip').isVisible(),false)
      await shot('walk')
    }
    await fixture('fork')
    if (touch) {
      const session = await page.context().newCDPSession(page)
      const box = await page.locator('#gas').boundingBox()
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+25,y:box.y+25,id:1}]})
      await advance(65)
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await session.detach()
    } else {
      await page.keyboard.down('w')
      await advance(65)
      await page.keyboard.up('w')
    }
    await shot('fork')
    await fixture('handoff')
    await advance(1)
    assert.equal(await page.evaluate(()=>lf.action()),'Hand over reel')
    await shot('handoff')
    await press('pause')
    await shot('pause')
    await press('resume')
    console.log('Captured',width,height)
    if (!interaction) return
    const cdp = await page.context().newCDPSession(page)
    const points = async (type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    const target = async (id,x=.5,y=.5)=> {
      const box = await page.locator('#'+id).boundingBox()
      return {x:Math.round(box.x+x*box.width),y:Math.round(box.y+y*box.height),id:id==='pad'?1:2}
    }
    const van = ()=>page.evaluate(()=>lf.state.van)
    await fixture('seated')
    await advance(2)
    const landscape = await page.addStyleTag({content:'#app{--l:56px;--r:56px;--t:12px;--b:33px}'})
    await shot('insets')
    assert((await page.locator('#pad').boundingBox()).x>=56)
    const pedalBox = await page.locator('#gas').boundingBox()
    assert(pedalBox.x+pedalBox.width<=844-56)
    await landscape.evaluate(el=>el.remove())
    pass('Synthetic 44px lateral and 21px bottom safe-area offsets in landscape')
    const gas = await target('gas'), pad = await target('pad',.8)
    await points('touchStart',gas)
    await points('touchStart',gas,pad)
    await advance(18)
    assert((await van()).speed>0)
    assert((await van()).steer>0)
    await points('touchCancel')
    const before = await van()
    await advance(18)
    assert((await van()).speed<before.speed && Math.abs((await van()).steer)<before.steer)
    pass('Touch throttle and steering released on cancellation')
    await fixture('seated')
    await advance(2)
    const brake = await target('brake')
    await points('touchStart', brake)
    await points('touchMove',gas)
    await advance(20)
    assert((await van()).speed<=0)
    await points('touchEnd')
    pass('Sliding from brake to drive cannot accelerate')
    await fixture('seated')
    await advance(2)
    await points('touchStart',gas)
    await advance(20)
    const tick = await page.evaluate(()=>lf.state.tick)
    await page.setViewportSize({width:height,height:width})
    await action('resume').waitFor()
    await points('touchEnd')
    assert.equal(await page.evaluate(()=>lf.state.tick),tick)
    await press('resume')
    const speed = (await van()).speed
    await advance(18)
    assert((await van()).speed<speed)
    pass('Rotation while accelerating pauses and clears throttle')
    await page.keyboard.down('w')
    await advance(20)
    const active = await page.evaluate(()=>lf.state.tick)
    await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false})
    await page.evaluate(()=>{
      window.lifecycle = []
      for (const event of ['visibilitychange','freeze','resume']) {
        document.addEventListener(event,()=>window.lifecycle.push([event, document.visibilityState]))
      }
    })
    const windowTwo = await page.context().newPage()
    await windowTwo.bringToFront()
    let focusMode = 'second tab'
    if (await page.evaluate(()=>document.hasFocus())) {
      focusMode='DOM blur fixture'
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    }
    await cdp.send('Page.setWebLifecycleState',{state:'frozen'})
    await cdp.send('Page.setWebLifecycleState',{state:'active'})
    await windowTwo.close()
    await page.bringToFront()
    await action('resume').waitFor()
    await page.keyboard.up('w')
    assert.equal(await page.evaluate(()=>lf.state.tick),active)
    await press('resume')
    const stopped = await van()
    await advance(18)
    assert((await van()).speed<stopped.speed)
    pass('Focus loss with W held clears controls and preserves time ('+focusMode+')')
    report.lifecycle = await page.evaluate(()=>window.lifecycle)
    if (!report.lifecycle.some(([name,state])=>name==='visibilitychange' && state==='hidden')) {
      await page.keyboard.down('w')
      await advance(15)
      const beforeHide = await page.evaluate(()=>lf.state.tick)
      await page.evaluate(()=>{
        Object.defineProperty(document,'hidden',{value:true,configurable:true})
        document.dispatchEvent(new Event('visibilitychange'))
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await advance(1800)
      await page.keyboard.up('w')
      assert.equal(await page.evaluate(()=>lf.state.tick),beforeHide)
      await press('resume')
      await advance(1)
      pass('Visibility-event fixture preserves tick during 1800 requested background steps')
    }
    await page.keyboard.press('Escape')
    await action('settings').focus()
    await page.keyboard.press('Enter')
    assert(await pref('reduced').isChecked() && await pref('large').isChecked() && await pref('muted').isChecked())
    await pref('left').check()
    await page.keyboard.press('Escape')
    assert(await action('settings').evaluate(el=>el===document.activeElement))
    await page.keyboard.press('Escape')
    await advance(1)
    assert((await target('pad')).x>(await target('gas')).x)
    pass('Keyboard settings, Escape focus restoration, mirrored controls')
    await fixture('late')
    await advance(3)
    await shot('late')
    assert.match(await page.locator('#detail').innerText(),/100 credits/)
    assert.equal(await page.evaluate(()=>lf.action()),'Hand over reel')
    await press('interact')
    await advance(80)
    await action('explore').waitFor()
    assert.equal(await page.evaluate(()=>lf.state.receipt.bonus),0)
    assert.match(await page.locator('.receipt small').innerText(),/keep it dry for the next boat/)
    await shot('result')
    await press('replay')
    await advance(2)
    assert.doesNotMatch(await page.locator('#dialogue').innerText(),/next boat|attendant/i)
    pass('Muted, large captions and reduced motion, late handoff, Replay clears handoff')
    await press('pause')
    await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
    await page.reload()
    await page.waitForFunction(()=>window.lf?.ready,undefined,{timeout:60000})
    await press('settings')
    for (const key of ['large','muted','reduced','left','opaque','captions']) assert(await pref(key).isChecked(),key)
    await page.keyboard.press('Escape')
    pass('Accessibility and handedness settings persist across reload')
    report.contrast = await page.evaluate(()=>{
      const style = getComputedStyle(document.documentElement)
      const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true})
      const luminance = token => {
        ctx.fillStyle = 'white'
        ctx.fillRect(0,0,1,1)
        ctx.fillStyle = style.getPropertyValue('--'+token)
        ctx.fillRect(0,0,1,1)
        const [r,g,b] = Array.from(ctx.getImageData(0,0,1,1).data).map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
        return r*.2126+g*.7152+b*.0722
      }
      const result = {}
      for (const [light,dark] of [['paper','sign'],['amber','sign'],['paper','ink'],['amber','ink'],['paper','blue'],['muted','navy']]) {
        result[light+'/'+dark] = +((luminance(light)+.05)/(luminance(dark)+.05)).toFixed(2)
      }
      return result
    })
    assert(Object.values(report.contrast).every(r=>r>=4.5))
    pass('HUD and menu type colors above 4.5:1 on backing, translucent signs tested over white')
    await press('start')
    await advance(2)
    assert.equal(await page.evaluate(()=>lf.state.phase),'outbound')
    await fixture('fork')
    await page.addStyleTag({content:'#app{--l:24px;--r:24px;--t:56px;--b:46px}'})
    await shot('insets')
    assert((await page.locator('#pad').boundingBox()).y+112<=844-46)
    assert((await page.locator('#pause').boundingBox()).y>=56)
    pass('Synthetic 44px top, 34px bottom, 12px lateral safe-area offsets in portrait')
  } finally { await page.context().close() }
}
try {
  const views = process.argv.includes('--focus') ? [[844,390]] : [[1366,768],[1920,1080],[390,844],[360,800],[768,1024],[667,375],[844,390]]
  for (const [w,h] of views) {
    await run(w,h,w<1000,w===844)
  }
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.screens.filter(s=>s.issues.length),[])
} finally {
  await writeFile(out+'/checks.json',JSON.stringify(report,null,2))
  await browser.close()
}
