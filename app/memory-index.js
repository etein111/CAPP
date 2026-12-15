// Local indexing works without a key. Notes augment their own source message only.
const MemoryIndex=(()=>{
  const words=Intl.Segmenter&&new Intl.Segmenter('zh-CN',{granularity:'word'});
  const stop=new Set('我们 你们 他们 她们 自己 这个 那个 这些 那些 这样 那样 一个 一种 一点 可以 还是 就是 不是 什么 怎么 为什么 有没有 因为 所以 然后 时候 已经 一下 那里 这里 一会 可能 今天 明天 昨天 现在 觉得 可是 还要 真的 其实 一直 知道 不知道 是的 好的 收到 哈哈 哈哈哈 哈哈哈哈 好像 有点 非常 但是 如果 不过 还有 一起 那么 这么 看到 里面 出来 起来 需要 之后 前面 后面 不要 这样子 不错'.split(' '));
  const phrases=/纪念日|情人节|生日|第一次|下次见面|好想你|想你|喜欢你|我爱你|晚安|早安|一起旅行|猫咪|小猫|小狗|萨摩耶|书法|练字|加班|散步|周末|见面|火锅|奶茶|海边|日落|电影|下雪|樱花|毕业|礼物|车票|机票|晚霞|拉面|蛋糕|拥抱|约会|海风|咖啡/g;
  const moodPatterns={开心:/开心|高兴|快乐|幸福|笑死|超棒|好耶|太好了|\[耶\]|😄|🥳|😊/,期待:/期待|等不及|盼着|迫不及待/,想念:/想你|想念|好想见|想抱抱|想见你|想死你/,安心:/安心|放心了|踏实|治愈|好温暖|好舒服|好放松/,疲惫:/好累|累了|累死|困了|疲惫|\[困\]|🥱/,难过:/难过|伤心|委屈|不开心|想哭|失落|😢|😭/,紧张:/紧张|焦虑|担心|压力大|好慌/,生气:/生气|气死|好烦|烦死|😡/};
  const moods=Object.keys(moodPatterns);
  function emotion(text) {
    if(/[?？]\s*$/.test(text))return '';
    const plain=text.replace(/(?:不再|一点都不|没有|别|不|没)(?:很|那么|太)?(?:难过|紧张|担心|生气|伤心|想你|累了|焦虑|期待)/g,'');
    if(/不开心/.test(plain))return '难过';
    return moods.find(m=>moodPatterns[m].test(plain))||'';
  }
  function tokenize(text) {
    const clean=text.replace(/https?:\/\/\S+|\[[^\]\n]{1,12}\]/g,' ').toLowerCase();
    const keys=new Set(clean.match(phrases)||[]);
    for(const {segment:s,isWordLike} of words?.segment(clean)||[]) {
      if(isWordLike&&s.length>=2&&s.length<=10&&!stop.has(s)&&!/^\d+$/.test(s))keys.add(s);
      if(keys.size>=16)break;
    }
    return [...keys].filter(k=>![...keys].some(t=>t!==k&&t.includes(k)));
  }
  function entry(msg,note,mark) {
    const title=msg.text.replace(/\s+/g,' ').trim();
    const event=note?.event||(/第一次|纪念日|生日|毕业啦|毕业了|终于见面|车票买好|订好.{0,4}票|约好|拿到.{0,5}通知|在一起.{1,7}[周年天]/.test(title)?title.slice(0,32):'');
    return {...msg,star:mark==='star',ai:!!note,event:event||(mark==='star'?title.slice(0,32)||'收藏的照片':''),
      mood:note?.mood||emotion(msg.text),topics:[...new Set([...(note?.topics||[]),...tokenize(msg.text)])]};
  }
  const topicId=t=>'t:'+t,eventId=r=>'e:'+r.id;
  // Edges reflect actual co-occurrence in one message. Keep full source lists for drill-down.
  function build(rows,names,focus='',limit=14) {
    const topics=new Map(),events=[],speakers={cat:[],dog:[]};
    for(const row of rows){
      speakers[row.sender].push(row);
      if(row.event)events.push(row);
      for(const t of row.topics){if(!topics.has(t))topics.set(t,[]);topics.get(t).push(row);}
    }
    const ranked=[...topics].sort((a,b)=>b[1].length-a[1].length);
    const sources=new Map(Object.entries(speakers));
    for(const [t,list] of ranked)sources.set(topicId(t),list);
    for(const r of events)sources.set(eventId(r),[r]);
    const related=sources.get(focus),ids=related&&new Set(related.map(r=>r.id));
    const relevant=r=>!ids||ids.has(r.id);
    const nodes=[],links=[];
    for(const id of ['cat','dog'])if(speakers[id].some(relevant))nodes.push({id,kind:id,label:names[id].name,count:speakers[id].length});
    const relatedEvents=events.filter(relevant).sort((a,b)=>Number(b.star)-Number(a.star));
    const highlights=relatedEvents.slice(0,Math.ceil(limit*.26));
    for(const r of highlights)nodes.push({id:eventId(r),label:r.event,kind:'event',count:1});
    const candidates=ranked.filter(([,list])=>list.some(relevant));
    if(focus.startsWith('t:'))candidates.sort(([a],[b])=>Number(topicId(b)===focus)-Number(topicId(a)===focus));
    for(const [t,list] of candidates.slice(0,limit-nodes.length))nodes.push({id:topicId(t),label:t,kind:'topic',count:list.length});
    for(const r of relatedEvents.slice(highlights.length,highlights.length+limit-nodes.length))nodes.push({id:eventId(r),label:r.event,kind:'event',count:1});
    const active=new Set(nodes.map(n=>n.id)),edges=new Map();
    function link(a,b) {
      if(!active.has(a)||!active.has(b))return;
      const key=JSON.stringify([a,b].sort());
      if(!edges.has(key))edges.set(key,{a,b,weight:0});
      edges.get(key).weight++;
    }
    for(const r of rows){
      if(!relevant(r))continue;
      const tags=r.topics.map(topicId).filter(t=>active.has(t));
      link(r.sender,eventId(r));
      for(let i=0;i<tags.length;i++){
        link(r.sender,tags[i]);link(eventId(r),tags[i]);
        for(let j=0;j<i;j++)link(tags[i],tags[j]);
      }
    }
    // A shared conversation is the spine; the rest of the web is evidence-based.
    if(nodes.length&&speakers.cat.length&&speakers.dog.length)link('cat','dog');
    links.push(...[...edges.values()].sort((a,b)=>b.weight-a.weight));
    return {ranked,events,speakers,sources,nodes,links,more:candidates.length+relatedEvents.length>nodes.filter(n=>n.kind==='topic'||n.kind==='event').length};
  }
  const preference=r=>!/[?？]/.test(r.text)&&/(?:喜欢|爱吃|爱喝|偏爱|最爱|讨厌|不吃|不喝|不爱|过敏|忌口).{1,}/.test(r.text);
  function find(rows,question,person){
    const key=question.toLowerCase().replace(/[?？。！\s]/g,'');
    const tokens=tokenize(key);
    const pairs=new Set(Array.from({length:Math.max(0,key.length-1)},(_,i)=>key.slice(i,i+2)));
    const role=/她|他|对方/.test(key)?(person==='cat'?'dog':'cat'):/^我(?!们)/.test(key)?person:null;
    const likes=/喜欢|爱吃|爱喝|偏爱|忌口|讨厌/.test(key);
    return rows.filter(r=>r.text&&(!role||r.sender===role)).map(r=>{
      const text=[r.text,r.event,...r.topics].join(' ').toLowerCase();
      let score=Number(likes&&preference(r))*3;
      for(const t of tokens)if(text.includes(t))score+=4;
      for(const s of pairs)if(text.includes(s))score++;
      if(text.includes(key))score+=10;
      return {r,score};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||b.r.sentAt-a.r.sentAt).slice(0,12).map(x=>x.r);
  }
  return {entry,build,topicId,eventId,moods,find,preference};
})();
