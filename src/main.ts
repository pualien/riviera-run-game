import {sharedStreet} from './cityTraffic'
import {link} from './coastLink'
import {prepareFalls,disposeFalls} from './encounters'
import {coastalWeather} from './coastalRain'
import {selected} from './fleet'
import {cancelTrial} from './sunday'
import {conditions,jobStop} from './imperiaCareer'
import {loadImperia,visit,freshImperiaState,move,visitAction,person,travel,imperia} from './imperia'
import {makeView,viewAssets} from './view'
import {Journal} from './save'
import {UI} from './ui'
import {Sound} from './audio'
import {FrameSample} from './frame-sample'

const params=new URLSearchParams(location.search)
const testing=params.has('test')
const manual=testing&&params.has('manual')
const el=(s:string)=>document.querySelector<HTMLElement>(s)!
const canvas=el('#scene') as HTMLCanvasElement
function fail(message:string){
  el('#app').innerHTML='<div id="loading"><p></p><button>Retry</button></div>'
  el('#loading p').textContent=message
  el('#loading button').onclick=()=>location.reload()
}
async function boot(){
  if(!canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})){
    fail('Riviera Run needs WebGL 2. Enable hardware acceleration or try a newer browser.')
    return
  }
  let slot=1
  try{const id=Number(localStorage.getItem('last-ferry/slot'));if([2,3].includes(id))slot=id}catch{}
  const journal=new Journal(slot),audio=new Sound()
  let message=''
  const restored=await journal.restore().catch(e=>{message=e.message;return undefined})
  const continuing=!!restored?.imperia
  if(journal.recovered)message='Recovered your previous save.'
  function stage(label:string,n:number){
    el('#loading span').textContent=label
    el('#loading progress').setAttribute('value',String(n))
  }
  stage('Mapping the coast…',2)
  const [assets]=await Promise.all([viewAssets(),loadImperia()])
  stage('Preparing vehicles and streets…',3)
  const view=await makeView(canvas,assets)
  stage('Opening the marina…',4)
  const state=restored??freshImperiaState()
  const v=state.imperia??=visit()
  v.active=true
  let last=0,acc=0,pressed=false,failed=false,writes=0
  let p95=0,lastScale=0
  const stats=document.createElement('output')
  stats.style.cssText='position:fixed;bottom:2px;left:2px;background:#102633ed;color:#ffe9be;font:12px monospace;pointer-events:none;z-index:7'
  document.body.append(stats)
  let intervals:number[]=[]
  let sample:FrameSample|undefined
  function save(retry=false){
    if(link.session){link.send(v);return}
    if(failed&&!retry)return
    failed=false
    const id=++writes
    ui.saved('saving')
    journal.commit(journal.capture(state)).then(ok=>{
      if(id!==writes)return
      if(!ok)throw new Error('Stale save')
      ui.saved('saved')
    }).catch(()=>{
      if(id!==writes)return
      failed=true
      ui.saved('error')
    })
  }
  function resume(){
    last=acc=0;pressed=false
    audio.start()
    refresh()
  }
  function refresh(){ui.update(state,visitAction(v),view.yaw)}
  const ui=new UI({
    slot,start(){resume();save()},
    pause(){stats.hidden=true;audio.pause();acc=last=0;save();refresh()},
    resume,save:()=>save(),retry:()=>save(true),discard:()=>location.reload(),
    recover(){if(v.career?.album?.trial)cancelTrial(v);travel(v,person(v));if(v.career?.job)v.goal=jobStop(v.career.job);ui.input.recenter();ui.post('Back on the road');save()},
    horn(){if(v.driving&&!selected(v)?.pedal){v.horn={x:v.car.x,z:v.car.z,tick:v.tick};audio.cue('horn');ui.caption('[Horn]',1.5,0)}},
    settings(settings){
      if(!settings.diagnostics)sample=undefined
      if(view.ultraAvailable&&view.ultra!==settings.ultra){
        sample=undefined
        intervals=[]
        p95=0
      }
      view.setUltra(settings.ultra)
      state.wet=settings.wet;state.dusk=settings.dusk;draw(0)
    },
    performanceSummary(){return (sample??=new FrameSample()).summary()},
  },view.ultraAvailable)
  link.bind({v,notice:msg=>ui.post(msg,4),sound:cue=>audio.cue(cue)})
  view.setUltra(ui.settings.ultra)
  if(restored&&!ui.settings.cycle){ui.settings.wet=state.wet;ui.settings.dusk=state.dusk}
  else{state.wet=ui.settings.wet;state.dusk=ui.settings.dusk}
  function step(){
    const input=ui.input.sample(view.yaw),driving=v.driving
    const {cycle,showers,wet}=ui.settings
    link.apply(v)
    const msg=move(v,input,input.interact&&!pressed,coastalWeather(v.tick,cycle,showers,wet,person(v)).film)
    link.session?.step(v)
    if(v.town?.blast===v.tick)audio.cue('blast')
    if(v.encounter?.shot===v.tick)audio.cue(v.encounter.weapon===2?'scatter':'shot')
    if(v.encounter?.punch===v.tick)audio.cue('punch')
    if(v.career?.patrol?.lastShot===v.tick)audio.cue('returnFire')
    pressed=input.interact
    if(msg==='Open Service'){ui.openService();return}
    if(msg){
      ui.post(msg,4)
      if(ui.settings.voices&&!ui.settings.muted&&/^(Police|Job complete|Teo ·|Emi ·|Lina ·|Premiere ·)/.test(msg))
        audio.say(msg.replace(/·/g,','),ui.settings.volume)
    }
    if(driving!==v.driving)audio.cue(v.driving?'entered':'exited',ui.settings.voices&&!ui.settings.muted?ui.settings.volume:0)
    if(msg||driving!==v.driving||v.tick%900===0)save()
  }
  function draw(dt:number){
    const climate=ui.settings.cycle?conditions(v.tick):undefined
    const options=climate?{...ui.settings,...climate}:ui.settings
    const weather=coastalWeather(v.tick,ui.settings.cycle,options.showers,options.wet,person(v))
    state.wet=options.wet;state.dusk=options.dusk
    if(ui.playing)link.send(v)
    refresh()
    view.render(state,dt,ui.input.look(dt),weather,options.reduced,climate?.night??0,ui.settings.cycle)
    if(ui.playing)audio.update(state,options.muted?0:options.volume,view.yaw,options.voices,line=>ui.caption(line,2,0),options.station,options.music,weather.rain,options.reduced)
    stats.hidden=!options.diagnostics||!ui.playing
    if(!stats.hidden){
      const info=view.renderer.info.render
      stats.textContent='WebGL 2 · '+p95.toFixed(1)+' ms p95 · '+info.calls+' calls · '+info.triangles+' tris · '+(view.ultra?'Ultra '+canvas.width+'×'+canvas.height:Math.round(view.scale*100)+'%')+' · '+(sample?.seconds??0)+'/600 s'
    }
  }
  function frame(now:number){
    if(last&&ui.playing&&ui.settings.diagnostics){
      sample??=new FrameSample()
      sample.add(now-last,view.scale,!!state.imperia?.active)
    }
    const dt=last?Math.max(0,Math.min(.133,(now-last)/1000)):0
    last=now
    if(ui.ticking){
      if(dt>0)intervals.push(dt*1000)
      if(intervals.length>=150){
        p95=[...intervals].sort((a,b)=>a-b)[142]
        const target=navigator.maxTouchPoints?33.34:16.67
        if(!view.ultra&&now>lastScale+3500){
          const next=p95>target*1.32?Math.max(.61,view.scale-.13):p95<target*1.04?Math.min(1,view.scale+.05):view.scale
          if(next!==view.scale){view.resize(next);lastScale=now}
        }
        intervals=[]
      }
      acc+=dt
      while(acc>=1/60&&ui.ticking){acc-=1/60;step()}
      draw(dt)
    }
    requestAnimationFrame(frame)
  }
  function resize(){view.resize();draw(0)}
  window.addEventListener('resize',resize)
  window.addEventListener('blur',()=>ui.pause())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)ui.pause()})
  window.addEventListener('pagehide',event=>{
    ui.pause()
    if(!event.persisted){link.close();disposeFalls();view.dispose();journal.close();audio.dispose()}
  })
  window.addEventListener('beforeunload',event=>{
    if(failed){event.preventDefault();event.returnValue=true}
  })
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();ui.pause();fail('Graphics interrupted. Retry to load the last saved position.')
  })
  draw(0)
  void prepareFalls().catch(e=>console.warn('Physics fallback',e))
  ui.ready(continuing,'Imperia · '+(imperia.street(person(v)).name||'Free roam'),message)
  if(!manual)requestAnimationFrame(frame)
  if(testing)Object.assign(window,{lf:{
    ready:true,state,get peer(){return link.session?.location},get partner(){return link.session?.peer},get joint(){return link.session?.balance},get traffic(){return sharedStreet.get(v)?.cars},get playing(){return ui.playing},
    get info(){return {ultra:view.ultra,draw:view.renderer.info.render,memory:view.renderer.info.memory}},
    advance(ticks=1){
      if(!manual)throw Error('Use ?test&manual')
      let count=0
      while(count<ticks&&ui.ticking){step();count++}
      draw(count/60)
    },
  }})
}
boot().catch(error=>{
  console.error(error)
  fail('Could not load Imperia. Reconnect to restore missing files, then retry. '+error.message)
})
