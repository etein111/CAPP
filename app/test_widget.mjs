// Exercise the actual Scriptable program across simulated iOS widget refreshes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const code=readFileSync(new URL('widget-script.js',import.meta.url),'utf8')
  .replace('__CAPP_ORIGIN__','https://home.example').replace('__CAPP_TICKET__','one-time-ticket');

test('pair once, show the partner on small, both on medium, distinguish cache and revoke',async()=>{
  const now=Date.now();
  const data={me:'cat',cat:{name:'栗子',pose:'tusong-idle',png:'tusong',since:now-3600000},
    dog:{name:'糯糯',pose:'pig-school',png:'pig',since:now-900000}};
  const files=new Map(),keys=new Map();
  let service='online',claims=0;
  class Request {
    constructor(url){this.url=url;}
    async loadString(){
      if(service==='offline')throw Error('offline');
      if(service==='revoked'){this.response={statusCode:401};return '';}
      this.response={statusCode:200};
      if(this.url.endsWith('/pair')){
        claims++;
        assert.equal(this.method,'POST');assert.equal(this.headers.Authorization,'WidgetPair one-time-ticket');
        return JSON.stringify({key:'read-only'});
      }
      assert.match(this.url,/^https:\/\/home\.example\/api\/widget\?portraits=1&duration=1&t=\d+$/);
      assert.equal(this.headers['Cache-Control'],'no-cache');
      assert.equal(this.headers.Authorization,'Widget read-only');
      return JSON.stringify(data);
    }
  }
  const fm={libraryDirectory:()=>'/local',joinPath:(a,b)=>a+'/'+b,
    fileExists:k=>files.has(k),readString:k=>files.get(k),
    writeString:(k,v)=>files.set(k,v),remove:k=>files.delete(k)};
  async function run(size){
    const texts=[],images=[],timers=[];
    class ListWidget {
      setPadding(){} addStack(){return this;} layoutVertically(){} layoutHorizontally(){}
      addSpacer(){} centerAlignContent(){}
      addDate(date){return {applyTimerStyle(){timers.push(date.getTime());}};}
      addText(value){texts.push(value);return {};}
      addImage(url){images.push(url);return {};}
    }
    let widget;
    const context={Request,ListWidget,Image:{fromData:value=>value},Data:{fromBase64String:value=>value},FileManager:{local:()=>fm},config:{widgetFamily:size,runsInWidget:true},
      Keychain:{contains:k=>keys.has(k),get:k=>keys.get(k),set:(k,v)=>keys.set(k,v)},
      Color:class {},Size:class {},Font:{systemFont(){},semiboldSystemFont(){}},
      Script:{setWidget:w=>{widget=w;},complete(){}}};
    await vm.runInNewContext(`(async()=>{${code}\n})()`,context);
    assert.equal(widget.url,'https://home.example/?app=1');
    const minutes=(widget.refreshAfterDate-Date.now())/60000;
    assert.ok(minutes>1.95&&minutes<=2);
    return {text:texts.join(' '),images,timers};
  }
  const small=await run('small');
  assert.match(small.text,/糯糯 上学路上/);assert.doesNotMatch(small.text,/栗子/);
  assert.deepEqual(small.images,['pig']);
  assert.deepEqual(small.timers,[data.dog.since]);
  const medium=await run('medium');
  assert.match(medium.text,/栗子 空闲中 已持续 糯糯 上学路上 已持续/);assert.equal(claims,1);
  assert.deepEqual(medium.timers,[data.cat.since,data.dog.since]);
  data.dog.png='pig-dressed';
  const dressed=await run('small');
  assert.deepEqual(dressed.images,['pig-dressed']);
  assert.deepEqual(dressed.timers,small.timers);
  data.me='dog';data.cat.pose='cat-game';data.cat.png='cat-game';data.cat.since=now-300000;
  const other=await run('small');
  assert.match(other.text,/栗子 正在玩游戏/);assert.doesNotMatch(other.text,/糯糯/);
  assert.deepEqual(other.images,['cat-game']);
  assert.deepEqual(other.timers,[data.cat.since]);
  service='offline';const cached=await run('medium');
  assert.match(cached.text,/离线.*当时已持续 5 分钟.*当时已持续 15 分钟/);
  assert.deepEqual(cached.timers,[]);assert.deepEqual(cached.images,[other.images[0],'pig-dressed']);
  const legacy={...data,synced:now,cat:{name:'栗子',pose:'cat-game'}};
  files.set(files.keys().next().value,JSON.stringify(legacy));
  const old=await run('small');
  assert.match(old.text,/正在玩游戏/);assert.doesNotMatch(old.text,/已持续/);assert.deepEqual(old.timers,[]);
  service='online';data.cat.png='cat-dressed';
  assert.deepEqual((await run('small')).images,['cat-dressed']);assert.equal(claims,1);
  service='revoked';const revoked=await run('small');
  assert.match(revoked.text,/重新生成/);assert.doesNotMatch(revoked.text,/栗子|糯糯/);
  service='offline';assert.doesNotMatch((await run('medium')).text,/栗子|糯糯/);
});
