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
