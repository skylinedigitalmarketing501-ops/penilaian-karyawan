// The build prepends the immutable asset list and its revision.
const scope = new URL(self.registration.scope)
const prefix = 'monthly-employee-review:' + scope.href + ':'
const cacheName = prefix + release.revision
const home = scope.href
const assets = new Set(release.assets.map(path => path === 'index.html' ? home : new URL(path, scope).href))
const index = new URL('index.html', scope).href

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    try {
      await cache.addAll([...assets].map(url => new Request(url, { cache: 'reload', redirect: 'error' })))
    } catch (error) {
      await caches.delete(cacheName)
      throw error
    }
    // Earlier releases cached /index.html, which Cloudflare redirects to /.
    // Replace a worker with that invalid navigation response immediately.
    for (const key of await caches.keys()) {
      if (!key.startsWith(prefix) || key === cacheName) continue
      const oldCache = await caches.open(key)
      if ((await oldCache.match(index))?.redirected) {
        await self.skipWaiting()
        break
      }
    }
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== scope.origin) return

  let key
  if (request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL(index).pathname)) {
    key = home
  } else if (url.href !== home && assets.has(url.href)) {
    key = url.href
  } else return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(key)) ?? fetch(request)
  })())
})
