import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/coastal'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination){
        window.meter=this.context.createAnalyser()
        connect.call(this,window.meter)
      }
      return connect.call(this,node,...args)
    }
  })
  const press=async action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
  const step=n=>page.evaluate(n=>lf.advance(n),n)
  const shot=async name=>{
    await step(30)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:94})
    assert.deepEqual(errors,[])
  }
  async function settings(changes){
    await press('pause');await press('settings')
    for(const [key,value] of Object.entries(changes))await page.locator('[data-setting="'+key+'"]').setChecked(value)
    await press('close');await press('resume');await step(5)
  }
  const level=async loud=>page.waitForFunction(loud=>{
    const a=new Float32Array(window.meter.fftSize)
    window.meter.getFloatTimeDomainData(a)
    return (a.some(v=>Math.abs(v)>.0001))===loud
  },loud,{timeout:5000})
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&quality=ultra')
  await page.waitForFunction(()=>window.lf?.ready)
  await press('start');await step(4)
  await level(true)
  await press('im-map')
  await page.locator('input[type="search"]').fill('Calata Cuneo')
  await page.locator('.imp-results button').first().click()
  await page.locator('[data-imp="go"]').click()
  await shot('clear')
  await settings({showers:true,muted:true})
  await level(false)
  assert.equal(await page.evaluate(()=>lf.state.wet),false)
  await shot('rain')
  await settings({dusk:true,muted:false})
  await level(true)
  await shot('evening')
  await press('interact');await step(3)
  assert.equal(await page.evaluate(()=>lf.state.imperia.driving),false)
  await page.evaluate(()=>{
    const v=lf.state.imperia
    Object.assign(v.foot,{x:2626,z:1371,heading:-.23})
    v.car={...v.car}
  })
  await shot('shops')
  await settings({reduced:true});await shot('reduced')
  await settings({showers:false,reduced:false,wet:true});await shot('after')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
