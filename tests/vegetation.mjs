import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/vegetation'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
  const step=n=>page.evaluate(n=>lf.advance(n),n)
  async function shot(name){
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:95})
    assert.deepEqual(errors,[])
  }
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&quality=ultra')
  await page.waitForFunction(()=>window.lf?.ready)
  await press('start');await step(3);await press('interact');await step(3)


  const views=[
    ['quay',2620,1374,.06],['palms',2834,1375,1.24],['grove',-3579,1295.8,1.61],
    ['verge',-3612,1338,.31],['island',2385,1148,-1.55],['hills',-2559,3031,1.91],
    ['flowers',2623,1371.3,-.56],['pines',-3566,1296,2.18],
    ['return',2620,1374,.06]
  ]
  for(const [name,x,z,heading] of views){
    await page.evaluate(({x,z,heading})=>{
      const v=lf.state.imperia
      v.tick=120
      Object.assign(v.foot,{x,z,heading,speed:0})
      v.car={...v.car}
    },{x,z,heading})
    await step(3)
    await shot(name)
    if(name==='grove'){
      await step(78)
      await shot('gust')
    }
    if(name==='quay'||name==='return')console.log(name,await page.evaluate(()=>lf.info.memory))
  }
  // Check both sides of the distance change and unload the same cells twice.
  async function approach(replay=false){
    await page.evaluate(()=>{
      const v=lf.state.imperia
      Object.assign(v.foot,{x:-3579,z:1295.8,heading:1.61,speed:0})
      v.car={...v.car}
    })
    await step(4)
    for(let d=96;d>=0;d-=4){
      await page.evaluate(d=>{
        const v=lf.state.imperia
        Object.assign(v.foot,{x:2834+d,z:1361+d*.025,heading:-1.79,speed:0})
        v.car={...v.car}
      },d)
      await step(2)
      if([72,68,48,44,12].includes(d)&&!replay)await shot('approach-'+d)
    }
    return page.evaluate(()=>lf.info.memory)
  }
  const warm=await approach()
  await press('pause');await press('settings')
  await page.locator('[data-setting="reduced"]').setChecked(true)
  await press('close');await press('resume');await step(1)
  const again=await approach(true)
  console.log({warm,again})
  assert.ok(again.geometries<=warm.geometries+4&&again.textures<=warm.textures+1)
  await page.evaluate(()=>{
    const v=lf.state.imperia
    Object.assign(v.foot,{x:2882,z:1362.2,heading:-1.79,speed:0})
    v.car={...v.car}
  })
  await step(2);await shot('reduced')
  await page.setViewportSize({width:390,height:844})
  await step(3);await shot('portrait')
}finally{await browser.close()}
