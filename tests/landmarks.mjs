import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/landmarks'
await mkdir(dir,{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:1100,height:650}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&quality=ultra')
  await page.waitForFunction(()=>window.lf?.ready)
  const click=async n=>{
    await page.locator('[data-action="'+n+'"]:visible').first().click()
    await page.evaluate(()=>lf.advance(2))
  }
  await click('start')
  for(const name of ['Piazza San Giovanni','Collegiata','Basilica di San Giovanni','Via San Giovanni','Piazza Dante','Calata Cuneo','Teatro Cavour','Via Cascione','Piazza Duomo','Borgo Parasio','Piazza della Chiesa Vecchia','Via Parasio','Logge','Santa Chiara','Oratorio di San Pietro','Villa Grock','Via Fanny Roncati Carli','MACI','Museo dell','Passeggiata degli Innamorati','Spianata Borgo Peri','Porto Turistico']){
    await click('im-map')
    await page.locator('input[type="search"]').fill(name)
    await page.locator('.imp-results button').first().click()
    await page.locator('[data-imp="go"]').click()
    const {driving,foot}=await page.evaluate(()=>{lf.advance(10);return lf.state.imperia})
    console.log(name,driving?'car':foot.x)
    assert.equal(driving,['Piazza Dante','Calata Cuneo','Piazza Duomo'].includes(name),name)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:94})
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
