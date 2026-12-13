// Take identical approach views at both sample rates. Keep the camera just
// off the line between the two actors, independent of the starting heading.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'output/playwright/harbor-clips'
await mkdir(dir,{recursive:true})
const url=process.env.BASE_URL||'http://127.0.0.1:4173'
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({viewport:{width:1152,height:648}})
const errors=[],checks=[],report={browser:browser.version(),errors,checks}
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const step=(n=1)=>page.evaluate(n=>lf.advance(n),n)
const click=name=>page.locator('[data-action="'+name+'"]').first().click()
const press=async k=>{await page.keyboard.down(k);await step();await page.keyboard.up(k)}
try{
  report.build=(await (await page.request.get(url+'/pack.json')).json()).id
  // Capture speech requests without playing audio through the host speakers.
  await page.addInitScript(()=>{
    window.lines=[]
    const voices=[{localService:false,lang:'en-US'},{localService:true,lang:'fr-FR'},
      {localService:true,lang:'en-GB'},{localService:true,lang:'en-US'}]
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>voices,speak:u=>lines.push({text:u.text,local:u.voice.localService,lang:u.lang}),
      cancel:()=>lines.push('cancel')
    }})
  })
  await page.goto(url+'/?test&manual')
  await click('start')
  await page.evaluate(()=>{
    Object.assign(lf.state.foot,{x:-5,y:0,z:113})
    lf.advance(2);lf.advance(1)
  })
  assert.match(await page.locator('#dialogue').textContent(),/Forno/)
  await click('pause');await click('resume')
  await page.evaluate(()=>{
    lf.reset();lf.fixture('market')
    const pts=lf.roads.market,p=pts[Math.floor(pts.length/2)]
    const v={...p,x:p.x-.025*Math.sin(p.heading),z:p.z+.025*Math.cos(p.heading),speed:4}
    Object.assign(lf.state.van,v)
    lf.advance(2)
  })
  assert.match(await page.locator('#dialogue').textContent(),/Radio/)
  await page.evaluate(()=>lf.reset())
  report.speechRequests=await page.evaluate(()=>lines)
  assert.deepEqual(report.speechRequests.map(v=>v.lang||v),['en-US','cancel','en-GB','cancel'])
  assert.ok(report.speechRequests.every(v=>v==='cancel'||v.local))
  assert.equal(await page.locator('#dialogue').textContent(),'')
  for(const fps of [30,60]){
    const movie=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-',
      '-an','-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/handoff-'+fps+'.mp4'],{stdio:['pipe','ignore','inherit']})
    const done=once(movie,'exit')
    try{
      for(const heading of [0,Math.PI/2,Math.PI]){
        await page.evaluate(heading=>{
          lf.fixture('handoff')
          Object.assign(lf.state.foot,{heading,z:-201.5})
          lf.advance(60)
        },heading)
        await page.mouse.move(625,300)
        await page.mouse.down()
        await page.mouse.move(430,300)
        await page.mouse.up()
        await step(0)
        await press('e')
        assert.equal(await page.evaluate(()=>lf.transition?.kind),'handoff')
        for(let i=0;i<72;i+=60/fps){
          if(i)await step(60/fps)
          if(!movie.stdin.write(await page.screenshot({type:'jpeg',quality:94})))await once(movie.stdin,'drain')
        }
        await step(2)
        await page.waitForFunction(()=>!lf.status.pending)
        const receipt=await page.evaluate(()=>lf.state.receipt)
        assert.equal(receipt.bonus,25)
        checks.push({fps,heading,frames:72*fps/60})
        await click('replay');await step()
      }
    }finally{movie.stdin.end();assert.equal((await done)[0],0)}
  }
  assert.deepEqual(errors,[])
  await writeFile(dir+'/clips.json',JSON.stringify(report,null,2))
  console.log(report)
} catch(e){
  console.log(errors,await page.evaluate(()=>lines))
  throw e
} finally {await browser.close()}
