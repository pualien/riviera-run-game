import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Fixed-distance traversal. Keep UI, traffic, simulation and car reflections
// active. Place the car before every tick to remove steering variability.
const dir='output/playwright/pacing/'+(process.env.RUN||'current')
await mkdir(dir,{recursive:true})
const phone=process.env.PHONE_CDP
const browser=phone?await chromium.connectOverCDP(phone):await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const tier of phone?['phone']:['desktop','touch']){
    if(process.env.TIER&&tier!==process.env.TIER)continue
    const small=tier!=='desktop'
    const page=phone?await browser.contexts()[0].newPage():await browser.newPage({
      viewport:small?{width:844,height:390}:{width:1280,height:720},deviceScaleFactor:small?2:1,
      isMobile:small,hasTouch:small,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual'+(small?'&low=1':'&quality=ultra'))
    await page.waitForFunction(()=>window.lf?.ready)
    const press=async action=>{
      await page.locator('button[data-action="'+action+'"]:visible').first().click()
      await page.evaluate(()=>lf.advance(0))
    }
    await press('start')
    for(const wet of [false,true]){
      await press('pause');await press('settings')
      await page.locator('[data-setting="wet"]').setChecked(wet)
      await press('close');await press('resume')
      const result=await page.evaluate(async()=>{
        const v=lf.state.imperia,frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
        const points=[[389.3,2901.4],[409.1,2891.5],[433.2,2882],[456.7,2881.1]]
        const path=[]
        for(let i=1;i<points.length;i++){
          const [x,z]=points[i-1],[u,w]=points[i],n=Math.round(2*Math.hypot(u-x,w-z))
          for(let j=0;j<n;j++)path.push([x+(u-x)*j/n,z+(w-z)*j/n,Math.atan2(u-x,z-w)])
        }
        const samples=[],returns=[]
        const step=(index,d)=>{
          const [x,z,h]=path[index]
          const heading=h+(d<0?Math.PI:0)
          Object.assign(v.car,{x:x+1.4*Math.cos(heading),z:z+1.4*Math.sin(heading),heading,speed:12})
          // A scripted car cannot brake. Clear only traffic immediately in
          // its path so repeated impacts do not change the body or camera.
          const cars=v.motorists??[]
          for(let k=cars.length-1;k>=0;k--){
            if(Math.hypot(cars[k].x-v.car.x,cars[k].z-v.car.z)<5.4)cars.splice(k,1)
          }
          lf.advance(1)
        }
        for(const d of [1,-1]){
          v.car={...v.car}
          const start=d>0?0:path.length-1
          for(let i=0;i<18;i++){step(start,d);await frame()}
          let last=await frame()
          for(let j=0;j<path.length;j++){
            const index=start+d*j,t=performance.now()
            step(index,d)
            const submitted=performance.now()-t
            const {calls,triangles}=lf.info.draw
            const now=await frame()
            samples.push({d,index,ms:now-last,submitted,calls,triangles})
            last=now
          }
          returns.push({...lf.info.memory})
        }
        return {samples,returns,damage:v.career?.damage?.lampo??0,ultra:lf.info.ultra,driving:v.driving}
      })
      const label=tier+'-'+(wet?'wet':'dry')
      const {samples,returns}=result
      const percentile=(key,p)=>{
        const list=samples.map(s=>s[key]).sort((a,b)=>a-b)
        return +list[Math.ceil(list.length*p)-1].toFixed(2)
      }
      const summary={label,damage:result.damage,n:samples.length,median:percentile('ms',.5),p95:percentile('ms',.95),max:percentile('ms',1),
        over25:samples.filter(s=>s.ms>25).length,submit95:percentile('submitted',.95),calls:percentile('calls',.5),triangles:percentile('triangles',.5),returns}
      console.log(JSON.stringify(summary))
      await writeFile(dir+'/'+label+'.json',JSON.stringify({summary,samples}))
      await page.screenshot({path:dir+'/'+label+'.jpg',quality:94})
      assert.equal(result.ultra,!small)
      assert.ok(result.driving)
      assert.equal(result.damage,0)
      // Keep time measurements descriptive across machines. The two fixed
      // viewports can enforce geometry budgets independently of refresh rate.
      if(!phone&&!process.env.BASELINE){
        assert.ok(summary.triangles>0&&summary.triangles<(small?1210000:1550000),label+' geometry budget')
        assert.ok(summary.calls>0&&summary.calls<360,label+' draw budget')
      }
      assert.deepEqual(errors,[])
    }
    await page.close()
  }
}finally{await browser.close()}
