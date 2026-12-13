// Compare the first city visit and two returns with the same save and GPU.
// Include UI processing and the first rendered frame in each sample.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const root=process.env.BASE_URL||'http://127.0.0.1:4173'
const out='output/playwright/mixed-perf'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const viewport={width:1920,height:1080}
  const page=await browser.newPage({viewport})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const {id}=await (await page.request.get(root+'/pack.json')).json()
  await page.goto(root+'/?test')
  await page.click('[data-action=start]')
  const visits=[]
  for(let i=0;i<3;i++){
    for(const city of [true,false]){
      await page.click('#pause')
      await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Saved on this device')
      const sample=await page.evaluate(async city=>{
        const raf=()=>new Promise(r=>requestAnimationFrame(r))
        const interval=[]
        let last=await raf()
        document.querySelector('[data-action="'+(city?'alba-enter':'alba-return')+'"]').click()
        if(!lf.playing||!!lf.state.city?.active!==city)throw Error('District switch failed')
        for(let i=0;i<120;i++){
          const now=await raf()
          interval.push(+(now-last).toFixed(2))
          last=now
        }
        return {city,firstFrames:interval.slice(0,8),longest:Math.max(...interval),
          slowestFrame:interval.indexOf(Math.max(...interval))+1,...lf.info.memory}
      },city)
      visits.push(sample)
      console.log(sample.city?'City':'Harbor',sample.firstFrames,sample.longest,sample.slowestFrame)
    }
  }
  const result={build:id,browser:browser.version(),viewport,errors,visits}
  await writeFile(out+'/entry.json',JSON.stringify(result,null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
