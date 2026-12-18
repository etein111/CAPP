import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=['living','world-rules'].map(k=>readFileSync(new URL(k+'.js',import.meta.url),'utf8')).join('\n');
function garden(){
  let t=Date.parse('2026-02-28T23:59:59+08:00');
  const {H,L}=vm.runInNewContext(source+';({H:Homestead,L:Living})',{Date:class extends Date{static now(){return t;}}});
  const s={stars:0,collection:[],world:H.fresh()};
  const cmd=(p,...args)=>H.change(s,p,args,assert.ok);
  return {s,w:s.world,cmd,H,L,advance:ms=>t+=ms};
}

test('Beijing midnight resets joint watering, not the garden; greenhouse permits off-season crops',()=>{
  const {w,cmd,advance}=garden();
  cmd(0,'tree');cmd(0,'plant',0,8);assert.throws(()=>cmd(1,'plant',1,5));
  advance(1000);cmd(1,'tree');assert.equal(w.bag.星露,undefined);cmd(0,'tree');assert.equal(w.bag.星露,1);
  cmd(1,'plant',1,5);assert.throws(()=>cmd(0,'plant',2,8));
  Object.assign(w.bag,{木材:7,雏菊:4});cmd(1,'make',4);cmd(0,'plant',2,8);
  advance(225000);cmd(1,'pick',2);assert.equal(w.bag.雪梨,4);assert.throws(()=>cmd(0,'pick',0));
});

test('Animal products, building effects and furnishing ownership persist between partners',()=>{
  const {s,w,L,cmd,advance}=garden();
  cmd(0,'pen',2);assert.throws(()=>cmd(1,'pen',2));advance(120000);cmd(1,'pen',2);
  cmd(0,'wood');assert.throws(()=>cmd(0,'wood'));cmd(1,'make',3);assert.equal(w.bag.绒毛,1);
  Object.assign(w.bag,{木材:20,雏菊:10,小麦:8});cmd(1,'make',5);cmd(0,'make',0);assert.equal(w.bag.面粉,2);
  cmd(0,'make',6);assert.throws(()=>cmd(0,'honey'));advance(300000);cmd(1,'honey');assert.equal(w.bag.蜂蜜,2);
  for(let i=0;i<3;i++)cmd(0,'make',1);
  cmd(1,'make',15);assert.ok(L.own(s,0));assert.throws(()=>cmd(0,'make',15));
});

test('Each fishing line is independent, rewards once per catch and only once per daily goal',()=>{
  const {s,w,cmd,advance}=garden();
  cmd(0,'cast');cmd(1,'cast');const [a,b]=w.lines;
  assert.throws(()=>cmd(1,'reel',a.id));advance(4200); // Distinct bite times on one lake.
  advance(4800);cmd(0,'reel',a.id);cmd(1,'reel',b.id);assert.equal(w.caught.reduce((a,b)=>a+b),0);
  for(let i=0;i<3;i++){
    const p=i%2;cmd(p,'cast');const line=w.lines[p];advance(line.at-advance(0)+(p?2900:100));
    cmd(p,'reel',line.id);assert.throws(()=>cmd(p,'reel',line.id));
  }
  assert.equal(w.caught.reduce((a,b)=>a+b),3);assert.equal(s.stars,2);
  cmd(1,'make',10);assert.equal(w.bag.番茄烤鱼,1);
});

test('a night apart: one plan, two signatures, sealed gift, joint display and one reply',()=>{
  const {s,w,cmd,H,advance}=garden();
  cmd(0,'plan',9,0);const id=w.plan.id;
  cmd(0,'plant',2,2);cmd(0,'flag',2,id);advance(3000);
  assert.throws(()=>cmd(1,'plan',3,0));assert.equal(H.next(w),'craft');
  cmd(1,'water',2);cmd(1,'make',0);assert.equal(H.next(w),'kitchen');
  cmd(1,'make',9,null,2);assert.equal(H.next(w),'post');
  for(let i=0;i<31;i++)cmd(1,'mood',i%3);
  cmd(1,'send',0,2,'留给你');const gift=w.post[0],guest=structuredClone(s);H.hide(guest,0);
  assert.equal(guest.world.post[0].item,undefined);assert.equal(guest.world.post[0].note,undefined);
  assert.equal(guest.world.post[0].steps,undefined);assert.equal(w.bag.草莓蛋糕,0);assert.equal(w.log.length,30);
  assert.throws(()=>cmd(1,'receive',gift.id));cmd(0,'receive',gift.id);assert.throws(()=>cmd(0,'receive',gift.id));
  const c=w.memories[0];assert.equal(c.note,'留给你');assert.equal(c.paper,2);assert.equal(c.plate,2);
  assert.equal(c.steps[0].p,0);assert.equal(c.steps.at(-1).p,1);assert.equal(c.steps.length,4);
  const xp=s.life.xp.join();cmd(0,'react',c.id,2);assert.throws(()=>cmd(0,'react',c.id,3));assert.equal(s.life.xp.join(),xp);
  cmd(0,'keep',c.id);assert.throws(()=>cmd(1,'exhibit',c.id));cmd(1,'keep',c.id);cmd(1,'exhibit',c.id);
  cmd(0,'annotate',c.id,'晚安');cmd(1,'annotate',c.id,'好梦');assert.equal(c.notes.join(' / '),'晚安 / 好梦');
  cmd(0,'exhibit',null);assert.equal(w.exhibit,null);assert.equal(w.memories.length,1);assert.equal(s.stars,2);
});

test('private tasting, return stamps, swing and fountain respect the other person',()=>{
  const {s,w,cmd,H,L}=garden();
  cmd(0,'taste',4);const other=structuredClone(s);H.hide(other,1);assert.equal(other.world.taste.picks[0],-1);
  cmd(1,'taste',4);assert.equal(w.memories[0].title,'同款甜蜜');assert.throws(()=>cmd(1,'taste',3));
  cmd(0,'cardMail',1,'见面啦');const m=s.life.mail[0];assert.throws(()=>cmd(0,'returnStamp',m.id));
  cmd(1,'returnStamp',m.id);assert.throws(()=>cmd(1,'returnStamp',m.id));assert.equal(s.life.mail.length,1);
  w.built.push('双人秋千','星泉喷池');cmd(1,'bell',2);cmd(0,'ring',w.bell.id);assert.throws(()=>cmd(0,'ring',w.bell.id));
  cmd(0,'push');assert.throws(()=>cmd(0,'push'));cmd(1,'push');cmd(0,'push');assert.equal(w.memories[0].looks.length,2);
  const life=(p,...v)=>L.action(s,p,v,assert.ok);life(0,'wish',null,'一起看海','');const id=s.life.wishes[0].id;
  cmd(0,'wishLight',id);cmd(1,'wishLight',id);assert.ok(!s.life.wishes[0].done);life(1,'fulfil',id,'');life(0,'confirm',id);
  assert.equal(w.bricks,1);assert.ok(!w.pool);
});
