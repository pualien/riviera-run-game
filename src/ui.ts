import {imperia,loadImperia,visit,travel,person} from './imperia'
import {mapBody,mapEvents,renderMap,traceVisit} from './imperiaMap'
import {pendingLetter} from './letters'
import {stations} from './radio'
import {coastMap,coastRecord,canMark,claim} from './coastGuide'
import {available,harborGoal,landmarks,drawHarbor,type Landmark} from './navigation'
import {distance} from './motion'
import {actor,borrow,cityTime,command,freshCity} from './alba'
import {cityPage,detail,guide,objective} from './albaMenu'
import {drawMap} from './albaMap'
import {Activities,type Page,type Preview} from './activities'
import {returned,jobGoal,free} from './life'
import type { State } from './types'
import type { Profile } from './save'
import {passengerGoal} from './rides'
import { Controls } from './input'
import { Offline } from './offline'
import { icon, title, ferry } from './symbols'
import './style.css'

const defaults = {
  muted:false, station:0, music:.5, volume:.65, voices:true, captions:true, opaque:true, large:false,
  reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  sensitivity:1, invert:false, guide:false, left:false, wet:false, dusk:false, weather:true, diagnostics:false,
}
export type Settings = typeof defaults
type Actions = Record<'start'|'pause'|'resume'|'save'|'retry'|'discard'|'replay'|'explore'|'skip'|'recover', () => void>
  & { settings:(s:Settings) => void, performanceSummary:()=>string, garage:(key:string)=>string,rest:()=>boolean,preview:(p?:Preview)=>void,slot:number }
type Screen = 'loading'|'launch'|'play'|'pause'|'settings'|'offline'|'controls'|'stamps'|'poster'|'result'|'restart'|'discard'|'activity'
const get = (id:string) => document.getElementById(id)!
const text = (el:HTMLElement, value:string) => { if (el.textContent !== value) el.textContent = value }
const visible = (el:HTMLElement, show:boolean) => { if (el.hidden === show) el.hidden = !show }
const time = (ticks:number) => {
  const secs = Math.ceil(ticks / 60)
  return Math.floor(secs/60) + ':' + String(secs%60).padStart(2,'0')
}
const elapsed = (ticks:number) => time(Math.floor(ticks/60)*60) + '.' + Math.floor(ticks%60/6)
const button = (action:string, label:string, mark?:Parameters<typeof icon>[0], css='') =>
  `<button data-action="${action}" class="${css}">${mark ? icon(mark) : ''}${label}</button>`
const square = (action:string, label:string, mark:Parameters<typeof icon>[0]) =>
  `<button class="square" id="${action}" data-action="${action}" aria-label="${label}" title="${label}">${icon(mark)}</button>`
