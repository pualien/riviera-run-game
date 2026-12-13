// pack is embedded by pack.mjs. Its digest covers the sorted files and the worker.
const base = new URL(self.registration.scope).pathname
const prefix = base === '/' ? 'last-ferry-' : 'riviera-run:' + base + ':'
for (const file of pack.files) file.url = base + file.url.slice(1)
const name = prefix + pack.id
async function notify(status, remaining = pack.bytes, detail = '') {
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const tab of tabs) if (tab.url.startsWith(self.registration.scope)) tab.postMessage({ type: 'district', status, remaining, detail, bytes: pack.bytes, id: pack.id })
}

async function matches(response, file) {
  if (!response?.ok) return false
  const data = await response.arrayBuffer()
  if (data.byteLength !== file.bytes) return false
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return Array.from(digest, n => n.toString(16).padStart(2, '0')).join('') === file.hash
}
async function missing(cache) {
  const gaps = []
  for (const file of pack.files) {
    if (!await matches(await cache.match(file.url), file)) gaps.push(file)
  }
  return gaps
}
async function download(cache, files) {
  let remaining = files.reduce((n, file) => n + file.bytes, 0)
  const storage = await navigator.storage?.estimate?.()
  if (storage && storage.quota - storage.usage < remaining) {
    throw new DOMException('Free space and retry', 'QuotaExceededError')
  }
  await notify('downloading', remaining)
  for (const file of files) {
    const response = await fetch(file.url, { cache: 'no-store' })
    if (!await matches(response.clone(), file)) throw new Error('Incomplete file ' + file.url)
    await cache.put(file.url, response)
    remaining -= file.bytes
    await notify('downloading', remaining)
  }
  if ((await missing(cache)).length) throw new Error('Verification failed')
}
const failure = error => notify('error', pack.bytes, error.name === 'QuotaExceededError' ? 'quota' : 'incomplete')
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      await download(await caches.open(name), pack.files)
      if (self.registration.active) await notify('waiting', 0)
    } catch (error) {
      // Only dispose of this failed candidate. An older worker can still serve its own files.
      await caches.delete(name)
      await failure(error)
      throw error
    }
  })())
})
self.addEventListener('activate', event => {
  // The app requests activation at a safe point, or all clients have closed.
  event.waitUntil((async () => {
    const gaps = await missing(await caches.open(name))
    if (gaps.length) {
      await notify('error', pack.bytes, 'incomplete')
      return
    }
    await self.clients.claim()
    await notify('ready', 0)
    for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== name) await caches.delete(key)
  })())
})
async function downloadAfterRequest(port) {
  try {
    await download(await caches.open(name), pack.files)
    await notify('ready', 0)
    port?.postMessage('ready')
  } catch (error) {
    await failure(error)
    port?.postMessage('error')
  }
}
self.addEventListener('message', event => {
  const action = event.data?.action
  if (action === 'activate') {
    event.waitUntil((async () => {
      // A second tab may have an unsaved trip. Leave it on its own release.
      const windows = await self.clients.matchAll({ type:'window', includeUncontrolled:true })
      if (windows.some(tab => tab.url.startsWith(self.registration.scope) && tab.id !== event.source.id)) {
        event.ports[0]?.postMessage('busy')
        return
      }
      await self.skipWaiting()
    })())
    return
  }
  if (action === 'refresh') {
    // Replace entries only after checking their digest. An interrupted refresh
    // leaves a working copy of every previously verified file.
    event.waitUntil(downloadAfterRequest(event.ports[0]))
    return
  }
  if (action !== 'verify' && action !== 'repair') return
  event.waitUntil((async () => {
    const cache = await caches.open(name)
    const gaps = await missing(cache)
    if (gaps.length) {
      if (action === 'verify') return notify('error', gaps.reduce((n, f) => n + f.bytes, 0), 'incomplete')
      await download(cache, gaps)
    }
    await notify('ready', 0)
  })().catch(failure))
})

const recovery = '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Riviera Run</title><body style="background:#0a2737;color:#fff4db;font:18px system-ui;margin:12%"><h1>Riviera Run</h1><p>The district download is incomplete or damaged. Reconnect and retry to restore offline play. If the problem continues, free space and close all game windows before reopening. Your saved game is stored separately.</p><a style="color:#ffbc50;padding:12px 0;display:inline-block" href="./">Retry</a> · <a style="color:#ffbc50" href="./refresh.html">Clear game cache</a></body>'
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (url.origin !== location.origin || request.method !== 'GET') return
  const path = url.pathname === base ? base + 'index.html' : url.pathname
  if (!pack.files.some(file => file.url === path)) return
  event.respondWith((async () => {
    if (request.mode === 'navigate') {
      // The application cannot ask for repair if the cached HTML or its scripts
      // are damaged. Verify before boot and never mix in a newer release's shell.
      try {
        const cache = await caches.open(name)
        const gaps = await missing(cache)
        if (gaps.length && gaps.every(file => file.url.startsWith(base + 'assets/cove-'))) {
          try {
            await download(cache, gaps)
            await notify('ready', 0)
          } catch (error) {
            for (const file of gaps) await cache.delete(file.url)
            await failure(error)
          }
          return (await cache.match(path)) || new Response(recovery, {headers:{'Content-Type':'text/html'}})
        }
        if (gaps.length) {
          await download(cache, gaps)
          await notify('ready', 0)
        }
        const shell = await cache.match(path)
        if (shell) return shell
      } catch (error) {
        await failure(error)
      }
      return new Response(recovery, { headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' } })
    }
    const cache = await caches.open(name)
    const cached = await cache.match(path)
    if (cached) return cached
    if(path.startsWith(base + 'assets/cove-')){
      const file=pack.files.find(f=>f.url===path)
      try{
        const res=await fetch(request)
        if(await matches(res.clone(),file)){await cache.put(path,res.clone());return res}
      }catch{}
      return new Response('Shoreline unavailable',{status:503})
    }
    await notify('error', pack.bytes, 'incomplete')
    return fetch(request)
  })())
})
