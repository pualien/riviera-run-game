import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const dir='output/playwright/models'
mkdirSync(dir,{recursive:true})
const moduleId='/scripts/lab-three.js'
const server=await createServer({
  plugins:[{
    name:'lab',
    resolveId(id){if(id===moduleId)return id},
    load(id){if(id===moduleId)return "export * from 'three'"}
  }],
  server:{host:'127.0.0.1',port:5232,open:false,hmr:false},logLevel:'error'
})
await server.listen()
let browser
try {
  browser=await chromium.launch({channel:existsSync(chromium.executablePath())?undefined:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1152,height:720}})
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text())})
  page.on('pageerror',console.error)
  await page.route('**/laboratory.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>'}))
  await page.goto(server.resolvedUrls.local[0]+'laboratory.html')
  const result=await page.evaluate(async()=>{
    const {loadModels}=await import('/src/models.ts')
    const T=await import('/scripts/lab-three.js')
    const models=await loadModels()
    const result={}
    function test(label,speed,slope){
      const actor=models.person(),feet=['R','L'].map(s=>actor.root.getObjectByName('Boot'+s))
      const contact=speed>3?.32:.52
      const dt=1/60
      const ground=(_,z)=>slope*z
      const lock=[null,null],started=[false,false]
      const pos=new T.Vector3(),heel=new T.Vector3(),toe=new T.Vector3()
      let drift=0,steps=0,penetration=0,maxConsecutive=0,below=0
      for(let f=0;f<1200&&steps<20;f++){
        const z=actor.root.position.z-=speed*dt
        actor.root.position.y=ground(0,z)
        actor.update(dt,speed,'carry',0,ground)
        if(f<60)continue
        let min=0
        for(let i=0;i<2;i++){
          const foot=feet[i],phase=(actor.phase()+i*.5)%1
          foot.getWorldPosition(pos)
          foot.localToWorld(heel.set(0,-.097,.065))
          foot.localToWorld(toe.set(0,-.097,-.186))
          min=Math.min(min,heel.y-ground(heel.x,heel.z),toe.y-ground(toe.x,toe.z))
          if(phase>=contact){
            started[i]=true
            if(lock[i]){steps++;lock[i]=null}
          }else if(started[i]){
            if(!lock[i])lock[i]=pos.clone()
            drift=Math.max(drift,pos.distanceTo(lock[i]))
          }
        }
        penetration=Math.max(penetration,-min)
        below=min<-.002?below+1:0
        maxConsecutive=Math.max(maxConsecutive,below)
      }
      actor.update(.2,0,'idle',0,ground)
      const held=actor.phase()
      for(let i=0;i<120;i++){
        actor.root.rotation.y+=Math.PI/120
        actor.update(dt,0,'idle',0,ground)
      }
      result[label]={speed,slope,steps,maxDriftM:drift,penetrationM:penetration,maxConsecutive,phaseStopped:actor.phase()===held}
    }
    test('level',1.6,0)
    test('ramp',1.6,-.095)
    test('run',4.5,0)
    // Feed the rendered rig actual speed from a Rapier wall stop and a turn away.
    const {createSim,freshState,idleInput}=await import('/src/sim.ts')
    const sim=await createSim(freshState(),[{x:0,y:1,z:208.7,w:4,h:2,d:.3}])
    const wallActor=models.person()
    const forward={...idleInput,forward:1,run:true}
    function frame(input){
      sim.step(input)
      const p=sim.state.foot
      wallActor.root.position.set(p.x,p.y,p.z)
      wallActor.root.rotation.y=-p.heading
      wallActor.update(1/60,p.speed,'carry')
      return wallActor.phase()
    }
    for(let i=0;i<80;i++)frame(forward)
    const stop=frame(forward),z=sim.state.foot.z
    let stuck=true
    for(let i=0;i<120;i++)stuck&&=frame(forward)===stop
    const blockedSpeed=sim.state.foot.speed
    for(let i=0;i<48;i++)frame({...forward,yaw:Math.PI})
    result.wall={stuck,blockedSpeed,z,turnZ:sim.state.foot.z,heading:sim.state.foot.heading}
    sim.dispose()
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1152/720,.01,100)
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(1152,720)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.toneMapping=T.ACESFilmicToneMapping
    document.body.appendChild(renderer.domElement)
    scene.background=new T.Color('#c6d6e0')
    const sun=new T.DirectionalLight('#ffdec2',3.3)
    sun.position.set(6,5,4)
    sun.castShadow=true
    sun.shadow.mapSize.set(2048,2048)
    sun.shadow.normalBias=.007
    scene.add(sun,new T.HemisphereLight('#f0f7ff','#b99b87',1.74))
    const floor=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshStandardMaterial({color:'#706c66'}))
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true
    scene.add(floor)
    const vehicle=models.van(),courier=models.person(),reel=models.prop('case')
    const stand=new T.Group()
    scene.add(stand)
    courier.hand.add(reel)
    for(let i=0;i<18;i++)courier.update(1/60,1.6,'carry')
    const lineup=new T.Group()
    const sign=models.sign(),mooring=models.prop('mooring'),cart=models.prop('handcart'),board=models.prop('board')
    sign.root.position.x=-3.3;cart.position.x=1;mooring.position.x=2.3;board.position.x=-.8
    lineup.add(sign.root,mooring,cart,board)
    const seated=models.person()
    vehicle.seat.add(seated.root)
    seated.update(0,0,'seated')
    window.inspect=(kind,x,y,z,look,brake,open=0)=>{
      stand.clear()
      if(kind==='van'){
        vehicle.update(.38,.17,brake,0,0,0,open,open)
        stand.add(vehicle.root)
      }else if(kind==='person')stand.add(courier.root)
      else {
        stand.add(lineup)
        sign.update(kind==='far'?7:14)
      }
      camera.position.set(x,y,z);camera.lookAt(0,look,0)
      renderer.render(scene,camera)
      return {draws:renderer.info.render.calls,triangles:renderer.info.render.triangles}
    }
    const gl=renderer.getContext()
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    result.renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    return result
  })
  console.log(result)
  writeFileSync('docs/gait.json',JSON.stringify(result,null,2)+'\n')
  const measurements={renderer:result.renderer,browser:browser.version(),poses:{}}
  for(const [name,...args] of [
    ['van','van',0,2.25,5.75,1.29,false],
    ['brake','van',-3,1.75,5.9,1.18,true],
    ['front','van',4.7,1.74,-4.47,1.06,false,1],
    ['rear','person',.4,1.53,2.49,.939,false],
    ['face','person',.86,1.39,-2.31,.942,false],
    ['props','props',1.01,1.66,6.6,1.61,false],
    ['chase','props',0,2.2,8.2,1.3,false],
    ['near','props',0,1.56,5.25,1.34,false],
    ['reverse','props',0,1.58,-7,1.6,false],
    ['far','far',0,2.2,8.2,1.3,false],
    ['cab','van',-3.23,1.6,-2.61,1.15,false],
  ]){
    const metrics=await page.evaluate(args=>window.inspect(...args),args)
    console.log(name,metrics)
    measurements.poses[name]=metrics
    await page.screenshot({path:dir+'/'+name+'.png'})
  }
  measurements.timing=await page.evaluate(async()=>{
    const samples={}
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    for(const mode of ['props','far']){
      const intervals=[]
      let then=await frame()
      for(let i=0;i<60;i++){
        window.inspect(mode,0,2.2,8.2,1.3,false)
        const now=await frame()
        if(i>=10)intervals.push(now-then)
        then=now
      }
      intervals.sort((a,b)=>a-b)
      samples[mode]={p50:intervals[24],p95:intervals[47],n:intervals.length}
    }
    return samples
  })
  console.log(measurements.timing)
  writeFileSync('docs/model-review.json',JSON.stringify(measurements,null,2)+'\n')
  const {wall,renderer,...gaits}=result
  assert(wall.stuck&&wall.blockedSpeed===0&&wall.z>208.7&&wall.turnZ>wall.z)
  for(const status of Object.values(gaits)){
    assert.equal(status.phaseStopped,true)
    assert.equal(status.steps,20)
    assert(status.maxDriftM<=.05)
    assert(status.maxConsecutive<=2)
  }
}finally{
  await browser?.close()
  await server.close()
}
