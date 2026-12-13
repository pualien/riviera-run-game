import {loadImperia} from './imperia'
import {restoreDistrict} from './expansion'
import {createSim, freshState, Simulation, type State, type SimEvent} from './sim'
import {makeView} from './view'
import {Journal} from './save'
import {roads,nearest,ground} from './roads'
import {UI} from './ui'
import {Sound,radioLine} from './audio'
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
  if(journal.recovered)message='Recovered your previous save and checked the payment history.'
  el('#loading').textContent='Loading the ferry, van and harbor streets…'
  const view=await makeView(canvas)
  const initial=restored??freshState()
  if(initial.imperia?.active){
    try{await loadImperia()}catch{
      initial.imperia.active=false
      if(initial.city&&initial.imperia.returnCity)initial.city.active=true
      message='Imperia is unavailable. Reopen its map when the district is downloaded.'
    }
  }
  restoreDistrict(initial,view.enabled)
  if(!view.enabled)message='Shoreline unavailable. Continue in the district. Your active shore contract is safe.'
  let sim=await createSim(initial,view.obstacles)
  let last=0,acc=0,skip=false,pending=false,failed=false,abort=false,writes=0,pausedTransfer=false
  let committed=sim.state.life.entries.length
  const stats=document.createElement('output')
  stats.style.cssText='position:fixed;bottom:2px;left:2px;background:#102633ed;color:#ffe9be;font:12px monospace;pointer-events:none;z-index:7'
  document.body.append(stats)
  let intervals:number[]=[]
  let sample:FrameSample|undefined
  let p95=0,lastScale=0
  function save(retry=false){
    if((pending||failed)&&!retry)return
    failed=false
    const snap=journal.capture(sim.state),id=++writes
    const shouldAbort=abort&&!!snap.state.receipt
    if(shouldAbort)abort=false
    pending=pending||sim.state.phase==='results'||snap.state.life.entries.length>committed
    ui.saved('saving',pending)
    journal.commit(snap,shouldAbort).then(ok=>{
      if(id!==writes)return
      if(!ok)throw new Error('Stale save')
      committed=snap.state.life.entries.length
      pending=failed=false
      ui.saved('saved')
      refresh()
      if(snap.state.phase==='results'&&sim.state.phase==='explore')save()
    }).catch(()=>{
      if(id!==writes)return
      failed=true
      ui.saved('error',pending)
    })
  }
  function resume(){
    last=0;acc=0;pausedTransfer=false
    sim.resumeCityInput()
    audio.start()
    refresh()
  }
  function replace(state:State,obstacles=view.obstacles){
    sim.dispose();sim=new Simulation(state,obstacles)
    view.reset(state)
    audio.clear();skip=false;ui.input.clear()
    acc=last=0
    refresh()
  }
  function refresh(){
    ui.update(sim.state,sim.action(),ui.settings.guide?sim.guidance():'',journal.profile,sim.hint(),!!sim.transition||pausedTransfer)
  }
  const ui=new UI({
    slot,garage(key){const msg=sim.garage(key);view.reset(sim.state);return msg},rest(){const ok=sim.rest();ui.settings.dusk=sim.state.dusk;return ok},
    preview(p){view.preview(p);draw(0,1)},
    start(){resume();if(!restored)save()},
    pause(){
      stats.hidden=true
      pausedTransfer=!!sim.transition
      sim.interrupt();audio.pause();acc=last=0
      save();refresh()
    },
    resume,save:()=>save(),retry:()=>save(true),discard:()=>location.reload(),
    replay(){
      const s=freshState(sim.state);s.shore.enabled=view.enabled;replace(s)
      resume();save()
    },
    explore(){sim.explore();resume();save()},
    recover(){if(!sim.recover())ui.post('No clear road nearby')},
    skip(){skip=true},
    settings(settings){
      if(!settings.diagnostics)sample=undefined
      sim.state.life.auto=settings.weather;sim.state.wet=settings.wet;sim.state.dusk=settings.dusk;draw(0,1)
    },
    performanceSummary(){return (sample??=new FrameSample()).summary()},
  })
  if(restored){
    ui.settings.weather=sim.state.life.auto;ui.settings.wet=restored.wet;ui.settings.dusk=restored.dusk
  }else{
    sim.state.life.auto=ui.settings.weather;sim.state.wet=ui.settings.wet;sim.state.dusk=ui.settings.dusk
  }
  function event(name:SimEvent){
    audio.cue(name,ui.settings.voices&&!ui.settings.muted?ui.settings.volume:0)
    switch(name){
      case 'city':ui.city('near');break
      case 'shore':ui.post(sim.notice,4);sim.notice='';break
      case 'impact':if(sim.state.city?.active)break;ui.caption('[Impact] Check the lane before pulling away.');break
      case 'passenger':ui.caption(sim.state.ride?.stage==='done'?'Thanks for the lift!':'Thanks. Just drop me by the pick-up sign.');break
      case 'radio': ui.caption('Radio · '+radioLine,2.6);break
      case 'departure':ui.caption('[Ferry horn] Last sailing closed.',3,2);break
      case 'poster':sim.state.life.inspected=true;ui.poster();break
      case 'local':ui.activities.act('near');break
      case 'stamps':ui.stamps();break
      case 'blocked':ui.post('Door blocked · move to open ground');break
      case 'recovered':ui.post(sim.notice||'Vehicle back on the road');sim.notice='';break
      case 'handoff':
        ui.caption(sim.state.receipt?.onTime?'Teo · Just in time for the last show.':'Teo · I’ll keep it dry for the next boat.',3,3)
        // A failed autosave cannot suppress a new receipt. A same-tick
        // departure may already have scheduled this exact snapshot.
        if(!pending)save(true)
        break
      case 'save':save();break
      case 'results':audio.pause();break
    }
  }
  function step(){
    view.before(sim.state)
    const input=ui.input.sample(view.yaw)
    input.skip=skip;skip=false
    for(const ev of sim.step(input))event(ev)
    if(sim.state.life.auto&&sim.state.life.climate.phase===0)ui.settings.dusk=sim.state.dusk
    if(!sim.state.imperia?.active&&!sim.state.city?.active&&sim.state.phase!=='results'&&sim.state.life.auto&&sim.state.life.climate.phase===5440)ui.caption('[Rain on the quay]',2,0)
    if(sim.state.phase==='results'&&!sim.transition)refresh()
  }
  function draw(dt:number,alpha:number){
    const options=ui.settings
    refresh()
    if(ui.playing)audio.update(sim.state,options.muted?0:options.volume,view.yaw,options.voices,line=>ui.caption(line,2,0),options.station,options.music)
    view.render(sim,journal.profile,dt,alpha,ui.input.look(dt),options.reduced)
    stats.hidden=!options.diagnostics||!ui.playing
    if(!stats.hidden){
      const info=view.renderer.info.render
      const actors=sim.state.city?.active?sim.state.city.street.people.length:sim.state.actors.length
      stats.textContent='WebGL 2 · '+p95.toFixed(1)+' ms p95 · '+info.calls+' calls · '+info.triangles+' tris · '+actors+' actors · '+Math.round(view.scale*100)+'% · '+(sample?.seconds??0)+'/600 s'
    }
  }
  function frame(now:number){
    if(last&&ui.playing&&ui.settings.diagnostics){
      sample??=new FrameSample()
      sample.add(now-last,view.scale,!!sim.state.city?.active)
    }
    const dt=last?Math.max(0,Math.min(.133,(now-last)/1000)):0
    last=now
    if(ui.ticking){
      if(dt>0)intervals.push(dt*1000)
      if(intervals.length>=150){
        p95=[...intervals].sort((a,b)=>a-b)[142]
        const target=navigator.maxTouchPoints?33.34:16.67
        if(now>lastScale+3500){
          const next=p95>target*1.32?Math.max(.61,view.scale-.13):p95<target*1.04?Math.min(1,view.scale+.05):view.scale
          if(next!==view.scale){view.resize(next);lastScale=now}
        }
        intervals=[]
      }
      acc+=dt
      while(acc>=1/60&&ui.ticking){acc-=1/60;step()}
      draw(dt,acc*60)
    }
    requestAnimationFrame(frame)
  }
  function resize(){view.resize();draw(0,1)}
  window.addEventListener('resize',resize)
  window.addEventListener('blur',()=>ui.pause())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)ui.pause()})
  window.addEventListener('pagehide',event=>{
    ui.pause()
    if(!event.persisted){sim.dispose();view.dispose();journal.close();audio.dispose()}
  })
  window.addEventListener('beforeunload',event=>{
    if(failed||pending){event.preventDefault();event.returnValue=true}
  })
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();ui.pause();fail('Graphics interrupted. Retry to load the last saved position.')
  })
  view.reset(sim.state)
  draw(0,1)
  const n=nearest(sim.state.foot.x,sim.state.foot.z)
  const locationName={start:'Workshop road',market:'Market',waterfront:'Waterfront',end:'Ferry ramp'}[n.road]
  ui.ready(!!restored,sim.state.imperia?.active?'Imperia · Free roam':sim.state.city?.active?'Porto Alba · Explore':locationName+' · '+({results:'Delivery receipt',explore:'Explore',outbound:'Reel delivery'}[sim.state.phase]),message)
  if(!manual)requestAnimationFrame(frame)
  if(testing){
    const api={
      ready:true,roads,
      blockDoors(sides:number[]){
        const v=sim.state.van
        const barriers=sides.map(side=>({x:v.x+side*1.53,y:1,z:v.z-.81,w:.35,h:2,d:4.5}))
        replace(sim.state,view.obstacles.concat(barriers));draw(0,1)
      },
      get state(){return sim.state},get actionState(){return sim.hint()},
      get yaw(){return view.yaw},get playing(){return ui.playing},
      get transition(){return sim.transition},get profile(){return journal.profile},
      get status(){return {pending,failed,writes,p95,scale:view.scale}},
      get info(){return {draw:view.renderer.info.render,memory:view.renderer.info.memory}},
      action:()=>sim.action(),abortNext:()=>{abort=true},
      advance(ticks=1){
        if(!manual)throw Error('Use ?test&manual')
        let count=0
        while(count<ticks&&ui.ticking){step();count++}
        draw(count/60,1)
      },
      reset:()=>{replace(freshState(sim.state));draw(0,1)},
      fixture(name:string){
        const s=sim.state
        const point=roads.waterfront[40]
        const poses:Record<string,number[]>={start:[0,211],fork:[1.7,135],seated:[1.45,203],board:[5,-196.82],handoff:[1,-201.92],late:[1,-201.92],market:[-43,30],waterfront:[point.x,point.z,point.heading]}
        const [x,z,heading=0]=poses[name]
        s.seated=['fork','seated','market','waterfront'].includes(name)
        s.cargo=s.receipt?'delivered':s.seated?'van':'hand'
        if(name==='late'){
          s.tick=s.deadline;s.departure=true;s.started=true
        }
        Object.assign(s.foot,{x,y:ground(x,z),z,heading,speed:0})
        if(s.seated)Object.assign(s.van,s.foot,{braking:true})
        if(name==='start')Object.assign(s.van,{x:1.45,y:0,z:203,heading:0,speed:0})
        view.reset(s);draw(0,1)
      },
    }
    Object.assign(window,{lf:api})
  }
}
boot().catch(error=>{
  console.error(error)
  fail('Could not load the district. Reconnect to restore missing files, then retry. '+error.message)
})
