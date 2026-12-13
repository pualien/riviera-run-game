// Use the production renderer and actual E and W key edges. Only positioning,
// the initial speed, and the halted vehicle are fixtures. No save is reused.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

const url=process.env.PREVIEW||'http://127.0.0.1:4173'
const dir=process.argv[2]||'output/playwright/road-life'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const pack=await (await page.request.get(url+'/pack.json')).json()
  const results={browser:browser.version(),build:pack.id,rides:[],errors}
  await page.goto(url+'/?test&manual&renderer=webgl')
  await page.waitForFunction(()=>window.lf?.ready)
  await page.locator('[data-action=start]').click()
  const advance=n=>page.evaluate(n=>lf.advance(n),n)
  const snap=id=>page.screenshot({path:dir+'/'+id+'.jpg',quality:92})
  const status=()=>page.evaluate(()=>({action:lf.action(),ride:lf.state.ride,tick:lf.state.worldTick,
    cargo:lf.state.cargo,seated:lf.state.seated,speed:lf.state.van.speed,incident:lf.state.incident}))
  const key=async(k,ticks)=>{
    await page.keyboard.down(k)
    await advance(ticks)
    await page.keyboard.up(k)
    await advance(1)
  }
  const stops=[{x:4.2,z:174,name:'Emi'},{x:4.2,z:-177,name:'Nico'}]
  for(const [from,{name}] of stops.entries()){
    await page.evaluate(()=>{lf.reset();lf.fixture('fork')})
    const trip={name,from,stages:[]}
    for(const pickup of [true,false]){
      const {x,z}=stops[pickup?from:1-from]
      const tag=name.toLowerCase()+(pickup?'-pickup':'-drop')
      await page.evaluate(({x,z})=>{
        const s=lf.state
        const pose={x,y:0,z,heading:0,speed:0}
        Object.assign(s.van,pose);Object.assign(s.foot,pose)
        lf.advance(1)
      },{x,z})
      const before=await status()
      assert.equal(before.action,(pickup?'Pick up ':'Drop off ')+name)
      await snap(tag+'-ready')
      await key('e',1)
      const moving=await status()
      assert.equal(moving.ride.stage,pickup?'boarding':'leaving')
      assert.equal(moving.ride.from,from)
      const remaining=moving.ride.duration-(moving.tick-moving.ride.at)
      const half=Math.floor(remaining/2)
      await advance(half)
      await snap(tag+'-walking')
      // The stage is committed at the start of the first following tick.
      await advance(remaining-half+1)
      const after=await status()
      assert.equal(after.ride.stage,pickup?'aboard':'done')
      assert.equal(after.speed,0)
      assert.ok(after.seated&&after.cargo==='van')
      await snap(tag+'-complete')
      trip.stages.push({x,z,action:before.action,stage:after.ride.stage,ticks:after.ride.duration})
    }
    results.rides.push(trip)
  }
  await page.evaluate(()=>{
    lf.reset();lf.fixture('fork')
    const s=lf.state,lead=s.actors[0]
    lead.dwell=200
    Object.assign(s.van,{x:lead.x,y:lead.y,z:lead.z+5,heading:0,speed:9})
    Object.assign(s.foot,{x:s.van.x,y:lead.y,z:s.van.z,heading:0})
    lf.advance(0)
  })
  await snap('impact-before')
  await key('w',5)
  const hit=await status()
  assert.equal(hit.incident.kind,'traffic')
  assert.equal(hit.incident.actor,'01')
  assert.ok(hit.incident.damage>0)
  assert.equal(hit.speed,0)
  assert.equal(hit.cargo,'van')
  await snap('impact-contact')
  // Render exactly the same tick without the impact, with HUD unchanged.
  // This isolates camera reaction, damage and particles from travel and time.
  const pixels=async()=>PNG.sync.read(await page.screenshot())
  const active=await pixels()
  await page.evaluate(()=>{delete lf.state.incident;lf.advance(0)})
  const baseline=await pixels()
  await page.evaluate(event=>{lf.state.incident=event;lf.advance(0)},hit.incident)
  let changed=0
  for(let i=0;i<active.data.length;i+=4){
    if(Math.abs(active.data[i]-baseline.data[i])>14)changed++
  }
  assert.ok(changed>200,'no visible impact effect')
  await advance(80)
  const settled=await status()
  assert.deepEqual(settled.incident,hit.incident)
  await snap('impact-settled')
  results.contact={...hit.incident,changedPixels:changed,stopped:hit.speed===0}
  results.webgl=await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError())
  assert.equal(results.webgl,0)
  assert.deepEqual(errors,[])
  await writeFile(dir+'/road-life.json',JSON.stringify(results,null,2)+'\n')
  console.log(JSON.stringify(results))
}finally{await browser.close()}
