import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {tsImport} from 'tsx/esm/api'
const {servicePose,lap}=await tsImport('../src/calata.ts',import.meta.url)
const dir='output/playwright/residents'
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
  for(const [name,x,z,heading,tick] of [
    ['quay',2626.7,1391.8,-.25,8],['loading',2626.7,1391.8,-.25,176],
    ['morning',2626,1371,-.23,160],['listening',2626,1371,-.23,610],
    ['walk',2631,1388,1.3,36],['return',2626,1371,-.23,160]
  ]){
    await page.evaluate(({x,z,heading,tick})=>{
      const v=lf.state.imperia
      v.tick=tick
      Object.assign(v.foot,{x,z,heading,speed:0})
      v.car={...v.car}
    },{x,z,heading,tick})
    await step(2)
    await shot(name)
  }
  await page.evaluate(()=>{
    const v=lf.state.imperia
    Object.assign(v.foot,{x:2613,z:1389,heading:1.5})
    v.car={...v.car}
  })
  await step(4)
  await page.keyboard.down('w')
  for(let i=0;i<50;i++)await step(6)
  await page.keyboard.up('w')
  await shot('passing')
  // Sample both straightaways and both turns, running the crowd clock at delivery speed.
  for(let i=0;i<=40;i++){
    const distance=lap*i/40
    const {x,z,heading}=servicePose(distance)
    await page.evaluate(({x,z,heading,distance})=>{
      const v=lf.state.imperia
      v.delivery=distance
      v.tick=Math.round(distance*60/2.55)
      Object.assign(v.foot,{x,z:z+3,heading,speed:0})
      v.car={...v.car}
    },{x,z,heading,distance})
    await step(2)
    if(i%5===0)await shot('route-'+i)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
