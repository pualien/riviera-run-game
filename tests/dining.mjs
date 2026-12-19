import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/dining/'+(process.argv[2]||'local')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
    const step=n=>page.evaluate(n=>lf.advance(n),n)
    async function shot(name){
      await page.screenshot({path:dir+'/'+(touch?'touch-':'')+name+'.jpg',quality:95})
      assert.deepEqual(errors,[])
    }
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:5194')+'/?test&manual'+(touch?'&low=1':'&quality=ultra'))
    await page.waitForFunction(()=>window.lf?.ready,null,{timeout:120000})
    console.log(await page.locator('script[type=module]').first().getAttribute('src'))
    await press('start');await step(3);await press('interact');await step(3)

    async function interact(){
      await press('interact');await step(2)
    }
    async function walk(key){
      await page.keyboard.down(key);await step(72);await page.keyboard.up(key);await step(2)
    }
    for(const [id,x,z,item,price] of [['bakery',2615.7,1369.1,'olive',4],['trattoria',2627.1,1368.9,'trofie',8]]){
      await page.evaluate(({x,z})=>{
        const v=lf.state.imperia
        Object.assign(v.foot,{x,z,heading:0,speed:0})
        v.car={...v.car}
        v.career.cash=20
        lf.advance(3)
      },{x,z})
      const room=()=>page.evaluate(()=>lf.state.imperia.career.room)
      await interact()
      assert.equal((await room())?.shop,id)
      await shot(id)
      await walk('w')
      await interact()
      await shot(id+'-menu')
      await press('im-order-'+item);await step(48)
      assert.equal((await room()).served,item)
      assert.equal(await page.evaluate(()=>lf.state.imperia.career.cash),20-price)
      await shot(id+'-dish')
      if(id==='bakery'){
        await press('pause')
        await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
        await page.reload()
        await page.waitForFunction(()=>window.lf?.ready,null,{timeout:120000})
        await press('start');await step(2)
        assert.equal((await room()).served,item)
        assert.equal(await page.evaluate(()=>lf.state.imperia.career.cash),20-price)
      }
      await interact()
      assert.equal((await room()).served,undefined)
      await walk('s');await interact()
      assert.equal(await room(),undefined)
    }
    await page.close()
  }
}finally{await browser.close()}
