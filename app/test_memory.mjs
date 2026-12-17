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

const {layers,tokenize}=vm.runInNewContext(readFileSync(new URL('./memory-index.js',import.meta.url),'utf8')+';MemoryIndex');
const now=Date.parse('2026-12-17T12:00:00+08:00'),day=86400000;
const message=(id,text,ago=0,sender='cat',replyTo)=>({id,text,sender,replyTo,sentAt:now-ago*day});
test('clean local and model topics without losing the meaningful part or the original',()=>{
  for(const text of ['嗯嗯～好哒！！','哈哈哈哈哈[捂脸]','啊啊啊…','哦哦，收到啦','嘿嘿','好嘞','[爱心]','okok']){
    const r=entry(message(1,text),{topics:['哈哈','嗯嗯','宝宝'],event:'一次聊天'});
    assert.equal(r.topics.length,0,text);assert.equal(r.event,'');assert.equal(r.text,text);
  }
  assert.deepEqual([...tokenize('嗯嗯，我今天练字啦[爱心]，写毛笔字！',['书法','嗯嗯','今天'])],['书法']);
  assert.deepEqual([...tokenize('我不喜欢喝咖啡了')],['咖啡']);
  assert.deepEqual([...tokenize('打卡了苏州博物馆西馆，好美呀',['苏州博物馆西馆','哈哈'])],['苏州博物馆西馆']);
  assert.equal(entry(message(1,'你终于见面了吗？'),{event:'见面',mood:'开心'}).event,'');
  assert.equal(entry(message(1,'嗯嗯'),null,'star').event,'嗯嗯');
});
test('long-term consolidation uses separate calendar days, not message bursts, and is reversible',()=>{
  const rows=[entry(message(1,'练字和咖啡',9)),entry(message(2,'练字',8)),entry(message(3,'写毛笔字',7)),entry(message(4,'书法',0,'dog')),
    entry(message(5,'小狗',90),null,'star'),entry(message(6,'我喜欢喝奶茶',80),null,null,1),entry(message(7,'终于见面了',40))];
  const split=layers(rows,now);
  assert.deepEqual(Array.from(split.recent,r=>r.id),[3,4]);
  assert.equal(split.lasting.length,7);assert.deepEqual([...split.lasting[0].topics],['书法']);
  assert.equal(layers(rows.slice(0,3),now).lasting.length,0);
  assert.equal(layers(Array.from({length:25},(_,i)=>entry(message(i,'火锅'))),now).lasting.length,0);
  assert.equal(build(split.lasting,names).stats.get('t:书法').shared,true);
  assert.equal(layers([entry(message(6,'我喜欢喝奶茶',80),null,null,0)],now).lasting.length,0);
});
test('typed links keep conflicting evidence separate and never infer a preference for a question',()=>{
  const rows=[entry(message(1,'我喜欢吃火锅')),entry(message(2,'我不喜欢火锅了')),entry(message(3,'你喜欢火锅吗','0','dog')),entry(message(4,'她喜欢火锅',0,'dog'))];
  const graph=build(rows,names,'t:火锅');
  const evidence=k=>Array.from(graph.relations.find(r=>r.type===k).items,r=>r.id);
  assert.deepEqual(evidence('like'),[1]);assert.deepEqual(evidence('avoid'),[2]);assert.deepEqual(evidence('mention'),[3,4]);
  assert.ok(!graph.links.some(e=>e.a==='cat'&&e.b==='dog'));
});
test('only repeated co-mentions or direct replies link separate topics in the overview',()=>{
  const a=entry(message(1,'海边日落')),b=entry(message(2,'带相机拍照',0,'dog',1));
  const graph=build([b,a],names);
  assert.ok(!graph.links.some(e=>e.kind==='together'));
  assert.ok(graph.links.some(e=>e.kind==='reply'));
  const edge=build([b,a],names,'t:海边').relations.find(e=>e.type==='reply');
  assert.deepEqual(Array.from(edge.items,r=>r.id),[2,1]);
  assert.ok(!build([b],names).links.some(e=>e.kind==='reply'));
  assert.ok(build([a,entry(message(3,'海边日落',2))],names).links.some(e=>e.kind==='together'));
});
test('answers distinguish updated preferences, questions and dietary restrictions',()=>{
  const rows=['我喜欢吃火锅','我喜欢喝奶茶','我不喜欢火锅了','我对海鲜过敏','你喜欢奶茶吗？'].map((text,i)=>entry(message(i+1,text,5-i,'dog')));
  const ids=q=>Array.from(find(rows,q,'cat'),r=>r.id).sort();
  assert.deepEqual(ids('她喜欢吃什么？'),[2]);
  assert.deepEqual(ids('她有什么忌口？'),[3,4]);
  assert.deepEqual(ids('她喜欢火锅吗？'),[]);
  assert.deepEqual(ids('她喜欢榴莲吗？'),[]);
  assert.equal(entry(message(8,'下周第一次见面啦')).event,'');
  assert.ok(entry(message(9,'约好了下周去海边')).event);
  assert.deepEqual(ids('她不喜欢火锅吗？'),[3]);
  assert.equal(build(rows,names,'t:火锅').links.find(e=>e.a==='dog').kind,'mixed');
  assert.equal(build([entry(message(7,'我喜欢吃火锅'),null,null,1)],names).events.length,0);
});
