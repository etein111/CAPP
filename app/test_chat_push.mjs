// No real subscriptions: simulate iOS background delivery and notification taps.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const worker=readFileSync(new URL('sw.js',import.meta.url),'utf8');

test('only chat sets badges; status, chat and games open their own destinations',async()=>{
  const handlers={},notifications=[],badges=[],visits=[];
  const self={
    addEventListener:(type,fn)=>{handlers[type]=fn;},
    registration:{async showNotification(_,info){notifications.push(info);}},
    navigator:{async setAppBadge(n){badges.push(n);}},
    clients:{async matchAll(){return [];},openWindow:url=>visits.push(url)}
  };
  vm.runInNewContext(worker,{self});
  async function fire(type,fields){
    let result;
    handlers[type]({...fields,waitUntil:promise=>{result=promise;}});
    await result;
  }
  await fire('push',{data:{json:()=>({kind:'chat',unread:3})}});
  await fire('push',{data:{json:()=>({kind:'invite'})}});
  await fire('push',{data:{json:()=>({kind:'status',action:'miss'})}});
  assert.deepEqual(badges,[3]);
  assert.match(notifications[0].body,/3 条未读/);
  assert.match(notifications[1].body,/游戏邀请/);
  assert.match(notifications[2].body,/正在想你/);
  assert.equal(new Set(notifications.map(n=>n.tag)).size,3);
  const tap=n=>fire('notificationclick',{notification:{...notifications[n],close(){}}});
  await tap(0);await tap(1);await tap(2);
  self.clients.matchAll=async()=>[{async focus(){},postMessage:id=>visits.push(id)}];
  await tap(0);await tap(1);await tap(2);
  assert.deepEqual(visits,['/?app=1#chat','/?app=1#invite','/?app=1#status','open-chat','open-invite','open-status']);
  await fire('push',{data:{json:()=>({kind:'morning'})}});
  assert.deepEqual(badges,[3]);assert.match(notifications[3].body,/昨天的故事/);
  await tap(3);assert.equal(visits.at(-1),'open-morning');
  self.clients.matchAll=async()=>[];
  await tap(3);assert.equal(visits.at(-1),'/?app=1#morning');
  delete self.navigator.setAppBadge;
  await fire('push',{data:{json:()=>JSON.parse('chat')}});
  assert.match(notifications.at(-1).body,/未读消息/);
});

test('only failed home navigations use the reconnect screen, never paired APIs',async()=>{
  const handlers={},offline={status:200,offline:true};
  let network;
  const self={addEventListener:(name,fn)=>{handlers[name]=fn;}};
  const caches={open:async()=>({match:path=>path==='/offline.html'?offline:null})};
  vm.runInNewContext(worker,{self,caches,URL,AbortController,setTimeout,clearTimeout,
    fetch:async(request,options)=>{
      assert.equal(options.cache,'no-store');
      if(!network)throw Error('network down');
      return network;
    }});
  function load(path,mode='navigate'){
    let result;
    handlers.fetch({request:{mode,url:'https://home.example'+path},respondWith:p=>{result=p;}});
    return result;
  }
  assert.equal(load('/api/status'),undefined);
  assert.equal(load('/','cors'),undefined);
  assert.equal(await load('/?app=1'),offline);
  network={status:503};assert.equal(await load('/'),offline);
  network={status:200};assert.equal(await load('/?app=1'),network);
});

test('warm launches use public files locally, never replay private requests or block an explicit update',async()=>{
  const handlers={},origin='https://home.example',hit={cached:true},fresh={status:200};
  const self={location:{origin},registration:{async update(){}},addEventListener:(name,fn)=>{handlers[name]=fn;}};
  const caches={open:async()=>({match:async()=>hit})};
  vm.runInNewContext(worker.replace('__CAPP_VERSION__','2.3.3'),{self,caches,URL,AbortController,setTimeout,clearTimeout,fetch:async()=>fresh});
  function load(path,options={}){
    let result;
    const request={method:'GET',mode:'cors',url:new URL(path,origin).href,headers:{has:()=>false},...options};
    handlers.fetch({request,respondWith:p=>{result=p;},waitUntil(){}});
    return result;
  }
  assert.equal(await load('/?app=1',{mode:'navigate'}),hit);
  assert.equal(await load('/?app=1&v=2.3.4',{mode:'navigate'}),fresh);
  assert.equal(await load('/',{mode:'navigate',cache:'reload'}),fresh);
  assert.equal(await load('/boot-status.js?v=2.3.3'),hit);
  assert.equal(await load('/motion/pig-idle.webp'),hit);
  for(const path of ['/api/messages/1/image','/api/play','/api/status','/api/pet-media/cat.png',
                     '/widget-script.js','/boot-status.js?v=2.3.4','https://other.example/light/foo.webp']){
    assert.equal(load(path),undefined);
  }
  assert.equal(load('/music/window.m4a',{headers:{has:k=>k==='Range'}}),undefined);
  assert.equal(load('/light/a.webp',{headers:{has:k=>k==='Authorization'}}),undefined);
});
