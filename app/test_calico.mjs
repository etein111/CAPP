import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=['market-worlds.js','market.js','calico-games.js'].map(f=>readFileSync(new URL(f,import.meta.url),'utf8')).join('\n');
let seed=19;
const rng=Object.create(Math);rng.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const {Market,CalicoGames:C}=vm.runInNewContext(code+';({Market,CalicoGames})',{Math:rng});
function start(room='pair',world='island',level='smart',days=40){
  const g=C.act(null,'cat',room,{op:'start',rev:0,world,level,days});
  if(g.waiting)C.act(g,'dog',room,{op:'join'});
  return g;
}
function move(g,v){const p=g.players[g.turn];return C.act(g,p==='bot'?'cat':p,g.players.length===2?'cat':'pair',p==='bot'?{op:'bot'}:{op:'move',v})}
test('three-way rent and surge go only to the actual owner, third seat can trade',()=>{
  const g=start();g.owner[1]=2;g.level[1]=3;g.surge[2]=true;g.surge[1]=true;
  const due=Market.due(g,1);g.phase='walk';g.dice=[1,2];move(g,1);
  assert.deepEqual([...g.cash],[1200-due,1200,1200+due]);assert.deepEqual([...g.surge],[false,true,false]);
  const price=Market.value(g,1);move(g,['trade',null,1,price,2]);move(g);
  assert.equal(g.owner[1],1);assert.deepEqual([...g.cash],[1200-due,1200-price,1200+due+price]);
});
test('auction does not close on the first pass and all three have one turn per day',()=>{
  const g=start();g.phase='buy';g.pos[0]=1;move(g,'auction');move(g,'pass');assert.equal(g.turn,2);
  move(g);assert.equal(g.bid.leader,2);assert.equal(g.turn,0);move(g,'pass');assert.equal(g.owner[1],2);assert.equal(g.turn,1);
  g.phase='rest';move(g,'end');assert.equal(g.turn,2);g.phase='rest';move(g);assert.equal(g.turn,0);assert.equal(g.step,4);
});
test('third player resolves partner cards, grants, insolvency and final standings',()=>{
  const g=start();g.actor=g.turn=1;g.phase='draw';g.deck[1]=[24];g.pos[1]=8;move(g,['draw',0]);assert.equal(g.turn,2);
  move(g);assert.equal(g.album[0].by,2);assert.ok(g.shield.every(v=>v===1)||g.cash.every(v=>v===1300));
  g.debt={to:0,amount:9999,reason:'测试'};g.phase='debt';move(g);assert.equal(g.result.winner,0);assert.equal(g.cash[2],0);
});
test('complete every world at both difficulties in both modes without peeking at the deck',()=>{
  const phases=new Set();
  for(const {id} of Market.worlds)for(const room of ['cat','pair'])for(const level of ['easy','smart'])for(const days of [40,80,100]){
    const g=start(room,id,level,days),board=Market.forGame(g);
    for(let k=0;!g.result;k++){
      assert.ok(k<days*g.players.length*7);assert.ok(g.players[g.turn]);
      if(g.players[g.turn]==='bot')phases.add(g.phase);
      const t=board.map[g.pos[g.actor]],p=g.turn;
      const choices={roll:'roll',walk:g.dice[0]+g.dice[1],buy:g.cash[p]>=t.price&&k%2?'buy':'auction',auction:'pass',station:'cash',rest:'end',offer:'no',draw:['draw',0],letter:['resolve',0]};
      if(g.phase==='debt'){
        const s=board.open(g,p)[0];
        choices.debt=g.cash[p]>=g.debt.amount?'pay':board.liquid(g,p)<g.debt.amount?'bankrupt':[g.level[s.i]>1?'sell':'loan',s.i];
      }
      move(g,choices[g.phase]);
      assert.ok(g.cash.every(n=>Number.isFinite(n)&&n>=0));assert.ok(g.score.every((n,i)=>n===board.worth(g,i)));
      if(g.phase==='draw')assert.ok(!('deck' in C.view(g)));
    }
    assert.ok(g.result.winner==='tie'||g.players[g.result.winner]);
    if(g.result.closed!=='bankrupt')assert.equal(g.step,g.players.length*days);
  }
  for(const phase of ['roll','walk','auction','draw','letter','buy','station','debt'])assert.ok(phases.has(phase),phase);
});
