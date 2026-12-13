// In-engine sequences from the actual running game. Frames are sampled every two
// simulation ticks, including during entry. Encoding time is unrelated to fps.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {routePilot} from './pilot.mjs'
const out=process.argv[2]||'output/playwright/showcase'
await mkdir(out,{recursive:true})
const url='http://127.0.0.1:4173'
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({viewport:{width:1600,height:900}})
const report={browser:browser.version(),frames:0,fps:30,shots:[],errors:[]}
page.on('pageerror',e=>report.errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
page.on('requestfailed',r=>report.errors.push(r.url()))
const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-',
  '-an','-vcodec','libx264','-preset','fast','-crf','20','-maxrate','13M','-bufsize','18M','-pix_fmt','yuv420p','-movflags','+faststart',out+'/gameplay.mp4'],
  {stdio:['pipe','ignore','inherit']})
const exit=once(encoder,'exit')
const held=new Set()
async function keys(...next){
  for(const key of held)if(!next.includes(key)){await page.keyboard.up(key);held.delete(key)}
  for(const key of next)if(key&&!held.has(key)){await page.keyboard.down(key);held.add(key)}
}
async function advance(count,record=true){
  const s=await page.evaluate(n=>{lf.advance(n);return lf.state},count)
  if(record){
    if(!encoder.stdin.write(await page.screenshot({type:'jpeg',quality:94}))) await once(encoder.stdin,'drain')
    report.frames++
  }
  return s
}
// The harbor montage uses fresh, isolated camera bookmarks. No player save or
// network service is involved. Record every intervening tick at normal speed.
async function harbor(){
  const shot=async(name,count,...controls)=>{
    await keys(...controls)
    const firstFrame=report.frames
    let s
    for(let i=0;i<count;i++)s=await advance(2)
    await keys()
    report.shots.push({name,firstFrame,frames:count,lastTick:s.worldTick})
    console.log(report.shots.at(-1))
    return s
  }
  async function stand(x,z,heading,worldTick=100,dusk=false){
    await page.evaluate(({x,z,heading,worldTick,dusk})=>{
      const s=lf.state
      s.phase='explore';s.seated=false;s.cargo='delivered';s.worldTick=worldTick;s.dusk=dusk
      s.ride=null
      Object.assign(s.foot,{x,y:z>52?-2.48:0,z,heading,speed:0})
    },{x,z,heading,worldTick,dusk})
    await page.keyboard.down('c');await advance(2,false);await page.keyboard.up('c')
  }
  await page.evaluate(()=>{
    lf.fixture('fork')
    Object.assign(lf.state.van,{x:4.2,z:174})
    Object.assign(lf.state.foot,{x:4.2,z:174});lf.advance(2)
  })
  await page.keyboard.down('c');await advance(2,false);await page.keyboard.up('c')
  await shot('Workshop stop',23)
  await page.keyboard.press('e')
  assert.equal((await shot('Emi boards',57)).ride.stage,'aboard')
  await page.evaluate(()=>{lf.reset();lf.state.worldTick=0;lf.fixture('fork')})
  await shot('Fork and flyover',109,'w')
  await page.evaluate(()=>{
    lf.reset();lf.fixture('fork')
    const s=lf.state,lead=s.actors[0]
    lead.dwell=200
    Object.assign(s.van,{x:lead.x,y:lead.y,z:lead.z+12,heading:0,speed:8})
    Object.assign(s.foot,{x:s.van.x,y:lead.y,z:s.van.z,heading:0})
  })
  await page.keyboard.down('c');await advance(2,false);await page.keyboard.up('c')
  await page.mouse.move(600,380);await page.mouse.down()
  await page.mouse.move(838,436,{steps:5});await page.mouse.up()
  assert.equal((await shot('Staged contact',36,'w')).incident.kind,'traffic')
  await shot('After contact',30)
  await page.evaluate(()=>{
    lf.reset()
    const s=lf.state
    s.worldTick=7000;s.wet=true;s.dusk=true
    Object.assign(s.life.climate,{surface:.98,pool:true})
    lf.fixture('waterfront')
  })
  await shot('Evening shower',84,'w')
  await page.evaluate(()=>{lf.reset();lf.state.wet=false;lf.fixture('handoff');lf.advance(1)})
  await page.keyboard.press('e');await advance(80,false)
  await page.locator('[data-action=explore]').click()
  await stand(-9.24,-193,-Math.PI/2)
  await page.keyboard.press('e');await advance(656,false)
  assert.ok((await shot('Cable shuttle',100)).shore.ride)
  await page.evaluate(()=>{lf.state.shore.ride=false})
  await stand(-119,56,1.8)
  // Start clear of the first marker, after swimming far enough to pass it.
  await keys('w');await advance(160,false)
  assert.ok((await shot('Buoy course',96,'w')).shore.swimming)
  await page.evaluate(()=>{
    for(const item of ['boathouse','lights','cinema'])
      lf.state.life.entries.push({id:'demo/'+item,kind:'purchase',item,amount:0})
  })
  await stand(-102,26,Math.PI/2,360,true)
  await shot('Cinema del Mare',96)
}
try{
  await page.goto(url+'/?test&manual')
  report.build=(await (await page.request.get(url+'/pack.json')).json()).id
  await page.locator('[data-action=start]').click()
  if(process.argv.includes('--harbor'))await harbor()
  else {
  const roads=await page.evaluate(()=>lf.roads)
  for(const [route,weather,start,duration] of [['waterfront','sun',0,135],['market','wet',163,65],['waterfront','dusk',181,65]]){
    const from=report.frames
    const pilot=routePilot(route,roads,false)
    let s
    if(weather==='sun'){
      await keys('w','Shift')
      for(let i=0;i<58;i++)s=await advance(2)
      await keys()
      for(let i=0;i<4;i++)s=await advance(2)
      await page.keyboard.press('e')
      for(let i=0;i<15;i++)s=await advance(2)
    }else{
      await page.evaluate(weather=>{
        lf.reset()
        lf.state.wet=weather==='wet'
        lf.state.dusk=weather==='dusk'
        lf.fixture('seated')
      },weather)
      s=await advance(0,false)
    }
    assert.ok(s.seated)
    for(let i=0;i<start+duration;i++){
      const {steer,gas,brake}=pilot(s)
      await keys(gas?'w':'',brake?'s':'',steer===-1?'a':steer===1?'d':'')
      if(i<start)s=await advance(6,false)
      else for(let j=0;j<3;j++)s=await advance(2)
    }
    assert.equal(s.van.curbHits,0)
    await keys()
    report.shots.push({route,weather,firstFrame:from,frames:report.frames-from,lastTick:s.tick,curbHits:s.van.curbHits})
    console.log(report.shots.at(-1))
  }
  assert.equal(report.frames,872)
  }
  assert.deepEqual(report.errors,[])
}finally{
  encoder.stdin.end()
  report.exit=(await exit)[0]
  await browser.close()
  await writeFile(out+'/gameplay.json',JSON.stringify(report,null,2))
  assert.equal(report.exit,0)
}
