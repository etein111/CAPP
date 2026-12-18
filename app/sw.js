// Only public, release-bound files. Never cache an API response, a pairing
// URL, an authenticated request, or a user-supplied photo or recording.
const release='__CAPP_VERSION__';
const shell='capp-ui-'+release;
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
async function install(){
  const offline=await caches.open(fallback);
  await offline.add(new Request('/offline.html',{cache:'reload'}));
  const page=await fetch('/',{cache:'no-store'});
  if(!page.ok||page.headers.get('X-Capp-Version')!==release)throw Error('release changed');
  const html=await page.clone().text();
  const files=[...html.matchAll(/(?:src|href)="([\w-]+\.(?:css|js)\?v=([\d.]+))"/g)];
  if(!files.some(([,url])=>url.startsWith('app.js?'))||files.some(([, ,v])=>v!==release))throw Error('incomplete shell');
  const cache=await caches.open(shell);
  // Only activate after *all* dependencies and their entry page are present.
  await Promise.all(files.map(async ([,url])=>{
    const response=await fetch('/'+url);
    if(!response.ok||response.headers.get('X-Capp-Version')!==release)throw Error('mixed release');
    await cache.put('/'+url,response);
  }));
  await cache.put('/',page);
  await self.skipWaiting();
}
self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim();
  await Promise.all((await caches.keys()).filter(k=>k==='capp-reconnect-v1'||k.startsWith('capp-ui-')&&k!==shell).map(k=>caches.delete(k)));
})()));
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
async function cached(path){
  try{return await (await caches.open(shell)).match(path);}catch{return null;}
}
async function home(request,url){
    // An explicit update or recovery reload must be able to escape a stale shell.
    const target=url.searchParams.get('v');
    if(request.cache!=='reload'&&(!target||target===release)){
      const page=await cached('/');
      if(page){
        self.registration.update().catch(()=>{});
        return page;
      }
    }
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
    try{
      const page=await fetch(request,{cache:'no-store',signal:ctrl.signal});
      if(page.status<500)return page;
    }catch{}finally{clearTimeout(timer);}
    return (await caches.open(fallback)).match('/offline.html');
}
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.mode==='navigate'&&url.pathname==='/'){
    event.respondWith(home(request,url));return;
  }
  if(request.method!=='GET'||url.origin!==self.location.origin||request.headers.has('Authorization')||
      request.headers.has('Range')||request.cache==='reload'||request.cache==='no-store')return;
  const path=url.pathname;
  const code=/^\/[\w-]+\.(js|css)$/.test(path)&&url.search==='?v='+release;
  const art=!url.search&&/^\/(?:(?:light|motion|music|weather|market-art|mine-art)\/)?[\w-]+\.(?:png|webp|svg|rig|m4a)$/.test(path);
  if(!code&&!art&&!(path==='/pixi.js'&&url.search==='?v=7.4.3'))return;
  // Register the cache write with the worker lifetime, without blocking paint.
  let write;
  const result=(async()=>{
    const hit=await cached(request);
    if(hit)return hit;
    const response=await fetch(request,{cache:'no-cache'});
    if(code&&response.ok&&response.headers.get('X-Capp-Version')!==release)return Response.error();
    if(response.status===200&&response.headers.get('X-Capp-Version')===release){
      const copy=response.clone();
      write=caches.open(shell).then(cache=>cache.put(request,copy)).catch(()=>{});
    }
    return response;
  })();
  event.respondWith(result);
  event.waitUntil(result.then(()=>write,()=>{}));
});
