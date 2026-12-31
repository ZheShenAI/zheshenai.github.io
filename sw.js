const scope = self.registration.scope
const prefix = 'zhe13-pages:' + scope + ':'
const cacheName = prefix + '24'
const lazyAssets = new Set(['DouyinSansBold.ttf','motion-worker.js','vision_bundle.mjs','pose_landmarker_lite.task','vision_wasm_internal.js',...[0,1,2].map(i=>'vision_wasm_internal.wasm.'+i)].map(file=>new URL(file,scope).href))
const assets = ['index.html', 'fitness.js', 'app.js', 'model.js', 'icon.png', 'app.webmanifest',
  'chibi_wave.webp', 'chibi_full.webp', 'chibi_ok.webp', 'chibi_camera.webp', 'chibi_typing.webp', 'chibi_serious.webp']
  .map(file => new URL(file, scope).href)

self.oninstall = event => event.waitUntil(
  caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(url => new Request(url, {cache:'reload', redirect:'error'})))
  )
)
self.onactivate = event => event.waitUntil((async () => {
  if(await caches.has(prefix+'23')){
    const old=await caches.open(prefix+'23'),next=await caches.open(cacheName)
    for(const url of lazyAssets){
      const file=await old.match(url)
      if(file)await next.put(url,file).catch(()=>{})
    }
  }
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
  if (lazyAssets.has(asset)) {
    const result = (async () => {
      const cache = await caches.open(cacheName)
      const cached = await cache.match(asset)
      if (cached) return {response:cached}
      const response = await fetch(asset,{cache:'reload'})
      const saved = response.status===200 && response.type==='basic' && !response.headers.get('content-type')?.includes('text/html')
        ? cache.put(asset,response.clone()).catch(()=>{}) : null
      return {response,saved}
    })()
    event.waitUntil(result.then(r=>r.saved).catch(()=>{}))
    event.respondWith(result.then(r=>r.response))
    return
  }
  if (!assets.includes(asset)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(asset)) || fetch(asset)
  })())
}

self.addEventListener('message',e=>{if(e.data==='activate26')e.waitUntil(self.skipWaiting())})
