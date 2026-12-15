// Cache only the reconnect screen, never a response from the paired home.
const fallback='capp-reconnect-v1';
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(fallback).then(cache=>cache.add('/offline.html')).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('我们的小窝',{
    body:'收到了一条新消息，点开看看吧。',icon:'/icon-192.png',tag:'little-home-chat'
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const [page]=await self.clients.matchAll({type:'window'});
    if(!page)return self.clients.openWindow('/?app=1#chat');
    await page.focus();
    page.postMessage('open-chat');
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.mode!=='navigate'||new URL(event.request.url).pathname!=='/')return;
  event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')));
});
