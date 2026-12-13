import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
const duration=Number(process.argv[2]||600)
// Touch profile runs the normal adaptive renderer on the same desktop GPU.
// This exercises the default mobile path without overriding the quality tier.
const touch=process.argv.includes('--touch')
const viewport=touch?{width:844,height:390}:{width:1920,height:1080}
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const dir='output/playwright/performance'
await mkdir(dir,{recursive:true})
const url=process.env.BASE_URL||'http://127.0.0.1:4173'
try{
  const page=await browser.newPage({viewport,deviceScaleFactor:touch?2:1,hasTouch:touch,isMobile:touch})
  page.on('console',msg=>{if(['log','error'].includes(msg.type()))console.log(msg.text().slice(-300))})
  page.on('pageerror',console.error)
  const session=await page.context().newCDPSession(page)
  await session.send('Network.setCacheDisabled',{cacheDisabled:true})
  const response=await page.goto(url+'/?test&renderer=webgl')
  const build=await (await page.request.get(url+'/pack.json')).json()
  await page.waitForFunction(()=>window.lf?.ready)
  await page.click('[data-action=start]')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>lf.state.started)
  await page.keyboard.up('w')
  const launch=await page.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2')
    const files=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].filter(e=>e.initiatorType!=='fetch'||!e.name.includes('pack.json')).map(e=>[e.name.split('/').pop(),e.transferSize])
    return {files,bytes:files.reduce((sum,e)=>sum+e[1],0),firstMovementMs:performance.now(),
      renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
  })
  console.log(launch,build.id)
  const source=await readFile(new URL('./pilot.mjs',import.meta.url),'utf8')
  const metrics=await page.evaluate(async ({duration,source})=>{
    const {routePilot}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(source))
    const times=[],laps=[],heap=[],scale={}
    let last=0,start=performance.now(),held=[],lastLap=0,pilot,idx=0,stuck=0,lastZ=0,lastLog=0
    const keys=next=>{
      const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
      for(const k of held)if(!next.includes(k))key(k,false)
      for(const k of next)if(!held.includes(k))key(k,true)
      held=next
    }
    const route=()=>{
      keys([])
      const which=idx%2?'market':'waterfront'
      lf.reset()
      lf.state.wet=idx%4>=2
      lf.fixture('seated')
      pilot=routePilot(which,lf.roads,false)
      lastLap=performance.now();idx++;stuck=0
    }
    route()
    while(performance.now()-start<duration*1000){
      const t=await new Promise(r=>requestAnimationFrame(r))
      if(last)times.push(t-last)
      last=t
      const {scale:s}=lf.status
      scale[s]=(scale[s]||0)+1
      if(!lf.playing)throw Error('interrupted')
      if(times.length%3===0){
        const {steer,gas,brake,done}=pilot(lf.state)
        keys([gas?'KeyW':'',brake?'KeyS':'',steer===-1?'KeyA':steer===1?'KeyD':''].filter(Boolean))
        const z=lf.state.van.z
        if(Math.abs(z-lastZ)<.002)stuck++;else stuck=0
        lastZ=z
        if(done||stuck>160||t-lastLap>118000){
          laps.push({i:idx,z,done,seconds:(t-lastLap)/1000,info:{...lf.info.memory}})
          console.log(JSON.stringify(laps.at(-1)))
          route()
        }
      }
      if(t-lastLog>30000){heap.push({seconds:(t-start)/1000,bytes:performance.memory?.usedJSHeapSize,...lf.info.memory});lastLog=t}
    }
    times.sort((a,b)=>a-b)
    const pct=p=>times[Math.floor(times.length*p)]
    return {duration,frames:times.length,p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(.99999),scale,laps,heap}
  },{duration,source})
  const report={build:build.id,bytes:build.bytes,viewport:touch?'844x390 DPR 2, touch emulation':'1920x1080',fromCache:response.fromServiceWorker(),browser:browser.version(),launch,metrics}
  await writeFile(dir+'/'+duration+(touch?'s-touch.json':'s.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify(metrics).slice(0,600))
}finally{await browser.close()}
