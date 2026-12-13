import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const dir='output/playwright/streaming'
await mkdir(dir,{recursive:true})
const phone=process.env.PHONE_CDP
const browser=phone?await chromium.connectOverCDP(phone):await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const touch of phone?[true]:[false,true]){
    const tier=phone?'phone':touch?'touch':'desktop'
    const page=phone?await browser.contexts()[0].newPage():await browser.newPage({serviceWorkers:'block',viewport:touch?{width:844,height:390}:{width:1280,height:720},
      deviceScaleFactor:touch?2:1,isMobile:touch,hasTouch:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.addInitScript(()=>{
      window.uploads=0
      const gl=WebGL2RenderingContext.prototype
      for(const name of ['texSubImage2D','compressedTexSubImage2D','texImage2D']){
        const original=gl[name]
        gl[name]=function(...args){
          if(args.at(-1)!=null)window.uploads++
          return original.apply(this,args)
        }
      }
    })
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual'+(touch?'&low=1':'&quality=ultra'))
    await page.waitForFunction(()=>window.lf?.ready)
    const ready=await page.evaluate(()=>Math.round(performance.now()))
    await page.locator('button[data-action="start"]:visible').first().click()
    const result=await page.evaluate(async()=>{
      const v=lf.state.imperia
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
      const memory=()=>({...lf.info.memory})
      function move(x,heading){
        Object.assign(v.car,{x,z:1391.5-(x-2465)*.069,heading,speed:0})
        lf.advance(1)
      }
      async function settle(){
        v.car={...v.car}
        for(let i=0;i<16;i++){move(2480,1.5);await frame()}
        return memory()
      }
      const samples=[]
      async function drive(record=false){
        let last=await frame()
        for(const direction of [1,-1]){
          for(let i=1;i<=128;i++){
            const x=direction===1?2480+2*i:2736-2*i
            const before=window.uploads
            move(x,direction*1.5)
            const now=await frame()
            if(record)samples.push({x,ms:now-last,uploads:window.uploads-before,...memory()})
            last=now
          }
        }
        return settle()
      }
      const initial=await settle(),startupUploads=window.uploads
      const returned=await drive(true),routeUploads=window.uploads-startupUploads
      const secondReturn=await drive(),thirdReturn=await drive()
      const bytes=performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0)
      return {initial,returned,secondReturn,thirdReturn,startupUploads,routeUploads,bytes,ultra:lf.info.ultra,samples}
    })
    const {samples,...stats}=result
    const times=samples.map(s=>s.ms).sort((a,b)=>a-b)
    const summary={tier,ready,...stats,median:times[128],p95:times[243],max:times.at(-1),peakUploads:Math.max(...samples.map(s=>s.uploads))}
    console.log(JSON.stringify(summary))
    await writeFile(dir+'/'+tier+'.json',JSON.stringify({summary,samples},null,2))
    await page.screenshot({path:dir+'/'+tier+'.jpg',quality:94})
    await page.close()
    assert.deepEqual(errors,[])
    assert.ok(result.thirdReturn.textures<=result.secondReturn.textures+8)
    assert.ok(result.thirdReturn.geometries<=result.secondReturn.geometries+20)
    assert.equal(result.ultra,!touch)
  }
}finally{await browser.close()}
