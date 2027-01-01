const scope = self.registration.scope
const prefix = 'zhe13-pages:' + scope + ':'
const cacheName = prefix + '29'
const lazyAssets = new Set([new URL('DouyinSansBold.ttf',scope).href])
const assets = ['index.html', 'fitness.js', 'app.js', 'model.js', 'icon.png', 'app.webmanifest',
  'chibi_wave.webp', 'chibi_full.webp', 'chibi_ok.webp', 'chibi_camera.webp', 'chibi_typing.webp', 'chibi_serious.webp']
  .map(file => new URL(file, scope).href)

self.oninstall = event => event.waitUntil(
  caches.open(cacheName).then(async cache => {
    const checks={'model.js':'balance33','index.html':'app.js?v=121','app.js':"const version='1.21'",'fitness.js':'latest(d)'}
    await Promise.all(assets.map(async url=>{
      const name=url.split('/').pop(), marker=checks[name]
      const response=await fetch(marker?url+'?v=121':url,{cache:'reload',redirect:'error'})
      if(!response.ok||marker&&!(await response.clone().text()).includes(marker))throw Error('Incomplete update')
      await cache.put(url,response)
    }))
  })
)
self.onactivate = event => event.waitUntil((async () => {
  if(await caches.has(prefix+'28')){
    const old=await caches.open(prefix+'28'),next=await caches.open(cacheName)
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
