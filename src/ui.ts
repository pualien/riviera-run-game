import {categories,fleet,selected} from './fleet'
import {switchVehicle} from './imperia'
import {imperia,travel,person} from './imperia'
import {mapBody,mapEvents,renderMap,traceVisit} from './imperiaMap'
import {stations} from './radio'
import {distance} from './motion'
import type { State } from './types'
import {passengerGoal} from './rides'
import { Controls } from './input'
import { Offline } from './offline'
import { icon, title } from './symbols'
import './style.css'

const defaults = {
  muted:false, station:0, music:.5, volume:.65, voices:true, captions:true, opaque:true, large:false,
  reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  sensitivity:1, invert:false, guide:false, left:false, wet:false, showers:false, dusk:false, weather:true, ultra:false, diagnostics:false,
}
export type Settings = typeof defaults
type Actions = Record<'start'|'pause'|'resume'|'save'|'retry'|'discard'|'recover', () => void>
  & {settings:(s:Settings)=>void,performanceSummary:()=>string,slot:number}
type Screen = 'loading'|'launch'|'play'|'pause'|'settings'|'offline'|'controls'|'discard'|'activity'
const get = (id:string) => document.getElementById(id)!
const text = (el:HTMLElement, value:string) => { if (el.textContent !== value) el.textContent = value }
const visible = (el:HTMLElement, show:boolean) => { if (el.hidden === show) el.hidden = !show }
const button = (action:string, label:string, mark?:Parameters<typeof icon>[0], css='') =>
  `<button data-action="${action}" class="${css}">${mark ? icon(mark) : ''}${label}</button>`
const square = (action:string, label:string, mark:Parameters<typeof icon>[0]) =>
  `<button class="square" id="${action}" data-action="${action}" aria-label="${label}" title="${label}">${icon(mark)}</button>`
const heading = (label:string) => `<header><h2>${label}</h2>${square('close','Close','close')}</header>`
const clean = (text:string) => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const hud = `
  <div id="hud" hidden>
    <div id="top">
      <div id="mission">
        <div id="task">${icon('compass')}<span><b id="objective"></b><span id="detail"></span></span></div>
        <div id="direction"></div>
      </div>
      <div id="clock" hidden>${icon('clock')}<b id="counter"></b></div>
      ${square('pause','Pause','pause')}
    </div>
    ${square('center','Recenter camera','center')}
    <button id="im-map" data-action="im-map" aria-label="Imperia map"><canvas></canvas><span><kbd>M</kbd> Map</span></button>
    <div id="speed"><b id="kmh"></b> km/h <strong id="gear"></strong></div>
    <div id="pad" aria-label="Movement pad" role="group"><div id="knob"></div></div>
    <div id="pedals">
      <button id="brake">${icon('brake')}Brake</button>
      <button id="gas" aria-label="Accelerate">${icon('accelerate')}Drive</button>
    </div>
    <button id="action" data-action="interact"><kbd>E</kbd><span id="offer"></span></button>
    <button id="skip" hidden data-action="skip"><kbd>Enter</kbd>Skip</button>
    <aside id="messages">
      <div id="unsaved" role="alert"></div>
      <div id="dialogue" role="status"></div>
      <div id="hint"></div>
      <div id="feedback" role="status"></div>
      <div id="recovery" hidden>Back to road<progress max="1"></progress></div>
    </aside>
  </div>
  <div id="menu"></div>`

function load() {
  const settings = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem('last-ferry/preferences') || '{}')
    for (const [k,v] of Object.entries(defaults)) if (typeof saved[k]===typeof v) {
      Object.assign(settings, { [k]:saved[k] })
    }
    settings.sensitivity = Math.min(2,Math.max(.5,settings.sensitivity))
    if(!Number.isInteger(settings.station)||!stations[settings.station])settings.station=0
    settings.music=Math.min(1,Math.max(0,settings.music))
    settings.volume = Math.min(1,Math.max(0,settings.volume))
  } catch { /* Continue with defaults when the platform blocks local storage. */ }
  return settings
}

