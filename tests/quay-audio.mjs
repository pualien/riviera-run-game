import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const dir='output/playwright/quay-audio/'+(process.argv[2]||'local')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    // Capture only the game master in this disposable context. The processor
    // returns silent output and speech requests never reach the host.
    await page.addInitScript(()=>{
      window.lines=[]
      window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
      Object.defineProperty(window,'speechSynthesis',{value:{
        getVoices:()=>[{lang:'it-IT',localService:false},{lang:'it-IT',localService:true}],
        speak:u=>{lines.push([u.text,u.voice.localService]);u.onend()},cancel:()=>{}
      }})
      const connect=AudioNode.prototype.connect
      window.capture={samples:[],blocks:0,rms:0,loops:[]}
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.loop&&this.buffer.sampleRate===16000)capture.loops.push(this)
        return start.apply(this,args)
      }
      AudioNode.prototype.connect=function(node,...args){
        if(node!==this.context.destination)return connect.call(this,node,...args)
        const tap=this.context.createScriptProcessor(2048,2,2)
        capture.rate=this.context.sampleRate
        capture.ctx=this.context
        tap.onaudioprocess=e=>{
          const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.getChannelData(1)
          let sum=0
          for(let i=0;i<l.length;i++){
            sum+=l[i]**2+r[i]**2
            if(capture.record)capture.samples.push(l[i],r[i])
          }
          capture.rms=Math.sqrt(sum/(l.length*2));capture.blocks++
        }
        connect.call(this,tap);connect.call(tap,node)
        return node
      }
    })
    await page.goto((process.env.BASE_URL||'http://127.0.0.1:5194')+'/?test&manual&soundcheck=1'+(touch?'&low=1':''))
    await page.waitForFunction(()=>window.lf?.ready,null,{timeout:180000})
    console.log(await page.locator('script[type=module]').first().getAttribute('src'))
    const press=action=>page.locator('button[data-action="'+action+'"]:visible').first().click()
    for(const action of ['start','interact']){
      await press(action)
      await page.evaluate(()=>lf.advance(3))
    }
    await page.evaluate(()=>{
      const v=lf.state.imperia
      Object.assign(v.foot,{x:2623,z:1390,heading:2.6,speed:0})
      v.car={...v.car}
      v.tick=40;lf.advance(1)
    })
    await page.waitForFunction(()=>capture.rms>.0001&&capture.loops.length===3)
    if(process.env.PREVIEW&&!touch){
      const {rate,pcm}=await page.evaluate(async()=>{
        const t=capture.ctx.currentTime
        capture.record=true
        while(capture.ctx.currentTime-t<12){
          const goal=41+Math.round((capture.ctx.currentTime-t)*60)
          lf.advance(Math.max(0,goal-lf.state.imperia.tick))
          await new Promise(resolve=>setTimeout(resolve,42))
        }
        capture.record=false
        const data=new Int16Array(capture.samples.length)
        let peak=0
        for(const v of capture.samples)peak=Math.max(peak,Math.abs(v))
        for(let i=0;i<data.length;i++){
          const fade=Math.min(1,i/9000,(data.length-i)/24000)
          data[i]=capture.samples[i]*fade*28000/peak
        }
        const bytes=new Uint8Array(data.buffer)
        let binary=''
        for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
        return {rate:capture.rate,pcm:btoa(binary)}
      })
      const data=Buffer.from(pcm,'base64'),header=Buffer.alloc(44)
      header.write('RIFF');header.writeUInt32LE(data.length+36,4);header.write('WAVEfmt ',8)
      header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
      header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28);header.writeUInt16LE(4,32)
      header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(data.length,40)
      await writeFile(dir+'/calata-cuneo.wav',Buffer.concat([header,data]))
    }
    await page.evaluate(()=>{
      for(const tick of [692,693,899,900]){
        lf.state.imperia.tick=tick-1
        lf.advance(1)
      }
    })
    const requests=await page.evaluate(()=>lines)
    assert.ok(requests.some(([line])=>line==='Appena sbarcate!'))
    assert.ok(requests.every(([,local])=>local))
    const mute=async muted=>{
      await press('pause');await press('settings')
      await page.locator('[data-setting="muted"]').setChecked(muted)
      await press('close');await press('resume')
    }
    await mute(true)
    await page.evaluate(()=>lf.advance(2))
    await page.waitForFunction(()=>capture.rms<.00001)
    await mute(false)
    await page.evaluate(()=>lf.advance(2))
    await page.waitForFunction(()=>capture.rms>.0001)
    assert.equal(await page.evaluate(()=>capture.loops.length),3)
    console.log(touch?'touch':'desktop',await page.evaluate(()=>({blocks:capture.blocks,rms:capture.rms,lines})))
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
