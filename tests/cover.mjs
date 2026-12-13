import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir='output/playwright/cover'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 let release
 const hold=new Promise(resolve=>release=resolve)
 await page.route('**/imperia.bin',async r=>{await hold;await r.continue()})
 await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual')
 await page.locator('#loading progress[value="2"]').waitFor()
 await page.screenshot({path:dir+'/loading.jpg'})
 release()
 await page.waitForFunction(()=>window.lf?.ready)
 for(const [width,height] of [[1280,800],[390,844],[844,390],[768,1024],[320,568]]){
   await page.setViewportSize({width,height})
   await page.screenshot({path:dir+'/'+width+'.jpg'})
   assert.ok(await page.locator('[data-action=start]').isVisible())
 }
 await page.click('[data-action=start]')
 assert.ok(await page.locator('#cover').isHidden())
 assert.deepEqual(errors,[])
}finally{await browser.close()}
