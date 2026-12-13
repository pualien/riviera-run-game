// Matched gameplay cameras and a fixed-clock rainy save on a fresh profile.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {shelters} from '../src/shelters.ts'
import {ground} from '../src/roads.ts'

const root=process.env.BASE_URL||'http://127.0.0.1:4173'
const out=process.argv[2]||'output/playwright/m9'
const url=root+'/?test&manual'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const report={browser:browser.version(),images:{},errors:[]}
await mkdir(out,{recursive:true})
try{
  const freshPage=async()=>{
    const page=await browser.newPage({viewport:{width:1366,height:768}})
    page.on('pageerror',e=>report.errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
    return page
  }
  const shot=async(page,label)=>{
    report.images[label]=await page.evaluate(()=>{
      const {x,y,z}=lf.state.seated?lf.state.van:lf.state.foot
      return {x,y,z,yaw:lf.yaw,worldTick:lf.state.worldTick,...lf.info}
    })
    await page.screenshot({path:out+'/'+label+'.jpg',quality:94})
  }
  for(const low of [true,false]){
    const page=await freshPage()
    report.id=(await (await page.request.get(root+'/pack.json')).json()).id
    await page.goto(url+(low?'&low=1':''))
    await page.locator('button[data-action="start"]').click()
    await page.addStyleTag({content:'#app, output{visibility:hidden!important}'})
    for(const name of ['fork','market','waterfront']){
      for(const dusk of [false,true]){
        await page.evaluate(({name,dusk})=>{
          lf.state.life.auto=false
          Object.assign(lf.state,{wet:dusk,dusk})
          lf.fixture(name)
        },{name,dusk})
        await shot(page,name+(dusk?'-rain-dusk':'')+(low?'-low':''))
      }
    }
    if(!low){
      await page.evaluate(()=>{
        lf.state.wet=lf.state.dusk=false
        lf.fixture('start')
        Object.assign(lf.state.foot,{x:-3.74,y:0,z:115,heading:-.73})
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}))
        lf.advance(0)
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC'}))
      })
      await shot(page,'market-front')
      await page.evaluate(()=>{
        lf.fixture('handoff')
      })
      await page.keyboard.down('e')
      await page.evaluate(()=>lf.advance(34))
      await page.keyboard.up('e')
      await shot(page,'handoff')
    }
    await page.close()
  }
  // The handoff created a receipt. Use an isolated profile for the weather cycle.
  const rain=await freshPage()
  await rain.goto(url)
  const press=name=>rain.locator('[data-action="'+name+'"]:visible').first().click()
  await press('start')
  const walkers=()=>rain.evaluate(()=>({
    climate:lf.state.life.climate,
    walkers:lf.state.actors.filter(a=>a.kind==='walker').map(({id,task,x,z})=>({id,task,x,z}))
  }))
  // Let the westbound van clear the first camera without moving either walker.
  await rain.evaluate(()=>lf.advance(8070))
  const before=await walkers()
  assert.ok(before.climate.rain>0)
  assert.equal(before.walkers.filter(a=>a.task==='shelter').length,2)
  await press('pause')
  await rain.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
  await press('offline')
  await rain.waitForFunction(()=>document.querySelector('#pack')?.textContent==='Ready offline')
  await rain.context().setOffline(true)
  assert.ok((await rain.reload()).fromServiceWorker())
  await press('start')
  assert.deepEqual(await walkers(),before)
  report.offline=before
  await rain.addStyleTag({content:'#app, output{visibility:hidden!important}'})
  for(const [index,p] of shelters.entries()){
    const heading=p.heading-Math.PI/2
    const x=p.x+Math.cos(p.heading)*2.1,z=p.z+Math.sin(p.heading)*2.1
    await rain.evaluate(p=>{
      lf.fixture('start')
      Object.assign(lf.state.foot,p)
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}))
      lf.advance(0)
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC'}))
    },{x,y:ground(x,z),z,heading})
    await rain.screenshot({path:out+'/shelter-'+(index+1)+'.jpg',quality:93})
  }
  await rain.evaluate(()=>lf.fixture('handoff'))
  report.offer=await rain.evaluate(()=>lf.action())
  assert.match(report.offer,/Hand over reel/)
  await rain.keyboard.down('e')
  await rain.evaluate(()=>lf.advance(36))
  await rain.keyboard.up('e')
  assert.ok(await rain.evaluate(()=>lf.state.receipt))
  await rain.screenshot({path:out+'/rain-handoff.jpg',quality:92})
  assert.deepEqual(report.errors,[])
  console.log('PASS',report.id,'matched daylight, wet dusk and low graphics, both walkers restored offline, six shelters, handoff during rain')
}finally{
  await browser.close()
  await writeFile(out+'/review.json',JSON.stringify(report,null,2))
}
