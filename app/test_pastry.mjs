import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const code=['market-worlds','market','mine','extensions','living','station','companions','pastry-rules','cafe-rules','truth-rules','rules']
  .map(n=>readFileSync(new URL(n+'.js',import.meta.url),'utf8')).join('\n');
const Arcade=vm.runInNewContext(code+';Arcade');
function game(mode,plus=true){
  const state=Arcade.fresh();
  Arcade.change(state,0,{op:'start',v:['memory',mode,plus],rev:0});
  const g=state.game;
  const step=(v,p=g.turn)=>Arcade.change(state,p,{id:g.id,op:'move',v,rev:state.rev});
  const view=p=>Arcade.view(state,p).game;
  return {g,step,view};
}

test('All tray sizes can be solved with public flips alone in both modes',()=>{
  for(const [mode,n] of [[4,16],[5,30],[6,36],[7,48],[8,64]])for(const plus of [false,true]){
    const {g,step,view}=game(mode,plus);
    assert.equal(g.board.length,n);
    const seen=new Map();
    for(let i=0;i<n;i++){
      step(i);
      const tile=view(g.turn).tiles[i];
      assert.ok(Number.isInteger(tile)&&tile>=0&&tile<32);
      if(!seen.has(tile))seen.set(tile,[]);
      seen.get(tile).push(i);
      if(g.open.length===2)step('cover');
    }
    assert.equal(seen.size,n/2);
    for(const pair of seen.values()){
      assert.equal(pair.length,2);
      if(g.board[pair[0]]===-1)for(const cell of pair)step(cell);
    }
    assert.ok(g.result&&g.result.stars>=6);
    assert.ok(g.score[0]+g.score[1]>=n/2);
    if(!plus)assert.equal(g.score[0]+g.score[1],n/2);
  }
});

test('Private taste and scent do not reveal hidden tiles to a peer; no second item until a new pair',()=>{
  const {g,step,view}=game(8);
  step('taste');
  assert.equal(view(0).tiles.filter(Number.isInteger).length,3);
  assert.equal(view(1).tiles.filter(Number.isInteger).length,0);
  assert.equal(view(1).peek,undefined);
  assert.throws(()=>step(0));step('close');
  assert.throws(()=>step('sugar'));
  step(0);step(g.tiles.lastIndexOf(g.tiles[0]));
  const first=g.board.indexOf(-1),second=g.tiles.lastIndexOf(g.tiles[first]);
  step(first);step('scent');
  assert.equal(view(0).hints.length,3);assert.ok(view(0).hints.includes(second));
  assert.equal(view(1).hints,undefined);
  assert.equal(view(0).tiles.filter(Number.isInteger).length,3);
  assert.throws(()=>step(g.board.findIndex((v,i)=>v===-1&&i!==first&&!g.hints.includes(i))));
  step(second);assert.equal(g.hints,undefined);assert.equal(g.combo,2);
});

test('Retry keeps the first tile, preserves a combo and cannot be chained; sugar pays exactly once',()=>{
  const {g,step}=game(6);
  const pair=()=>{const a=g.board.indexOf(-1);return [a,g.tiles.lastIndexOf(g.tiles[a]),g.tiles.findIndex((v,i)=>v!==g.tiles[a]&&g.board[i]===-1)];};
  const [a,b,c]=pair();step(a);step(c);step('retry');
  assert.equal(g.open.length,1);assert.equal(g.open[0],a);step(b);
  const [d,e]=pair();g.target=g.tiles[d];const before=g.score[0];
  step('sugar');step(d);step(e);assert.equal(g.score[0]-before,6);
  const [f,,h]=pair();step(f);step(h);step('cover');assert.equal(g.turn,1);
  const gain=g.score[0];step('sugar');step(f);step(h);
  assert.equal(g.score[0],gain+1);assert.throws(()=>step('retry'));
  step('cover');assert.equal(g.score[0],gain+1);assert.throws(()=>step('sugar'));
  assert.throws(()=>step('taste',1));
});

test('Old tea counts and private peeks survive upgrading a live table',()=>{
  const {g,step,view}=game(5);
  delete g.tray;g.tea=[0,1];g.peek=[0,1,2];
  assert.equal(view(1).peek,undefined);step('close');assert.throws(()=>step('taste'));
  step(0);step('scent');assert.equal(g.tray[0].taste,0);assert.equal(g.tray[1].taste,1);
  assert.throws(()=>game(4,false).step('sugar'));
});
