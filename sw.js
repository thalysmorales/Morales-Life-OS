const CACHE='morales-life-os-shell-v1';
const SHELL=['./','./index.html','./style.css','./app.js','./manifest.webmanifest','./icons/icon-192.svg','./icons/icon-512.svg','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);
 // O SDK modular do Firebase é carregado por módulos CDN. Mantemos em cache os
 // módulos gstatic já visitados para melhorar a reabertura offline após o primeiro uso.
 if(url.hostname==='www.gstatic.com'&&url.pathname.startsWith('/firebasejs/')){
  event.respondWith(caches.open(CACHE).then(async cache=>{const cached=await cache.match(req);if(cached)return cached;try{const response=await fetch(req);if(response.ok)cache.put(req,response.clone());return response;}catch(error){return new Response('Módulo Firebase ainda não disponível offline.',{status:503,statusText:'Offline'});}}));return;
 }
 if(url.origin!==self.location.origin)return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).then(response=>{const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('./index.html',copy));return response;}).catch(()=>caches.match('./index.html')));return;}
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));}return response;})));
});
