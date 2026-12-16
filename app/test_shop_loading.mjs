import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {setMaxListeners} from 'node:events';

test('a failed atlas retries once for all shops, then repaints each world on reconnect',()=>{
  const images=[], timers=new Set(), window=new EventTarget();
  class Image extends EventTarget {
    constructor(){super();setMaxListeners(15,this);images.push(this);}
    finish(){this.complete=true;this.naturalWidth=900;this.onload();this.dispatchEvent(new Event('load'));}
  }
  const Tables={draw:{},el(){
    const node=Object.assign(new EventTarget(),{style:{},setAttribute(){},draws:0});
    node.getContext=()=>new Proxy({drawImage(){node.draws++;}},{get:(o,k)=>o[k]||(()=>{})});
    return node;
  }};
  const c=vm.createContext({Image,Tables,window,Event,setTimeout:fn=>{timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn)});
  for(const file of ['market-scenery','market-view'])vm.runInContext(readFileSync(new URL(`./${file}.js`,import.meta.url),'utf8'),c);
  const shops=[1,2,3,4,5].map(n=>c.marketSprite(n===2?'shops':`rank${n}`,3));
  const tiles=['sea','space','grove'].flatMap(world=>[1,2,3,4,5].map(n=>c.worldBuilding({world,art:1,building:1},n)));
  assert.equal(images.length,6);
  for(const img of images)img.onerror();
  assert.equal(timers.size,6);
  window.dispatchEvent(new Event('online'));
  for(const img of images){assert.match(img.src,/retry=1/);img.finish();}
  assert.ok(tiles.every(t=>t.draws>0));
  assert.ok(shops.every(s=>s.style.backgroundImage.includes('retry=1')));
});
