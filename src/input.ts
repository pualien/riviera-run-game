import type { Input } from './types'
import type { Settings } from './ui'

type Control = 'jump' | 'rise' | 'lower' | 'pad' | 'gas' | 'brake' | 'look'
type Pointer = { control:Control, x:number, y:number, radius:number }
type Host = {
  playing:boolean
  settings:Settings
  escape():void
  guide():void
  map():void
  pause():void
  recover():void
  radio():void
  horn():void
  toggleCinema():void
  toggleCockpit():void
}

const codes = new Set([
  'KeyU','KeyN','KeyO','KeyX','KeyT','KeyY','KeyQ','KeyZ','KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'ShiftLeft','ShiftRight','Space','KeyE','KeyI','KeyJ','KeyK','KeyL','KeyC','KeyP','KeyV','KeyR','KeyH','KeyM','KeyB','KeyG',
])
const clamp = (v:number) => Math.min(1, Math.max(-1, v))

// Ownership is acquired on pointerdown only. Sliding off a brake never engages throttle.
export class Controls {
  touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
  command?:import('./encounters').Command
  recovery = 0
  private keys = new Set<string>()
  private pointers = new Map<number,Pointer>()
  private padX = 0
  private padY = 0
  private dx = 0
  private dy = 0
  private center = false
  private press = false
  private heldSince = 0
  private knob = document.querySelector<HTMLElement>('#knob')!
  private app = document.querySelector<HTMLElement>('#app')!

