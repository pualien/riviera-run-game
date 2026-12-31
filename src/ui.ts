import {link} from './coastLink'
import {connect,phone,linkPage,watchBank} from './coastPhone'
import {stops,town,townAction,fuel,powered} from './neighbourhood'
import {condition,equip,colours,robTill,resale,sellRide} from './freeRoam'
import {venues,atCounter,order} from './quayMenu'
import {album,buyProperty,cancelTrial,chapter,courses,frames,properties,seconds,startChapter,startTrial,titles,trackedTin} from './sunday'
import {storyPage} from './storyPage'
import {sights} from './imperia'
import {available,inCar,offerCrime,weapons} from './encounters'
import {accept,career,conditions,damage,depot,jobPrompt,jobStop,offer,price,repairCost,service} from './imperiaCareer'
import {categories,fleet,selected} from './fleet'
import {berth,switchVehicle} from './imperia'
import {imperia,travel,person,startOneglia} from './imperia'
import {mapBody,mapEvents,renderMap,traceVisit} from './imperiaMap'
import {stations} from './radio'
import {distance} from './motion'
import type { State } from './types'
import { Controls } from './input'
import { Offline } from './offline'
import { icon } from './symbols'
import './style.css'

const defaults = {
  muted:false, station:0, music:.5, volume:.65, voices:true, captions:true, opaque:true, large:false,
  reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  sensitivity:1, cinema:false, cockpit:false, invert:false, guide:false, left:false, wet:false, showers:false, dusk:false, cycle:false, weather:true, ultra:false, diagnostics:false,
}
export type Settings = typeof defaults
type Actions = Record<'start'|'pause'|'resume'|'save'|'retry'|'discard'|'recover'|'horn', () => void>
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
        <div id="vitals" hidden><span id="health"></span><span id="vest"></span><span id="breath"></span><b id="balance"></b></div>
        <div id="direction"></div>
      </div>
      <div id="clock" hidden>${icon('clock')}<b id="counter"></b></div>
      <button id="work" data-action="im-work">Jobs</button>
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
    <div id="motion"><button id="jump">Jump</button><button id="rise">Climb</button><button id="lower">Descend</button></div>
    <div id="encounter" hidden><button id="weapon" data-action="weapon"></button><button id="fire" data-action="fire"></button><button id="take" data-action="take"></button></div>
    <div id="hurt" hidden></div>
    <button id="kit" data-action="im-kit" hidden>Gear</button>
    <div id="lock" hidden></div>
    <button id="action" data-action="interact"><kbd>E</kbd><span id="offer"></span></button>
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
  private offline = new Offline(() => this.packStatus(),
    () => this.panel==='launch'||(this.panel==='pause'&&this.journal==='saved'))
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
      if(this.playing&&!e.repeat&&!e.metaKey&&!e.ctrlKey){
        if(e.code==='KeyZ'&&!this.state.imperia?.driving)this.openImperia('kit')
        if(e.code==='Digit0')this.openImperia('phone-')
      }
      if(this.playing&&e.code==='KeyF'&&!e.repeat&&!e.metaKey&&!e.ctrlKey)this.openImperia('work')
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
  toggleCinema(){
    this.settings.cinema=!this.settings.cinema
    this.apply()
    this.post(this.settings.cinema?'Cinematic camera on':'Cinematic camera off',1.5)
  }
  toggleCockpit(){
    this.settings.cockpit=!this.settings.cockpit
    this.apply()
    this.input.recenter()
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
    if(panel==='play'||panel==='launch')get('cover').hidden=panel==='play'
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
    if(panel==='launch'||(panel==='pause'&&focus!=='resume'))this.offline.applyUpdate()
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
    const v=this.state.imperia!,c=career(v),trial=album(v).trial
    const subtitle=trial?courses[trial.course].name:c.job?(c.job.loaded?'To ':'Collect at ')+(c.job.loaded?c.job.end:c.job.pickup).name:'Free roam'
    return `<section class="launch">
      <h1 class="sr-only">Riviera Run</h1>
      <div class="opening-copy">
        <b>${icon('compass')}${this.hasSave ? this.location : 'Borgo Marina'}</b>
        <span>${this.hasSave ? '€'+c.cash+' · '+subtitle : 'Explore the Riviera from Sanremo to Alassio.'}</span>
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
    const refresh = import.meta.env.PROD ? button('refresh-pack','Clear game cache & reload','replay')+
      '<p>Downloads the latest game files. Keeps saved trips and settings.</p>' : ''
    let body = '', css = ''
    switch (panel) {
      case 'pause':
        if(s.imperia?.active){
          const v=s.imperia
          body=heading('Imperia')+'<div class="record">€'+career(v).cash+' · '+career(v).done+' jobs · '+(v.driving?(selected(v)?.name??'Lampo'):'On foot')+'</div>'+
            '<div class="options">'+button('resume','Resume','resume','primary')+button('im-map','Map','compass')+
            button('im-work','Free roam')+button('im-dispatch','Jobs & garage')+button('im-page-Story','Story & city')+button('im-fleet','Vehicles')+button('tune','Radio')+button('save','Save now','save')+button('recover','Back to road','recover')+
            button('controls','Controls','controls')+button('settings','Settings','settings')+
            button('offline','Offline play','offline')+'</div>'+this.ledger()
        }
        break
      case 'settings':
        body = heading('Settings') + refresh + this.preferences()
        break
      case 'offline':
        body = `${heading('Offline play')}
          <p id="pack" role="status"></p><progress id="download" max="100" hidden></progress>
          <p id="pack-hint"></p>
          ${refresh}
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
            ['Accelerate','W / ↑ or Drive'],['Brake','S / ↓ or Brake'],['Firm brake','Space'],['Draw · switch · holster','Y'],['Punch · fire · auto reload','T'],['Rob · steal slow vehicle','X'],['Gear · phone','Z on foot · 0'],['Guard · dodge · reload','U · N · O'],['Jump · climb','Space or Jump'],['Free roam','F or City'],['Altitude','Q / Z or Climb / Descend'],
            ['Interact','E or action button'],['Look','Drag or I / J / K / L'],['Recenter','C or crosshair'],['First-person view','V in any vehicle'],['Cinematic camera','P'],
            ['Radio','B or Pause → Radio'],['Horn','G'],['Recover','Hold R for 1 s or Pause'],['Local map','M'],['Guidance','H'],['Pause · back','Escape'],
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
      'Camera':[['cockpit','First-person vehicle view (V)'],['cinema','Cinematic camera (P)'],['sensitivity','Look sensitivity'],['invert','Invert vertical look']],
      Imperia:[['cycle','Automatic time and weather (overrides manual settings)'],['wet','Wet streets'],['showers','Rain showers'],['dusk','Dusk']],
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
    const c=career(v),j=c.job,d=depot(v),f=selected(v)
    const notice=(message:string)=>{play();this.post(message,4)}
    if(v.town?.transit)return notice('Press E to get off the bus')
    if((v.town?.detained??0)>v.tick)return notice('Wait for release')
    if(key==='sidearm'&&inCar(v)){
      play();this.input.command='weapon';return
    }
    if(key==='kit'&&available(v)){
      const choices=[['unarmed','Hands'],['pistol','Pistol'],['scatter','Scattergun'],['reload','Reload'],['guard','Guard'],['dodge','Dodge']]
      return this.activity({title:'Gear',body:'<div class="gear-ring">'+choices.map(([id,label])=>button('im-use-'+id,label)).join('')+'</div>'+button('resume','Back')})
    }
    if(key.startsWith('use-')&&available(v)){
      play();this.input.command=key.slice(4) as import('./encounters').Command;return
    }
    if(c.room?.shop){
      const room=c.room,shop=venues[c.room.shop]
      if(room.shop==='home'){
        if(key==='decor'){
          const life=town(v)
          life.decor=((life.decor??0)+1)%3
          return notice('Casa dei portici · '+['Terra','Mare','Olivo'][life.decor])
        }
        if(key==='rest'){
          const body=condition(v)
          body.health=body.energy=100;body.tired=false
          town(v).sleep=100
          v.tick+=6*3600
          this.settings.cycle=true;this.apply()
          return notice('Rested six hours · '+conditions(v.tick).time)
        }
        return this.activity({title:'Casa dei portici',body:button('im-rest','Rest six hours · Restore health')+button('im-decor','Change rug and lighting')+button('resume','Back')})
      }
      if(key==='till')return notice(robTill(v)||'Unavailable')
      if(key.startsWith('order-')){
        const item=order(v,key.slice(6))
        return notice(item?shop.staff+' · Ecco a te! '+item.label+' · €'+c.cash:'Order unavailable')
      }
      if(key!=='work'&&key!=='counter')return notice('Walk back to the entrance to leave')
      const ready=atCounter(room)&&!room.served
      const hint=room.served?'Finish your order at the counter first.':ready?'Cosa ti preparo?':'Walk up to the counter to order.'
      const list=shop.menu.map(item=>'<button data-action="im-order-'+item.id+'" '+(!ready||item.price>c.cash?'disabled':'')+'>'+item.label+' · '+(item.price?'€'+item.price:'Free')+'</button>').join('')
      return this.activity({title:shop.name+' · €'+c.cash,body:'<p>'+shop.staff+' · '+hint+'</p>'+list+(ready&&!j?button('im-till','Rob register · Police alert'):'')+button('resume','Back')})
    }
    if(c.room&&!['work','counter','repair','leave'].includes(key)&&!key.startsWith('buy-'))return notice('Leave the garage first')
    if(c.patrol)return notice('Police · Pull over or lose the patrol')
    const a=album(v)
    const page=(tab:string)=>this.activity(storyPage(v,tab))
    if(a.trial){
      if(key==='cancel-trial'){cancelTrial(v);return notice('Course ended')}
      return this.activity({title:courses[a.trial.course].name,body:'<p>'+seconds(v.tick-a.trial.start)+' · '+v.goal?.name+'</p>'+button('resume','Continue')+button('im-cancel-trial','End course')})
    }
    if(key.startsWith('phone-')){
      this.activity(phone(v,key.slice(6)))
      if(key==='phone-link')linkPage()
      if(key==='phone-bank')watchBank()
      return
    }
    if(key.startsWith('link-')){
      void connect(key.slice(5)).then(()=>{
        if(key==='link-close')this.openImperia('phone-link')
      })
      return
    }
    if(key==='joint-in'||key==='joint-out')return notice(link.session?.transfer(key==='joint-in')??'Disconnected')
    if(key==='wave'){link.wave();return notice('Waving')}
    if(key==='meet'&&link.guest){
      v.goal={x:link.guest.x,z:link.guest.z,name:'Friend'}
      return play()
    }
    if(key.startsWith('stop-')){
      const stop=stops[Number(key.slice(5))]
      if(stop&&!j)v.goal={...stop}
      return play()
    }
    if(key.startsWith('town-'))return notice(townAction(v,key.slice(5)))
    if(key.startsWith('page-'))return page(key.slice(5))
    if(key.startsWith('chapter-')){
      if(f&&f.category!=='Cars')return notice('Choose a car under Vehicles first')
      const id=key.slice(8)
      if(id==='charts'||id==='ride'||id==='theatre'||id==='quay')startChapter(v,id)
      return notice('Follow the amber route to collect')
    }
    if(key==='jacket-lemon'||key==='jacket-rust'){
      if(a.found.length===4)s.life.outfit=key==='jacket-lemon'?'lemon':'rust'
      return play()
    }
    if(!j&&key.startsWith('clue-')){
      const index=Number(key.slice(5)),q=frames[index]
      if(!q||a.found.includes(index))return
      if(f?.boat||f?.air)return notice('Return to the road to follow the clue')
      v.goal={name:q.name,x:q.x,z:q.z}
      return notice('Search on foot · '+q.name)
    }
    if(!j&&key.startsWith('purchase-')){
      if(buyProperty(v,Number(key.slice(9))))this.actions.save()
      return page('Property')
    }
    if(!j&&(key.startsWith('visit-')||key==='screening')){
      const id=Number(key.slice(6))
      const site=key==='screening'&&a.ending?(a.ending==='quay'?1:12):a.properties.includes(id)?properties[id].site:-1
      if(site>=0){travel(v,sights[site]);this.input.recenter();play()}
      return
    }
    if(!j&&(key==='trial-run'||key==='trial-boat')){
      const course=key==='trial-run'?'run':'boat'
      if(startTrial(v,course)){this.input.recenter();return notice(courses[course].name+' · Go!')}
      return play()
    }
    if(key==='sell')return notice(sellRide(v)||'Bring the vehicle to the garage')
    if(key.startsWith('equip-'))return notice(equip(v,key.slice(6))||'Unavailable')
    if(key.startsWith('wear-')){
      const jacket=key.slice(5)
      if(jacket==='marine'||jacket==='rust'||jacket==='lemon')s.life.outfit=jacket
      return notice('Jacket · '+jacket)
    }
    if(key==='time'){
      this.settings.cycle=!this.settings.cycle
      this.apply()
      return notice(this.settings.cycle?'Live weather · '+conditions(v.tick).time:'Manual weather')
    }
    if(key==='work'&&!c.room&&!j){
      const body=condition(v)
      const paint=f&&!f.air&&!f.boat&&!f.pedal?'<h3>Respray · €25</h3>'+colours.map(([name])=>button('im-equip-'+name,name)).join(''):''
      return this.activity({title:'Free roam · €'+c.cash,body:
        '<p>Health '+body.health+' / 100 · Armour '+body.armour+' / 60</p>'+
        button('im-phone-','Phone · Bank, services & friends')+button('im-map','Map')+button('im-fleet','Vehicles')+button('im-time',this.settings.cycle?'Manual weather':'Live time and weather')+
        (d&&!v.driving?button('im-enter','Enter '+d.name+' garage'):button('im-depot','Route to garage'))+
        (resale(v)?button('im-sell','Sell stolen ride · €'+resale(v)):'')+
        '<h3>Equipment</h3>'+(inCar(v)?button('im-sidearm',v.encounter?.weapon?'Holster pistol':'Draw pistol'):'')+button('im-equip-vest','Body armour · €40')+
        '<h3>Jacket</h3>'+['marine','rust','lemon'].map(name=>button('im-wear-'+name,name)).join('')+paint+
        '<p>Eat at the quay or rest at Casa dei portici to recover.</p>'+button('resume','Resume')})
    }
    if(key==='work'||key==='dispatch'){
      if(c.room){
        if(c.room.z>0)return notice('Walk toward the service desk')
        key='counter'
      }else{
        const contracts=c.done?(['delivery','taxi'] as const):(['delivery'] as const)
        const jobs=j?'<p>'+j.client+' · '+(j.loaded?'Head to ':'Collect at ')+jobStop(j).name+' · €'+j.fee+'</p>'+
          button('im-track','Show job route')+button('im-cancel','Cancel job'):
          '<p>'+(c.done?'Choose a shift. Stop in a car at each marker and press E.':'Lina · “Can you take these restored charts from Borgo Marina to Museo Navale? Stop at each marker and press E.”')+'</p>'+
          contracts.map(kind=>{
            const a=offer(v,kind)
            return button('im-job-'+kind,(kind==='taxi'?'Taxi':'Delivery')+' · €'+a.fee+' · '+a.pickup.name+' → '+a.end.name)
          }).join('')
        const greeting=d&&!v.driving?'<p>'+(d.name==='Borgo Marina'?
          c.done?'Lina · “The charts are safe. You can pick up more work here.”':'Lina · “My first parcel is ready when you are.”':
          'Emi · “Come inside. I can check the car for you.”')+'</p>':''
        const garage=d&&!v.driving?button('im-enter','Enter '+d.name+' garage'):
          (d?'<p>Stop and step out to enter the garage.</p>':!j?button('im-depot','Route to nearest garage'):'')
        this.activity({title:'Dispatch · €'+c.cash,body:'<p>'+c.done+' completed · '+c.owned.length+' owned · '+damage(v)+'% damage</p>'+button('im-page-Story','Story & city · '+titles[chapter(v)])+greeting+jobs+
          '<h3>Garage</h3><p>Visit Borgo Marina or Calata Cuneo on foot. Owned cars earn €45 extra per job. Loaners are free.</p>'+garage+button('resume','Resume')})
        return
      }
    }
    if(key==='enter'&&d&&!v.driving){
      c.room={x:0,z:2};v.foot.speed=0;v.foot.heading=0
      return notice('Walk up to the desk · Open Service')
    }
    if(key.startsWith('buy-')||key==='repair'||key.startsWith('repair-')){
      const model=fleet.find(item=>item.id===key.slice(4))
      if(key==='repair'||model)service(v,model)
      else {
        const other=fleet.find(item=>item.id===key.slice(7))
        if(other)service(v,undefined,other.id)
      }
      this.actions.save()
      key='counter'
    }
    if(key==='counter'&&c.room){
      const cost=repairCost(v)
      const otherRepairs=fleet.filter(item=>item.id!==f?.id&&damage(v,item.id)).map(item=>{
        const fee=repairCost(v,item.id)
        return '<button data-action="im-repair-'+item.id+'" '+(fee>c.cash?'disabled':'')+'>Repair '+item.name+' · €'+fee+'</button>'
      }).join('')
      const list=fleet.filter(item=>item.category==='Cars').map(item=>{
        const owned=c.owned.includes(item.id)
        return '<button data-action="im-buy-'+item.id+'" '+(owned||c.cash<price(item)?'disabled':'')+'>'+item.name+' · '+(owned?'Owned':'€'+price(item))+'</button>'
      }).join('')
      this.activity({title:'Officina · €'+c.cash,body:'<p>Emi · “I can fix your ride or get you your own car. Pick it up under Vehicles.”</p>'+
        '<button data-action="im-repair" '+(!damage(v)||cost>c.cash?'disabled':'')+'>Repair '+(f?.name??'Lampo')+' · €'+cost+'</button>'+otherRepairs+'<h3>Cars · €45 bonus per job</h3>'+list+button('im-leave','Leave garage')})
      return
    }
    if(key==='leave'){delete c.room;v.foot.speed=0;return play()}
    if(key==='depot'){
      const site=distance(person(v),{x:805,z:2597})<distance(person(v),{x:2640,z:1378})?0:1
      v.goal=site?{x:2640,z:1378,name:'Calata garage'}:{x:805,z:2597,name:'Marina garage'}
      return play()
    }
    if(key==='cancel'){delete c.job;delete v.goal;return notice('Job cancelled')}
    if(key==='track'&&j){v.goal=jobStop(j);return play()}
    if(key.startsWith('job-')){
      if(f&&f.category!=='Cars')return notice('Choose a car under Vehicles first')
      accept(v,offer(v,key==='job-taxi'?'taxi':'delivery'))
      return notice(this.input.touch?'Stop at the marker and tap Collect':'Stop at the marker · E to collect')
    }
    if(key==='fleet'){
      const cards=categories.map(category=>{
        const url=new URL(`../assets/vehicles/${category.toLowerCase()}.webp`,import.meta.url)
        return '<h3>'+category+'</h3><div class="fleet">'+fleet.filter(f=>f.category===category).map(f=>
          `<button data-action="im-ride-${f.id}" aria-pressed="${v.vehicle===f.id}">
            <span><img loading="lazy" src="${url}" alt="" style="transform:translate(${-50*(f.slot%2)}%,${f.slot<2?0:-50}%)"></span>${f.name}${c.owned.includes(f.id)?' · Owned':f.category==='Cars'?' · Loan':' '}</button>`
        ).join('')+'</div>'
      }).join('')
      this.activity({title:'Vehicles',body:'<p>Choose a vehicle. Switching clears free-roam routes. Boats launch off Borgo Marina. Q / Z to climb or descend. Slow down to land on clear ground. Use Back to road to return.</p>'+button('im-ride-lampo','Original Lampo')+cards})
    }else if(key.startsWith('ride-')){
      const f=fleet.find(item=>item.id===key.slice(5))
      if(j&&(j.loaded||f&&f.category!=='Cars'))return notice('Finish or cancel the job first')
      switchVehicle(v,f)
      if(j)v.goal=jobStop(j)
      this.input.recenter()
      play()
      this.post((f?.name??'Lampo')+(f?.air?' · Steer and adjust speed':f?.boat?' · Stop by a turquoise pin to dock':''),3)
    }else if(key==='clear'){delete v.goal;play()}
    else if(key==='oneglia'&&!j&&!c.room&&!a.trial){
      startOneglia(v)
      this.input.recenter()
      return notice('Piazza Dante · Follow Via Belgrano to the harbour')
    }
    else if(key==='map'){
      this.activity({title:'Imperia',body:(j?'<p>Finish or cancel your job before travelling.</p>':v.goal?button('im-clear','Clear route'):'')+(!j&&!c.room&&!a.trial?button('im-oneglia','Piazza Dante → Calata Cuneo'):'')+mapBody})
      mapEvents(this.menu,v,(stop,go)=>{
        if(j)return notice('Job active · Cancel in Jobs to change route')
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
    if(action==='weapon'||action==='fire'||action==='take'){this.input.command=action;return}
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
      case 'confirm':
        if(this.panel==='discard')this.actions.discard()
        break
      case 'refresh-pack': location.assign('./refresh.html#start'); break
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
  recover() {
    if(this.state.imperia?.career?.patrol){this.post('Pull over to end the pursuit');return}
    this.actions.recover()
  }
  map(){if(this.playing)this.activate('im-map')}
  radio(){
    if(!this.playing)return
    this.settings.station=(this.settings.station+1)%stations.length
    this.apply()
    this.post('Radio · '+stations[this.settings.station])
  }
  horn(){if(this.playing)this.actions.horn()}
  openService(){if(this.playing)this.openImperia('counter')}
  guide() {
    this.settings.guide = !this.settings.guide
    this.apply()
    this.post(this.settings.guide?'Route guidance on':'Route guidance off')
  }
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
    if(status==='saved')this.offline.applyUpdate()
  }
  private saveStatus() {
    const refresh=this.menu.querySelector<HTMLButtonElement>('[data-action="refresh-pack"]')
    if(refresh){
      refresh.disabled=this.journal==='saving'||this.journal==='error'
      if(refresh.disabled)refresh.textContent=this.journal==='error'?'Save failed · retry before clearing':'Saving…'
      else if(!refresh.querySelector('svg'))refresh.textContent='Clear game cache & reload'
    }
    const status = get('status')
    if (!status) return
    const error=this.journal==='error'
    text(status,link.session?'Two players · Temporary session':error?'Progress unsaved. Retry to keep this trip.':this.journal==='saving'?'Saving…':this.journal==='saved'?'Saved on this device':'')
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
  update(state:State,prompt:string,yaw=0){
    this.state=state
    if(!this.playing)return
    const v=state.imperia!,p=person(v),goal=v.goal,t=v.tick
    if(v.driving!==this.root.classList.contains('driving')){
      this.input.clear()
      this.root.classList.toggle('driving',v.driving)
    }
    this.root.classList.toggle('first-person',v.driving&&this.settings.cockpit)
    renderMap(get('im-map').querySelector('canvas')!,v)
    const f=selected(v)
    const c=career(v),j=c.job,room=c.room,weather=conditions(t)
    const trial=c.album?.trial
    const context=trial?'Course':room?.shop==='home'?'Rest':room?.shop==='books'?'Books':room?.shop?'Menu':room?'Service':j?'Jobs':'City'
    text(get('work'),(this.input.touch?'':'F · ')+context)
    visible(get('im-map'),!room)
    visible(get('motion'),!room)
    visible(get('jump'),!v.driving&&!room&&!v.town?.transit)
    visible(get('rise'),!!f?.air||!!v.swimming);visible(get('lower'),!!f?.air||!!v.swimming)
    text(get('rise'),v.swimming?'Surface':'Climb')
    text(get('lower'),v.swimming?'Dive':'Descend')
    text(get('jump'),v.swimming?'Climb':'Jump')
    if(v.swimming&&(v.town?.depth??0)>.35)visible(get('jump'),false)
    text(get('objective'),trial?courses[trial.course].name:room?(room.shop?venues[room.shop].name:'Officina')+' · €'+c.cash:j?(j.loaded?j.kind==='taxi'?'Drop off':'Deliver':'Collect')+' · €'+j.fee:f?.boat?'Ligurian Sea':f?.air?'Above the Riviera':imperia.street(p,false,!v.driving).name||'Riviera')
    const detail=goal?Math.round(distance(p,goal))+' m · '+goal.name:
      (v.driving?(f?.name??'Lampo'):v.swimming?(imperia.beachFloor(p)>-.5?'Wading':'Swimming'):'On foot · '+(f?.name??'Car')+' '+Math.round(distance(p,v.car))+' m')+' · © OpenStreetMap'
    text(get('detail'),room?.shop?(room.shop==='home'?'Explore · Exit behind':room.served?venues[room.shop].menu.find(item=>item.id===room.served)?.label??'':atCounter(room)?'Order at the counter':'Counter ahead · Exit behind'):room?(room.z>0?'Walk to the service desk':'Open Service to buy or repair'):detail)
    const clue=goal&&trackedTin(v)&&distance(p,goal)<32?'Search on foot':''
    const turn=j&&j.loaded&&!c.done&&depot(v)&&Math.sin(p.heading)>.4?'Turn around toward the museum':''
    const info=[clue,turn,f?.boat&&berth(v)?'Stop to dock':'',this.settings.cycle?weather.time:'',damage(v)?damage(v)+'% damage':'',f?.air?Math.round(v.altitude??0)+' m'+(this.input.touch?'':' · Q ↑ Z ↓'):''].filter(Boolean).join(' · ')
    const body=condition(v),patrol=c.patrol
    visible(get('vitals'),!room&&(!!link.session||!v.driving||!!patrol||body.health<100||body.armour>0))
    text(get('health'),'♥ '+body.health)
    text(get('vest'),body.armour?'◆ '+body.armour:'')
    text(get('breath'),body.energy<99?(body.tired?'Rest ':'Run ')+Math.floor(body.energy)+'%':'')
    const buddy=link.session?.peer
    text(get('balance'),'€'+c.cash+(buddy?' · P2 '+Math.ceil(buddy.health)+' HP '+(buddy.detained?'Held':'★'.repeat(buddy.wanted)):'') )
    visible(get('hurt'),!this.settings.reduced&&t-(body.hurt??-100)<22)
    text(get('direction'),trial?seconds(t-trial.start):room?'':patrol?'★'.repeat(patrol.level??1)+' · '+(patrol.away?'Searching':patrol.close<0?'Police alerted':Math.round(distance(patrol.car,p))+' m · '+(v.driving?'Pull over':'Stop or escape')):c.speeding>60?'Slow down · Police alert':jobPrompt(v)||info||(
      goal&&!traceVisit(v).length?'No road route':
      this.settings.guide&&!goal?'Open Map to choose a destination':''))
    text(get('kmh'),String(Math.round(Math.abs(v.car.speed)*3.6)))
    text(get('gear'),(v.car.speed<0?'R':'D')+(powered(v)?' · '+Math.ceil(fuel(v))+'% fuel':''))
    const townState=v.town
    if(v.swimming)text(get('direction'),(townState?.depth??0)>.35?'Air '+Math.round(townState?.air??100)+'% · '+townState!.depth!.toFixed(1)+' m · Q surface':'Z to dive in deep water')
    if(townState?.transit)text(get('detail'),'Passenger · E to leave')
    if(townState?.transit)text(get('direction'),'Bus · '+stops[townState.transit.target].name)
    if(townState?.fishing!==undefined)text(get('direction'),v.tick-townState.fishing>=155?'Bite! Reel in':'Fishing · Wait for a bite')
    if(v.driving&&damage(v)>=100)text(get('direction'),'Disabled · Phone → Roadside')
    else if(townState?.fire!==undefined)text(get('direction'),'Engine fire · Stop and exit')
    else if(v.driving&&townState?.puncture===(v.vehicle??'lampo'))text(get('direction'),'Flat tyre · Service needed')
    if(v.driving&&powered(v)&&!fuel(v))text(get('direction'),'Out of fuel · Phone → Roadside')
    if((townState?.detained??0)>v.tick)text(get('direction'),'Detained · '+Math.ceil((townState!.detained!-v.tick)/60)+' s')
    visible(get('kit'),available(v))
    const carWeapon=inCar(v)&&!!v.encounter?.weapon
    visible(get('encounter'),available(v)||carWeapon)
    if(available(v)||carWeapon){
      const e=v.encounter,w=e?.weapon??0,take=carWeapon?'':offerCrime(v,yaw)
      const key=(k:string)=>this.input.touch?'':k+' · '
      text(get('weapon'),key('Y')+(w?weapons[w]:'Draw'))
      visible(get('fire'),true)
      text(get('fire'),key('T')+(!w?'Punch':e?.reload?'Reloading':'Fire · '+e?.rounds[w]))
      visible(get('take'),!!take)
      text(get('take'),key('X')+take)
    }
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
