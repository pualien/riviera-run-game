type Install = Event & { prompt(): Promise<void> }
type Report = {
  status:'ready' | 'downloading' | 'error' | 'waiting'
  id:string
  remaining:number
  bytes:number
  detail:string
}

export class Offline {
  message = 'Checking district download…'
  hint = ''
  percent: number | null = null
  retryable = false
  install?: Install
  private registration?: ServiceWorkerRegistration
  private active = false

  private switching = false
  private pendingReload = false

  constructor(private change: () => void, private safe: () => boolean) {
    const sw = navigator.serviceWorker
    let controlled = !!sw?.controller
    sw?.addEventListener('controllerchange', () => {
      // First install claims the loading page too. Only reload on replacement.
      this.switching = false
      this.pendingReload = controlled
      controlled = !!sw.controller
      this.applyUpdate()
    })
    const check = () => {
      if (document.hidden || !this.registration) return
      this.applyUpdate()
      if (navigator.onLine && !this.registration.installing && !this.registration.waiting)
        void this.registration.update().catch(() => {})
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault()
      this.install = event as Install
      this.change()
    })
    window.addEventListener('appinstalled', () => {
      this.install = undefined
      this.change()
    })
    navigator.serviceWorker?.addEventListener('message', event => {
      if (event.data?.type === 'district') this.update(event.data)
    })
  }
  async start(retry = false) {
    if (!import.meta.env.PROD || !navigator.serviceWorker) {
      this.message = import.meta.env.PROD ? 'Use HTTPS or localhost for offline play.' : 'Offline play requires the production build.'
      this.change()
      return
    }
    const sw = navigator.serviceWorker
    try {
      if (retry) {
        this.retryable = false
        this.message = 'Checking district download…'
        this.change()
      }
      if (!this.registration) {
        const reg = this.registration = await sw.register('./sw.js', { updateViaCache:'none' })
        const watch = () => reg.installing?.addEventListener('statechange', () => this.applyUpdate())
        reg.addEventListener('updatefound', watch)
        watch()
        this.applyUpdate()
      }
      if (this.registration.active) {
        this.registration.active.postMessage({ action:retry ? 'repair' : 'verify' })
        if (navigator.onLine && !this.registration.installing) await this.registration.update()
      }
    } catch {
      if (!this.retryable && !sw.controller) {
        this.retryable = true
        this.message = 'Download interrupted. Reconnect and retry.'
        this.change()
      }
    }
  }
  applyUpdate() {
    if (document.hidden || !this.safe()) return
    if (this.pendingReload) {
      this.pendingReload = false
      location.reload()
      return
    }
    const worker = this.registration?.waiting
    if (!this.registration?.active || !worker || this.switching || worker.state !== 'installed') return
    this.switching = true
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      this.switching = false
      this.hint = 'Close other game windows to finish updating.'
      this.change()
      channel.port1.close()
    }
    worker.postMessage({ action:'activate' }, [channel.port2])
  }
  verify() {
    this.registration?.active?.postMessage({ action:'verify' })
  }
  private update(report: Report) {
    const { status, remaining, bytes, detail } = report
    this.retryable = status === 'error'
    this.percent = null
    this.hint = ''
    if (status === 'ready') {
      this.active = true
      this.message = 'Ready offline'
      if (this.registration?.waiting) this.hint = 'Update ready. Pause and save to apply it.'
    } else if (status === 'downloading') {
      this.message = remaining ? 'Downloading district · ' + (remaining/1e6).toFixed(2) + ' MB left' : 'Verifying district…'
      this.percent = Math.round(100 * (1 - remaining / bytes))
    } else if (status === 'waiting') {
      this.message = 'Update downloaded'
      this.hint = 'The game will restart after you pause and save.'
    } else {
      this.message = detail === 'quota' ? 'Storage full. Free space and retry.' : 'District incomplete. Reconnect and retry.'
      if (this.active) this.hint = 'Your save is separate from the district download.'
    }
    this.change()
  }
  prompt() {
    const install = this.install
    this.install = undefined
    void install?.prompt()
    this.change()
  }
}
