import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/imperia'
await mkdir(dir,{recursive:true})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch})
    const errors=[]
    page.on("console",msg=>{if(msg.type()==="error"&&/shader|webgl|texture/i.test(msg.text()))errors.push(msg.text())})
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    page.setDefaultTimeout(18000)
    const snap=n=>page.screenshot({path:dir+'/'+(touch?'phone-':'')+n+'.jpg',quality:92})
    const step=(n=3)=>page.evaluate(n=>lf.advance(n),n)
    async function press(action){
      const b=page.locator('button[data-action="'+action+'"]:visible').first()
      if(touch)await b.tap()
      else await b.click()
      await step()
    }
    const state=()=>page.evaluate(()=>lf.state.imperia)
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual')
    await page.waitForFunction(()=>window.lf?.ready)
    await snap('launch')
    const now=Date.now()
    assert.equal(await page.locator('.launch button').count(),1)
    await press('start')
    await page.waitForFunction(()=>lf.state.imperia?.active)
    await step()
    await snap('spawn')
    console.log('entry',Date.now()-now,await page.evaluate(()=>[lf.state.imperia.car,lf.info.draw]))
    await page.keyboard.down('w');await step(100);await page.keyboard.up('w')
    assert.ok((await state()).car.x>808)
    await page.keyboard.down('Space');await step(65);await page.keyboard.up('Space')
    await press('interact')
    assert.equal((await state()).driving,false)
    await snap('walk')
    await press('interact')
    assert.ok((await state()).driving)
    await press('im-map');await snap('map')
    const search=async term=>{
      await page.locator('input[type="search"]').fill(term)
      await page.locator('.imp-results button').first().click()
    }
    await search('Montegrazie');await page.locator('[data-imp="set"]').click();await step()
    await snap('route')
    assert.equal((await state()).goal.name,'Montegrazie')
    await press('im-map');await snap('atlas')
    for(const place of ['Teatro Cavour','Museo Navale','Villa Grock','MACI',"Museo dell'Olivo",'San Giovanni Battista','Santa Chiara','Montegrazie','Piazza Dante','Duomo','Calata Cuneo','Poggi','Moltedo','Borgo Prino']){
      await search(place);await page.locator('[data-imp="go"]').click()
      await step(10);await snap(place.replaceAll(' ',''))
      const s=await state()
      assert.equal(s.goal,undefined)
      if(place==='Museo Navale'){
        assert.ok(Math.hypot(s.car.x-754,s.car.z-2268)<60)
        await press('interact')
        assert.equal((await state()).driving,false)
        await page.evaluate(()=>{
          const v=lf.state.imperia
          Object.assign(v.foot,{x:728,z:2247,heading:1.15})
          v.car={...v.car}
        })
        await step(8);await snap('NavaleFront')
      }
      if(place==='Calata Cuneo'){
        async function conditions(wet,dusk){
          await press('pause');await press('settings')
          for(const [key,value] of [['wet',wet],['dusk',dusk]])await page.locator('[data-setting="'+key+'"]').setChecked(value)
          await press('close');await press('resume')
          assert.deepEqual(await page.evaluate(()=>[lf.state.wet,lf.state.dusk]),[wet,dusk])
        }
        await conditions(true,false);await snap('Wet')
        await conditions(true,true);await snap('Dusk')
        await conditions(false,false)
        await page.keyboard.down('w');await step(120);await page.keyboard.up('w')
        assert.ok((await state()).car.x<2630)
        await page.keyboard.down('Space');await step(65);await page.keyboard.up('Space')
        await press('interact')
        assert.equal((await state()).driving,false)
        await snap('CalataWalk')
        // Fixed viewpoints for comparing both street fronts and the waterline.
        const parked=(await state()).car
        for(const [name,x,z,heading] of [['Lampo',parked.x+1.15,parked.z-1.3,-.88],['Berths',2630,1387,-2.38],['Terraces',2611,1375,1.08],['Arcade',2626,1374,-.23],
          ['Torre',-3579,1295.8,1.61],['Civezza',-2559,3031,1.91],['Cavassi',-3612,1338,.31],['Santuario',-1726,-1310,-.31],['Campanile',-1712.5,-1375.2,-2.72],['Rivassa',-3221.2,-2048.7,-.04],['Nave',412.49,2387.13,-.881],['Colombo',-244.9,3317.6,1.08],['ColomboFront',-226,3306,.02],['Surf',835,2653,2.41],['Offshore',-601,3459,2.91],['Doors',-1991.22,-2053.1,-2.266],['Greenhouse',-2768.3,1395.13,1.827],['Workshop',1130.49,-1371.04,-2.422]]){
          await page.evaluate(({x,z,heading})=>{
            const v=lf.state.imperia
            Object.assign(v.foot,{x,z,heading})
            v.car={...v.car}
          },{x,z,heading})
          await step(8);await snap(name)
        }
      }
      console.log(place,s.car.x,s.car.z,await page.evaluate(()=>lf.info.draw.calls))
      await press('im-map')
    }
    await press('close');await press('pause')
    await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
    const saved=await state()
    await page.reload();await page.waitForFunction(()=>window.lf?.ready);await press('start')
    assert.equal((await state()).car.x,saved.car.x)
    await press('pause');assert.equal(await page.locator('[data-action=im-return]').count(),0)
    assert.equal((await state()).active,true)
    assert.equal(await page.evaluate(()=>lf.state.tick),0)
    assert.deepEqual(errors,[])
    console.log(touch?'Touch passed':'Desktop passed')
    await page.close()
  }
}finally{await browser.close()}
