import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/lampo'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const step=n=>page.evaluate(n=>lf.advance(n),n)
  const press=async action=>{
    await page.locator('button[data-action="'+action+'"]:visible').first().click()
    await step(1)
  }
  async function shot(name){
    await step(1)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:96})
    assert.deepEqual(errors,[])
  }
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&quality=ultra')
  await page.waitForFunction(()=>window.lf?.ready)
  await press('start')
  await press('im-map')
  await page.locator('input[type="search"]').fill('Calata Cuneo')
  await page.locator('.imp-results button').first().click()
  await page.locator('[data-imp="go"]').click()
  await step(4)
  await press('pause');await press('settings')
  await page.locator('[data-setting="showers"]').check()
  await press('close');await press('resume')
  const park=async heading=>{
    await page.evaluate(h=>{
      const v=lf.state.imperia
      v.car={...v.car,x:2640,z:1378,heading:h,speed:0}
    },heading)
    await step(2)
  }
  await park(-1.5)
  await page.mouse.move(956,406);await page.mouse.down()
  await page.mouse.move(328,420,{steps:10});await page.mouse.up()
  await step(21);await shot('rain')
  await page.keyboard.down('w');await page.keyboard.down('d')
  await step(35);await shot('turn')
  await page.keyboard.up('w');await page.keyboard.up('d')
  await page.mouse.move(328,420);await page.mouse.down()
  await page.mouse.move(956,406,{steps:10});await page.mouse.up()
  await page.keyboard.down('Space');await shot('brakes')
  assert.equal(await page.evaluate(()=>lf.state.imperia.braking),true)
  await page.keyboard.up('Space')
  await park(0)
  await page.keyboard.down('s');await step(10)
  assert.equal(await page.evaluate(()=>lf.state.imperia.braking),false)
  await page.keyboard.up('s')
  await park(0)
  async function walk(x,z,heading){
    await page.evaluate(({x,z,heading})=>{
      const v=lf.state.imperia
      v.driving=false;v.foot={x,z,heading,speed:0};v.car={...v.car}
    },{x,z,heading})
    await step(3)
  }
  await walk(2641.9,1378.8,.65);await shot('rear')
  await walk(2638.5,1377.6,-2.16);await shot('front')
  await page.evaluate(()=>{lf.state.imperia.career.damage.lampo=75})
  await shot('damage')
  await page.evaluate(()=>{lf.state.imperia.career.cash=100})
  await press('im-work');await press('im-enter')
  await page.evaluate(()=>{lf.state.imperia.career.room.x=-3.3})
  await shot('garage')
  await page.evaluate(()=>{lf.state.imperia.career.room.z=-.75})
  await press('im-work');await press('im-repair')
  assert.deepEqual(await page.evaluate(()=>{
    const c=lf.state.imperia.career
    return [c.cash,c.damage.lampo]
  }),[51,0])
  await press('im-leave')
  await press('im-work');await press('im-enter')
  await page.evaluate(()=>{lf.state.imperia.career.room.x=-3.3})
  await shot('repair')
  await press('interact')
  await shot('restored')
  await walk(2641.9,1378.8,.65)
  // Advance the clock so the close-up benchmark includes mirror refreshes.
  console.log('Close view, 60 advancing frames (median, p95 ms)',await page.evaluate(()=>{
    const gl=document.querySelector('#scene').getContext('webgl2')
    const pixel=new Uint8Array(4),times=[]
    for(let i=0;i<66;i++){
      const before=performance.now()
      lf.advance(1)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      if(i>=6)times.push(performance.now()-before)
    }
    times.sort((a,b)=>a-b)
    return [times[30],times[56]]
  }))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
