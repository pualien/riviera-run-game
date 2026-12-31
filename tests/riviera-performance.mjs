import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:960,height:540}})
 page.on('pageerror',console.error)
 const base=process.argv[2]||'http://127.0.0.1:5194'
 await page.goto(base+'/?test&manual')
 await page.waitForFunction(()=>window.lf?.ready,null,{timeout:100000})
 await page.click('[data-action=start]')
 console.log(await page.evaluate(async()=>{
  const ready=performance.now(),times=[]
  for(let i=0;i<32;i++){
   await new Promise(requestAnimationFrame)
   const start=performance.now()
   lf.advance(2)
   if(i>=12)times.push(performance.now()-start)
  }
  times.sort((a,b)=>a-b)
  return {ready,median:times[10],p95:times[18],info:lf.info}
 }))
}finally{await browser.close()}
