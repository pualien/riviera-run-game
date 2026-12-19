import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const dir='output/playwright/quay-life/'+(process.argv[2]||'local')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
  const step=n=>page.evaluate(n=>lf.advance(n),n)
  const shot=async name=>{
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:94})
    assert.deepEqual(errors,[])
  }
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:5191')+'/?test&manual')
  await page.waitForFunction(()=>window.lf?.ready)
  console.log(await page.locator('script[type=module]').first().getAttribute('src'))
  await press('start');await step(3);await press('im-map')
  await page.locator('input[type="search"]').fill('Calata Cuneo')
  await page.locator('.imp-results button').first().click()
  await page.locator('[data-imp="go"]').click()
  await step(10);await shot('arrival')
  await page.keyboard.press('g');await step(22)
  assert.ok(await page.evaluate(()=>lf.state.imperia.horn))
  await page.keyboard.down('w');await step(120);await page.keyboard.up('w')
  assert.ok(await page.evaluate(()=>lf.state.imperia.car.x<2630))
  await page.keyboard.down('Space');await step(65);await page.keyboard.up('Space')
  await press('interact');await step(4)
  assert.equal(await page.evaluate(()=>lf.state.imperia.driving),false)
  for(const [name,x,z,heading] of [
    ['traffic',2644,1386,1.43],['cafe',2628,1375,-.51],['angler',2631,1390,2.38],['port',2622,1386,2.95]
  ]){
    await page.evaluate(({x,z,heading})=>{
      const v=lf.state.imperia
      Object.assign(v.foot,{x,z,heading,speed:0})
      v.car={...v.car}
    },{x,z,heading})
    await step(3)
    await shot(name)
  }
  console.log(await page.evaluate(()=>{
    const gl=document.querySelector('#scene').getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info'),samples=[]
    for(let i=0;i<24;i++){
      const start=performance.now()
      lf.advance(1)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
      if(i>=4)samples.push(performance.now()-start)
    }
    return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),medianMs:samples.sort((a,b)=>a-b)[10]}
  }))
  await page.evaluate(()=>{
    const v=lf.state.imperia
    Object.assign(v.foot,{x:2573,z:1383,heading:-.55})
    v.car={...v.car}
    for(let n=0;n<12&&!v.quayTraffic[3].wait;n++)lf.advance(30)
  })
  assert.ok(await page.evaluate(()=>lf.state.imperia.quayTraffic[3].wait>0))
  await shot('bay')
  await page.evaluate(()=>{
    const v=lf.state.imperia
    v.tick=1962
    Object.assign(v.foot,{x:2552,z:1379,heading:-.45})
    v.car={...v.car}
  })
  await step(1);await step(7);await step(1)
  await shot('conversation')
  assert.ok(await page.getByText('Due caffè, per favore.',{exact:false}).first().isVisible())
  assert.deepEqual(errors,[])
}finally{await browser.close()}
