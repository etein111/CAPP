import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {setImmediate as flush} from 'node:timers/promises';

// Drive the hand-off independently of network/animation timing. A frame is
// published only after both outfits are painted, even when requests race.
function room(){
  const outfits=[],frames=new Set(),shown=new Set();
  const actors=[0,1].map(()=>({style:{removeProperty(k){delete this[k]}}}));
  const stage={getClientRects:()=>[{}],append(n){shown.add(n);n.isConnected=true}};
  const Wardrobe={outfitKey:'first',duet(){
    const item=Promise.withResolvers();outfits.push(item);return item.promise;
  }};
  const context=vm.createContext({Wardrobe,stage,actors,setTimeout,clearTimeout,
    requestAnimationFrame(fn){frames.add(fn);return fn},cancelAnimationFrame(fn){frames.delete(fn)},
    document:{createElement:()=>({style:{},setAttribute(){},addEventListener(){},
      getContext(){return {setTransform(){},clearRect(){}}},remove(){shown.delete(this)}})}});
  vm.runInContext(readFileSync(new URL('./duet.js',import.meta.url),'utf8'),context);
  context.duetPainter=()=>()=>{};
  const controller=context.mountDuet(stage,actors,()=>{});
  const play=arrival=>controller.play({arrival,event:{room:0,index:0,by:'cat'},size:202,
    pair:{cat:{pose:'tusong-work'},dog:{pose:'pig-idle'}},points:[[710,1190],[710,1370]],cx:710,cy:1280});
  async function frame(now){await flush();for(const fn of [...frames]){frames.delete(fn);fn(now)}}
  const visible=()=>actors.every(a=>a.style.visibility!=='hidden')&&shown.size===0;
  return {controller,outfits,frame,play,visible,shown,Wardrobe};
}

test('wait for both outfits and the end of the walk; a vertical return fits the frame',async()=>{
  const {outfits,play,frame,visible,shown}=room(),walk=Promise.withResolvers();
  play(walk.promise);outfits[0].resolve({canvas:{}});await frame(0);assert.ok(visible());
  outfits[1].resolve({canvas:{}});await frame(100);assert.ok(visible());
  walk.resolve();await frame(200);assert.equal(shown.size,1);
  const [canvas]=shown,bottom=parseFloat(canvas.style.top)+parseFloat(canvas.style.height);
  assert.ok(bottom*1536/100>=1370+202*.2);
  await frame(4600);assert.ok(visible());
});

test('a cancelled decode or failed asset cannot hide residents or interrupt the next duet',async()=>{
  const {outfits,play,frame,visible,shown,controller,Wardrobe}=room();
  play();controller.cancel();play();outfits[2].reject(Error('offline'));await frame(0);
  assert.ok(visible());assert.ok(!controller.active);
  play();outfits[4].resolve({canvas:{}});outfits[5].resolve({canvas:{}});await frame(100);
  outfits[0].reject(Error('late error'));outfits[1].resolve({canvas:{}});await frame(200);
  assert.equal(shown.size,1);
  Wardrobe.outfitKey='second';await frame(300);Wardrobe.outfitKey='third';await frame(400);
  outfits[6].reject(Error('late error'));await frame(500);assert.equal(shown.size,1);
  controller.cancel();assert.ok(visible());
});
