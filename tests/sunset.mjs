import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/sunset/'+(process.argv[2]||'local')
const low=process.argv[3]==='low'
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
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&'+(low?'low=1':'quality=ultra'))
  await page.waitForFunction(()=>window.lf?.ready)
  assert.equal(await page.evaluate(()=>lf.info.ultra),!low)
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
  console.log(await page.locator('script[src*="index-"]').first().getAttribute('src'))
  for(const [name,hour,x,z,heading] of [
    ['west',17.94,2650,1390,-1.92],['pier',17.78,2640,1390,-2.16],['east',17.94,2598,1392,1.96],
    ['boat',17.8,2620,1392,2.77],['twilight',18.8,2650,1390,-1.92],
    ['noon',12,2650,1390,-1.92],['waterline',12,2634,1390.3,-2.14],['bow',14,2614,1391.5,2.24],
    ['wall',12,2631.65,1391.05,.48],['wash',12.022,2631.65,1391.05,.48]
  ]){
    await pose(hour,x,z,heading)
    if(['waterline','bow','wall','wash'].includes(name)){
      await page.keyboard.down('k');await step(name==='wall'||name==='wash'?14:24);await page.keyboard.up('k')
    }
    const start=performance.now()
    for(let i=0;i<5;i++)await step(1)
    console.log(name,Math.round((performance.now()-start)/5),'ms per step')
    await shot(name)
  }
}finally{await browser.close()}
