import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const R=vm.runInNewContext(readFileSync(new URL('./truth-rules.js',import.meta.url),'utf8')+';Truth');

test('every letter has a unique question and a follow-up; the two decks never mix',()=>{
  assert.equal(new Set(R.questions.map(q=>q.text)).size,180);
  assert.equal(new Set(R.questions.map(q=>q.followup)).size,180);
  assert.equal(R.questions.filter(q=>q.theme<R.night).length,144);
  const games={};
  R.install({games,check:assert.ok,pick:pool=>pool.at(-1),finish:g=>{g.finished=true;}});
  const {init,move}=games.truth;
  for(const mode of R.modes){
    const g={mode,first:0},s={},seen=new Set(),t=R.theme(mode);
    init(g,s);
    if(t>=R.night){
      assert.equal(g.card,undefined);move(g,1,['yes',0],s);move(g,0,['yes',0],s);
    }
    // Even after exhausting a small collection by skipping, a full game must be possible.
    for(let i=0;i<20;i++){
      const old=g.card;move(g,i%2,['skip',g.ticket],s);assert.notEqual(g.card,old);
    }
    for(let round=1;round<=mode%10;round++){
      const q=R.questions[g.card];
      assert.ok(q.text.endsWith('？')&&q.followup.endsWith('？'));
      assert.equal(q.theme>=R.night,t>=R.night);
      if(t&&t!==R.night)assert.equal(q.theme,t);
      assert.ok(!seen.has(g.card));seen.add(g.card);
      for(const p of [0,1])move(g,p,['answer',g.ticket,'一封信'],s);
      for(const p of [1,0])move(g,p,['read',g.ticket],s);
    }
    assert.equal(g.finished,true);
  }
});
