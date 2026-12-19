import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const dir='output/playwright/quay-surface/'+(process.argv[2]||'local')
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
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:5194')+'/?test&manual'+(process.env.QUALITY||''))
  await page.waitForFunction(()=>window.lf?.ready)
  console.log(await page.locator('script[type=module]').first().getAttribute('src'))
  await press('start');await step(3);await press('im-map')
  await page.locator('input[type="search"]').fill('Calata Cuneo')
  await page.locator('.imp-results button').first().click()
  await page.locator('[data-imp="go"]').click()
  await step(10);await shot('arrival')

  async function conditions(wet,dusk){
    await press('pause');await press('settings')
    for(const [key,value] of [['wet',wet],['dusk',dusk]])
      await page.locator('[data-setting="'+key+'"]').setChecked(value)
    await press('close');await press('resume');await step(2)
  }
  assert.equal(await page.evaluate(()=>lf.info.ultra),process.env.QUALITY==='&quality=ultra')
  await conditions(true,true);await shot('rain')
  await press('interact');await step(2)
  for(const [name,x,z,heading] of [['shops',2627,1374,-.48],['road',2622,1379,-1.49]]){
    await page.evaluate(({x,z,heading})=>{
      const v=lf.state.imperia
      Object.assign(v.foot,{x,z,heading,speed:0})
      v.car={...v.car}
    },{x,z,heading})
    await conditions(true,true);await shot(name+'-night')
    await conditions(false,false);await step(2250);await shot(name+'-day')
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
  assert.deepEqual(errors,[])
}finally{await browser.close()}
