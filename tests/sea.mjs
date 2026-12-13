import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/sea'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
  const step=n=>page.evaluate(n=>lf.advance(n),n)
  async function shot(name){
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:95})
    assert.deepEqual(errors,[])
  }
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/?test&manual&quality=ultra')
  await page.waitForFunction(()=>window.lf?.ready)
  await press('start');await step(3);await press('interact');await step(3)


  async function setting(key,value){
    await press('pause');await press('settings')
    await page.locator('[data-setting="'+key+'"]').setChecked(value)
    await press('close');await press('resume');await step(1)
  }
  async function pose(x,z,heading,speed=0){
    await page.evaluate(({x,z,heading,speed})=>{
      const v=lf.state.imperia
      v.tick=182
      v.car={...v.car}
      Object.assign(v.driving?v.car:v.foot,{x,z,heading,speed})
    },{x,z,heading,speed})
    await step(2)
  }
  for(const [name,x,z,heading] of [['sand',837,2655,2.38],['quay',2626,1391,2.91]]){
    await pose(x,z,heading);await shot(name)
  }
  async function board(id){
    await press('pause');await press('im-fleet');await press('im-ride-'+id)
    await step(3)
  }
  await setting('showers',true)
  await pose(837,2655,2.38)
  for(const name of ['runup','retreat']){
    for(let i=0;i<16;i++)await step(7)
    await shot(name)
  }
  await setting('showers',false)
  await board('speed')
  for(const rain of [false,true]){
    if(rain)await setting('showers',true)
    const suffix=rain?'-rain':''
    await pose(2620,1450,0);await shot('berth'+suffix)
    for(let i=0;i<12;i++)await step(9)
    await shot('moored'+suffix)
    await pose(1050,2860,2.85,17)
    await page.keyboard.down('w')
    for(let i=0;i<38;i++)await step(3)
    await shot('offshore'+suffix)
    console.log(suffix||'clear',await page.evaluate(()=>lf.info.memory))
    await page.keyboard.down('d')
    for(let i=0;i<13;i++)await step(3)
    await shot('turn'+suffix)
    await page.keyboard.up('d');await page.keyboard.up('w')
    assert.ok(await page.evaluate(()=>lf.state.imperia.car.speed>18))
  }
  await page.keyboard.down('w')
  const cost=await page.evaluate(async()=>{
    const gl=document.querySelector('#scene').getContext('webgl2')
    const pixel=new Uint8Array(4),times=[]
    for(let i=0;i<36;i++){
      const before=performance.now()
      lf.advance(1)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      if(i>=6)times.push(performance.now()-before)
      await new Promise(requestAnimationFrame)
    }
    times.sort((a,b)=>a-b)
    return {median:times[15],p95:times[28]}
  })
  console.log('Offshore advancing render and readback, ms',cost)
  await page.keyboard.up('w')
  await setting('reduced',true);await step(3);await shot('reduced')
  await setting('reduced',false)
  for(const id of ['gozzo','yacht','rib']){
    await board(id);await pose(1050,2860,.45,8)
    await page.keyboard.down('w')
    for(let i=0;i<21;i++)await step(4)
    await page.keyboard.up('w');await shot(id)
  }
}finally{await browser.close()}
