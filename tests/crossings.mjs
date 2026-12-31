import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:960,height:540}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.text().includes('Shader Error'))errors.push(m.text())})
 const base=process.argv[2]||'http://127.0.0.1:5194'
 await page.goto(base+'/?test&manual')
 await page.waitForFunction(()=>window.lf?.ready,null,{timeout:100000})
 await page.click('[data-action=start]')
 mkdirSync('output/coast',{recursive:true})
 const map=JSON.parse(gunzipSync(readFileSync('public/riviera.bin')))
 for(const [name,label] of [['Galleria Francia','tunnel'],['Via Francesca Maria Giancardi','bridge']]){
  const q=map.roads.find((r,i)=>r[2]===name&&(r[3]||map.roadInfo[i][5]))[4]
  let at=0,dist=0
  for(let i=0;i<q.length-2;i+=2){
    const l=Math.hypot(q[i+2]-q[i],q[i+3]-q[i+1])
    if(l>dist){at=i;dist=l}
  }
  const pose={x:(q[at]+q[at+2])/2,z:(q[at+1]+q[at+3])/2,speed:0,heading:Math.atan2(q[at+2]-q[at],q[at+1]-q[at+3])}
  await page.evaluate(p=>{const v=lf.state.imperia;v.car=p;v.motorists=[];lf.advance(2)},pose)
  await page.keyboard.down('w')
  const result=await page.evaluate(()=>{
    for(let i=0;i<6;i++)lf.advance(10)
    return lf.state.imperia.car
  })
  console.log(name,result)
  await page.keyboard.up('w')
  await page.screenshot({path:'output/coast/'+label+'.jpg'})
  assert.ok(result.speed>1)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
