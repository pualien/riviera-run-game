// Production renderer, real wall clock and keyboard events. Fixtures position
// each leg, release the next vehicle and restore city traffic between circuits.
import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import os from 'node:os'
import assert from 'node:assert/strict'
import {ground} from '../src/roads.ts'
const url=process.env.BASE_URL||'http://127.0.0.1:4173'
const seconds=Number(process.argv[2]||600)
assert.ok(seconds>=24&&seconds<=600)
const dir='output/playwright/mixed-perf'
const source=await readFile(new URL('./pilot.mjs',import.meta.url),'utf8')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const run of process.argv.includes('--repeat')?['first','warm']:['first']){
    const viewport={width:1920,height:1080}
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.text().startsWith('stage '))console.log(m.text())})
    const pack=await (await page.request.get(url+'/pack.json')).json()
    console.log(pack.id,run,seconds)
    await page.goto(url+'/?test&renderer=webgl')
    await page.waitForFunction(()=>window.lf?.ready)
    await page.click('[data-action=start]')
    const data=await page.evaluate(async({source,seconds,swimDepth})=>{
      const {routePilot}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(source))
      const gl=document.querySelector('#scene').getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Unknown'
      const stages=[],all=[],samples=[],held=new Set(),scale={}
      const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
      function keys(...next){
        for(const k of held)if(!next.includes(k)){key(k,false);held.delete(k)}
        for(const k of next)if(k&&!held.has(k)){key(k,true);held.add(k)}
      }
      const tap=k=>{key(k,true);key(k,false)}
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const check=(ok,name)=>{if(!ok)throw Error(name)}
      function stats(times){
        const ms=times.reduce((a,b)=>a+b,0)
        times.sort((a,b)=>a-b)
        const pct=p=>+times[Math.ceil(times.length*p)-1].toFixed(3)
        return {seconds:ms/1000,frames:times.length,fps:+(times.length*1000/ms).toFixed(2),p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),over33ms:times.filter(t=>t>33.34).length}
      }
      const seed=lf.state.life.climate.seed
      let last=await frame(),start=last,nextSample=0
      async function stage(name,duration,step){
        const t0=last,times=[],state={}
        do{
          const now=await frame(),interval=now-last
          check(lf.playing&&!document.hidden&&!lf.status.failed,'Interrupted at '+name)
          times.push(interval);all.push(interval);last=now
          const s=+lf.status.scale.toFixed(2)
          scale[s]=(scale[s]||0)+1
          if(now-start>=nextSample||times.length===1){
            samples.push({name,seconds:(now-start)/1000,scale:s,heap:performance.memory?.usedJSHeapSize,...lf.info.memory,calls:lf.info.draw.calls})
            nextSample=now-start+15000
          }
          step(lf.state,state,times.length)
        }while(last-t0<duration*1000)
        keys()
        const result={name,...stats(times),activity:state}
        console.log('stage '+JSON.stringify(result));stages.push(result)
        return state
      }
      const portion=(seconds-4)/596
      lf.reset();lf.fixture('fork')
      Object.assign(lf.state.van,{x:4.2,z:174})
      check(lf.action()==='Pick up Emi','Passenger stop')
      tap('KeyE')
      const ride=await stage('boarding',4,(s,a)=>{
        if(s.ride?.stage==='boarding')a.boarding=true
        a.last=s.ride?.stage
      })
      check(ride.boarding&&ride.last==='aboard','Passenger did not board')
      for(const road of ['market','waterfront']){
        lf.reset();lf.fixture('seated')
        const s=lf.state
        s.worldTick=road==='market'?6000:0
        s.life.auto=true
        Object.assign(s.life.climate,{phase:s.worldTick,surface:road==='market'?.75:0,
          rain:road==='market'?1:0,cloud:road==='market'?1:0,pool:road==='market'})
        const pilot=routePilot(road,lf.roads,false)
        const trip=await stage(road,70*portion,(s,a,n)=>{
          a.meters=Math.round(s.van.travel)
          a.traffic=s.actors.filter(p=>p.kind==='car').length
          if(s.life.climate.rain>0)a.rain=true
          if(n%3===1){
            const {steer,gas,brake,done}=pilot(s)
            if(done)keys()
            else keys(gas&&'KeyW',brake&&'KeyS',steer===-1?'KeyA':steer===1?'KeyD':'')
          }
        })
        check(trip.meters>0&&trip.traffic>0&&(road!=='market'||trip.rain),road+' drive failed')
      }
      lf.reset();lf.fixture('board')
      const s=lf.state
      Object.assign(s,{phase:'explore',cargo:'delivered',worldTick:23760+445,departure:true})
      s.life.auto=false
      const foot=(x,z,heading,y=0)=>{Object.assign(s.foot,{x,z,y,heading,speed:0});tap('KeyC')}
      foot(-9.8,-196.4,-Math.PI/2)
      check(lf.action()==='Board launch','Launch not available')
      tap('KeyE')
      const boat=await stage('launch',28*portion,(s,a)=>{
        if(s.shore.launch)a.aboard=true
        if(s.shore.ride)a.displacementM=Math.round(Math.hypot(s.foot.x+20,s.foot.z+199)*100)/100
      })
      check(boat.aboard&&boat.displacementM>0,'Launch did not move')
      s.shore.ride=false;s.shore.launch=false
      foot(-119,56,Math.PI/2,swimDepth)
      let east=true
      const swim=await stage('swim',24*portion,(s,a)=>{
        if(s.shore.swimming&&s.foot.speed>.2)a.moving=true
        if(s.foot.x>-99)east=false
        if(s.foot.x< -124)east=true
        keys(east?'KeyW':'KeyS')
      })
      check(swim.moving,'No swimming')
      foot(-96.4,25.9,Math.PI/2)
      s.dusk=true;s.life.invited=true
      s.life.entries.push({id:'buy/cinema',kind:'purchase',item:'cinema',amount:0})
      const film=await stage('screening',24*portion,(s,a)=>{a.atCinema=lf.action()==='Outdoor cinema'&&s.dusk})
      check(film.atCinema,'Cinema unavailable')
      const click=action=>document.querySelector('[data-action="'+action+'"]').click()
      click('pause')
      const pausedAt=performance.now()
      while(lf.status.pending&&performance.now()-pausedAt<5000)await frame()
      click('alba-enter')
      check(s.city?.active,'City failed to start')
      // Follow the centre of the seafront circuit with a 3 m lookahead.
      const path=[]
      for(let side=0;side<4;side++){
        const point=(x,z)=>path.push([[x,z],[-z,x],[-x,-z],[z,-x]][side])
        for(let x=66;x>-66;x--)point(x,72)
        for(let j=0;j<10;j++){const a=j*Math.PI/20;point(-66-6*Math.sin(a),66+6*Math.cos(a))}
      }
      path.push(...path.splice(0,66))
      const initial=structuredClone(s.city)
      let index=0,meters=0,laps=0,restarts=0
      function lap(){
        s.city=structuredClone(initial)
        s.city.driving=0
        Object.assign(s.city.cars[0],{x:0,z:72,heading:-Math.PI/2})
        index=0
        tap('KeyC')
      }
      lap()
      const city=await stage('Porto Alba',seconds-(last-start)/1000,(s,a)=>{
        const v=s.city.cars[0]
        const [x,z]=path[index]
        const error=Math.atan2(x-v.x,v.z-z)-v.heading
        const turn=Math.atan2(Math.sin(error),Math.cos(error))-.15*v.steer
        keys(v.speed<7&&'KeyW',turn>.016?'KeyD':turn<-.016?'KeyA':'')
        a.meters=Math.round(meters+v.travel)
        if(Math.hypot(x-v.x,z-v.z)<3)index++
        if(index===path.length||v.damage||s.city.driving<0){
          if(index===path.length)laps++
          else restarts++
          meters+=v.travel
          lap()
        }
        a.laps=laps;a.collisionResets=restarts
      })
      check(city.meters>380*portion*3,'Insufficient city movement')
      check(gl.getError()===0&&!gl.isContextLost(),'WebGL error')
      return {gpu,seed,stats:stats(all),scale,stages,samples}
    },{source,seconds,swimDepth:ground(-119,56)})
    const report={build:pack.id,browser:browser.version(),os:os.platform()+' '+os.release(),cpu:os.cpus()[0].model,viewport,run,seconds,errors,...data}
    await writeFile(dir+'/'+pack.id+'-'+seconds+'s-'+run+'.json',JSON.stringify(report,null,2))
    console.log(report.stats,report.scale)
    await page.close()
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
