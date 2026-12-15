// Cache only the reconnect screen, never a response from the paired home.
const fallback='capp-reconnect-v1';
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(fallback).then(cache=>cache.add('/offline.html')));
});
self.addEventListener('fetch',event=>{
  if(event.request.mode!=='navigate'||new URL(event.request.url).pathname!=='/')return;
  event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')));
});
