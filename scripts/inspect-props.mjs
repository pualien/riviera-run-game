import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const base=process.env.PREVIEW||'http://127.0.0.1:4173'
const dir='output/playwright/models/world'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const failures=[]
  page.on('pageerror',error=>failures.push(error.message))
  page.on('requestfailed',req=>failures.push(req.url()))
  await page.goto(base+'/?test&manual&renderer=webgl')
  await page.locator('[data-action=start]').waitFor({timeout:20000})
  await page.click('[data-action=start]')
  const captures=[]
  const release=await page.evaluate(async()=>(await (await fetch("/pack.json")).json()).id)
  async function shot(label) {
    const data=await page.evaluate(()=>{
      const {x,z,heading,speed}=lf.state.seated?lf.state.van:lf.state.foot
      return {x,z,heading,speed,action:lf.action(),...lf.info}
    })
    captures.push({label,...data})
    await page.screenshot({path:dir+'/'+label+'.jpg',quality:92})
    console.log(label,data.x,data.z,data.action,data.draw.calls)
  }
  async function inspect(label,x,z,heading=0){
    await page.evaluate(({x,z,heading})=>{
      lf.fixture('start')
      Object.assign(lf.state.foot,{x,z,heading})
    },{x,z,heading})
    await page.keyboard.press('c')
    await page.evaluate(()=>lf.advance(0))
    await shot(label)
  }
  await inspect('case',0,209.6)
  await inspect('fitting',6.15,201.4,.28)
  await inspect('cart',-5.22,116.6,-.19)
  await inspect('sign',5,128,.48)
  await inspect('poster-side',3.95,-197.22,-.15)
  await page.evaluate(()=>lf.fixture('board'))
  await shot('board')
  assert.equal(captures.at(-1).action,'Read poster')
  await page.keyboard.press('e')
  await page.evaluate(()=>lf.advance(1))
  await shot('poster')
  if(!(await page.evaluate(()=>lf.playing)))await page.keyboard.press('Escape')
  // Only test setup uses bookmarks. Both passes below move through the live
  // simulation with keyboard throttle, observing the sign and road clearance.
  for(const [name,z,heading] of [['outbound',203,0],['return',109,Math.PI]]){
    await page.evaluate(({z,heading})=>{
      lf.fixture('seated')
      Object.assign(lf.state.van,{x:heading?-2:1.45,z,heading})
      Object.assign(lf.state.foot,{x:heading?-2:1.45,z,heading})
    },{z,heading})
    await page.keyboard.press('c')
    await page.evaluate(()=>lf.advance(1))
    await page.keyboard.down('w')
    for(let i=0;i<34;i++){
      await page.evaluate(()=>lf.advance(15))
      if([10,16,20,23,26].includes(i))await shot(name+'-'+i)
      if(await page.evaluate(()=>lf.state.van.z<101||lf.state.van.z>205))break
    }
    await page.keyboard.up('w')
    await shot(name+'-end')
    if(name==='outbound')assert(captures.at(-1).z<124)
    else assert(captures.at(-1).z>124)
  }
  await writeFile(dir+'/captures.json',JSON.stringify({browser:browser.version(),base,release,captures,failures},null,2)+'\n')
  assert.deepEqual(failures,[])
}finally{await browser.close()}
