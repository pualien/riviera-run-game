// Run with both local servers up. Fixed views verify lighting and the
// comparison tool. All changes to trip state occur in a fresh test profile.
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const out=process.argv[2]||'output/playwright/lighting'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
const report={browser:browser.version(),errors}
const listen=page=>{
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('requestfailed',r=>errors.push([r.url(),r.failure()?.errorText]))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
}
function changed(a,b,region,channel=0){
  const [x0,y0,x1,y1]=region
  let brighter=0,dimmer=0
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=4*(y*a.width+x)+channel
    const diff=b.data[i]-a.data[i]
    if(diff>12)brighter++
    if(diff< -12)dimmer++
  }
  return {region,brighter,dimmer}
}
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  listen(page)
  const root='http://127.0.0.1:4173'
  await page.goto(root+'/?test&manual')
  report.build=(await (await page.request.get(root+'/pack.json')).json()).id
  await page.locator('[data-action=start]').click()
  await page.evaluate(()=>{
    document.querySelector('#app').hidden=true
    lf.fixture('fork')
    lf.state.dusk=false
    lf.state.wet=false
    lf.state.van.braking=false
  })
  const frame=async label=>{
    await page.evaluate(()=>lf.advance(0))
    const result=PNG.sync.read(await page.screenshot())
    if(label)await page.screenshot({path:out+'/'+label+'.jpg',quality:92})
    return result
  }
  const brakeOff=await frame()
  await page.evaluate(()=>{lf.state.van.braking=true})
  const brakeOn=await frame()
  report.lampRed=changed(brakeOff,brakeOn,[521,547,841,645])
  assert.ok(report.lampRed.brighter>500)
  await page.evaluate(()=>{lf.state.wet=true})
  const wet=await frame()
  report.wetAsphalt=changed(brakeOn,wet,[25,501,515,750])
  report.vanBody=changed(brakeOn,wet,[600,459,750,588])
  assert.ok(report.wetAsphalt.brighter+report.wetAsphalt.dimmer>10000)
  assert.ok(report.vanBody.brighter+report.vanBody.dimmer<80)
  await page.evaluate(()=>{lf.state.dusk=true;lf.state.wet=false})
  const dusk=await frame()
  report.sky=changed(brakeOn,dusk,[500,35,800,125],2)
  assert.ok(report.sky.dimmer>10000)
  // Mouse orbit around the same van and a downwards pitch to reveal the beam.
  await page.mouse.move(282,310)
  await page.mouse.down()
  await page.mouse.move(804,439,{steps:10})
  await page.mouse.up()
  await page.evaluate(()=>lf.advance(8))
  report.orbit=await page.evaluate(()=>lf.yaw)
  assert.ok(Math.abs(report.orbit)>2)
  const front=await frame('headlights')
  await page.evaluate(()=>{lf.state.worldTick+=120})
  const later=await frame('harbor-motion')
  report.worldTime=changed(front,later,[0,0,1366,768])
  assert.ok(report.worldTime.brighter+report.worldTime.dimmer>500)
  await page.evaluate(()=>{lf.state.wet=true})
  await frame('headlights-wet')
  report.webgl=await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError())
  assert.equal(report.webgl,0)
  await page.close()
  report.compare=[]
  for(const [width,height] of [[1366,900],[390,844]]){
    const c=await browser.newPage({viewport:{width,height},hasTouch:width<600})
    listen(c)
    const plus=out.includes('m1-plus'),m3=out.includes('/m3')
    await c.goto('http://127.0.0.1:5173/docs/realism/compare.html'+(m3?'?m3':plus?'?m1plus':''))
    const range=c.getByRole('slider')
    await range.focus()
    await c.keyboard.press('ArrowLeft')
    assert.equal(await range.inputValue(),'49')
    for(const id of ['B','C','dusk','market','sea','A']){
      const button=c.locator('[data-view="'+id+'"]')
      if(width<600) await button.tap()
      else await button.click()
      await c.waitForFunction(id=>[...document.images].every(i=>i.naturalWidth===1366&&i.src.endsWith('/'+id+'.jpg')),id)
      const paths=await c.evaluate(()=>[...document.images].map(img=>new URL(img.src).pathname))
      assert.deepEqual(paths,m3?['/docs/m3/'+id+'.jpg','/docs/m1-plus/'+id+'.jpg']:plus?['/docs/m1-plus/'+id+'.jpg','/docs/realism/'+id+'.jpg']:
        ['/docs/realism/'+id+'.jpg','/docs/realism/baseline/'+id+'.jpg'])
    }
    for(const at of ['0','100','50']){
      await c.locator('[data-at="'+at+'"]').click()
      assert.equal(await range.inputValue(),at)
    }
    const overflow=await c.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
    assert.equal(overflow,false)
    report.compare.push({width,height,overflow,cameras:6})
    await c.screenshot({path:out+'/compare-'+width+'.jpg',quality:90})
    await c.close()
  }
  assert.deepEqual(errors,[])
  await writeFile(out+'/lighting.json',JSON.stringify(report,null,2))
  console.log(report)
}finally{await browser.close()}
