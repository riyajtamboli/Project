// Makes the shop installable and quick to open. It keeps the site's own files (scripts, styles, fonts,
// product photos) for speed, and the last home page for when there is no signal.
// It never stores anything from /api: prices, stock, carts and orders always come fresh from the shop.
const CACHE = 'shop-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})

// App notifications: the shop sends {title, body, url}; tapping one opens that page.
self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data ? event.data.json() : {}
  } catch {
    message = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(self.registration.showNotification(message.title || 'Riyaz General stores', {
    body: message.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    data: { url: message.url || '/notifications' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/notifications', self.location.origin)
  if (target.origin !== self.location.origin) return
  event.waitUntil((async () => {
    for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.focus()
        return client.navigate(target.href)
      }
    }
    return self.clients.openWindow(target.href)
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  // Pages: always ask the shop first; offline, show the last page we have.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request)
        if (fresh.ok) (await caches.open(CACHE)).put('/', fresh.clone())
        return fresh
      } catch {
        return (await caches.match('/')) ?? new Response(
          '<!doctype html><meta name="viewport" content="width=device-width"><title>Offline</title>' +
          '<body style="font-family:sans-serif;padding:2rem;color:#18211d"><h1>No internet</h1><p>Check your connection and try again.</p>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
      }
    })())
    return
  }

  // Built files have their version in the name, and photos rarely change: use the copy, refresh it quietly.
  if (/^\/(assets|icons|samples|uploads)\//.test(url.pathname) || url.pathname === '/shutter.js' || url.pathname === '/icon.svg') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE)
      const kept = await cache.match(request)
      const fresh = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone())
        return response
      }).catch(() => kept)
      return kept ?? fresh
    })())
  }
})
