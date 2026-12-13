import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'output/playwright/cove-check'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[],samples=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto((process.env.PREVIEW||'http://127.0.0.1:4173')+'/?test&manual')
  await page.click('[data-action=start]')
  await page.evaluate(()=>{
    document.querySelector('#app').style.display='none'
    lf.state.phase='explore'
    lf.state.cargo='delivered'
    lf.state.life.auto=false
    lf.state.opening=true
  })
  for(const [name,x,y,z,heading] of [
    ['ramp',-48,7,4,-Math.PI/2],['yard',-109,0,-6,-.29],['board',-102,0,-18,0],
    ['cove',-112.7,0,14,-3.0],['beach',-112,-.21,34,Math.PI],
    ['swim',-110,-2.48,51,2.38],['ladder',-94,-2.48,54,.36],
    ['shuttle',-54,7,1,0],['ride',-54,7,1,0],['garage',-116,0,-10,0],
    ['cinema',-98,0,26,Math.PI/2]]){
    const sample=await page.evaluate(({name,x,y,z,heading})=>{
      const s=lf.state
      if(name==='garage')for(const item of ['boathouse','lights','cinema'])s.life.entries.push({id:'buy/'+item,amount:-100,kind:'purchase',item})
      s.dusk=name==='cinema'
      s.shore.swim=y< -2?1:0
      s.shore.ride=name==='ride'
      s.shore.from=1
      s.worldTick=name==='ride'?2360:1441
      Object.assign(s.foot,{x,y,z,heading,speed:0})
      dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}))
      lf.advance(name==='ride'||y< -2?1:2)
      dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC'}))
      for(let j=0;j<4;j++)lf.advance(0)
      return {name,action:lf.action(),hint:lf.actionState,yaw:lf.yaw,...lf.info}
    },{name,x,y,z,heading})
    samples.push(sample)
    console.log(name,sample.yaw,sample.action,sample.hint)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:92})
  }
  await writeFile(dir+'/sample.json',JSON.stringify(samples,null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
