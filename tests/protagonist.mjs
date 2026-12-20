import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir='output/playwright/protagonist/'+(process.argv[2]||'local')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
    const step=n=>page.evaluate(n=>lf.advance(n),n)
    async function shot(name){
      await page.screenshot({path:dir+'/'+(touch?'touch-':'')+name+'.jpg',quality:95})
      assert.deepEqual(errors,[])
    }
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:5194')+'/?test&manual'+(touch?'&low=1':'&quality=ultra'))
    await page.waitForFunction(()=>window.lf?.ready,null,{timeout:120000})
    console.log(await page.locator('script[type=module]').first().getAttribute('src'))
    await press('start');await step(3);await press('interact');await step(3)
    async function setting(key,value){
      await press('pause');await press('settings')
      await page.locator('[data-setting="'+key+'"]').setChecked(value)
      await press('close');await press('resume');await step(1)
    }

    async function pose(name,x,z,yaw,heading){
      await page.evaluate(({x,z,yaw,heading})=>{
        const v=lf.state.imperia
        v.tick=2110
        Object.assign(v.foot,{x,z,heading:yaw,speed:0})
        v.car={...v.car}
        lf.advance(1)
        v.foot.heading=heading
        for(let i=0;i<12;i++)lf.advance(1)
      },{x,z,yaw,heading})
      await shot(name)
    }
    // Stand just outside the east conversation group as the next speaker starts.
    await page.evaluate(()=>{
      const v=lf.state.imperia
      v.tick=0
      Object.assign(v.foot,{x:2635.8,z:1387.5,heading:-1.65,speed:0})
      v.car={...v.car}
      lf.advance(1)
      v.foot.heading=1.98
      for(let i=0;i<83;i++)lf.advance(1)
    })
    await shot('listening')
    await pose('quay',2622,1386.7,1.5,1.5)
    await pose('back',2615.7,1369.55,Math.PI,Math.PI)
    await pose('portrait',2615.7,1369.55,Math.PI,.32)
    await pose('side',2615.7,1369.55,Math.PI,1.44)
    await pose('walk',2623,1386,1.5,1.5)
    await page.keyboard.down('w')
    for(let i=0;i<28;i++)await step(1)
    await shot('stride')
    await page.keyboard.down('Shift')
    for(let i=0;i<24;i++)await step(1)
    assert.ok(await page.evaluate(()=>lf.state.imperia.foot.speed>5))
    await shot('run')
    await page.keyboard.down('Space');await step(8);await page.keyboard.up('Space')
    assert.ok(await page.evaluate(()=>lf.state.imperia.jump>0))
    await shot('jump')
    await page.keyboard.up('Shift');await page.keyboard.up('w')
    await step(34);for(let i=0;i<5;i++)await step(1)
    await shot('land')
    await step(21)
    // Start across the camera, sprint, brake, then turn back towards the water.
    await pose('ready',2653,1384.5,Math.PI,-Math.PI/2)
    const frames=async n=>{for(let i=0;i<n;i++)await step(1)}
    await frames(24)
    await page.keyboard.down('d');await page.keyboard.down('Shift')
    await frames(7);await shot('push')
    await frames(21);await shot('sprint')
    const pace=()=>page.evaluate(()=>lf.state.imperia.foot.speed)
    assert.ok(await pace()>5)
    await page.keyboard.up('d');await page.keyboard.up('Shift')
    await frames(13);await shot('brake')
    await frames(5);assert.equal(await pace(),0);await shot('stop')
    await frames(34);await shot('rest')
    await page.keyboard.down('w')
    await frames(5);await shot('pivot')
    await frames(18);await page.keyboard.up('w')
    assert.ok(await pace()>2)
    await shot('exit-turn')
    await setting('showers',true)
    await pose('rain',2615.7,1369.55,Math.PI,Math.PI)
    await setting('reduced',true)
    await pose('reduced',2622,1386.7,1.5,1.5)
    await page.close()
  }
}finally{await browser.close()}
