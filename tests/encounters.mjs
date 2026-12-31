import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1024,height:640},hasTouch:true})
  page.on('pageerror',console.error)
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:5194')+'/?test&manual')
  await page.waitForFunction(()=>window.lf?.ready,null,{timeout:120000})
  const step=(n=1)=>page.evaluate(n=>lf.advance(n),n)
  const press=async key=>{await page.keyboard.press(key);await step()}
  await page.locator('[data-action=start]').first().click()
  await step(3)
  await press('f')
  await page.screenshot({path:'output/city.png'})
  await page.locator('[data-action=im-wear-marine]').click()
  assert.equal(await page.evaluate(()=>lf.state.life.outfit),'marine')
  await press('e')
  await page.evaluate(()=>{
    const v=lf.state.imperia
    v.foot={x:798,z:2602.26,heading:Math.PI/2,speed:0}
    v.car={...v.car}
    lf.advance(1)
  })
  await press('y')
  await step()
  await page.screenshot({path:'output/armed.png'})
  console.log(await page.locator('#encounter').innerText())
  await press('x')
  const cash=()=>page.evaluate(()=>lf.state.imperia.career.cash)
  assert.ok(await cash()>0)
  assert.ok(await page.evaluate(()=>lf.state.imperia.career.patrol))
  const balance=await cash()
  await press('x')
  assert.equal(await cash(),balance)
  await step(245)
  await press('t')
  console.log(await page.evaluate(()=>lf.state.imperia.encounter))
  assert.equal(await page.evaluate(()=>lf.state.imperia.encounter.rounds[1]),11)
  assert.equal(await page.evaluate(()=>lf.state.imperia.encounter.hit),true)
  await step(18)
  await page.screenshot({path:'output/fired.png'})
  await page.setViewportSize({width:844,height:390})
  await page.locator('#weapon').tap()
  await step()
  assert.equal(await page.evaluate(()=>lf.state.imperia.encounter.weapon),2)
  await page.screenshot({path:'output/armed-touch.png'})
  await page.evaluate(async()=>{
    const {parking}=await import('/src/calata.ts')
    const a=parking.find(a=>a.x===2615)
    const v=lf.state.imperia
    v.foot={x:a.x,z:a.z+1.8,speed:0,heading:0}
    v.car={...v.car}
    lf.advance(2)
    lf.advance(1)
  })
  await page.locator('#take').tap({timeout:4000})
  await step()
  assert.equal(await page.evaluate(()=>lf.state.imperia.vehicle),'scooter')
  await page.screenshot({path:'output/stolen.png'})
  await page.evaluate(()=>{
    const v=lf.state.imperia
    delete v.career.patrol
    v.career.cash=100
  })
  await page.locator('#work').tap()
  await page.locator('[data-action=im-equip-Laguna]').tap()
  await step()
  assert.equal(await page.evaluate(()=>lf.state.imperia.condition.paints.scooter),0x127875)
  await page.locator('#work').tap()
  await page.locator('[data-action=im-equip-vest]').tap()
  await step()
  assert.equal(await page.evaluate(()=>lf.state.imperia.condition.armour),60)
}finally{await browser.close()}
