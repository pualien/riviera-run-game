// Run against npm run preview. These are the unmodified follow cameras.
// Capture and timing are separate passes. Never include screenshot/encoding time in rAF.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'output/playwright/intersection'
await mkdir(dir,{recursive:true})
const url=process.env.BASE_URL||'http://127.0.0.1:4173'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[]
const report={browser:browser.version(),errors}
const cameras=[
  ['approach',1.7,135,0,true],['fork',1.5,118,0,true],['wet',1.5,118,0,true,true],
  ['evening',1.5,118,0,true,true,true],['market',-3.74,115,-.73,false],
  ['quay',1.45,111,.95,false],['shops',-3.64,122,-1.28,false]
]
async function pose(page,[label,x,z,heading,drive,wet=false,dusk=false]){
  await page.evaluate(({x,z,heading,drive,wet,dusk})=>{
    lf.reset()
    lf.fixture(drive?'fork':'start')
    const s=lf.state
    s.life.auto=false
    Object.assign(s,{worldTick:0,wet,dusk})
    for(const actor of drive?[s.foot,s.van]:[s.foot])Object.assign(actor,{x,z,y:0,heading,speed:0})
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}))
    lf.advance(0)
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC'}))
    lf.advance(0)
  },{x,z,heading,drive,wet,dusk})
}
async function record(page,label,cam,frames){
  const movie=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-',
    '-an','-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/'+label+'.mp4'],{stdio:['pipe','ignore','inherit']})
  const exit=once(movie,'exit')
  await pose(page,cam)
  await page.keyboard.down('w')
  for(let i=0;i<frames;i++){
    await page.evaluate(()=>lf.advance(2))
    if(!movie.stdin.write(await page.screenshot({type:'jpeg',quality:95})))await once(movie.stdin,'drain')
  }
  await page.keyboard.up('w')
  movie.stdin.end()
  assert.equal((await exit)[0],0)
}
async function run(touch){
  const viewport=touch?{width:844,height:390}:{width:1366,height:768}
  const page=await browser.newPage({viewport,deviceScaleFactor:touch?2:1,isMobile:touch,hasTouch:touch})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1800))}})
  page.on('requestfailed',r=>errors.push(r.url()))
  const session=await page.context().newCDPSession(page)
  const {id,bytes,files}=await (await page.request.get(url+'/pack.json')).json()
  Object.assign(report,{id,bytes,resources:files.length})
  await page.goto(url+'/?test&manual&renderer=webgl'+(touch?'&low=1':''))
  await page.locator('[data-action=start]').click({timeout:30000})
  const stats=await page.evaluate(()=>{
    document.querySelector('#app').style.display='none'
    const canvas=document.querySelector('#scene'),gl=canvas.getContext('webgl2')
    const renderer=gl.getExtension('WEBGL_debug_renderer_info')
    return {width:canvas.width,height:canvas.height,
      gpu:renderer?gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      pageBytes:[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].reduce((s,e)=>s+e.transferSize,0)}
  })
  report[touch?'touchEmulation':'desktop']=stats
  stats.cameras=[]
  for(const cam of touch?[cameras[1]]:cameras){
    await pose(page,cam)
    await page.screenshot({path:dir+'/'+(touch?'touch':cam[0])+'.jpg',quality:94})
    stats.cameras.push({pose:cam,...await page.evaluate(()=>({yaw:lf.yaw,...lf.info}))})
  }
  await pose(page,cameras[0])
  await page.keyboard.down('w')
  const times=await page.evaluate(async()=>{
    const times=[]
    let previous
    for(let i=0;i<216;i++){
      const now=await new Promise(r=>requestAnimationFrame(r))
      if(i>=36)times.push(now-previous)
      previous=now
      lf.advance(1)
    }
    const gl=document.querySelector('#scene').getContext('webgl2')
    return {times,info:lf.info,z:lf.state.van.z,glError:gl.getError(),ticks:lf.state.worldTick}
  })
  await page.keyboard.up('w')
  assert.equal(times.glError,0)
  assert.equal(times.ticks,216)
  const sorted=[...times.times].sort((a,b)=>a-b)
  const fps=1000*sorted.length/sorted.reduce((a,b)=>a+b,0)
  Object.assign(stats,{...times,fps,p50:sorted[90],p95:sorted[170],p99:sorted[178],
    heap:await session.send('Runtime.getHeapUsage')})
  console.log(dir,id,bytes,stats.width,stats.gpu,stats.z,fps,stats.p95,stats.heap.usedSize)
  if(!touch){
    await record(page,'drive',cameras[0],108)
    if(process.argv.includes('--walk')){
      await record(page,'walk',['walk',-5.45,127,-.11,false],80)
      await record(page,'quay-motion',['quay',1.45,111,.95,false,true],72)
    }
  }
  await page.close()
}
try{
  await run(false)
  await run(true)
  await writeFile(dir+'/measurements.json',JSON.stringify(report,null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
