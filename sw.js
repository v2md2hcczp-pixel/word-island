const ISLAND_CACHE="word-island-d4c36eef0945a2d2";
const ISLAND_BUNDLES=["./media-a1846ad1b4797b94.json", "./media-b71be312f662298e.json", "./media-ce27d3a0b44e66d0.json", "./media-d28fe93eac02cf1e.json", "./media-72238d4d4c322009.json", "./media-75a98543a15b230d.json", "./media-d37b4ce5aca08303.json", "./media-3f5c73fdf9a0e3b0.json", "./media-2b3a7b6695ea5dd3.json", "./media-a0a708c1d834596a.json", "./media-754afc428945ad5f.json", "./media-079786115ec3b915.json", "./media-6f00e12c30da4a49.json", "./media-0c9987b2ed40241a.json", "./media-d89d9393bf80fcdd.json", "./media-470f87f887623524.json", "./media-f0c7b6c174a5c519.json", "./media-99ffa82b03980bd9.json", "./media-ec8641fa8ec65ead.json", "./media-dc9b12039f7be97d.json", "./media-5ce0d163a926337f.json", "./media-dc65b5c57cc25896.json", "./media-3227a8e7ce571721.json", "./media-b87df745f738eb6b.json", "./media-1389afcef063714e.json", "./media-77dcaf5c28aa2afe.json"],ISLAND_MEDIA_COUNT=1388;
/* Intercept only files that make up this game. Account and sign-in URLs
   always use the network, and are never stored in this cache. */
const home=new URL('./',self.registration.scope).href;
const files=['./','./webapp.webmanifest','./apple-touch-icon.png','./icon-167.png',
  './icon-192.png','./icon-512.png',...ISLAND_BUNDLES].map(path=>new URL(path,home).href);
async function fill(){
  const cache=await caches.open(ISLAND_CACHE);
  await Promise.all(files.map(async url=>{
    if(await cache.match(url))return;
    const r=await fetch(url,{credentials:'same-origin',cache:'reload'});
    if(!r.ok||r.redirected)throw Error('Unavailable file');
    if(url===home){
      if(!(await r.clone().text()).includes(ISLAND_CACHE))throw Error('Different release');
    }else if((r.headers.get('Content-Type')||'').includes('text/html'))throw Error('Missing game content');
    await cache.put(url,r);
  }));
}
self.addEventListener('install',e=>e.waitUntil(fill().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await self.clients.claim();
  const names=await caches.keys();
  await Promise.all(names.filter(n=>n.startsWith('word-island-')&&n!==ISLAND_CACHE).map(n=>caches.delete(n)));
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=e.request.url;
  const key=url===new URL('index.html',home).href?home:url;
  if(!files.includes(key))return;
  e.respondWith((async()=>{
    try{
      const cache=await caches.open(ISLAND_CACHE);
      const saved=await cache.match(key);
      if(saved)return saved;
    }catch{}
    return fetch(e.request);
  })());
});
self.addEventListener('message',e=>{
  if(e.data!=='offline-check'||!e.ports[0])return;
  e.waitUntil((async()=>{
    try{
      const keys=new Set((await (await caches.open(ISLAND_CACHE)).keys()).map(r=>r.url));
      e.ports[0].postMessage({cached:files.every(url=>keys.has(url))});
    }catch{e.ports[0].postMessage({cached:false})}
  })());
});
