const prefix = 'pausa-tiempo-shell-',
  version = prefix + '1'
const files = [
  './',
  'index.html',
  'manifest.webmanifest',
  'style.css',
  'app.js',
  'db.js',
  'core.js',
  'art.js',
  'icons/192.png',
  'icons/512.png',
  'icons/apple.png',
  'icons/maskable.png',
  'fonts/DM-Sans-400.woff',
  'fonts/DM-Sans-700.woff',
  'fonts/Fraunces-700.woff',
]
const populate = () =>
  caches
    .open(version)
    .then((c) =>
      c.addAll(files.map((f) => new Request(new URL(f, self.registration.scope), { cache: 'reload' }))),
    )
const lookup = (r) => caches.match(r, { cacheName: version, ignoreSearch: true })
self.addEventListener('install', (e) => e.waitUntil(populate()))
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return
  e.respondWith(
    (async () => {
      return (
        (await lookup(r)) ||
        (await fetch(r).catch(() => (r.mode === 'navigate' ? lookup('./') : Response.error())))
      )
    })(),
  )
})
self.addEventListener('message', (e) => {
  if (e.data === 'ready')
    e.waitUntil(
      (async () => {
        let ok = (await Promise.all(files.map(lookup))).every(Boolean)
        if (!ok && self.registration.active?.state === 'activated' && !self.registration.waiting) {
          try {
            await populate()
            ok = true
          } catch {}
        }
        e.ports[0].postMessage(ok)
      })(),
    )
})
