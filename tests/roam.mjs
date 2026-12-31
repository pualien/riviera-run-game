import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:'chrome'})
const dir='output/playwright/roam'
await mkdir(dir,{recursive:true})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1080,height:720}})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.setDefaultTimeout(12000)
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader Error'))errors.push(m.text())})
  const base=(process.argv[2]||process.env.BASE_URL||'http://127.0.0.1:5194')
  await page.goto(base+'/?test&manual')
  await page.waitForFunction(()=>window.lf?.ready,null,{timeout:100000})
  const step=(n=1)=>page.evaluate(n=>lf.advance(n),n)
  const click=key=>page.locator('button[data-action="'+key+'"]:visible').first().click()
  const shot=name=>page.screenshot({path:dir+'/'+name+'.png'})
  await click('start')
  await step(2)
  await page.keyboard.press('0')
  await shot('phone')
  await click('im-phone-link')
  await click('im-link-host')
  await page.waitForFunction(()=>document.querySelector('#link-output').value.length>100)
  const invite=await page.locator('#link-output').inputValue()
  const second=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  second.on('pageerror',e=>errors.push(e.message))
  const tap=key=>second.locator('button[data-action="'+key+'"]:visible').first().tap()
  await second.goto(base+'/?test&manual&low=1')
  await second.waitForFunction(()=>window.lf?.ready,null,{timeout:100000})
  await tap('start')
  await second.evaluate(()=>lf.advance(2))
  await tap('im-work');await tap('im-phone-');await tap('im-phone-link')
  await second.locator('#link-input').fill(invite)
  await tap('im-link-join')
  await second.waitForFunction(()=>document.querySelector('#link-output').value.length>100)
  const answer=await second.locator('#link-output').inputValue()
  await page.locator('#link-input').fill(answer)
  await click('im-link-finish')
  for(const client of [page,second])await client.waitForFunction(()=>document.querySelector('#link-state')?.textContent?.startsWith('Connected'))
  await tap('resume')
  await second.evaluate(()=>{lf.state.imperia.car.x+=14;lf.advance(4)})
  await click('resume');await step(3)
  await second.waitForFunction(()=>{lf.advance(1);return lf.traffic?.length>0})
  assert.deepEqual(await second.evaluate(()=>lf.traffic.map(c=>c.slot)),await page.evaluate(()=>lf.state.imperia.motorists.map(c=>c.slot)))
  await page.keyboard.press('0');await click('im-phone-link');await click('im-meet')
  assert.equal(await page.evaluate(()=>lf.state.imperia.goal?.name),'Friend')
  await step(5);await shot('friend')
  await page.evaluate(()=>{lf.state.imperia.career.cash=70})
  await page.keyboard.press('0');await click('im-phone-bank');await click('im-joint-in')
  await second.waitForFunction(()=>lf.joint===50)
  await tap('im-work');await tap('im-phone-');await tap('im-phone-bank');await tap('im-joint-out')
  await page.waitForFunction(()=>lf.joint===0)
  assert.equal(await page.evaluate(()=>lf.state.imperia.career.cash),20)
  await second.waitForFunction(()=>lf.state.imperia.career.cash===50)
  console.log('Joint transfer settled')
  for(const [client,x] of [[page,805],[second,806.2]]){
    await client.evaluate(x=>{
      const v=lf.state.imperia
      v.driving=false;v.foot={x,z:2597.4,heading:Math.PI/2,speed:0}
      v.car={...v.car,x:790}
      lf.advance(2)
    },x)
  }
  // Manual clocks do not produce frames while waiting for the network.
  // Wait for both endpoints to observe the new on-foot pose before striking.
  let poses=[]
  for(let n=0;n<40;n++){
    poses=await Promise.all([page,second].map(client=>client.evaluate(()=>{
      lf.advance(1)
      return lf.peer?.ride?'vehicle':lf.peer?.x
    })))
    if(poses[0]===806.2&&poses[1]===805)break
    await page.waitForTimeout(70)
  }
  assert.deepEqual(poses,[806.2,805])
  await page.keyboard.press('t');await step()
  assert.ok(await page.evaluate(()=>lf.state.imperia.encounter?.punch))
  await second.waitForFunction(()=>lf.state.imperia.condition.health===88)
  await step(183)
  await page.waitForTimeout(100);await step(1)
  await second.waitForFunction(()=>lf.partner?.patrol)
  await second.evaluate(()=>lf.advance(3))
  await second.screenshot({path:dir+'/partner.png'})
  console.log('Peer damage and pursuit received')
  await second.close()
  await page.waitForFunction(()=>lf.joint===undefined)
  assert.equal(await page.evaluate(()=>lf.state.imperia.career.cash),0)
  assert.equal(await page.evaluate(()=>lf.state.imperia.driving),true)
  await page.keyboard.press('e');await step()
  await click('im-kit');await shot('gear')
  await click('im-use-guard');await step(2)
  assert.ok(await page.evaluate(()=>lf.state.imperia.town.cover>0))
  await page.keyboard.press('0');await click('im-phone-bus')
  await click('im-town-bus-1');await step(80)
  assert.ok(await page.evaluate(()=>lf.state.imperia.town.transit))
  await shot('bus')
  await page.keyboard.press('e');await step()
  await page.evaluate(()=>{
    const v=lf.state.imperia
    v.foot={x:798,z:2602.26,heading:Math.PI/2,speed:0}
    v.car={...v.car}
    lf.advance(1)
  })
  await page.keyboard.press('y');await step()
  await page.keyboard.press('t');await step(66)
  await shot('fall')
  assert.ok(await page.evaluate(()=>lf.state.imperia.town.responders.length>0))
  await page.evaluate(()=>{
    const v=lf.state.imperia
    delete v.career.patrol
    Object.assign(v.foot,{x:835,z:2671,speed:0})
    v.swimming=true
    lf.advance(1)
  })
  await page.keyboard.down('z');await step(107);await page.keyboard.up('z')
  await shot('dive')
  assert.ok(await page.evaluate(()=>lf.state.imperia.town.depth>3))
  await page.keyboard.down('q');await step(121);await page.keyboard.up('q')
  assert.equal(await page.evaluate(()=>lf.state.imperia.town.depth),0)
  for(const name of ['Gelateria del Sole','Emporio ligure','Casa dei portici']){
    await page.keyboard.press('m')
    await page.locator('input[type=search]').fill(name)
    await page.locator('.imp-results button').first().click()
    await page.locator('[data-imp=go]').click()
    await step(2)
    await page.keyboard.press('e');await step()
    await shot(name.split(' ')[0])
    assert.ok(await page.evaluate(()=>lf.state.imperia.career.room?.shop))
    if(name!=="Casa dei portici"){await step();await page.keyboard.press("e");await step(2)}
  }
  await click('im-work');await click('im-decor');await step(2)
  assert.equal(await page.evaluate(()=>lf.state.imperia.town.decor),1)
  await page.keyboard.press('e');await step()
  await page.setViewportSize({width:390,height:844})
  await page.keyboard.press('0');await shot('phone-small')
  assert.deepEqual(errors,[])
  console.log('Direct two-browser link, phone, gear, bus and incident response passed')
}finally{await browser.close()}
