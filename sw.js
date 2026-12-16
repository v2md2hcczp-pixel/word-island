const ISLAND_CACHE="word-island-3e2fa2406a42b967";
const ISLAND_BUNDLES=["./kid-2aea91240280e028.json","./kid-d1a8208330cd4e97.json","./media-a1846ad1b4797b94.json","./media-b71be312f662298e.json","./media-ce27d3a0b44e66d0.json","./media-d28fe93eac02cf1e.json","./media-72238d4d4c322009.json","./media-75a98543a15b230d.json","./media-d37b4ce5aca08303.json","./media-3f5c73fdf9a0e3b0.json","./media-2b3a7b6695ea5dd3.json","./media-a0a708c1d834596a.json","./media-754afc428945ad5f.json","./media-079786115ec3b915.json","./media-6f00e12c30da4a49.json","./media-0c9987b2ed40241a.json","./media-d89d9393bf80fcdd.json","./media-470f87f887623524.json","./media-f0c7b6c174a5c519.json","./media-99ffa82b03980bd9.json","./media-ec8641fa8ec65ead.json","./media-dc9b12039f7be97d.json","./media-5ce0d163a926337f.json","./media-dc65b5c57cc25896.json","./media-3227a8e7ce571721.json","./media-b87df745f738eb6b.json","./media-1389afcef063714e.json","./media-77dcaf5c28aa2afe.json","./kid-144ba2108b91a156.json","./kid-cd3fc507bdb6facf.json","./kid-73b2c35d7166aba3.json","./kid-68206d92245c375e.json","./kid-84862bd01cd7bcb2.json","./kid-c7a433aaea5e13fb.json","./kid-7636c22c4e0639b5.json","./kid-f6f452e7619bca4d.json","./kid-19476fa47aa96287.json","./kid-2731502cd4677ed1.json"],ISLAND_MEDIA_COUNT=2596;
const ISLAND_PREVIEW="./starter-235afcd028cbbb24.json";
/* A release installs only its shell. The already playable page populates the
   larger immutable files in the same cache, resuming after an interruption. */
const home=new URL('./',self.registration.scope).href;
const index=new URL('index.html',home).href;
const absolute=path=>new URL(path,home).href;
const shell=['./webapp.webmanifest','./apple-touch-icon.png','./icon-167.png',
  './icon-192.png','./icon-512.png'].map(absolute);
const media=[ISLAND_PREVIEW,...ISLAND_BUNDLES].map(absolute);
const files=[home,...shell,...media];
function canonical(url){
  const u=new URL(url);
  u.search='';u.hash='';
  return u.href===home||u.href===index?home:url;
}

async function install(){
  const cache=await caches.open(ISLAND_CACHE);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),30000);
  try{
    // Avoid a stale copy of the unversioned root while Pages updates its CDN.
    const url=home+'?v='+ISLAND_CACHE;
    const page=await fetch(url,{cache:'no-store',signal:controller.signal});
    if(!page.ok||page.redirected||!(await page.clone().text()).includes('const ISLAND_CACHE="'+ISLAND_CACHE+'"'))
      throw Error('Incomplete game release');
    await cache.put(home,page);
    await Promise.all(shell.map(async path=>{
      const file=await fetch(path,{cache:'reload',signal:controller.signal});
      if(!file.ok||file.redirected||(file.headers.get('Content-Type')||'').includes('text/html'))
        throw Error('Unavailable app shell');
      await cache.put(path,file);
    }));
    await self.skipWaiting();
  }finally{clearTimeout(timer)}
}
self.addEventListener('install',event=>event.waitUntil(install()));

async function olderCaches(){
  const names=(await caches.keys()).filter(name=>name.startsWith('word-island-')&&name!==ISLAND_CACHE);
  const prior=await Promise.all(names.map(async name=>{
    const store=await caches.open(name);
    return await store.match(home)?name:null;
  }));
  return prior.filter(Boolean);
}
async function activate(){
  await self.clients.claim();
  if(!(await olderCaches()).length)return;
  // An old cache-first worker may just have supplied its previous homepage.
  // Ask which release the tab actually has before navigating it once.
  const pages=await self.clients.matchAll({type:'window'});
  await Promise.all(pages.filter(page=>canonical(page.url)===home).map(async page=>{
    const version=await new Promise(resolve=>{
      const channel=new MessageChannel();
      const timer=setTimeout(()=>resolve(null),1200);
      channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data)};
      page.postMessage('island-version',[channel.port2]);
    });
    if(version===ISLAND_CACHE||(!version&&new URL(page.url).searchParams.has('v')))return;
    const target=new URL(page.url);
    target.searchParams.set('v',ISLAND_CACHE);
    // Never wait for a navigation inside activate: it requires an active worker.
    page.navigate(target.href).catch(()=>{});
  }));
}
self.addEventListener('activate',event=>event.waitUntil(activate()));

async function navigate(request){
  const saved=await caches.match(home,{cacheName:ISLAND_CACHE}).catch(()=>null);
  if(!saved)return fetch(request);
  if(!self.navigator.onLine)return saved;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),2500);
  try{
    const response=await fetch(request,{cache:'no-cache',signal:controller.signal});
    return response.ok&&!response.redirected?response:saved;
  }catch{return saved}
  finally{clearTimeout(timer)}
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const key=canonical(request.url);
  if(!files.includes(key))return;
  if(key===home)event.respondWith(navigate(request));
  else event.respondWith(caches.match(key,{cacheName:ISLAND_CACHE}).catch(()=>null)
    .then(hit=>hit||fetch(request)));
});

self.addEventListener('message',event=>{
  if(event.data!=='offline-check'||!event.ports[0])return;
  event.waitUntil((async()=>{
    const cache=await caches.open(ISLAND_CACHE);
    const keys=new Set((await cache.keys()).map(request=>request.url));
    const cached=files.every(url=>keys.has(url));
    event.ports[0].postMessage({cached,version:ISLAND_CACHE});
    // Keep the previous offline copy available until every file is verified.
    if(cached)await Promise.all((await olderCaches()).map(name=>caches.delete(name)));
  })().catch(()=>event.ports[0].postMessage({cached:false})));
});
