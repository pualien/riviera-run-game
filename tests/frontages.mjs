import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
export async function inspectFrontages(district,views,calls,triangles){
  const dir='output/playwright/'+district
  await mkdir(dir,{recursive:true})
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
  try{
    for(const small of [false,true]){
      const page=await browser.newPage({viewport:small?{width:844,height:390}:{width:1280,height:720},hasTouch:small,isMobile:small})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual'+(small?'&low=1':'&quality=ultra'))
      await page.waitForFunction(()=>window.lf?.ready,null,{timeout:120000})
      console.log(await page.locator('script[type=module]').first().getAttribute('src'))
      for(const action of ['start','interact']){
        await page.locator('button[data-action="'+action+'"]:visible').first().click()
        await page.evaluate(()=>lf.advance(3))
      }
      let wet=false
      for(const [name,x,z,heading,rain=false,raise=0] of views){
        if(name==='dusk'||name==='away'||rain!==wet){
          const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
          await press('pause');await press('settings')
          await page.locator('[data-setting="dusk"]').setChecked(name==='dusk')
          if(rain!==wet)await page.locator('[data-setting="wet"]').setChecked(rain)
          wet=rain
          await press('close');await press('resume')
        }
        const stats=await page.evaluate(({measure,x,z,heading,rain})=>{
          const v=lf.state.imperia
          v.tick=rain?240:120
          Object.assign(v.foot,{x,z,heading,speed:0})
          v.car={...v.car}
          const gl=document.querySelector('#scene').getContext('webgl2')
          const times=[]
          for(let i=0;i<(measure?35:5);i++){
            const start=performance.now()
            lf.advance(1)
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
            if(i>=5)times.push(performance.now()-start)
          }
          return {...lf.info.draw,...lf.info.memory,median:times.sort((a,b)=>a-b)[15]}
        },{measure:name===views[0][0],x,z,heading,rain})
        if(name===views[0][0]){
          console.log(small?'touch':'desktop',stats)
          assert.ok(stats.calls<calls&&stats.triangles<triangles)
        }
        if(raise){
          const {width,height}=page.viewportSize()
          await page.mouse.move(width/2,height*.58)
          await page.mouse.down()
          await page.mouse.move(width/2,height*.58-raise,{steps:5})
          await page.mouse.up()
          await page.evaluate(()=>lf.advance(3))
        }
        await page.screenshot({path:dir+'/'+(small?'touch-':'')+name+'.jpg',quality:94})
        assert.deepEqual(errors,[])
      }
      await page.close()
    }
  }finally{await browser.close()}
}
