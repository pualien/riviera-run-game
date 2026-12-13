import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const dir='output/playwright/arcade'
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
    await step(3)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:96})
    assert.deepEqual(errors,[])
  }
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&quality=ultra')
  await page.waitForFunction(()=>window.lf?.ready)
  await press('start');await step(3)
  await press('interact');await step(3)
  for(const [name,x,z,heading,dusk] of [
    ['oven',2616,1369.1,0,false],['tables',2626,1369,-.15,true],
    ['west',2587,1385,0,false],['east',2658,1381,0,false],
    ['arcades',2628,1371,-1.06,false],['houses',2623,1386,0,false]
  ]){
    await page.evaluate(({x,z,heading,dusk})=>{
      const v=lf.state.imperia
      lf.state.dusk=dusk
      Object.assign(v.foot,{x,z,heading})
      v.car={...v.car}
    },{x,z,heading,dusk})
    assert.equal(await page.evaluate(()=>lf.state.imperia.driving),false)
    await shot(name)
    if(name==='houses'){
      await page.mouse.move(615,407)
      await page.mouse.down()
      await page.mouse.move(615,321,{steps:5})
      await page.mouse.up()
      await shot('balconies')
    }
  }
  await page.evaluate(()=>{
    const v=lf.state.imperia
    Object.assign(v.foot,{x:2612,z:1369.1,heading:0,speed:0})
    v.car={...v.car}
  })
  await step(3)
  await page.keyboard.down('d')
  for(let i=0;i<42;i++){
    await step(10)
    if(i===22)await shot('walking')
  }
  await page.keyboard.up('d')
  assert.ok(await page.evaluate(()=>lf.state.imperia.foot.x>2630))
  await press('pause');await press('im-fleet');await press('im-ride-speed')
  await step(3)
  await page.evaluate(()=>{
    const v=lf.state.imperia
    v.car={...v.car,x:2622,z:1424,heading:0,speed:0}
  })
  await shot('harbour')
  assert.equal(await page.evaluate(()=>lf.state.imperia.vehicle),'speed')
}finally{await browser.close()}
