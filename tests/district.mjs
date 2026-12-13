import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const out=process.argv[2]||'output/playwright/district'
const m3=process.argv.includes('--shore')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.setDefaultTimeout(7500)
const errors=[],checks=[]
const state=()=>page.evaluate(()=>lf.state)
const balance=()=>page.evaluate(()=>lf.profile.balance)
const go=async n=>page.evaluate(n=>lf.advance(n),n)
const shot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:90})
const press=key=>page.locator('[data-action="'+key+'"]').first().click()
const ready=()=>page.waitForFunction(()=>!lf.status.pending&&!lf.status.failed)
const ended=async()=>{await page.keyboard.press('Escape');await go(1)}
const stand=async(x,z,heading=0,y=0)=>{
  await page.evaluate(({x,z,heading,y})=>{
    const s=lf.state;s.seated=false
    Object.assign(s.foot,{x,z,y,heading,speed:0})
    lf.advance(1)
  },{x,z,heading,y})
  await page.keyboard.down('c');await go(1);await page.keyboard.up('c')
  return page.evaluate(()=>lf.action())
}
const use=async()=>{
  console.log('Use',await page.evaluate(()=>lf.action()))
  await page.keyboard.down('e');await go(1);await page.keyboard.up('e');await go(1)
}
const choose=async key=>{await press('life-'+key);await ready();await go(2)}
const point=async key=>page.evaluate(k=>{lf.fixture(k);lf.advance(1)},key)
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('requestfailed',r=>errors.push(r.url()))
try{
  const url='http://127.0.0.1:4173'
  await page.goto(url+'/?test&manual')
  const build=(await (await page.request.get(url+'/pack.json')).json()).id
  await press('start')
  await stand(-6.48,201,-Math.PI/2)
  await use();await go(45)
  await shot('lina')
  await choose('carry')
  assert.equal((await state()).life.decision,'accepted')
  checks.push('program')
  await point('handoff');await use();await go(76)
  await ready()
  await press('explore')
  assert.equal(await balance(),125)
  await point('board');await use()
  assert.match(await page.locator('#menu').innerText(),/Programs by Lina/)
  await choose('order');await shot('order');await choose('accept')
  assert.equal((await state()).life.job.pay,80)
  await stand(-6.7,198,-Math.PI/2);await shot('return');await use();await ready()
  assert.equal(await balance(),205)
  checks.push('return')
  await stand(1.45,209.8,Math.PI);await use()
  await choose('preview-paint');await shot('preview');await choose('buy');await ready()
  assert.equal(await balance(),55)
  await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
  await page.reload();await press('start')
  assert.equal(await balance(),55)
  checks.push('purchase and reload')
  await stand(8.1,-187,Math.PI*.61)
  await use();await page.keyboard.press('ArrowRight');await shot('postcard');await choose('keep')
  assert.ok(Object.keys((await state()).life.cards).length===1)
  checks.push('postcard')
  await stand(-12.2,189.88,-Math.PI/2)
  await shot('cafe');await use();await choose('rest');await choose('sleep')
  assert.ok((await state()).dusk)
  checks.push('rest')
  await stand(1.5,160)
  await go(6050);await shot('shower')
  assert.equal((await state()).life.climate.rain,1)
  checks.push('shower')
  if(m3){
    const save=async()=>{
      await press('pause');await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
    }
    const reopen=async()=>{await page.reload();await press('start')}
    const rain=await state()
    await save();await press('offline')
    await page.waitForFunction(()=>document.querySelector('#pack')?.textContent==='Ready offline')
    await page.context().setOffline(true);await reopen()
    const reload=await state()
    assert.deepEqual(reload.life.climate,rain.life.climate)
    assert.deepEqual(reload.actors.map(x=>x.destination),rain.actors.map(x=>x.destination))
    checks.push('offline rain restore and actor destinations')
    await point('seated');await save();await choose('rest');await ended()
    assert.equal((await state()).dusk,true)
    await save();await choose('rest');await choose('sleep')
    assert.equal((await state()).dusk,false)
    await stand(8.1,-187,Math.PI*.61)
    const original=(await state()).life.cards
    await use();await page.keyboard.press('ArrowLeft');await choose('keep');await ended()
    assert.deepEqual((await state()).life.cards,original)
    await use();await page.keyboard.press('ArrowLeft');await choose('keep');await choose('replace')
    const revised=(await state()).life.cards
    assert.notDeepEqual(revised,original)
    await save();await reopen()
    assert.deepEqual((await state()).life.cards,revised)
    checks.push('van rest cancellation, confirmation and postcard replacement offline')
    await page.context().setOffline(false)
    await page.reload();await press('life-profiles');await press('life-slot-2')
    await Promise.all([page.waitForNavigation(),press('life-use-2')]);await press('start')
    for(const [i,decision] of ['decline','ignore','carry'].entries()){
      if(i){await save();await press('replay');await go(1)}
      await stand(-6.48,201,-Math.PI/2)
      if(decision!=='ignore'){
        await use();await choose(decision);await save();await reopen()
        assert.equal((await state()).life.decision,decision==='carry'?'accepted':'declined')
      }
      await point('late');await use();await go(78);await ready();await press('explore')
      assert.equal(await balance(),100*(i+1))
      await point('board');await use()
      assert.equal((await page.locator('#menu').innerText()).includes('Programs by Lina'),decision==='carry')
      await choose('order');await choose('leave')
    }
    checks.push('three late trips, decline, ignore, accept after reload, return always offered')
    const workshop=async()=>{await stand(1.45,209.8,Math.PI);await use()}
    await workshop()
    assert.equal(await page.locator('[data-action=life-preview-letters]').count(),0)
    await choose('preview-frame');await ended();assert.equal(await balance(),300)
    for(const item of ['frame','letters']){
      await workshop();await choose('preview-'+item)
      await page.locator('[data-action=life-buy]').evaluate(button=>{button.click();button.click()})
      await ready();await go(2)
      assert.equal(await balance(),item==='frame'?200:0)
      await save();await reopen()
      assert.equal((await state()).life.entries.filter(e=>e.item===item).length,1)
    }
    checks.push('cancel preview, duplicate activation, both marquee stages restored with zero credits')
    await workshop();await choose('invite');await shot('invitation');await choose('leave')
    await save();await reopen();await workshop()
    assert.ok((await state()).life.invited)
    assert.equal(await page.locator('[data-action=life-invite]').count(),0)
    await ended();await stand(-12.2,189.88,-Math.PI/2);await use()
    assert.match(await page.locator('#menu').innerText(),/new print/)
    await choose('rest');await ended()
    await point('board');await use();await choose('order');await choose('accept')
    await page.evaluate(()=>{lf.state.worldTick=14710})
    await stand(-6.7,198,-Math.PI/2);await use();await ready()
    assert.equal(await balance(),80)
    checks.push('skip invitation, recognition, after-hours drop box and no duplicate invitation')
  }
  assert.deepEqual(errors,[])
  await writeFile(out+'/district.json',JSON.stringify({build,checks,errors},null,2))
  console.log('PASS',build,checks)
}catch(e){
  console.log(errors,checks,await page.locator('#app').innerText())
  await shot('failed');throw e
}finally{await browser.close()}
