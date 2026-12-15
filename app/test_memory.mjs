import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const {build,entry,topicId,find,preference}=vm.runInNewContext(readFileSync(new URL('./memory-index.js',import.meta.url),'utf8')+';MemoryIndex');
const names={cat:{name:'三花'},dog:{name:'小白'}};
test('remember only the requested speaker and avoid treating questions as preferences',()=>{
  const a=entry({sender:'cat',text:'我喜欢吃烤鱼'});
  const b=entry({sender:'dog',text:'我喜欢吃拉面'});
  assert.equal(find([a,b],'她喜欢吃什么？','cat')[0],b);
  assert.equal(find([a,b],'我喜欢吃什么？','cat')[0],a);
  assert.equal(preference({text:'你喜欢吃面吗？'}),false);
});

test('shared topics use message counts and preserve both original sources',()=>{
  const a=entry({id:1,sender:'cat',text:'海边！海边！第一次看日落啦'});
  const b=entry({id:2,sender:'dog',text:'已经订了票'}, {topics:['海边','旅行'],mood:'期待',event:'订票去看海'});
  const c=entry({id:3,sender:'dog',text:'今晚练字[爱心]'});
  const graph=build([c,b,a],names,topicId('海边'));
  assert.deepEqual([...graph.sources.get('t:海边')],[b,a]);
  assert.ok(graph.links.some(e=>e.a==='dog'&&e.b==='t:海边'));
  assert.ok(graph.links.some(e=>e.a==='cat'&&e.b==='t:海边'));
  assert.ok(!graph.nodes.some(n=>n.label==='练字'));
  assert.equal(b.mood,'期待');assert.equal(b.event,'订票去看海');
  assert.equal(graph.sources.get('e:1')[0],a);
});

test('questions and ambiguous reactions are not treated as a mood; photo can be saved',()=>{
  assert.equal(entry({text:'你今天开心吗？'}).mood,'');
  assert.equal(entry({text:'别担心，我不紧张了'}).mood,'');
  assert.equal(entry({text:'不开心'}).mood,'难过');
  assert.equal(entry({text:'[爱心]'}).topics.length,0);
  assert.equal(entry({text:'',hasImage:true},null,'star').event,'收藏的照片');
});

test('large graphs remain navigable and can focus on a less frequent topic',()=>{
  const rows=Array.from({length:200},(_,id)=>entry({id,text:'',sender:id%2?'cat':'dog'},{topics:['主题'+id,'常聊']}));
  const small=build(rows,names),expanded=build(rows,names,'',64);
  assert.equal(small.nodes.length,14);assert.ok(small.more);
  assert.equal(expanded.nodes.length,64);assert.equal(expanded.sources.get('t:常聊').length,200);
  assert.ok(build(rows,names,'t:主题199').nodes.some(n=>n.label==='主题199'));
});
