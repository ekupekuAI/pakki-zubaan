// Cache the app shell so the app opens with no internet. API calls always go to the network.
// Paths are relative to this file, so the app works at "/" and inside a sub-folder.
const CACHE = 'pz-shell-v2'
const HOME = new URL('./', self.location).href

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([HOME, new URL('manifest.webmanifest', HOME).href, new URL('icon.svg', HOME).href])))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))))
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.pathname.includes('/api/')) return
  // Network first, so a new build shows up straight away; fall back to the cache when offline.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && (url.origin === location.origin || url.hostname.includes('fonts.g'))) {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy))
        }
        return response
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match(HOME))),
  )
})
