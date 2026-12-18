// Cache only the reconnect screen, never a response from the paired home.
const fallback='capp-reconnect-v2';
const statusCopy={
  miss:'💌 对方正在想你，抱着小爱心等你回来贴贴。',
  workout:'对方正在撸铁，给这组加个油吧！',
  cold:'对方有点冷，送杯热咖啡暖暖手吧。',
  drowsy:'对方开始打盹啦，要不要帮忙盖个小被子？',
  sleep:'对方睡着啦，留句醒来能看到的悄悄话吧。',
  idle:'对方现在有空啦，来小窝碰个面吧。',
  work:'对方开始工作啦。',game:'对方正在玩游戏。',calligraphy:'对方正在练字。',school:'对方在上学路上。',
  eat:'对方开饭啦。',bath:'对方去洗澡啦。',toilet:'对方去洗手间啦。',cook:'对方正在做饭。',
  outing:'对方和朋友出去玩啦。',hotpot:'对方正在吃火锅。',lesson:'对方开始上课啦。',
  chores:'对方正在做家务。',shopping:'对方逛街去啦。',subway:'对方正在挤地铁。'
};
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(fallback).then(cache=>cache.add(new Request('/offline.html',{cache:'reload'}))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>event.waitUntil(Promise.all([self.clients.claim(),caches.delete('capp-reconnect-v1')])));
self.addEventListener('push',event=>{
  let payload={};
  try{payload=event.data.json();}catch{} // Also accept older 'chat' pushes.
  if(payload.kind==='morning'){
    event.waitUntil(self.registration.showNotification('我们的小窝 · 早安小报',{
      body:'昨天的故事装订好了，点开一起读吧。',
      icon:'/icon-192.png',tag:'little-home-morning',data:{morning:true}
    }));
    return;
  }
  if(payload.kind==='status'){
    event.waitUntil(self.registration.showNotification('我们的小窝 · 此刻',{
      body:statusCopy[payload.action]||'对方换了新状态，回小窝看看吧。',
      icon:'/icon-192.png',tag:'little-home-status',data:{status:true}
    }));
    return;
  }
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
    const target=event.notification.data?.morning?'morning':event.notification.data?.status?'status':event.notification.data?.game?'invite':'chat';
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