  constructor(private ui:Host) {
    this.mode(this.touch)
    window.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      if (event.code === 'Escape') {
        event.preventDefault()
        if (!event.repeat) this.ui.escape()
        return
      }
      if (!this.ui.playing || !codes.has(event.code)) return
      if (event.target instanceof HTMLButtonElement && ['Enter','Space'].includes(event.code)) return
      event.preventDefault()
      if (event.repeat || this.keys.has(event.code)) return
      this.mode(false)
      this.keys.add(event.code)
      if(event.code==='KeyU')this.command='guard'
      if(event.code==='KeyN')this.command='dodge'
      if(event.code==='KeyO')this.command='reload'
      if(event.code==='KeyY')this.command='weapon'
      if(event.code==='KeyX')this.command='take'
      if(event.code==='KeyT')this.command='fire'
      if (event.code === 'KeyE') this.press = true
      if (event.code === 'KeyH') this.ui.guide()
      if (event.code === 'KeyM') this.ui.map()
      if (event.code === 'KeyB') this.ui.radio()
      if (event.code === 'KeyG') this.ui.horn()
      if (event.code === 'KeyP') this.ui.toggleCinema()
      if (event.code === 'KeyV') this.ui.toggleCockpit()
      if (event.code === 'KeyC') this.center = true
      if (event.code === 'KeyR') this.heldSince = performance.now()
    })
    window.addEventListener('keyup', event => {
      this.keys.delete(event.code)
      if (event.code === 'KeyR') {
        this.heldSince = 0
        this.recovery = 0
      }
    })
    window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') this.mode(true)
    }, { capture:true })
    for (const control of ['pad','gas','brake','look','jump','rise','lower'] as const) {
      const area = document.getElementById(control === 'look' ? 'scene' : control)!
      area.addEventListener('pointerdown', e => {
        if (!this.ui.playing || e.button !== 0 || this.held(control)) return
        e.preventDefault()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
        const rect = area.getBoundingClientRect()
        area.setPointerCapture(e.pointerId)
        const point = {
          control, radius:rect.width / 2,
          x:control === 'pad' ? rect.x + rect.width / 2 : e.clientX,
          y:control === 'pad' ? rect.y + rect.height / 2 : e.clientY,
        }
        this.pointers.set(e.pointerId, point)
        if (control !== 'look') area.classList.add('engaged')
        this.move(point, e)
      })
      area.addEventListener('pointermove', e => {
        const p = this.pointers.get(e.pointerId)
        if (p) this.move(p, e)
      })
      for (const type of ['pointerup','pointercancel','lostpointercapture'] as const) {
        area.addEventListener(type, e => {
          const p = this.pointers.get(e.pointerId)
          if (!p) return
          area.classList.remove('engaged')
          this.pointers.delete(e.pointerId)
          if (p.control === 'pad') this.resetPad()
        })
      }
    }
    const resized = () => {
      if (this.ui.playing && (this.pointers.size || this.keys.size)) this.ui.pause()
    }
    window.addEventListener('resize', resized)
    screen.orientation?.addEventListener('change', resized)
    // Some mobile browsers freeze a page without first reporting lost focus.
    document.addEventListener('freeze', () => this.ui.pause())
  }

  private mode(touch:boolean) {
    this.touch = touch
    this.app.classList.toggle('touch', touch || this.pointers.size > 0 || navigator.maxTouchPoints > 0)
    this.app.classList.toggle('keyboard', !touch)
  }

  private move(p:Pointer, event:PointerEvent) {
    if (p.control === 'pad') {
      const x = (event.clientX - p.x) / p.radius
      const y = (p.y - event.clientY) / p.radius
      const r = Math.max(1, Math.hypot(x, y))
      this.padX = x/r
      this.padY = y/r
      this.knob.style.transform = 'translate(' + this.padX * 100 + '%,' + -this.padY * 100 + '%)'
    }
    if (p.control === 'look') {
      this.dx += event.clientX - p.x
      this.dy -= event.clientY - p.y
      p.x = event.clientX
      p.y = event.clientY
    }
  }

  private held(control:Control) {
    for (const point of this.pointers.values()) if (point.control === control) return true
    return false
  }

  private resetPad() {
    this.padX = this.padY = 0
    this.knob.style.transform = ''
  }
  clear() {
    this.command=undefined
    this.pointers.clear()
    this.keys.clear()
    this.app.querySelectorAll('.engaged').forEach(el => el.classList.remove('engaged'))
    this.dx = this.dy = this.recovery = this.heldSince = 0
    this.center = this.press = false
    this.resetPad()
  }
  interact() { this.press = true }
  recenter() { this.center = true }
  look(dt:number) {
    const { sensitivity, invert } = this.ui.settings
    const keysX = +this.keys.has('KeyL') - +this.keys.has('KeyJ')
    const keysY = +this.keys.has('KeyI') - +this.keys.has('KeyK')
    const result = {
      x:(this.dx * .005 + keysX * 2.4 * dt) * sensitivity,
      y:(this.dy * .004 + keysY * 1.4 * dt) * sensitivity * (invert ? -1 : 1),
      center:this.center,cinema:this.ui.settings.cinema,cockpit:this.ui.settings.cockpit,
    }
    this.center = false
    this.dx = this.dy = 0
    return result
  }
  sample(yaw = 0):Input {
    const keys = this.keys
    if (this.heldSince) {
      this.recovery = Math.min(1,(performance.now() - this.heldSince)/1000)
      if (this.recovery >= 1) {
        this.heldSince = this.recovery = 0
        this.ui.recover()
      }
    }
    const seated = this.app.classList.contains('driving')
    const radius = Math.hypot(this.padX, this.padY)
    const horizontal = Math.max(0,(Math.abs(this.padX)-.1)/.9)
    const axis = seated ? Math.sign(this.padX)*horizontal*(.4 + .6*horizontal)
      : radius > .1 ? this.padX : 0
    const pedal = !seated && radius > .1 ? this.padY : 0
    const forward = this.held('gas') || keys.has('KeyW') || keys.has('ArrowUp') ? 1 : Math.max(0, pedal)
    const brake = this.held('brake') || keys.has('KeyS') || keys.has('ArrowDown') ? 1 : Math.max(0,-pedal)
    const steer = clamp(axis + Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')))
    const command=this.command
    this.command=undefined
    const interact = this.press
    this.press = false
    return {
      command,yaw, steer, forward:brake ? 0 : forward, brake, hard:keys.has('Space')||this.held('jump'),
      lift:Number(keys.has('KeyQ')||this.held('rise'))-Number(keys.has('KeyZ')||this.held('lower')),
      interact, skip:false, run:keys.has('ShiftLeft') || keys.has('ShiftRight') || radius > .76,
    }
  }
}
