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

  constructor(private change: () => void) {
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
      this.registration = await sw.getRegistration() ?? await sw.register('/sw.js', { updateViaCache:'none' })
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
      if (this.registration?.waiting) this.hint = 'A new district is ready. Close all game windows after this trip to update.'
    } else if (status === 'downloading') {
      this.message = remaining ? 'Downloading district · ' + (remaining/1e6).toFixed(2) + ' MB left' : 'Verifying district…'
      this.percent = Math.round(100 * (1 - remaining / bytes))
    } else if (status === 'waiting') {
      this.message = 'Update downloaded'
      this.hint = 'Close all game windows after this trip to update.'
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
