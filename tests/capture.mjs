import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.PREVIEW||'http://127.0.0.1:4173'
const dir=process.argv[2]||'output/playwright'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
const page=await browser.newPage({viewport:{width:1366,height:768}})
const errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('requestfailed',r=>errors.push(r.url()))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(-800))})
page.on('pageerror',console.error)
page.on('requestfailed',req=>console.log('FAIL',req.url()))
await page.goto(base+'/?test&manual&renderer=webgl'+(process.argv.includes('--low')?'&low=1':''))
await page.locator('[data-action=start]').waitFor({timeout:15000})
console.log('Loaded',await page.evaluate(()=>[lf.info,performance.now(),performance.getEntriesByType('resource').map(e=>[e.name.split('/').pop(),e.transferSize])]))
const shot=async label=>page.screenshot({path:dir+'/'+label+'.jpg',quality:92})
await shot('launch')
await page.click('[data-action=start]')
await page.evaluate(()=>{document.querySelector('#app').style.display='none'})
const results=[]
for(const [label,pose,wet,dusk] of [['B','start'],['A','fork'],['C','fork',true],['dusk','fork',false,true],['wet-shop','start',true],['market','market'],['sea','waterfront'],['office','handoff'],['board','board']]){
  results.push(await page.evaluate(async ({label,pose,wet,dusk})=>{
    lf.state.wet=!!wet;lf.state.dusk=!!dusk
    lf.fixture(pose)
    const raf=()=>new Promise(r=>requestAnimationFrame(r))
    const times=[]
    let previous=await raf()
    for(let i=0;i<20;i++){
      lf.advance(0)
      let now=await raf();if(i>=4)times.push(now-previous);previous=now
    }
    return {label,times,...lf.info}
  },{label,pose,wet,dusk}))
  await shot(label)
}
console.log(results.map(({label,times,draw})=>[label,draw.calls,draw.triangles,times.reduce((a,b)=>a+b)/times.length]))
if(errors.length)throw Error(errors.join('\n'))
await writeFile(dir+'/sample.json',JSON.stringify(results,null,2))
}finally{await browser.close()}
