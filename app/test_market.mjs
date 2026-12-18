import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const code=['market-worlds','market','calico-games'].map(f=>readFileSync(new URL(`${f}.js`,import.meta.url),'utf8')).join('\n');
const math=Object.create(Math);
const {Market:M,CalicoGames:C}=vm.runInNewContext(code+';({Market,CalicoGames})',{Math:math});
function start(world='island'){
  math.random=()=>.02;
  const g={world,first:0,turn:0,notes:[],mode:40};M.forGame(g).game.init(g);return g;
}
const play=(g,v)=>M.forGame(g).game.move(g,g.turn,v);
function finishTurn(g){g.phase='rest';play(g,'end');}
function shop(g,i,p,lv){g.owner[i]=p;g.level[i]=lv;}

test('all six shocks affect whole days, settle once, expire and avoid consecutive repeats',()=>{
  for(const [k,key] of Object.keys(M.shocks).entries()){
    const g=start();shop(g,1,0,5);shop(g,2,1,1);g.policy[0]=1;
    const base=M.due(g,1),low=M.due(g,2),cost=M.upgrade(g,0,1);
    Object.assign(g,{step:6,actor:1,turn:1});math.random=()=>(k+.1)/6;finishTurn(g);
    assert.equal(g.shock.key,key);assert.equal(g.cash[0],1200);
    assert.equal(g.cash[1],1200-({credit:45,rebuild:25}[key]||0));
    assert.equal(g.policy[0],['festival','trend'].includes(key)?1:0);
    if(key==='credit')assert.equal(M.due(g,1),160);
    if(key==='typhoon')assert.equal(M.due(g,1),Math.ceil(base/2));
    if(key==='trend')assert.equal(M.due(g,2),low*2);
    if(key==='strike')assert.equal(M.upgrade(g,0,1),cost+35);
    if(key==='rebuild')assert.equal(M.price(g,1),Math.ceil(.7*M.map[1].price));
    if(key==='festival'){assert.equal(M.homePay(g,1),320);assert.equal(M.fairPay(g,1),265);assert.equal(M.due(g,1),90);}
    const cash=g.cash.slice();
    for(let t=1;t<2*M.shocks[key][2];t++){finishTurn(g);assert.equal(g.shock.key,key);assert.deepEqual(g.cash,cash);}
    finishTurn(g);assert.equal(g.shock,null);assert.equal(M.due(g,1),base);
    while(!g.shock)finishTurn(g);assert.notEqual(g.shock.key,key);
  }
});

test('rotating shop, build twice only, backwards crossing and forward express delivery',()=>{
  const g=start();shop(g,1,0,1);
  assert.throws(()=>play(g,['stock','compass']));play(g,['stock','crane']);
  assert.throws(()=>play(g,['stock','reverse']));assert.throws(()=>play(g,['extraBuild',1]));
  play(g,['build',1]);play(g,['extraBuild',1]);assert.equal(g.level[1],3);assert.equal(g.crane[0],0);
  g.crane[0]=1;assert.throws(()=>play(g,['extraBuild',1]));
  const before=g.cash[0];g.express[0]=1;play(g,'roll');play(g,'reverse');
  assert.equal(g.pos[0],38);assert.equal(g.cash[0],before);assert.equal(g.express[0],1);
  g.compass[0]=1;g.phase='walk';assert.throws(()=>play(g,['compass',7]));play(g,['compass',2]);
  assert.equal(g.cash[0],before+360);assert.equal(g.express[0],0);assert.equal(g.compass[0],0);
});

test('catch-up is gated by actual wealth, rent relief applies after home, discount can flip lead',()=>{
  const g=start();g.cash=[850,1200];assert.throws(()=>play(g,['aid','permit']));
  g.step=5;play(g,['aid','permit']);assert.equal(g.relief[0],7);assert.throws(()=>play(g,['aid','compass']));
  g.step=11;assert.equal(M.aid(g,0).length,0);g.step=13;assert.equal(M.aid(g,0).length,3);
  const i=M.map.filter(t=>t.kind==='shop').at(-1).i;shop(g,i,1,5);
  const rent=M.due(g,i);g.phase='walk';g.pos[0]=i-2;g.dice=[1,1];play(g,2);
  assert.equal(g.receipt.amount,220+Math.ceil((rent-220)/2));assert.ok(g.receipt.amount<rent);
  const h=start();shop(h,1,1,5);h.step=5;h.pos[0]=39;h.cash[0]=M.worth(h,1)-350;
  assert.equal(M.payable(h,0,1,2),M.due(h,1));
  const a=start();a.cash[0]=850;a.step=5;play(a,['aid','permit']);
  a.express[0]=1;a.pos[0]=39;play(a,'roll');play(a,2);play(a,'discount');
  assert.ok(a.score[0]>a.score[1]);assert.equal(a.permit[0],0);assert.equal(M.chasing(a,0),false);
});