const heading = (label:string) => `<header><h2>${label}</h2>${square('close','Close','close')}</header>`
const reward = '100 credits on delivery · +25 before departure'
const clean = (text:string) => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const hud = `
  <div id="hud" hidden>
    <div id="top">
      <div id="mission">
        <div id="task">${ferry}<span><b id="objective"></b><span id="detail"></span></span></div>
        <div id="direction"></div>
      </div>
      <div id="clock">${icon('clock')}<b id="counter"></b></div>
      ${square('pause','Pause','pause')}
    </div>
    ${square('center','Recenter camera','center')}
    <button id="alba-map" data-action="alba-map" aria-label="Porto Alba map and jobs" hidden><canvas></canvas><span><kbd>M</kbd> Map &amp; jobs</span></button>
    <div id="speed"><b id="kmh"></b> km/h <strong id="gear"></strong></div>
    <div id="pad" aria-label="Movement pad" role="group"><div id="knob"></div></div>
    <div id="pedals">
      <button id="brake">${icon('brake')}Brake</button>
      <button id="gas" aria-label="Accelerate">${icon('accelerate')}Drive</button>
    </div>
    <button id="action" data-action="interact"><kbd>E</kbd><span id="offer"></span></button>
    <button id="skip" data-action="skip"><kbd>Enter</kbd>Skip</button>
    <aside id="messages">
      <div id="unsaved" role="alert"></div>
      <div id="dialogue" role="status"></div>
      <div id="hint"></div>
      <div id="feedback" role="status"></div>
      <div id="recovery" hidden>Recovering van<progress max="1"></progress></div>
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
  private account:Profile = {balance:0, stamps:[], best:{}}
  private root = get('app')
  private menu:HTMLElement
  private hud:HTMLElement
  private hasSave = false
  private location = ''
  private error = ''
  private transitioning = false
  private journal:''|'saving'|'saved'|'error' = ''
  private pending = false
  private opening = 0
  private lastId = ''
  private subtitle = { value:'', end:0, priority:0 }
  private toast = { value:'', end:0 }
  private offline = new Offline(() => this.packStatus())
  private actions:Actions

  activities:Activities
  private live=false
  private fromTitle=false
  get ticking(){return this.playing||this.live}
  constructor(actions:Actions) {
    this.actions = actions
    this.root.innerHTML = hud
    this.menu = get('menu')
    this.hud = get('hud')
    this.input = new Controls(this)
    this.appearance()
    this.activities=new Activities({
      state:()=>this.state,balance:()=>this.account.balance,blocked:()=>this.pending||this.journal==='error'||this.transitioning,
      garage:actions.garage,rest:actions.rest,slot:actions.slot,preview:actions.preview,page:page=>this.activity(page),
      resume:(msg,save)=>{this.open('play');actions.resume();if(msg)this.post(msg,4);if(save)actions.save()}
    })
    let drag=false
    this.menu.addEventListener('pointerdown',e=>{
      if(!this.menu.classList.contains('framing')||e.target!==this.menu)return
      drag=true;this.menu.setPointerCapture(e.pointerId)
    })
    this.menu.addEventListener('pointermove',e=>{if(drag)this.activities.adjust(-e.movementX*.005,e.movementY*.005)})
    this.menu.addEventListener('lostpointercapture',()=>drag=false)
    window.addEventListener('keydown',e=>{
      if(this.panel!=='activity'||!this.menu.classList.contains('framing')||!e.code.startsWith('Arrow'))return
      e.preventDefault()
      this.activities.adjust(.065*(+(e.code==='ArrowRight')-+(e.code==='ArrowLeft')),.045*(+(e.code==='ArrowUp')-+(e.code==='ArrowDown')))
    })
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
  private activity(page:Page){
    if(this.panel!=='activity')this.fromTitle=this.panel==='launch'
    const pause=this.playing||this.live
    this.open('activity')
    this.live=!!page.live
    this.menu.classList.toggle('framing',!!page.preview)
    this.menu.innerHTML='<section class="sheet">'+heading(page.title)+page.body+'</section>'
    this.menu.scrollTop=0
    this.menu.querySelector('button')?.focus({preventScroll:true})
    if(pause&&!this.live)this.actions.pause()
  }
  private open(panel:Screen, focus='') {
    this.live=false
    this.menu.classList.remove('framing')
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
        <b>${this.hasSave ? this.location : 'Take the reel to the ferry'}</b>
        ${this.hasSave ? '' : '<p>100 credits on delivery · <strong>+25</strong> before departure</p>'}
        ${this.error ? '<p class="problem">' + this.error + '</p>' : ''}
      </div>
      ${button('start', (this.hasSave?'Continue':this.error?'Start fresh':'Start delivery')+icon('forward'),undefined,'primary')}
      ${!this.state?.imperia?.active&&!this.state?.city?.active&&this.state?.phase!=='results'?'<div class="districts">'+button('im-enter','Imperia','compass')+button('alba-enter','Porto Alba')+'</div>':''}
    </section>
    <div class="quick">
      ${button('life-profiles','Profile '+this.actions.slot)}
      ${square('sound',this.settings.muted ? 'Unmute sound' : 'Mute sound',this.settings.muted?'mute':'sound')}
      ${square('settings','Settings','settings')}
    </div>`
  }
  private stampsView() {
    return `<div class="stamps">${['Waterfront','Market'].map(key=>{
      const earned = this.account.stamps.includes(key)
      const best = this.account.best[key]
      return `<div class="${earned?'inked':''}"><span>${earned?icon('check'):'○'} ${key}</span>
        ${best===undefined?'Not earned':'Best '+elapsed(best)}</div>`
    }).join('')}</div>`
  }
  private ledger() {
    return `<div id="status" role="status"></div>
      <div id="failed" hidden>${button('retry','Retry','replay')}${button('discard','Last save','back')}</div>`
  }
  private view(panel:Screen) {
    if (panel === 'launch') return this.launch()
    const s = this.state, r = s?.receipt
    let body = '', css = ''
    switch (panel) {
      case 'pause':
        if(s.imperia?.active){
          const v=s.imperia
          body=heading('Imperia')+'<div class="record">Free roam · '+(v.driving?'Lampo':'On foot')+'</div>'+
            '<div class="options">'+button('resume','Resume','resume','primary')+button('im-map','Map','compass')+
            button('tune','Radio')+button('save','Save now','save')+button('recover','Back to road','recover')+
            button('controls','Controls','controls')+button('settings','Settings','settings')+
            button('offline','Offline play','offline')+button('im-return',v.returnCity?'Porto Alba':'Harbor','back')+'</div>'+this.ledger()
          break
        }
        if(s.city?.active){
          body=heading('Porto Alba')+'<div class="record">'+objective(s.city)+'<span>'+this.account.balance+' credits</span></div>'+
            '<div class="options">'+button('resume','Resume','resume','primary')+button('alba-map','Map & jobs','compass')+
            button('challenges','Coast challenges')+button('tune','Radio')+button('save','Save now','save')+button('controls','Controls','controls')+button('settings','Settings','settings')+
            button('im-enter','Imperia','compass')+button('alba-return','Harbor','back')+button('offline','Offline play','offline')+'</div>'+this.ledger()
          break
        }
        body = `${heading('Paused')}
          <div class="record">${s.phase==='explore'?'Explore':'Reel delivery'} <span>${this.account.balance} credits</span></div>
          ${this.stampsView()}
          <div class="quick-play">
            ${button('resume','Resume','resume','primary')}
            ${button('atlas','Harbor map','compass')}
            ${button('tune','Radio')}
          </div>
          <div class="options">
            ${button('save','Save now','save')}
            ${button('challenges','Coast challenges')}
            ${button('alba-enter','Porto Alba','compass')}
            ${button('im-enter','Imperia','compass')}
            ${button('controls','Controls','controls')}
            ${button('settings','Settings','settings')}
            ${button('recover',s.shore.swim>0||s.shore.ride?'Return to shore':s.life.trial?'End trial':'Recover vehicle','recover')}
            ${button('life-guide','Progress','compass')}
            ${s.seated&&free(s)&&Math.abs(s.van.speed)<.1?button('life-rest','Rest in van'):''}
            ${button('offline','Offline play','offline')}
            ${s.phase==='explore' ? button('replay','Replay','replay') : button('restart','Restart trip','replay')}
          </div>${this.ledger()}`
        break
      case 'settings':
        body = heading('Settings') + this.preferences()
        break
      case 'offline':
        body = `${heading('Offline play')}
          ${s.shore.enabled===false?'<p>Shoreline incomplete · Restore and reopen to resume work.</p>':''}<p id="pack" role="status"></p><progress id="download" max="100" hidden></progress>
          <p id="pack-hint"></p>
          ${button('redownload','Retry','replay')}
          ${button('install','Install Riviera Run','offline','primary')}
          <p>Save now keeps this trip on this device. Your browser may remove local data to free space.</p>
          <details><summary>How to install</summary>
          <p>On iPhone or iPad, open Safari, tap Share and choose Add to Home Screen. In Chrome, look for Install in the browser menu. If unavailable, you can still play in the browser.</p></details>`
        break
      case 'controls':
        body = `${heading('Controls')}${this.setting('guide','Route guidance')}
          ${s.imperia?.active?'<p>Press M or tap Map to find a street. Set a route or travel there with the Lampo. Stop before stepping out. Use Back to road to recover.</p>':s.city?.active?'<p>Use M or tap the map for jobs, navigation and towing. Stop and use E to step out. Walk to a shop to use it. Hold Brake after stopping to reverse.</p>':'<p>Follow the amber arrows toward the orange funnel. Stop near the ramp and walk to the attendant.</p>'}
          <dl>${[
            ['Move · steer','WASD / arrows or pad'],['Run','Shift or pad edge'],
            ['Accelerate','W / ↑ or Drive'],['Brake','S / ↓ or Brake'],['Firm brake','Space'],
            ['Interact','E or action button'],['Look','Drag or J / L'],['Recenter','C or crosshair'],
            ['Recover','Hold R for 1 s or Pause'],['Local map','M'],['Guidance','H'],['Pause · back','Escape'],
          ].map(([label,key])=>`<dt>${label}</dt><dd>${key}</dd>`).join('')}</dl>
          ${s.imperia?.active||s.city?.active?'':'<p>Stop beside a PICK UP sign in the van. Use E or the action button to take a passenger to the other stop. One ride per trip.</p><p>To reverse, stop, release the brake, then press it again. Do the same with Drive to go forward.</p><p>Earn each stamp by taking just that road to the ferry. Both routes pay the same.</p>'}`
        break
      case 'stamps':
        body = `${heading('Route stamps')}${this.stampsView()}${s.phase==='explore'?button('life-Workshop','Workshop & wardrobe'):''}<p>Complete a delivery by one road to earn its stamp.</p>`
        break
      case 'poster':
        css = 'paper poster'
        body = `${heading('Island cinema')}<div class="print">${ferry}</div>
          <h3>${!r?'Awaiting reel':r.onTime?'Reel aboard':'Booked for next sailing'}</h3>
          <p>${!r?'The courtyard is filling up. We need the last reel for tonight’s film.':r.onTime?'The last reel made the ferry. Tonight’s courtyard screening is on.':'The reel is safe at the office. It leaves on the next ferry.'}</p>
          ${r?.program?'<p>Programs by Lina</p>':''}
          ${r&&s.phase==='explore'?button('alba-enter','Visit Porto Alba','compass'):''}
          ${r&&s.phase==='explore'&&!returned(s)&&!s.life.job?button('life-order','Read crate order'):''}
          ${this.pending?'<p>Progress unsaved</p>':''}
          ${button('close','Close')}`
        break
      case 'result':
        if (!r) break
        css = 'paper receipt'
        body = `<div class="receipt-head">${ferry}<span>Island cinema</span></div>
          <h2>Reel delivered</h2><p>${r.onTime?'Reel aboard':'Booked for next sailing'}${this.settings.captions && this.subtitle.value ? '<br><small>'+clean(this.subtitle.value)+'</small>' : ''}</p>
          <div class="record">${r.route}<b>${elapsed(r.ticks)}</b></div>
          <div class="record">Delivery<b>+${r.base}</b></div>
          <div class="record">${r.onTime?'Before departure':'Missed departure'}<b>+${r.bonus}</b></div>
          <div class="record total" id="balance"></div>
          <div id="stamp-row">${this.stampsView()}</div>
          ${['Mixed','Other'].includes(r.route)?'<p>Try a single route for a stamp</p>':''}
          ${this.ledger()}
          <div class="pair">${button('explore','Explore','compass')}${button('replay','Replay','replay')}</div>`
        break
      case 'restart':
      case 'discard':
        body = `${heading(panel==='restart'?'Restart trip?':'Load last save?')}
          <p>${panel==='restart'?(s.life.job||s.life.suspended?'This discards the active job and its cargo. Keep earned credits.':'This cancels the delivery. Keep all earned credits, stamps and best times.'):'Unsaved progress and pending credit will be lost.'}</p>
          <div class="pair">${button('close','Cancel')}${button('confirm',panel==='restart'?'Restart':'Load save')}</div>`
        break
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
      [this.state?.imperia?.active?'Imperia':'Harbor']:this.state?.imperia?.active?
        [['wet','Wet streets'],['dusk','Dusk']]:[['weather','Weather cycle'],['wet','Wet streets'],['dusk','Dusk']],
      'Performance':[['diagnostics','Show performance']],
    }
    const enabled=this.settings.diagnostics
    return Object.entries(groups).map(([name,group])=>'<h3>'+name+'</h3>'+group.map(([key,label])=>this.setting(key,label)).join('')).join('')+
      '<p id="frame-summary" role="status"'+(enabled?'':' hidden')+'>'+(enabled?this.actions.performanceSummary():'')+'</p>'+
      '<p>Turn on to measure 10 minutes of play. Turn off to clear the sample. Results stay on this page.</p>'
  }
  city(key='map'){
    const s=this.state,c=s.city
    const blocked=this.journal==='error'||this.pending||this.transitioning
    if(blocked){
      this.activity({title:'Save pending',body:'<p>Wait for the save to finish. If it failed, retry from Pause.</p>'})
      return
    }
    const play=(message:string)=>{
      this.open('play')
      this.subtitle.value=this.toast.value=''
      this.opening=0
      this.actions.resume()
      if(message)this.post(message,3)
      this.actions.save()
    }
    if(key==='enter'){
      if(s.phase==='results')return
      s.city??=freshCity()
      s.city.active=true
      const mail=pendingLetter(s)
      if(mail>=0)s.city.mail=mail
      else delete s.city.mail
      play('Porto Alba · Open the map for jobs')
    }else if(c?.active){
      if(key==='return'){
        if(c.shuttle||c.fight||c.wanted){
          this.activity({title:'Stay in Porto Alba',body:'<p>Finish your ride, bout or pursuit before leaving.</p>'+button('alba-map','Open map')})
          return
        }
        c.active=false
        play('Harbor trip resumed')
      }else if(['near','map','jobs','places','stats','tow-info'].includes(key)){
        this.activity(cityPage(c,key,this.account.balance))
      }else play(key==='borrow'?borrow(c):command(s,key,this.account.balance))
    }
  }
  private async openImperia(key:string){
    const s=this.state
    if(this.transitioning||s.phase==='results')return
    const play=()=>{
      this.open('play')
      this.subtitle.value=this.toast.value=''
      this.opening=0
      this.actions.resume()
      this.actions.save()
    }
    if(key==='enter'){
      this.activity({title:'Imperia',body:'<p data-im-load role="status">Loading the coast and inland villages…</p>'})
      const status=this.menu.querySelector('[data-im-load]')!
      try{await loadImperia()}catch{
        if(status.isConnected)this.activity({title:'Map unavailable',body:'<p>Check your connection or update the offline download.</p>'+button('im-enter','Try again')})
        return
      }
      if(!status.isConnected)return
      const v=s.imperia??=visit()
      v.active=true;v.returnCity=!!s.city?.active
      if(s.city)s.city.active=false
      play()
      this.post('Imperia · Map to find a street',4)
      return
    }
    const v=s.imperia
    if(!v?.active)return
    if(key==='return'){
      v.active=false
      if(s.city)s.city.active=v.returnCity
      play()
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
    if(action.startsWith('im-')){void this.openImperia(action.slice(3));return}
    if(action==='tune'){
      this.activity({title:'Coast radio',body:'<p>Listen in vehicles, on the shuttle and aboard the launch.</p>'+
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
    if(action==='atlas'){this.activity(coastMap(this.state));return}
    if(action==='challenges'){this.activity(coastRecord(this.state));return}
    if(action.startsWith('mark-')||action.startsWith('claim-')){
      if(this.pending||this.journal==='error'||this.transitioning){
        this.activity({title:'Save pending',body:'<p>Wait for the save to finish. If it failed, retry from Pause.</p>'})
        return
      }
      const s=this.state
      if(action.startsWith('claim-')){
        if(claim(s,action.slice(6)))this.actions.save()
        this.activity(coastRecord(s))
        return
      }
      const k=action.slice(5) as Landmark|'clear'
      if(s.city?.active)return
      if(k==='clear')delete s.pin
      else if(canMark(s)&&Object.hasOwn(landmarks,k)&&available(s,k))s.pin=k
      else return
      this.actions.save()
      this.activate('resume')
      return
    }
    if(action.startsWith('alba-')){this.city(action.slice(5));return}
    if(action.startsWith('life-')){this.activities.act(action.slice(5));return}
    if(action==='replay'&&(this.state.life.job||this.state.life.suspended||this.state.life.trial)){this.sub('restart');return}
    switch (action) {
      case 'start':
        this.open('play')
        this.opening = this.hasSave ? 0 : (this.state?.worldTick ?? 0)+180
        this.actions.start()
        break
      case 'interact':
        if (this.playing && !this.transitioning) this.input.interact()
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
      case 'restart':
        this.sub(action)
        if (action==='offline') this.offline.verify()
        break
      case 'save': if (!this.pending && !this.transitioning) this.actions.save(); break
      case 'retry': this.actions.retry(); break
      case 'recover':
        this.recover()
        this.activate('resume')
        break
      case 'close': this.escape(); break
      case 'skip': this.skip(); break
      case 'confirm':
        if (this.panel==='discard') {
          this.actions.discard()
          break
        }
        if (this.panel !== 'restart') break
        // Confirming a restart and Replay both start a fresh trip.
      case 'replay':
        if (this.pending) return
        this.subtitle.value = this.toast.value = ''
        this.open('play')
        this.actions.replay()
        this.opening = this.state.worldTick+180
        break
      case 'explore':
        this.subtitle.value = ''
        this.open('play')
        this.actions.explore()
        this.post('Explore · Open Pause to visit Porto Alba',4)
        break
      case 'redownload': void this.offline.start(true); break
      case 'install': this.offline.prompt(); break
    }
    if (this.playing && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  escape() {
    if(this.panel==='activity'){
      this.activities.clear()
      if(this.fromTitle)this.open('launch')
      else this.activate('resume')
    }
    else if (this.playing) this.pause()
    else if (['pause','poster','stamps'].includes(this.panel)) this.activate('resume')
    else if (!['loading','launch','result'].includes(this.panel)) this.open(this.previous,this.backFocus)
  }
  pause() {
    if(this.live)this.open('play')
    if (!this.playing) return
    this.open('pause','resume')
    this.actions.pause()
  }
  recover() { this.actions.recover() }
  map(){if(this.playing&&!this.transitioning)this.activate(this.state.imperia?.active?'im-map':this.state.city?.active?'alba-map':'atlas')}
  guide() {
    this.settings.guide = !this.settings.guide
    this.apply()
    this.post(this.settings.guide?'Route guidance on':'Route guidance off')
  }
  skip() {
    if (!this.canSkip) return
    this.opening = 0
    this.subtitle.value = ''
    this.actions.skip()
  }
  poster() { this.open('poster','close'); this.actions.pause() }
  stamps() { this.open('stamps','close'); this.actions.pause() }
  post(value:string, seconds=2) {
    this.toast = { value, end:cityTime(this.state)+seconds*60 }
  }
  caption(value:string, seconds=3, priority=1) {
    const now=cityTime(this.state)
    // Both the expiry and the minimum reading interval stop during pause.
    // Ambient sound never replaces a live trip, navigation or passenger line.
    if(this.subtitle.value&&now<this.subtitle.end&&(priority===0||priority<this.subtitle.priority))return false
    this.subtitle = { value, end:now+Math.max(1.5,seconds,value.length/15)*60, priority }
    return true
  }
  saved(status:'saving'|'saved'|'error', pendingReceipt=false) {
    this.journal = status
    this.pending = status !== 'saved' && pendingReceipt
    this.saveStatus()
  }
  private saveStatus() {
    const status = get('status')
    if (!status) return
    const blocked = this.pending || this.transitioning
    const error = this.journal==='error'
    const message = error ? 'Progress unsaved.' + (this.pending?' Retry to keep the credit and unlock Replay.':' Retry to keep this trip.')
      : this.journal==='saving' ? 'Saving…'
      : this.transitioning ? 'The last stable position will resume. Finish the transfer to save manually.'
      : this.journal==='saved' ? 'Saved on this device' : ''
    text(status,message)
    get('failed').hidden = !error
    for (const control of this.menu.querySelectorAll<HTMLButtonElement>('[data-action="replay"],[data-action="restart"],[data-action="save"]')) {
      control.disabled = blocked || (control.dataset.action==='save' && this.journal==='saving')
    }
    if (this.panel==='result' && get('balance')) {
      get('balance').innerHTML = this.pending ? 'Credit pending' : 'Balance<b>'+this.account.balance+' credits</b>'
      get('stamp-row').innerHTML = this.stampsView()
    }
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
  update(state:State, prompt:string, guidance:string, profile:Profile, hint:string, transitioning:boolean) {
    const changed = this.account!==profile
    this.state = state
    this.account = profile
    this.transitioning = transitioning
    const { phase, started, tick, deadline } = state
    const city=state.city?.active?state.city:undefined
    const visit=state.imperia?.active?state.imperia:undefined
    const t=cityTime(state),seated=visit?visit.driving:city?city.driving>=0:state.seated
    const van=visit?visit.car:city?actor(city):state.van
    if (this.lastId !== state.id) {
      this.lastId = state.id
      this.subtitle.value = this.toast.value = ''
    }
    if (changed) this.saveStatus()
    if(this.live&&get('offer-clock'))text(get('offer-clock'),state.tick>=state.deadline?'Next sailing':time(state.deadline-state.tick))
    if (!this.playing) return
    if (phase==='results' && !transitioning) {
      this.open('result','explore')
      return
    }
    const driving = this.root.classList.contains('driving')
    if (seated!==driving) {
      this.input.clear()
      this.root.classList.toggle('driving',seated)
    }
    const explore = phase==='explore'||!!city||!!visit
    this.root.classList.toggle('alba',!!city||!!visit)
    const target=city||visit?undefined:harborGoal(state)
    const map=get('alba-map')
    visible(map,!!city||!!target||!!visit)
    this.root.classList.toggle('harbor-route',!!target)
    const key=visit?'im-map':city?'alba-map':'atlas'
    if(map.dataset.action!==key){
      map.dataset.action=key
      map.setAttribute('aria-label',visit?'Imperia map':city?'Porto Alba map and jobs':'Harbor map')
      map.querySelector('span')!.innerHTML='<kbd>M</kbd> '+(city?'Map &amp; jobs':'Map')
    }
    if(visit)renderMap(map.querySelector('canvas')!,visit)
    else if(city)drawMap(map.querySelector('canvas')!,city)
    else if(target)drawHarbor(map.querySelector('canvas')!,state,target)
    const late = tick>=deadline
    this.canSkip = (!explore && !started && this.opening>t) || (phase==='results' && transitioning)
    visible(get('skip'), this.canSkip)
    const marked=state.pin&&target===landmarks[state.pin]?landmarks[state.pin]:undefined
    const bearing=marked?marked.name+' · '+Math.round(distance(seated?van:state.foot,marked))+' m':''
    const location=visit&&person(visit)
    const road=location&&imperia.street(location,false,!visit?.driving)
    const goal=visit?(road?.name||'Imperia'):city?objective(city):jobGoal(state)||passengerGoal(state)||bearing||(state.life.trial?'Trike trial · Stay in the yard':'')
    visible(get('mission'), phase==='outbound'||!!goal)
    visible(get('clock'), !visit&&!city&&phase==='outbound' && !late)
    text(get('objective'), explore?goal:!started ? 'Take the reel to the ferry' : late ? 'Ferry · next sailing available' : 'Ferry ramp')
    const destination=visit?.goal
    const info=visit&&location?(destination?destination.name+' · '+Math.round(distance(location,destination))+' m':
      (visit.driving?'Lampo':'On foot · Car '+Math.round(distance(location,visit.car))+' m')+' · © OpenStreetMap'):''
    text(get('detail'), visit?info:city?detail(city,profile.balance):explore?'':goal||(!started ? reward : late ? '100 credits on delivery' : ''))
    text(get('direction'), visit?(destination&&!traceVisit(visit).length?'No road route · Map to travel':''):city?guide(city):!bearing&&this.settings.guide && !explore ? guidance : '')
    text(get('counter'),time(deadline-tick))
    get('clock').classList.toggle('urgent', deadline-tick<=900)
    if (seated) {
      text(get('kmh'),String(Math.round(Math.abs(van.speed)*3.6)))
      text(get('gear'),visit||city?(van.speed<0?'R':'D'):state.van.gear)
    }
    const action = !transitioning ? prompt : ''
    text(get('offer'),action)
    visible(get('action'), !!action)
    this.root.classList.toggle('near',!!action)
    const caption = this.settings.captions && t<this.subtitle.end ? this.subtitle.value : ''
    const teach = !visit&&!city&&phase==='outbound' && !started && !transitioning
    const instruction = teach ? this.input.touch ? 'Drag the pad to walk · push farther to run' : 'W A S D to walk · Shift to run' : ''
    text(get('dialogue'),caption)
    const transit=state.shore.ride||action==='Board shuttle'||action==='Board launch'
    text(get('hint'), !transitioning&&(!action||transit) ? hint || instruction : '')
    text(get('feedback'), !transitioning && !caption && !hint && t<this.toast.end&&(!!city||!action||state.phase==='explore'&&!!action&&/^(Take letter|Talk to)/.test(action)||this.toast.value.startsWith('Bay blocked')||this.toast.value.includes('credits')||this.toast.value.includes('Purchased')) ? this.toast.value : '')
    text(get('unsaved'),this.journal==='error' ? 'Progress unsaved · Retry in Pause' : '')
    if(this.input.recovery)get('recovery').firstChild!.textContent=visit?'Back to road':city?'Calling tow':'Recovering vehicle'
    visible(get('recovery'), !!this.input.recovery)
    if (this.input.recovery) get('recovery').querySelector('progress')!.value = this.input.recovery
  }
}
