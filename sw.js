const scope = self.registration.scope
const prefix = 'zhe13-pages:' + scope + ':'
const cacheName = prefix + '9'
const assets = ['index.html', 'fitness.js', 'app.js', 'model.js', 'icon.png', 'app.webmanifest',
  'chibi_wave.webp', 'chibi_full.webp', 'chibi_ok.webp', 'chibi_camera.webp', 'chibi_typing.webp', 'chibi_serious.webp']
  .map(file => new URL(file, scope).href)

self.oninstall = event => event.waitUntil(
  caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(url => new Request(url, {cache:'reload', redirect:'error'})))
  )
)
self.onactivate = event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
  }
  await self.clients.claim()
})())
self.onfetch = event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.search = ''
  url.hash = ''
  const asset = url.href === scope ? assets[0] : url.href
  if (!assets.includes(asset)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(asset)) || fetch(asset)
  })())
}
