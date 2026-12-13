import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/dante'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const small of [false,true]){
    const page=await browser.newPage({viewport:small?{width:844,height:390}:{width:1280,height:720},hasTouch:small,isMobile:small})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual'+(small?'&low=1':'&quality=ultra'))
    await page.waitForFunction(()=>window.lf?.ready)
    for(const action of ['start','interact']){
      await page.locator('button[data-action="'+action+'"]:visible').first().click()
      await page.evaluate(()=>lf.advance(3))
    }
    for(const [name,x,z,heading] of [
      ['west',2355,1159,-1.34],['east',2384,1136,1.79],['north',2359,1125,-1.34],
      ['shops',2346,1161,-.77],['dusk',2394,1137,1.43],['away',835,2653,2.41],['return',2355,1159,-1.34]
    ]){
      if(name==='dusk'||name==='away'){
        const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
        await press('pause');await press('settings')
        await page.locator('[data-setting="dusk"]').setChecked(name==='dusk')
        await press('close');await press('resume')
      }
      const stats=await page.evaluate(async({name,x,z,heading})=>{
        const v=lf.state.imperia
        v.tick=120
        Object.assign(v.foot,{x,z,heading,speed:0})
        v.car={...v.car}
        const gl=document.querySelector('#scene').getContext('webgl2')
        const times=[]
        for(let i=0;i<(name==='west'?35:5);i++){
          const start=performance.now()
          lf.advance(1)
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
          if(i>=5)times.push(performance.now()-start)
        }
        return {...lf.info.draw,...lf.info.memory,median:times.sort((a,b)=>a-b)[15]}
      },{name,x,z,heading})
      if(name==='west'){
        console.log(small?'touch':'desktop',stats)
        assert.ok(stats.calls<250&&stats.triangles<1200000)
      }
      await page.screenshot({path:dir+'/'+(small?'touch-':'')+name+'.jpg',quality:94})
      assert.deepEqual(errors,[])
    }
    await page.close()
  }
}finally{await browser.close()}
