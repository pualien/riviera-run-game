import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:960,height:540}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,320))})
 const base=process.argv[2]||'http://127.0.0.1:5194'
 await page.goto(base+'/?test&manual')
 await page.waitForFunction(()=>window.lf?.ready,null,{timeout:100000})
 await page.click('[data-action=start]')
 await mkdir('output/coast',{recursive:true})
 for(const name of ['Sanremo','Diano Marina','Alassio','Borgo Marina']){
  await page.keyboard.press('m')
  await page.locator('input[type=search]').fill(name)
  await page.locator('.imp-results button').getByText(name,{exact:true}).first().click()
  await page.locator('[data-imp=go]').click()
  await page.evaluate(()=>lf.advance(3))
  await page.keyboard.down('w')
  const result=await page.evaluate(()=>{
   const {car}=lf.state.imperia
   const x=car.x,z=car.z
   for(let i=0;i<6;i++)lf.advance(10)
   return {x,z,metres:Math.hypot(car.x-x,car.z-z),draw:lf.info.draw}
  })
  console.log(name,result)
  await page.keyboard.up('w')
  await page.screenshot({path:'output/coast/'+name+'.jpg'})
  assert.ok(result.metres>.1)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
