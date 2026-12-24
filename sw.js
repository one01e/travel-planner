const cacheName='travel-planner-shell-v3';
const files=['./','./index.html','./model.js','./app.js','./style.css','./icon.png','./coast.webp','./app.webmanifest'];
const paths=new Set(files.map(s=>new URL(s,self.registration.scope).pathname));
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('travel-planner-shell-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url);
  if(event.request.method!=='GET'||u.origin!==location.origin||!paths.has(u.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const r=await fetch(event.request,{cache:'no-cache'});
      if(r.ok){await cache.put(u.pathname,r.clone());return r}
      return await cache.match(u.pathname)||r;
    }catch{return await cache.match(u.pathname)||Response.error()}
  })());
});

