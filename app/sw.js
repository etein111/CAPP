// Cache only the reconnect screen, never a response from the paired home.
const fallback='capp-reconnect-v2';
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(fallback).then(cache=>cache.add(new Request('/offline.html',{cache:'reload'}))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>event.waitUntil(Promise.all([self.clients.claim(),caches.delete('capp-reconnect-v1')])));
self.addEventListener('push',event=>{
  let payload={};
  try{payload=event.data.json();}catch{} // Also accept older 'chat' pushes.
  const game=payload.kind==='invite',unread=payload.unread||1;
  event.waitUntil(Promise.all([
    self.registration.showNotification('我们的小窝',{
      body:game?'收到了一份双人游戏邀请。':`你有 ${unread} 条未读消息，点开看看吧。`,
      icon:'/icon-192.png',tag:game?'little-home-invite':'little-home-chat',data:{game}
    }),
    game?null:self.navigator.setAppBadge?.(unread).catch(()=>{})
  ]));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const [page]=await self.clients.matchAll({type:'window'});
    const target=event.notification.data?.game?'invite':'chat';
    if(!page)return self.clients.openWindow('/?app=1#'+target);
    await page.focus();
    page.postMessage('open-'+target);
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.mode!=='navigate'||new URL(event.request.url).pathname!=='/')return;
  event.respondWith((async()=>{
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
    try{
      const page=await fetch(event.request,{cache:'no-store',signal:ctrl.signal});
      if(page.status<500)return page;
    }catch{}finally{clearTimeout(timer);}
    return (await caches.open(fallback)).match('/offline.html');
  })());
});
