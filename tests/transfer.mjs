import {chromium} from 'playwright'
import {createServer, request} from 'node:http'
import {readFile, writeFile, mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Count wire bytes served to the page and its worker on a fresh origin.
// Resource Timing alone does not include requests made inside the worker.
const sockets=new Set(),responses=[]
const server=createServer((req,res)=>{
  const upstream=request({hostname:'127.0.0.1',port:4173,path:req.url,headers:{...req.headers,host:'127.0.0.1:4173'}},source=>{
    const row={url:req.url,status:source.statusCode,body:0}
    responses.push(row)
    res.writeHead(source.statusCode,source.headers)
    source.on('data',data=>{row.body+=data.length})
    source.pipe(res)
  })
  upstream.on('error',()=>res.writeHead(502).end())
  req.pipe(upstream)
})
server.on('connection',socket=>sockets.add(socket))
const bytes=()=>Array.from(sockets).reduce((sum,s)=>sum+s.bytesWritten,0)
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  const pack=JSON.parse(await readFile('dist/pack.json','utf8'))
  await page.goto('http://127.0.0.1:'+server.address().port+'/?test')
  await page.click('[data-action=start]')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>lf.state.foot.z<211)
  const throughMotion=bytes()
  const atMovement=responses.length
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await page.click('[data-action=offline]')
  await page.waitForFunction(()=>document.querySelector('#pack')?.textContent==='Ready offline')
  const throughReady=bytes()
  assert.ok(responses.some(r=>r.url==='/sw.js'))
  const report={build:pack.id,browser:browser.version(),viewport:'1920x1080',throughMotion,throughReady,atMovement,responses}
  await mkdir('output/playwright/performance',{recursive:true})
  await writeFile('output/playwright/performance/transfer.json',JSON.stringify(report,null,2))
  console.log({throughMotion,throughReady,atMovement,requests:responses.length})
}finally{
  await browser.close()
  server.close()
}