export class UI {
  settings = load()
  input:Controls
  playing = false
  canSkip = false
  private panel:Screen = 'loading'
  private previous:Screen = 'pause'
  private backFocus = ''
  private state!:State
  private root = get('app')
  private menu:HTMLElement
  private hud:HTMLElement
  private hasSave = false
  private location = ''
  private error = ''
  private journal:''|'saving'|'saved'|'error' = ''
  private subtitle = { value:'', end:0, priority:0 }
  private toast = { value:'', end:0 }
  private offline = new Offline(() => this.packStatus())
  private actions:Actions
  private fromTitle=false
  get ticking(){return this.playing}
  constructor(actions:Actions,private ultraAvailable:boolean) {
    if(ultraAvailable&&new URLSearchParams(location.search).get('quality')==='ultra')this.settings.ultra=true
    this.actions = actions
    this.root.classList.add('imperia')
    this.root.innerHTML = hud
    this.menu = get('menu')
    this.hud = get('hud')
    this.input = new Controls(this)
    this.appearance()
    this.root.addEventListener('click', event => {
      const target = (event.target as Element).closest('button')
      if (!target || target.disabled || !target.dataset.action) return
      this.activate(target.dataset.action)
    })
    this.root.addEventListener('input', event => {
      const control = event.target as HTMLInputElement
      const key = control.dataset.setting as keyof Settings
      if (!key) return
      const value = control.type==='range' ? Number(control.value) : control.checked
      Object.assign(this.settings, { [key]:value })
      this.apply()
      if(key==='diagnostics'){
        const summary=get('frame-summary')
        summary.hidden=!this.settings.diagnostics
        if(!summary.hidden)summary.textContent=this.actions.performanceSummary()
      }
    })
    window.addEventListener('keydown', e => {
      if (this.playing) return
      if (!(e.target instanceof HTMLInputElement)&&e.repeat && (e.code==='Space' || e.code==='Enter')) e.preventDefault()
      if (e.code !== 'Tab') return
      const items = this.menu.querySelectorAll<HTMLElement>('button:enabled:not([hidden]),input:enabled,summary')
      if (!items.length) return
      const index = Array.prototype.indexOf.call(items, document.activeElement)
      if (index<0 || index===0 && e.shiftKey || index===items.length-1 && !e.shiftKey) {
        e.preventDefault()
        items[e.shiftKey ? items.length-1 : 0].focus()
      }
    })
  }
  private appearance() {
    for (const key of ['large','left','reduced','opaque'] as const) this.root.classList.toggle(key,this.settings[key])
  }
  private apply() {
    this.appearance()
    try { localStorage.setItem('last-ferry/preferences',JSON.stringify(this.settings)) }
    catch { this.post('Settings apply for this visit only.') }
    this.actions.settings(this.settings)
  }
  ready(hasSave:boolean, location:string, error='') {
    this.hasSave = hasSave
    this.location = clean(location)
    this.error = clean(error)
    this.open('launch')
    void this.offline.start()
  }
  private activity(page:{title:string,body:string}){
    if(this.panel!=='activity')this.fromTitle=this.panel==='launch'
    const pause=this.playing
    this.open('activity')
    this.menu.innerHTML='<section class="sheet">'+heading(page.title)+page.body+'</section>'
    this.menu.scrollTop=0
    this.menu.querySelector('button')?.focus({preventScroll:true})
    if(pause)this.actions.pause()
  }
  private open(panel:Screen, focus='') {
    this.panel = panel
    this.playing = panel==='play'
    this.hud.hidden = !this.playing
    this.menu.hidden = this.playing
    this.input.clear()
    this.menu.dataset.panel = panel
    if (this.playing) {
      this.menu.replaceChildren()
      ;(document.activeElement as HTMLElement)?.blur()
      return
    }
    this.menu.innerHTML = this.view(panel)
    this.menu.scrollTop = 0
    this.packStatus()
    this.saveStatus()
    const primary = this.menu.querySelector<HTMLElement>(`[data-action="${focus}"]`) ??
      this.menu.querySelector<HTMLElement>('button:not(:disabled)')
    primary?.focus({preventScroll:true})
  }
  private sub(panel:Screen) {
    this.previous = this.panel
    this.backFocus = (document.activeElement as HTMLElement)?.dataset.action || panel
    this.open(panel)
  }
  private launch() {
    return `<section class="launch">
      <h1 aria-label="Riviera Run">${title}</h1>
      <div class="opening-copy">
        <b>${this.hasSave ? this.location : 'Borgo Marina · Imperia'}</b>
        ${this.error ? '<p class="problem">' + this.error + '</p>' : ''}
      </div>
      ${button('start',(this.hasSave?'Continue':'Explore Imperia')+icon('forward'),undefined,'primary')}
    </section>
    <div class="quick">
      ${button('life-profiles','Profile '+this.actions.slot)}
      ${square('sound',this.settings.muted ? 'Unmute sound' : 'Mute sound',this.settings.muted?'mute':'sound')}
      ${square('settings','Settings','settings')}
    </div>`
  }
  private ledger() {
    return `<div id="status" role="status"></div>
      <div id="failed" hidden>${button('retry','Retry','replay')}${button('discard','Last save','back')}</div>`
  }
  private view(panel:Screen) {
    if (panel === 'launch') return this.launch()
    const s = this.state
    let body = '', css = ''
    switch (panel) {
      case 'pause':
        if(s.imperia?.active){
          const v=s.imperia
          body=heading('Imperia')+'<div class="record">Free roam · '+(v.driving?(selected(v)?.name??'Lampo'):'On foot')+'</div>'+
            '<div class="options">'+button('resume','Resume','resume','primary')+button('im-map','Map','compass')+
            button('im-fleet','Vehicles')+button('tune','Radio')+button('save','Save now','save')+button('recover','Back to road','recover')+
            button('controls','Controls','controls')+button('settings','Settings','settings')+
            button('offline','Offline play','offline')+'</div>'+this.ledger()
        }
        break
      case 'settings':
        body = heading('Settings') + this.preferences()
        break
      case 'offline':
        body = `${heading('Offline play')}
          <p id="pack" role="status"></p><progress id="download" max="100" hidden></progress>
          <p id="pack-hint"></p>
          ${button('redownload','Retry','replay')}
          ${button('install','Install Riviera Run','offline','primary')}
          <p>Save now keeps this trip on this device. Your browser may remove local data to free space.</p>
          <details><summary>How to install</summary>
          <p>On iPhone or iPad, open Safari, tap Share and choose Add to Home Screen. In Chrome, look for Install in the browser menu. If unavailable, you can still play in the browser.</p></details>`
        break
      case 'controls':
        body = `${heading('Controls')}${this.setting('guide','Route guidance')}
          <p>Press M or tap Map to find a street or landmark. Set a route or travel there by road. Stop before stepping out.</p>
          <dl>${[
            ['Move · steer','WASD / arrows or pad'],['Run','Shift or pad edge'],
            ['Accelerate','W / ↑ or Drive'],['Brake','S / ↓ or Brake'],['Firm brake','Space'],
            ['Interact','E or action button'],['Look','Drag or J / L'],['Recenter','C or crosshair'],
            ['Recover','Hold R for 1 s or Pause'],['Local map','M'],['Guidance','H'],['Pause · back','Escape'],
          ].map(([label,key])=>`<dt>${label}</dt><dd>${key}</dd>`).join('')}</dl>
          `
        break
      case 'discard':
        body=heading('Load last save?')+'<p>Unsaved progress will be lost.</p>'+button('close','Cancel')+button('confirm','Load save')
    }
    return `<section class="sheet ${css}">${body}</section>`
  }
  private setting(key:keyof Settings, label:string) {
    const value = this.settings[key]
    return `<label class="preference">${label}<input data-setting="${key}" ${typeof value==='number' ?
      `type="range" min="${key!=='sensitivity'?0:.5}" max="${key!=='sensitivity'?1:2}" step=".05" value="${value}"` :
      `type="checkbox" ${value?'checked':''}`}></label>`
  }
  private preferences() {
    const groups:Record<string,[keyof Settings,string][]> = {
      'Sound & captions':[['muted','Mute sound'],['volume','Sound volume'],['music','Radio volume'],['voices','Local synthetic voices'],['captions','Captions'],['opaque','Opaque captions']],
      'Accessibility':[['large','Larger text'],['reduced','Reduced motion'],['guide','Route guidance'],['left','Left-handed controls']],
      'Camera':[['sensitivity','Look sensitivity'],['invert','Invert vertical look']],
      Imperia:[['wet','Wet streets'],['showers','Rain showers'],['dusk','Dusk']],
      'Performance':[['diagnostics','Show performance']],
    }
    if(this.ultraAvailable)groups.Performance.unshift(['ultra','Ultra graphics (high-end desktop)'])
    const enabled=this.settings.diagnostics
    return Object.entries(groups).map(([name,group])=>'<h3>'+name+'</h3>'+group.map(([key,label])=>this.setting(key,label)).join('')).join('')+
      '<p id="frame-summary" role="status"'+(enabled?'':' hidden')+'>'+(enabled?this.actions.performanceSummary():'')+'</p>'+
      '<p>Turn on to measure 10 minutes of play. Turn off to clear the sample. Results stay on this page.</p>'
  }
  private openImperia(key:string){
    const s=this.state
    const play=()=>{
      this.open('play')
      this.subtitle.value=this.toast.value=''
      this.actions.resume()
      this.actions.save()
    }
    const v=s.imperia
    if(!v?.active)return
    if(key==='fleet'){
      const cards=categories.map(category=>{
        const url=new URL(`../assets/vehicles/${category.toLowerCase()}.png`,import.meta.url)
        return '<h3>'+category+'</h3><div class="fleet">'+fleet.filter(f=>f.category===category).map(f=>
          `<button data-action="im-ride-${f.id}" aria-pressed="${v.vehicle===f.id}">
            <span><img loading="lazy" src="${url}" alt="" style="transform:translate(${-50*(f.slot%2)}%,${f.slot<2?0:-50}%)"></span>${f.name}</button>`
        ).join('')+'</div>'
      }).join('')
      this.activity({title:'Vehicles',body:'<p>Choose to switch and clear your route. Boats launch off Borgo Marina. Aircraft hold altitude automatically. Use Back to road to return.</p>'+button('im-ride-lampo','Original Lampo')+cards})
    }else if(key.startsWith('ride-')){
      const f=fleet.find(item=>item.id===key.slice(5))
      switchVehicle(v,f)
      this.input.recenter()
      play()
      this.post((f?.name??'Lampo')+(f?.air?' · Steer and adjust speed':f?.boat?' · Stay in open water':''),3)
    }else if(key==='clear'){delete v.goal;play()}
    else if(key==='map'){
      this.activity({title:'Imperia',body:(v.goal?button('im-clear','Clear route'):'')+mapBody})
      mapEvents(this.menu,v,(stop,go)=>{
        if(go){travel(v,stop);this.input.recenter()}
        else {
          const {x,z}=imperia.street(stop,true)
          v.goal={name:stop.name,x,z}
        }
        play()
      })
    }
  }
  private activate(action:string) {
    if(action.startsWith('im-')){this.openImperia(action.slice(3));return}
    if(action==='tune'){
      this.activity({title:'Coast radio',body:'<p>Listen on the move.</p>'+
        stations.map((name,i)=>'<button data-action="station-'+i+'" aria-pressed="'+(i===this.settings.station)+'">'+
          (i===this.settings.station?'✓ ':'')+name+['',' · Harbor swing',' · Synth pop'][i]+'</button>').join('')+
        this.setting('music','Radio volume')+this.setting('muted','Mute all sound')+button('resume','Resume')})
      return
    }
    if(action.startsWith('station-')){
      const index=Number(action.slice(8))
      if(!Number.isInteger(index)||!stations[index])return
      this.settings.station=index
      this.apply()
      this.activate('tune')
      this.menu.querySelector<HTMLButtonElement>('[data-action="'+action+'"]')?.focus()
      return
    }
    if(action==='life-profiles'){
      this.activity({title:'Select profile',body:[1,2,3].map(n=>button('slot-'+n,'Profile '+n+(n===this.actions.slot?' · Selected':''))).join('')})
      return
    }
    if(/^slot-[123]$/.test(action)){
      try{localStorage.setItem('last-ferry/slot',action.slice(5));location.reload()}
      catch{this.menu.querySelector('h2')!.textContent='Storage unavailable'}
      return
    }
    switch (action) {
      case 'start':
        this.open('play')
        this.actions.start()
        break
      case 'interact':
        if (this.playing) this.input.interact()
        break
      case 'center': this.input.recenter(); break
      case 'pause': this.pause(); break
      case 'resume':
        this.open('play')
        this.actions.resume()
        break
      case 'sound':
        this.settings.muted = !this.settings.muted
        this.apply()
        this.open('launch','sound')
        break
      case 'settings':
      case 'controls':
      case 'offline':
      case 'discard':
        this.sub(action)
        if (action==='offline') this.offline.verify()
        break
      case 'save': this.actions.save(); break
      case 'retry': this.actions.retry(); break
      case 'recover':
        this.recover()
        this.activate('resume')
        break
      case 'close': this.escape(); break
      case 'skip': this.skip(); break
      case 'confirm':
        if(this.panel==='discard')this.actions.discard()
        break
      case 'redownload': void this.offline.start(true); break
      case 'install': this.offline.prompt(); break
    }
    if (this.playing && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  escape() {
    if(this.panel==='activity'){
      if(this.fromTitle)this.open('launch')
      else this.activate('resume')
    }
    else if (this.playing) this.pause()
    else if (this.panel==='pause') this.activate('resume')
    else if (!['loading','launch'].includes(this.panel)) this.open(this.previous,this.backFocus)
  }
  pause() {
    if (!this.playing) return
    this.open('pause','resume')
    this.actions.pause()
  }
  recover() { this.actions.recover() }
  map(){if(this.playing)this.activate('im-map')}
  guide() {
    this.settings.guide = !this.settings.guide
    this.apply()
    this.post(this.settings.guide?'Route guidance on':'Route guidance off')
  }
  skip(){}
  post(value:string, seconds=2) {
    this.toast = { value, end:this.state.imperia!.tick+seconds*60 }
  }
  caption(value:string, seconds=3, priority=1) {
    const now=this.state.imperia!.tick
    // Both the expiry and the minimum reading interval stop during pause.
    // Ambient sound never replaces a live trip, navigation or passenger line.
    if(this.subtitle.value&&now<this.subtitle.end&&(priority===0||priority<this.subtitle.priority))return false
    this.subtitle = { value, end:now+Math.max(1.5,seconds,value.length/15)*60, priority }
    return true
  }
  saved(status:'saving'|'saved'|'error') {
    this.journal = status
    this.saveStatus()
  }
  private saveStatus() {
    const status = get('status')
    if (!status) return
    const error=this.journal==='error'
    text(status,error?'Progress unsaved. Retry to keep this trip.':this.journal==='saving'?'Saving…':this.journal==='saved'?'Saved on this device':'')
    get('failed').hidden=!error
    const button=this.menu.querySelector<HTMLButtonElement>('[data-action="save"]')
    if(button)button.disabled=this.journal==='saving'
  }
  private packStatus() {
    if (this.panel !== 'offline') return
    const { message, hint, percent, retryable, install } = this.offline
    text(get('pack'),message)
    text(get('pack-hint'),hint)
    const bar = get('download') as HTMLProgressElement
    bar.hidden = percent===null
    bar.value = percent ?? 0
    this.menu.querySelector<HTMLElement>('[data-action="redownload"]')!.hidden = !retryable
    this.menu.querySelector<HTMLElement>('[data-action="install"]')!.hidden = !install
  }
  update(state:State,prompt:string){
    this.state=state
    if(!this.playing)return
    const v=state.imperia!,p=person(v),goal=v.goal,t=v.tick
    if(v.driving!==this.root.classList.contains('driving')){
      this.input.clear()
      this.root.classList.toggle('driving',v.driving)
    }
    renderMap(get('im-map').querySelector('canvas')!,v)
    const f=selected(v)
    text(get('objective'),f?.boat?'Ligurian Sea':f?.air?'Above Imperia':imperia.street(p,false,!v.driving).name||'Imperia')
    text(get('detail'),goal?goal.name+' · '+Math.round(distance(p,goal))+' m':
      (v.driving?(selected(v)?.name??'Lampo'):'On foot · '+(selected(v)?.name??'Car')+' '+Math.round(distance(p,v.car))+' m')+' · © OpenStreetMap')
    text(get('direction'),goal&&!traceVisit(v).length?'No road route · Map to travel':
      this.settings.guide&&!goal?'Open Map to choose a destination':'')
    text(get('kmh'),String(Math.round(Math.abs(v.car.speed)*3.6)))
    text(get('gear'),v.car.speed<0?'R':'D')
    text(get('offer'),prompt)
    visible(get('action'),!!prompt)
    this.root.classList.toggle('near',!!prompt)
    const caption=this.settings.captions&&t<this.subtitle.end?this.subtitle.value:''
    text(get('dialogue'),caption)
    text(get('feedback'),!caption&&t<this.toast.end?this.toast.value:'')
    text(get('unsaved'),this.journal==='error'?'Progress unsaved · Retry in Pause':'')
    visible(get('recovery'),!!this.input.recovery)
    if(this.input.recovery)get('recovery').querySelector('progress')!.value=this.input.recovery
  }
}
