// Exercise the actual Scriptable program across simulated iOS widget refreshes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const code=readFileSync(new URL('widget-script.js',import.meta.url),'utf8')
  .replace('__CAPP_ORIGIN__','https://home.example').replace('__CAPP_TICKET__','one-time-ticket');

test('pair once, show the partner on small, both on medium, distinguish cache and revoke',async()=>{
  const data={me:'cat',cat:{name:'栗子',pose:'tusong-idle',png:'tusong'},dog:{name:'糯糯',pose:'pig-school',png:'pig'}};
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
      assert.match(this.url,/^https:\/\/home\.example\/api\/widget\?portraits=1&t=\d+$/);
      assert.equal(this.headers['Cache-Control'],'no-cache');
      assert.equal(this.headers.Authorization,'Widget read-only');
      return JSON.stringify(data);
    }
  }
  const fm={libraryDirectory:()=>'/local',joinPath:(a,b)=>a+'/'+b,
    fileExists:k=>files.has(k),readString:k=>files.get(k),
    writeString:(k,v)=>files.set(k,v),remove:k=>files.delete(k)};
  async function run(size){
    const texts=[],images=[];
    class ListWidget {
      setPadding(){} addStack(){return this;} layoutVertically(){} layoutHorizontally(){}
      addSpacer(){} centerAlignContent(){} addDate(){return {applyRelativeStyle(){}};}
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
    assert.ok(minutes>0&&minutes<=(service==='online'?5:2));
    return {text:texts.join(' '),images};
  }
  const small=await run('small');
  assert.match(small.text,/糯糯 上学路上/);assert.doesNotMatch(small.text,/栗子/);
  assert.deepEqual(small.images,['pig']);
  const medium=await run('medium');
  assert.match(medium.text,/栗子 空闲中 糯糯 上学路上/);assert.equal(claims,1);
  data.dog.png='pig-dressed';
  assert.deepEqual((await run('small')).images,['pig-dressed']);
  data.me='dog';data.cat.pose='cat-game';data.cat.png='cat-game';
  const other=await run('small');
  assert.match(other.text,/栗子 正在玩游戏/);assert.doesNotMatch(other.text,/糯糯/);
  assert.deepEqual(other.images,['cat-game']);
  service='offline';const cached=await run('medium');
  assert.match(cached.text,/上次同步/);assert.deepEqual(cached.images,[other.images[0],'pig-dressed']);
  service='online';data.cat.png='cat-dressed';
  assert.deepEqual((await run('small')).images,['cat-dressed']);assert.equal(claims,1);
  service='revoked';const revoked=await run('small');
  assert.match(revoked.text,/重新生成/);assert.doesNotMatch(revoked.text,/栗子|糯糯/);
  service='offline';assert.doesNotMatch((await run('medium')).text,/栗子|糯糯/);
});
