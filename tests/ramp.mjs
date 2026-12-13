// C1. One warm-up, then ten real out-and-back traversals with a job aboard.
// The ramp is a resident extension and has no tile boundary to stream.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]||'output/playwright/ramp'
await mkdir(out,{recursive:true})
const url='http://127.0.0.1:4173'
const browser=await chromium.launch({channel:'chrome'})
const ctx=await browser.newContext({viewport:{width:960,height:540}})
const page=await ctx.newPage(),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const go=async()=>{await page.goto(url+'/?test&manual');await page.locator('[data-action=start]').click()}
try{
  const {id:build}=await (await page.request.get(url+'/pack.json')).json()
  await go()
  await page.locator('[data-action=pause]').click()
  await page.locator('[data-action=offline]').click()
  await page.waitForFunction(()=>document.querySelector('#pack')?.textContent==='Ready offline')
  await ctx.setOffline(true)
  await go()
  const laps=await page.evaluate(()=>{
    const s=lf.state
    lf.fixture('market')
    if(!s.shore.enabled||navigator.onLine)throw Error('offline expansion unavailable')
    s.phase='explore';s.cargo='delivered'
    s.life.job={id:'ramp',step:1,pay:80,kind:'chairs'}
    Object.assign(s.van,{x:-51,y:7,z:4,heading:-Math.PI/2})
    const v=s.van,ids=s.actors.map(a=>a.id).join('/'),results=[]
    const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
    const run=(code,done)=>{
      key(code,true)
      let n=0,peak=0
      while(!done()&&n++<100){
        lf.advance(12)
        if(Math.abs(v.speed)>Math.abs(peak))peak=v.speed
        if(s.life.job?.id!=='ramp'||s.life.job.step!==1||ids!==s.actors.map(a=>a.id).join('/'))throw Error('job or actor set changed')
        if(v.curbHits||s.incident)throw Error('contact '+JSON.stringify([v,s.incident]))
      }
      if(!done())throw Error('stuck '+JSON.stringify(v))
      key(code,false)
      lf.advance(1)
      return peak
    }
    for(let i=0;i<=10;i++){
      const speed=run('KeyW',()=>v.x< -87)
      run('Space',()=>v.speed===0)
      const far=v.x
      if(v.y>.05)throw Error('missed yard')
      const reverse=run('KeyS',()=>v.x> -54)
      run('Space',()=>v.speed===0)
      lf.advance(20)
      if(v.y<6.9||reverse>=-4||speed<9)throw Error('missed ramp '+JSON.stringify({speed,reverse,v}))
      results.push({lap:i,far,near:v.x,speed,reverse,...lf.info.memory})
    }
    return results
  })
  for(const field of ['textures','geometries'])assert.ok(laps.at(-1)[field]<=1.05*laps[0][field])
  assert.deepEqual(errors,[])
  await writeFile(out+'/ramp.json',JSON.stringify({browser:browser.version(),build,offline:true,laps,errors},null,2))
  console.log('Offline ramp crossings with chairs aboard',laps[0],laps.at(-1))
}finally{await browser.close()}
