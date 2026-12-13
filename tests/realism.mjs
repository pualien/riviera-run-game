import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/realism'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const press=async action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
  const step=n=>page.evaluate(n=>lf.advance(n),n)
  const shot=async name=>{
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:94})
    assert.deepEqual(errors,[])
  }
  async function travel(name){
    await press('im-map')
    await page.locator('input[type="search"]').fill(name)
    await page.locator('.imp-results button').first().click()
    await page.locator('[data-imp="go"]').click()
    await step(8)
  }
  async function ride(id){
    await press('pause');await press('im-fleet');await press('im-ride-'+id)
    await step(3)
  }
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&quality=ultra')
  await page.waitForFunction(()=>window.lf?.ready)
  await press('start')
  await ride('rosso');await shot('rosso')
  await travel('Piazza Dante')
  assert.equal(await page.evaluate(()=>lf.state.imperia.traffic.length),4)
  await step(142);await shot('traffic')
  await travel('Villa Grock');await shot('garden')
  await travel('Logge');await shot('gallery')
  await page.evaluate(()=>{lf.state.dusk=true;lf.state.wet=true})
  await travel('Piazza San Giovanni');await shot('dusk')
  await page.evaluate(()=>{lf.state.dusk=false;lf.state.wet=false})
  await ride('speed')
  await page.keyboard.down('w')
  for(let i=0;i<42;i++)await step(5)
  await page.keyboard.up('w')
  await shot('wake')
  assert.ok(await page.evaluate(()=>lf.state.imperia.car.speed>10))
  await press('interact');await step(3)
  assert.equal(await page.evaluate(()=>lf.state.imperia.vehicle),undefined)
  await shot('return')
}finally{await browser.close()}
