// Only cache assets belonging to this puzzle. Other games share the same origin.
const scope = self.registration.scope;
const prefix = 'rocket-flight:' + scope + ':';
const cacheName = prefix + '12.2';
const files = ['hero.webp','poses.webp','Body.woff2','Number.woff2','Head.woff2','./','index.html','manifest.webmanifest','soundtrack.js',"flight-belt.mp3","flight-edge.mp3","flight-europa.mp3","flight-galaxy.mp3","flight-jupiter.mp3","flight-mars.mp3","flight-moon.mp3","flight-neptune.mp3","flight-rocks.mp3","flight-saturn.mp3","flight-titan.mp3","flight-uranus.mp3","flight-void.mp3"];
const urls = files.map(f=>new URL(f,scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(urls);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  url.hash='';url.search='';
  if(req.method!=='GET'||!urls.includes(url.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(url.href);
    if(req.mode==='navigate'){
      try{
        const res=await fetch(req);
        if(res.ok)await cache.put(url.href,res.clone());
        return res;
      }catch{return cached||Response.error();}
    }
    if(!cached)return fetch(req);
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('Range')||'');
    if(!range)return cached;
    const bytes=await cached.arrayBuffer(),start=Number(range[1]),size=bytes.byteLength;
    const end=range[2]?Math.min(size-1,Number(range[2])):size-1;
    if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
    return new Response(bytes.slice(start,end+1),{status:206,headers:{
      'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
      'Content-Range':'bytes '+start+'-'+end+'/'+size
    }});
  })());
});
