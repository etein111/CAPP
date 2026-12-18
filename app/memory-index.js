// Rebuild both horizons from the remaining sources, never from an older summary.
const MemoryIndex=(()=>{
  const DAY=86400000,day=t=>Math.floor((t+8*3600000)/DAY);
  const words=globalThis.Intl?.Segmenter&&new Intl.Segmenter('zh-CN',{granularity:'word'});
  const stop=new Set(`我们 咱们 你们 他们 她们 自己 这个 那个 这些 那些 这样 那样 一个 一种 一点 可以 还是 就是 不是 什么 怎么 为什么 有没有 因为 所以 然后 时候 已经 一下 那里 这里 一会 可能 今天 明天 昨天 后天 前天 现在 觉得 可是 还要 真的 其实 一直 知道 不知道 是的 好的 收到 好像 有点 非常 但是 如果 不过 还有 一起 那么 这么 看到 里面 出来 起来 需要 之后 前面 后面 不要 这样子 不错
    对方 别人 大家 东西 事情 那边 这边 哪里 哪个 怎样 怎么办 多少 这么多 没有 没事 没啥 不会 不能 应该 得到 必须 不用 刚刚 刚才 正在 总是 一下子 已知 这个人 一样 感觉 哈喽 你好 晚安 早安 早上好 晚上好 拜拜 谢谢 辛苦 辛苦了 加油 宝宝 宝贝 老婆 老公 亲爱 亲爱的 猪猪 土松 cat dog
    今天晚上 今晚 明晚 早上 上午 下午 晚上 中午 每天 最近 以前 后来 终于 第一次 下次 已经 之前 回来 回去 过去 等下 等等 现在 马上 以后 一定 反正 非要 一些 看到 完全 直接 继续 开始 结束 发现 这次 出去 那就 不然 所有 特别 超级 比较 确实 当然 原来 也是 其实 好好 快点 一天 两个 好多 一定 一下下 今天上午 今早 这几天
    好不好 是不是 行不行 要不要 可不可以 怎么样 再说 可能会 准备 一定要 看看 完了 吃了 吃过 睡了 到了 到家 回家 想了 想想 说了 说说 舒服 好美 好棒 好漂亮 好可爱 真漂亮 漂亮 可爱 哈哈哈哈 我知道 不想 首歌 在一起 过敏 忌口 不吃 不喝 喜欢 不喜欢 偏爱 最爱 爱吃 爱喝 讨厌 计划 想要 想去 想吃 想喝 想你 好想 想念 开心 高兴 难过 紧张 期待 担心 幸福 伤心 疲惫 生气 安心 感情 心情 情绪 语气词 聊天 对话 回复 问候 日常 日常聊天 表情 表情包 消息 确认 回应`.split(/\s+/));
  const filler=/^(?:[嗯唔哦噢喔啊呀哎欸诶嗷哇哟嘞呐呢嘛吗吧啦哈嘿嘻呵嘟嘤哼哒滴吖昂呃额哩嘢耶嚯咦噗啧嘶嗨捏咯了的呜]|好|行|对|是的|没事|知道|收到|可以|谢谢|宝贝|宝宝|么么|晚安|早安|拜拜|笑死我|ok+(?:ay)?|[hw]|233|6)+$/iu;
  const strip=text=>text.normalize('NFKC').toLowerCase().replace(/https?:\/\/\S+|\[[^\]\n]{1,16}\]/g,' ');
  function emptyTalk(text){
    const plain=strip(text).replace(/[\s\p{P}\p{S}\uFE0F\u200D]/gu,'');
    return !!text.trim()&&(!plain||filler.test(plain));
  }
  const groups=[['书法','练书法','练字','写毛笔字','毛笔字'],['海边','海滩','海滨'],['电影','看电影','影片'],['咖啡','coffee'],['奶茶','珍珠奶茶'],['旅行','旅游'],['猫咪','小猫','猫猫'],['小狗','狗狗'],['散步','散散步'],['见面','下次见面'],['火锅','火鍋']];
  const aliases=new Map(groups.flatMap(g=>g.map(t=>[t,g[0]])));
  const common=`纪念日 情人节 生日 周年 婚礼 毕业 考试 面试 约会 礼物 车票 机票 高铁 周末 加班 上班 出差 论文 工作 学校 上学 放假 熬夜 睡觉 早饭 午饭 晚饭 晚餐 早餐 做饭 游戏 五子棋 大富翁 健身 跑步 运动 打球 打游戏 旅行 露营 爬山 日出 日落 晚霞 海风 下雪 下雨 樱花 拍照 音乐 演唱会 唱歌 画画 视频通话 打电话 书店 拉面 蛋糕 烤鱼 烧烤 巧克力 草莓 榴莲 香菜 海鲜 芒果 芋泥 抹茶 奶茶 冰淇淋 甜品 萨摩耶 布偶猫 金渐层 柯基 比熊 拥抱`.split(' ');
  const dictionary=[...new Set([...aliases.keys(),...common,'拿铁','美式咖啡','牛奶','珍珠奶茶','冰美式','柠檬茶','酸奶','写信','羽毛球','草莓蛋糕'])].sort((a,b)=>b.length-a.length);
  const phrases=new RegExp(dictionary.join('|'),'gu');
  function normalize(raw){
    const s=strip(raw).trim().replace(/[呀啦呢啊嘛哦哒哇嘿咯呐～~]+$/u,'');
    if(/^(?:[你我他她它]们?[爱想的是在要不也好有能会都去还才跟没再给]|一起[去做看吃喝玩]|一直在|好[看喝吃累玩笑困多久]|抱抱|家伙|哈哈+|哈哈哈|真的很|有一|真是|干嘛|干啥|不要|应该是|不太|太好|怎么办|等等|有些|沒事|太棒|到时候|这么说|加糖|陪我|想给|真好|那就|没关系|好吧|怎么样|就是说|知道了|没问题)$/.test(s))return '';
    if(s.length<2||s.length>12||stop.has(s)||filler.test(s)||!/[\p{L}]/u.test(s)||/^[零一二三四五六七八九十百千万两\d]+[年月天点次个分号岁时]?$/.test(s))return '';
    return aliases.get(s)||s;
  }
  function tokenize(text,notes=[]){
    const clean=strip(text),keys=new Set(),add=t=>{const key=normalize(t);if(key&&keys.size<8)keys.add(key)};
    if(emptyTalk(text))return [];
    notes.forEach(add);
    const annotated=keys.size>0;
    // Mask entities first, so a compound like “视频通话” isn't also two unrelated nodes.
    const rest=clean.replace(phrases,t=>{add(t);return ' '}).replace(/(?:我|你|他|她)?(?:不再|不)?(?:喜欢|偏爱|最爱|讨厌|想去|想吃|爱喝|爱吃|想喝|想给|一起去)(?:吃|喝|去|看)?/g,' ');
    // Use generic segmentation only as a fallback for unannotated messages.
    if(!annotated)for(const {segment,isWordLike} of words?.segment(rest)||[]){
      if(isWordLike)add(segment);
      if(keys.size>=8)break;
    }
    return [...keys].filter(k=>![...keys].some(t=>t!==k&&t.includes(k)));
  }
  const moodPatterns={开心:/开心|高兴|快乐|幸福|笑死|超棒|好耶|太好了|\[耶\]|😄|🥳|😊/,期待:/期待|等不及|盼着|迫不及待/,想念:/想你|想念|好想见|想抱抱|想见你|想死你/,安心:/安心|放心了|踏实|治愈|好温暖|好舒服|好放松/,疲惫:/好累|累了|累死|困了|疲惫|\[困\]|🥱/,难过:/难过|伤心|委屈|不开心|想哭|失落|😢|😭/,紧张:/紧张|焦虑|担心|压力大|好慌/,生气:/生气|气死|好烦|烦死|😡/};
  const moods=Object.keys(moodPatterns);
  const question=t=>/[?？]|是不是|要不要|好不好|行不行|(?:吗|[^这那]么)[呀呢啊啦~～。！!\s]*$/.test(t);
  function emotion(text){
    if(question(text))return '';
    const plain=text.replace(/(?:不再|一点都不|没有|别|不|没)(?:很|那么|太)?(?:难过|紧张|担心|生气|伤心|想你|累了|焦虑|期待)/g,'');
    if(/不开心/.test(plain))return '难过';
    return moods.find(m=>moodPatterns[m].test(plain))||'';
  }
  // Attribute a preference only to a speaker's own explicit, affirmative statement
  // or explicit dislike. A question, someone else's words or a plan isn't a fact.
  function attitudes(text,topics){
    const result=new Map();
    for(const clause of strip(text).split(/[，,。！!；;\n]/)){
      if(question(clause))continue;
      const allergy=clause.trim().match(/^我(?:对|吃)?(.+?)(?:会)?过敏/);
      if(allergy){
        const foods=tokenize(allergy[1]);
        for(const t of topics)if(foods.includes(t))result.set(t,'avoid');
        continue;
      }
      const match=clause.trim().match(/^(?:我自己|我|本人)(?:现在|一直|也|最|真的|很|特别|超级|好|都|更)*(不再喜欢|不喜欢|讨厌|忌口|不吃|不喝|不爱|喜欢|偏爱|爱吃|爱喝|爱去)(?:吃|喝|去|看)?(.+)/);
      if(!match||/^[你他她]|但是|不过|反而|不喜欢/.test(match[2]))continue;
      const targets=new Set(tokenize(match[2]));
      for(const t of topics)if(targets.has(t)||match[2].includes(t))result.set(t,/^(不|讨厌|忌口)/.test(match[1])?'avoid':'like');
    }
    return result;
  }
  function entry(msg,note,mark,like){
    const title=msg.text.replace(/\s+/g,' ').trim(),star=mark==='star',confirmed=like===1;
    const quiet=emptyTalk(title),ask=question(title);
    const future=/明天|后天|将要|下周|下个月|准备/.test(title)&&!/约好|买好|订好|确定了/.test(title);
    const event=ask||quiet||future||/还没|没能|没有|要不要|希望|打算|想要|要是|假如|如果|取消|要不|吧[！!。]*$/.test(title)?'':
      note?.event||(/第一次|纪念日|过生日|生日快乐|毕业啦|毕业了|终于见面|车票买好|订好.{0,4}票|约好|拿到.{0,5}通知|在一起.{1,7}[周年天]/.test(title)?title.slice(0,32):'');
    const topics=tokenize(msg.text,note?.topics),stance=like===0||ask?new Map():attitudes(msg.text,topics);
    return {...msg,star,confirmed,milestone:!!event,ai:!!note,modelTopics:note?.topics?.map(normalize)||[],topics,stance,day:day(msg.sentAt),
      event:event||(star||confirmed?title.slice(0,32)||'收藏的照片':''),
      mood:ask?'':(!quiet&&note?.mood)||emotion(msg.text)};
  }
  const topicId=t=>'t:'+t,eventId=r=>'e:'+r.id;
  const preference=r=>r.stance?r.stance.size>0:!question(r.text)&&attitudes(r.text,tokenize(r.text)).size>0;
  function group(rows){
    const topics=new Map();
    for(const r of rows)for(const t of r.topics){
      if(!topics.has(t))topics.set(t,[]);
      topics.get(t).push(r);
    }
    return topics;
  }
  function profile(list){
    const days=new Set(),people=new Set();let first=Infinity,last=0;
    for(const r of list){
      people.add(r.sender);
      if(!Number.isFinite(r.sentAt))continue;
      days.add(r.day);first=Math.min(first,r.sentAt);last=Math.max(last,r.sentAt);
    }
    return {days:days.size,shared:people.size>1,first,last,recurring:days.size>=3&&day(last)-day(first)>=7};
  }
  // Classify before applying a search or narrower date range. Long-term recurrence
  // promotes only the repeated topic, not incidental words in the same sentence.
  function layers(rows,now=Date.now()){
    const recurring=new Set();
    for(const [t,list] of group(rows))if(profile(list).recurring)recurring.add(t);
    const recent=[],lasting=[];
    for(const r of rows){
      if(r.sentAt>=now-7*DAY)recent.push(r);
      if(r.event)lasting.push(r);
      else{
        const topics=r.topics.filter(t=>recurring.has(t));
        if(topics.length)lasting.push({...r,topics});
      }
    }
    return {all:rows,recent,lasting};
  }
  const relationNames={like:'说过喜欢',avoid:'不喜欢或忌口',saved:'确认的喜好',mention:'提到过',moment:'记下这件事',about:'涉及',together:'一同提到',reply:'引用回复'};
  function build(rows,names,focus='',limit=14,now=Date.now()){
    const topics=group(rows),keepsakes=rows.filter(r=>r.event),speakers={cat:[],dog:[]};
    const events=keepsakes.filter(r=>r.milestone);
    for(const r of rows)speakers[r.sender].push(r);
    const sources=new Map(Object.entries(speakers)),stats=new Map();
    for(const [t,list] of topics){
      const id=topicId(t),p=profile(list);
      // Repetition within one day has diminishing returns; give corroboration,
      // fresh mentions and explicitly kept memories more room than raw counts.
      const kept=list.some(r=>r.confirmed||r.star),specific=list.some(r=>r.stance.has(t));
      p.score=Number(aliases.has(t)||common.includes(t)||list.some(r=>r.modelTopics.includes(t)))+Math.log2(1+list.length)+Math.log2(1+p.days)*2+Number(p.shared)*2+Number(kept)*3+
        Number(specific)*1.5+Number(p.recurring)*2+2*Math.pow(.5,Math.max(0,now-p.last)/(7*DAY));
      stats.set(id,p);sources.set(id,list);
    }
    for(const r of keepsakes)sources.set(eventId(r),[r]);
    const ranked=[...topics].sort((a,b)=>b[1].length-a[1].length);
    const ids=focus&&sources.get(focus)?.length?new Set(sources.get(focus).map(r=>r.id)):null;
    const relevant=r=>!ids||ids.has(r.id);
    const byId=new Map(rows.map(r=>[r.id,r]));
    const adjacent=new Set();
    if(focus.startsWith('t:'))for(const r of rows){
      const parent=byId.get(r.replyTo);
      if(parent&&parent.sender!==r.sender&&(relevant(parent)||relevant(r))){
        adjacent.add(parent.id);adjacent.add(r.id);
      }
    }
    const nodes=[];
    for(const id of ['cat','dog'])if(speakers[id].some(r=>relevant(r)&&(r.topics.length||r.event)))nodes.push({id,kind:id,label:names[id].name,count:speakers[id].length});
    const moments=keepsakes.filter(relevant).sort((a,b)=>Number(eventId(b)===focus)-Number(eventId(a)===focus)||
      Number(b.confirmed||b.star)-Number(a.confirmed||a.star)||b.sentAt-a.sentAt);
    const candidates=ranked.filter(([,list])=>list.some(r=>relevant(r)||adjacent.has(r.id))).sort(([a],[b])=>
      Number(topicId(b)===focus)-Number(topicId(a)===focus)||stats.get(topicId(b)).score-stats.get(topicId(a)).score);
    const take=Math.min(moments.length,Math.max(Math.floor(limit*.23),limit-nodes.length-candidates.length));
    for(const r of moments.slice(0,take)){
      const subject=r.topics.find(t=>r.event.includes(t));
      const prefix=r.confirmed?'喜好':r.event.includes('第一次')?'初次':r.event.includes('约好')?'约定':r.star?'收藏':'';
      const short=subject&&r.event.length>6?(prefix&&subject.length<=3?prefix+'·':'')+subject:r.event;
      nodes.push({id:eventId(r),label:r.event,short,kind:'event',count:1,kept:r.confirmed||r.star});
    }
    for(const [t,list] of candidates.slice(0,limit-nodes.length)){
      const id=topicId(t);nodes.push({id,label:t,kind:'topic',count:list.length,...stats.get(id)});
    }
    const active=new Set(nodes.map(n=>n.id)),edges=new Map();
    function link(a,b,kind,r,other){
      if(a===b||!active.has(a)||!active.has(b)||(ids&&focus!==a&&focus!==b))return;
      const key=JSON.stringify([a,b].sort());
      if(!edges.has(key))edges.set(key,{a,b,weight:0,parts:new Map()});
      const edge=edges.get(key);
      if(!edge.parts.has(kind))edge.parts.set(kind,new Map());
      const sources=edge.parts.get(kind);
      sources.set(r.id,r);if(other)sources.set(other.id,other);
      edge.weight++;
    }
    for(const r of rows){
      if(!relevant(r)&&!adjacent.has(r.id))continue;
      const tags=r.topics.filter(t=>active.has(topicId(t)));
      const moment=eventId(r);
      link(r.sender,moment,r.confirmed?'saved':'moment',r);
      for(const t of tags){
        link(r.sender,topicId(t),r.stance.get(t)||'mention',r);
        link(moment,topicId(t),'about',r);
      }
      // A reply is a much better signal than adjacent messages. Only connect
      // two concrete subjects when both original messages remain in this view.
      const parent=byId.get(r.replyTo);
      if(parent&&parent.sender!==r.sender&&tags.length){
        const key=terms=>terms.find(t=>topicId(t)===focus)||terms.find(t=>active.has(topicId(t)));
        const other=key(parent.topics);
        if(other)link(topicId(other),topicId(key(tags)),'reply',r,parent);
      }
      for(let i=1;i<tags.length;i++)for(let j=0;j<i;j++)link(topicId(tags[j]),topicId(tags[i]),'together',r);
    }
    const links=[],degree=new Map(),relations=[];
    const priority=e=>e.parts.has('reply')||e.parts.has('like')||e.parts.has('avoid')||e.parts.has('saved')?3:e.parts.has('together')?1:2;
    const sorted=[...edges.values()].sort((a,b)=>priority(b)-priority(a)||b.weight-a.weight);
    for(const edge of sorted){
      const {a,b,parts}=edge,selected=focus===a||focus===b;
      const mixed=parts.has('like')&&parts.has('avoid');
      const kind=mixed?'mixed':['reply','avoid','like'].find(k=>parts.has(k))||parts.keys().next().value;
      if(selected){
        for(const [type,items] of parts)relations.push({a,b,type,items:[...items.values()]});
      }
      // No decorative speaker-to-speaker edge, and no full clique for every sentence.
      if(!selected&&parts.size===1&&kind==='together'){
        if(profile(parts.get(kind).values()).days<2)continue;
        if([a,b].some(id=>degree.get(id)>=2))continue;
        for(const id of [a,b])degree.set(id,(degree.get(id)||0)+1);
      }
      links.push({a,b,weight:edge.weight,kind});
    }
    const connected=new Set(links.flatMap(e=>[e.a,e.b]));
    return {ranked,events,speakers,sources,nodes:ids?nodes.filter(n=>n.id===focus||connected.has(n.id)):nodes,links,stats,relations,
      more:candidates.length+moments.length>nodes.filter(n=>n.kind==='topic'||n.kind==='event').length};
  }
  function find(rows,query,person){
    const key=query.toLowerCase().replace(/[?？。！\s]/g,'');
    const tokens=tokenize(key);
    const pairs=new Set(Array.from({length:Math.max(0,key.length-1)},(_,i)=>key.slice(i,i+2)));
    const role=/她|他|对方/.test(key)?(person==='cat'?'dog':'cat'):/^我(?!们)/.test(key)?person:null;
    const negative=/不喜欢|不爱|不吃|不喝|忌口|讨厌|过敏/.test(key);
    const likes=negative||/喜欢|爱吃|爱喝|偏爱/.test(key);
    const eligible=rows.filter(r=>r.text&&(!role||r.sender===role));
    // A later explicit change supersedes the older preference in answers only.
    // Both statements remain available in the graph, each with its own date.
    const latest=new Map();
    if(likes)for(const r of eligible)for(const t of r.stance.keys()){
      const k=r.sender+':'+t,old=latest.get(k);
      if(!old||r.sentAt>old.sentAt||(r.sentAt===old.sentAt&&r.id>old.id))latest.set(k,r);
    }
    const concrete=tokens.filter(t=>aliases.has(t)||common.includes(t)||eligible.some(r=>r.topics.includes(t)));
    return eligible.map(r=>{
      const text=[r.text,r.event,...r.topics].join(' ').toLowerCase();
      if(likes){
        const match=[...r.stance].some(([t,v])=>latest.get(r.sender+':'+t)===r&&v===(negative?'avoid':'like')&&(!concrete.length||concrete.includes(t)));
        if(!match&&!(r.confirmed&&!r.stance.size&&!question(r.text)&&(!concrete.length||concrete.some(t=>r.topics.includes(t)))))return {r,score:0};
      }
      let score=likes?(r.confirmed?9:4):0;
      for(const t of tokens)if(text.includes(t))score+=4;
      for(const s of pairs)if(!stop.has(s)&&!filler.test(s)&&text.includes(s))score++;
      if(text.includes(key))score+=10;
      return {r,score};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||b.r.sentAt-a.r.sentAt).slice(0,12).map(x=>x.r);
  }
  // Shared with the server. Select identifiers locally; the model only sees
  // the chosen quotations, never the graph itself or browser storage.
  function context(raw,query,person,now,quote){
    const rows=raw.map(m=>entry(m,m.note,m.mark,m.like)).sort((a,b)=>b.id-a.id);
    const {recent,lasting}=layers(rows,now),seen=new Set();
    const take=(list,n)=>{
      const ids=[];
      for(const r of list)if(r&&!seen.has(r.id)){
        seen.add(r.id);ids.push(r.id);if(ids.length===n)break;
      }
      return ids;
    };
    const direct=rows.find(r=>r.id===quote);
    const long=take([direct,...find(lasting,query,person),...lasting.filter(r=>r.confirmed||r.star||r.milestone),...lasting],6);
    const short=take([...recent.slice(0,8),...find(recent,query,person),...recent],16);
    return {recent:short,lasting:long};
  }
  return {context,entry,build,topicId,eventId,moods,find,preference,layers,relationNames,tokenize};
})();