test('all choices on all sixteen new cards resolve on each map, including partner choices',()=>{
  for(const {id:world} of M.worlds)for(let id=32;id<48;id++){
    const b=M.forGame({world}),g=start(world),type=Number(id>=40);
    const i=b.map.find(t=>t.kind==='card'&&b.eventType(t.i)===type).i;
    shop(g,b.map.find(t=>t.kind==='shop').i,0,1);
    g.phase='draw';g.pos[0]=i;g.deck[type]=[id];play(g,['draw',0]);
    assert.equal(g.turn,[41,46].includes(id)?1:0);
    const choices=b.options(g);assert.ok(choices.length>=2);
    for(const [slot,choice] of choices.entries()){
      const copy=structuredClone(g);play(copy,['resolve',slot]);assert.equal(copy.album[0].id,id);
      if(choice.op==='fund'){
        assert.equal(copy.cash[0],1100);copy.nextShock=10;
        for(let n=0;n<5;n++)finishTurn(copy);assert.equal(copy.cash[0],1360);assert.equal(copy.funds[0],null);
      }
      if(choice.op==='sale')assert.equal(copy.owner[choice.n],-1);
    }
  }
});

test('old saves and practice games resume with original seats, including three-player tables',()=>{
  for(const room of ['cat','pair']){
    const g=C.act(null,'cat',room,{op:'start',rev:1,world:'grove',level:'smart',days:80});
    if(g.waiting)C.act(g,'dog',room,{op:'join'});
    g.mode=g.days=12;g.step=g.days*g.players.length;g.turn=g.actor=g.players.length-1;finishTurn(g);
    delete g.result.closed;delete g.seasons;delete g.permit;delete g.nextShock;
    C.act(g,'cat',room,{op:'extend',v:30});assert.equal(g.turn,0);assert.equal(M.day(g),13);
    assert.equal(g.permit.length,g.players.length);assert.equal(g.shock,undefined);
    assert.throws(()=>C.act(g,'cat',room,{op:'extend',v:30}));
  }
});


test('last coin saves a shopkeeper; one short ends even a three-player match immediately',()=>{
  const g=start();shop(g,1,0,2);shop(g,4,1,3);
  Object.assign(g,{phase:'walk',dice:[2,2],cash:[8,700]});
  assert.equal(M.liquid(g,0),M.due(g,4));play(g,4);assert.equal(g.phase,'debt');
  play(g,['sell',1]);play(g,['loan',1]);play(g,'pay');assert.equal(g.cash[0],0);assert.equal(g.phase,'roll');
  const h=C.act(null,'cat','pair',{op:'start',rev:1,world:'island',level:'smart',days:100});
  C.act(h,'dog','pair',{op:'join'});shop(h,1,0,2);shop(h,4,1,3);
  Object.assign(h,{phase:'walk',dice:[2,2],cash:[7,700,1500]});
  C.act(h,'cat','pair',{op:'move',v:4});assert.equal(h.result.closed,'bankrupt');
  assert.equal(h.result.winner,2);assert.equal(h.step,1);assert.equal(h.owner[1],-1);
  assert.deepEqual([...h.cash],[0,803,1500]);assert.equal(M.canExtend(h),false);
});

test('an unpaid public bill cannot transfer money to another player or allow renewal on the last turn',()=>{
  const g=start();Object.assign(g,{step:80,turn:1,actor:1,phase:'walk',dice:[3,4],cash:[1200,74]});
  play(g,7);assert.equal(g.result.closed,'bankrupt');assert.deepEqual([...g.cash],[1200,0]);
  assert.throws(()=>M.extend(g,20));
});
