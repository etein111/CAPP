import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const code=['market-worlds','market','mine','extensions','living','station','companions','pastry-rules','cafe-rules','truth-rules','rules']
  .map(name=>readFileSync(new URL(name+'.js',import.meta.url),'utf8')).join('\n');
const {Arcade,R}=vm.runInNewContext(code+';({Arcade,R:CafeRules})');
function cafe(mode=5,plus=false){
  const state=Arcade.fresh();
  Arcade.change(state,0,{op:'start',v:['cafe',mode,plus],rev:0});
  const g=state.game;
  const move=(p,v,rev=state.rev)=>Arcade.change(state,p,{op:'move',id:g.id,round:g.round,v,rev});
  return {state,g,move,view:p=>Arcade.view(state,p).game};
}
const plan=(bid=0,ad=0,dish=0,qty=4,price=5)=>[[[dish,qty,price]],ad,bid];

test('Sealed cafe orders stay private across crossed requests; invalid plans never reserve money',()=>{
  const {state,g,move,view}=cafe();
  for(const invalid of [[],[4,5],[[[0,1,3],[0,2,5]],0,0],[[],0,0],plan(16),plan(0,4),plan(0,0,3),
    plan(-1),plan(true),plan(0,0,0,11),plan(0,0,0,0),plan(0,0,0,4,2),plan(0,0,0,4,11),plan(0,0,0,1.5),plan(15,3,2,10)]){
    assert.throws(()=>move(0,invalid));assert.equal(g.moves[0],null);
  }
  const first=plan(7),rev=state.rev;
  move(0,first);
  assert.throws(()=>move(0,first));
  const peer=view(1);
  assert.equal(peer.mine,null);assert.equal('deck' in peer,false);assert.equal('moves' in peer,false);
  assert.deepEqual([...peer.ready],[true,false]);assert.equal(peer.score[0],0);assert.equal(peer.reveals.length,0);
  assert.equal(view(0).mine[2],7);
  move(1,plan(5),rev);
  assert.equal(g.reveals[0].lotWinner,0);assert.equal(g.reveals[0].accounts[1].paid,0);
  assert.equal(g.reveals[0].accounts[0].paid,7);
  assert.throws(()=>Arcade.change(state,1,{op:'move',id:g.id,round:1,v:plan(),rev}));
});

test('All four auction lots change the matching ledger entry, while tied bids are free',()=>{
  for(const lot of [0,1,2,3]){
    const {g,move}=cafe();
    Object.assign(g.deck[0],{lot,hot:0,guests:Array.from({length:4},()=>({dish:0,type:1}))});
    move(0,plan(3));move(1,plan(2));
    const [a,b]=g.reveals[0].accounts;
    assert.equal(a.paid,3);assert.equal(b.paid,0);
    assert.equal(a.discount,lot===0?4:0);
    assert.equal(a.tips,lot===2?2:0);
    assert.equal(a.sold,[2,4,2,4][lot]);assert.equal(b.sold,[2,0,2,4][lot]);
    move(0,plan(4));move(1,plan(4));
    assert.equal(g.reveals[0].lotWinner,-1);
    assert.ok(g.reveals[0].accounts.every(x=>!x.paid&&!x.discount&&!x.tips));
  }
});

test('Guest preferences, budgets, sold-out substitution and advance orders alter service',()=>{
  const {g,move}=cafe();
  Object.assign(g.deck[0],{hot:1,guests:[{type:4,dish:2},{type:0,dish:1},{type:3,dish:1},{type:3,dish:1},{type:3,dish:1}]});
  move(0,plan(0,0,1,1,7));move(1,plan(0,0,0,3,4));
  assert.deepEqual(Array.from(g.reveals[0].queue,x=>x[2]),[-1,1,0,1,1]);
  assert.equal(R.unpack(g.reveals[0].queue[0]).reason,'没有心愿甜点');
  assert.equal(R.unpack(g.reveals[0].queue[1]).reason,'只有这家合适');
  move(0,plan(0,2));move(1,plan(0,3));
  assert.equal(g.level[1],1);assert.equal(g.fans[0],1);
  assert.equal(g.reveals[0].accounts[1].tips,0);
  move(0,plan(0,1));move(1,plan(0,0,0,12,4));
  const r=g.reveals[0];
  assert.deepEqual(Array.from(r.queue.slice(0,3),x=>x[5]),[1,2,2]);
  assert.ok(r.accounts[1].sold>0);assert.equal(r.accounts[1].tips,r.accounts[1].sold);
});

test('All six seasons balance stock, invoices, cash and awards including low-cash recovery',()=>{
  for(const mode of [5,8,12])for(const plus of [true,false]){
    const {state,g,move,view}=cafe(mode,plus);
    const expected=[0,0];
    for(let day=1;day<=mode;day++){
      const offer=view(0).offer;
      assert.equal(offer.sale>=0,plus);
      if(plus)assert.notEqual(offer.sale,offer.hot);
      assert.equal(offer.guests.length,[12,14,16,18][offer.weather]);
      const menu=plus?[[0,2,4],[1,2,5],[4,2,6]]:[[0,2,4],[1,2,5]];
      if(day===mode)assert.throws(()=>move(0,plan(0,3)));
      const ad=day<=2?3:0;
      move(0,R.available(g,0)>=40?[menu,ad,1]:plan());
      move(1,R.available(g,1)>=20?plan(1,1,0,5,4):plan());
      const r=view(0).reveals[0];
      for(const [p,a] of r.accounts.entries()){
        const tickets=r.queue.filter(t=>t[2]===p);
        assert.equal(a.sales,tickets.reduce((n,t)=>n+t[4],0));assert.equal(a.sold,tickets.length);
        assert.equal(a.sold+a.unsold,a.menu.reduce((n,m)=>n+m.qty,0));
        assert.equal(a.net,a.sales+a.tips+a.discount-a.paid-a.stock-a.fee);
        expected[p]+=a.net;
      }
      assert.deepEqual([...g.score],expected);
    }
    assert.ok(g.result);assert.equal(g.reveals.length,mode);assert.equal(state.history.length,1);
    assert.throws(()=>move(0,plan()));
  }
  const {g,move}=cafe();g.score[0]=-70;
  assert.throws(()=>move(0,plan(3)));
  move(0,plan(0,0,0,2,4));move(1,plan(0,0,0,2,7));
  assert.equal(g.score[0],-66);
});
