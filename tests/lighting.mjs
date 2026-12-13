import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/lighting'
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


  async function setting(key,value){
    await press('pause');await press('settings')
    await page.locator('[data-setting="'+key+'"]').setChecked(value)
    await press('close');await press('resume');await step(1)
  }
  await setting('cycle',true)
  async function pose(hour,x,z,heading){
    await page.evaluate(({hour,x,z,heading})=>{
      const v=lf.state.imperia
      v.tick=Math.round(((hour+15)%24)*3600)
      Object.assign(v.foot,{x,z,heading,speed:0})
      v.car={...v.car}
    },{hour,x,z,heading})
    for(let i=0;i<8;i++)await step(1)
  }
  for(const [name,hour] of [['dawn',5.85],['clear-noon',11.99],['noon',12],['gold',17.6],['night',21]]){
    await pose(hour,2622,1386.7,1.5)
    await shot(name)
  }
  await setting('cycle',false)
  await pose(9,2626,1371,-.23);await shot('arcade')
  await page.keyboard.down('s')
  for(let i=0;i<32;i++){
    await step(4)
    if(i===14||i===30)await shot('move-'+i)
  }
  await page.keyboard.up('s')
  await pose(9,835,2653,2.41);await shot('shore')
  await page.evaluate(()=>{
    const v=lf.state.imperia
    v.driving=true
    v.car={...v.car,x:2548,z:1386,heading:1.5,speed:8}
  })
  await step(2)
  await page.keyboard.down('w')
  for(let i=0;i<60;i++){
    await step(5)
    if(i===18||i===47)await shot('drive-'+i)
  }
  await page.keyboard.up('w')
  assert.ok(await page.evaluate(()=>lf.state.imperia.car.x>2594))
  await page.evaluate(()=>{
    const v=lf.state.imperia
    v.car={...v.car,x:2606,z:1380,heading:0,speed:4}
  })
  await step(2)
  await page.keyboard.down('w')
  for(let i=0;i<36;i++){
    await step(4)
    if(i===2||i===15||i===23||i===32)await shot('alley-'+i)
  }
  await page.keyboard.up('w')
  assert.ok(await page.evaluate(()=>lf.state.imperia.car.z<1363))
  await setting('reduced',true);await shot('reduced')
  await setting('ultra',false);await shot('standard')
}finally{await browser.close()}
