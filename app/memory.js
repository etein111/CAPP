function mountMemory({token,store,avatar,pair,row}) {
  const dialog=document.getElementById('memory'),q=s=>dialog.querySelector(s);
  const main=q('.mem-main'),scroll=q('.mem-scroll'),notice=q('[data-alert]');
  const {entry,build,topicId,moods}=MemoryIndex;
  const localKey='capp.chat.memory.local.v1';
  const hiddenKey='capp.memory.mutedTopics.v1';
  let muted=new Set(),scope='all',layers;
  try{muted=new Set(JSON.parse(localStorage.getItem(hiddenKey)||'[]'));}catch{}
  const labels=['图谱','词云','心情','时光轴','手记'];
  const tint=['rose','sage','gold','blue','lilac'];
  const plain=()=>({marks:{},likes:{},diaries:{},notes:{},pending:0,processed:0});
  let journal='日记',selectedDay='',question='',answer;
  let fulfilled=[],petRows=[],petKey='';
  window.addEventListener('pet-journal',({detail:c})=>{
    const cards=c.cards.filter(x=>x.pinned),key=JSON.stringify([cards,c.pets.map(x=>x?.name)]);
    if(key===petKey)return;petKey=key;
    petRows=cards.map(x=>{
      const names=(x.ids||[x.id]).map(i=>c.pets[i].name);
      const row=entry({id:'paw-'+x.serial,sender:x.p?'dog':'cat',sentAt:x.at,text:x.text},null,'star');
      return {...row,topics:['宠物',...names,x.kind],mood:'',event:names.join('和')+' · '+x.kind,milestone:true,petCard:x};
    });
    if(dialog.open&&!busy&&!sample&&!page&&tab!==4)render(true);
  });
  window.addEventListener('life-journal',e=>{
    fulfilled=e.detail.slice().sort((a,b)=>b.done-a.done);
    if(dialog.open&&!busy&&!sample&&tab===3&&!page&&filter==='心愿')render(true);
  });
  let messages=[],data=plain(),indexed=[],sample=false,example=[],epoch=0,busy=false;
  let tab=0,days=0,search='',focus='',page='',current,backTo='',offset=0,filter='全部',expanded=false;
  const cache=new WeakMap();
  function el(tag,cls='',text=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
  }
  function button(label,fn,cls=''){
    const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;
  }
  const image=avatar;
  const date=t=>new Date(t).toLocaleDateString('zh-CN',{month:'short',day:'numeric',...(new Date(t).getFullYear()===new Date().getFullYear()?{}:{year:'numeric'})});
  const time=t=>new Date(t).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
  const name=r=>pair()[r.sender].name;
  const caption=r=>r.text||'一张照片';
  const list=()=>sample?example:messages;
  function examples(){
    const lines=[
      [34,'cat','终于见面啦！第一次一起去海边，好开心'],[34,'dog','海边的日落好美，想再去一次'],
      [15,'dog','生日蛋糕收到了，谢谢你陪我过生日[爱心]'],[15,'cat','等下次见面一起做蛋糕'],
      [6,'cat','今天加班好累，想抱抱'],[6,'dog','辛苦啦，周末一起看电影吧'],
      [5,'dog','练字终于有进步啦，开心！'],[5,'cat','好喜欢你用毛笔写的晚安'],
      [4,'cat','想你了，想去海边散步'],[4,'dog','小狗陪我散步，晚安[月亮]'],
      [3,'dog','书法比赛有点紧张'],[3,'cat','给你看看小猫，放松一下[拥抱]'],
      [2,'cat','车票买好了！周末去见你'],[2,'dog','期待周末和你吃火锅！'],
      [1,'cat','约好去海边看日落啦'],[1,'dog','小狗也想去海边散步'],
      [0,'dog','今天练字很开心，想给你写封信'],[0,'cat','好想你，期待下次见面[爱心]'],
      [0,'dog','我喜欢海边的日落'],[0,'cat','到时候一起拍照！'],[0,'dog','嗯嗯好哒～']
    ];
    return lines.map(([days,sender,text],i)=>({id:i+1,sender,text,replyTo:i===19?19:null,sentAt:Date.now()-days*86400000-(lines.length-i)*60000}));
  }
  async function api(cmd,after) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),['organize','ask','diary'].includes(cmd?.op)?65000:15000);
    try{
      const res=await fetch('/api/memory'+(after===undefined?'':'?after='+after),{
        method:cmd?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        signal:controller.signal,body:cmd?JSON.stringify(cmd):undefined});
      const json=await res.json().catch(()=>null);
      if(!res.ok||!json)throw Error(json?.error||'暂时读不到记忆，请稍后再试。');
      return json;
    } catch(e){throw Error(e.name==='AbortError'||e.name==='TypeError'?'连接中断，重新打开记忆可查看进度。':e.message);}
    finally{clearTimeout(timer);}
  }
  function index(){
    indexed=list().filter(m=>sample||data.marks[m.id]!=='hide').map(m=>{
      const note=sample?null:data.notes[m.id],mark=sample?null:data.marks[m.id];
      const like=sample?undefined:data.likes[m.id];
      const signature=JSON.stringify([note,mark,like]),prev=cache.get(m);
      if(prev?.signature===signature)return prev.row;
      const row=entry(m,note,mark,like);cache.set(m,{signature,row});return row;
    }).reverse();
    const skip=new Set([pair().cat.name,pair().dog.name,...(sample?[]:muted)]);
    layers=MemoryIndex.layers(indexed.map(r=>r.topics.some(t=>skip.has(t))?{...r,topics:r.topics.filter(t=>!skip.has(t))}:r));
  }
  function toggleTopic(t){
    if(sample)return;
    const next=new Set(muted);
    if(next.has(t))next.delete(t);else next.add(t);
    try{localStorage.setItem(hiddenKey,JSON.stringify([...next]));}
    catch{notice.textContent='这台设备暂时无法保存设置。';return;}
    muted=next;focus='';index();render();
    notice.textContent=muted.has(t)?'已在这台设备隐藏话题，可在「整理」里恢复。':'已恢复话题。';
  }
  function reset(){scope='all';tab=days=offset=0;search=focus=page=backTo=question=selectedDay='';filter='全部';current=answer=null;expanded=false;}
  async function load(id){
    const owner=++epoch;
    notice.textContent='';main.replaceChildren(el('p','mem-note','正在拾起聊天里的小片段…'));
    busy=true;
    try{
      if(token){
        const next=await api();if(epoch!==owner)return;
        // A reply loaded while its parent was hidden has no parent ID. Fetch it again on restore.
        if(Object.keys(data.marks).some(id=>data.marks[id]==='hide'&&next.marks[id]!=='hide'))messages=[];
        data=next;
      }
      else {
        data=plain();try{data.marks=JSON.parse(localStorage.getItem(localKey))||{};data.likes=JSON.parse(localStorage.getItem(localKey+'.likes'))||{};}catch{}
      }
      let more=true,cursorId=0;
      while(more){
        const cursor=Math.max(cursorId,messages.at(-1)?.id||0);
        const part=token?await api(null,cursor):await store.memoryPage(cursor);
        if(epoch!==owner)return;
        messages.push(...part.items.filter(m=>!m.recalled));more=part.more;
        // Advance over withdrawn messages on offline pages as well.
        if(more)cursorId=part.items.at(-1).id;
      }
      index();busy=false;
      if(id&&page!=='source')context(id);else render();
    }catch(e){if(owner===epoch){busy=false;main.replaceChildren(el('p','mem-note',e.message),button('重新加载',()=>load(id),'mem-action'));}}
  }
  async function update(op,id){
    if(busy||sample)return;
    const owner=epoch;busy=true;
    notice.textContent=op==='organize'?'正在整理新消息，完成后会保存在小窝…':'正在保存…';
    scroll.scrollTop=0;
    try {
      let next;
      if(token)next=await api(id?{op,id}:{op});
      else if(op==='like'||op==='dismiss'){
        const likes={...data.likes,[id]:Number(op==='like')};
        localStorage.setItem(localKey+'.likes',JSON.stringify(likes));next={...data,likes};
      }else {
        const marks={...data.marks};if(op==='reset')delete marks[id];else marks[id]=op;
        if(op==='hide'){delete data.likes[id];localStorage.setItem(localKey+'.likes',JSON.stringify(data.likes));}
        localStorage.setItem(localKey,JSON.stringify(marks));next={...data,marks};
      }
      if(epoch!==owner)return;
      if(token&&op==='reset'&&data.marks[id]==='hide'){messages=[];answer=null;return load(id);}
      data=next;index();busy=false;answer=null;
      if(op==='hide'){page='';focus='';current=null;}
      if(op==='organize'||op==='clear')focus='';
      render();notice.textContent=({hide:'已移出记忆，关联小报已更新，原消息还在。',star:'已收藏到时光轴。',reset:'记忆已更新。',clear:'已清除 AI 整理结果。',organize:`本次整理了 ${data.added} 条消息。`})[op]||'已保存。';
    }catch(e){if(epoch===owner){busy=false;notice.textContent=token?e.message:'本机存储不可用，暂时没能保存。';}}
  }
  function context(id){
    backTo=page;offset=scroll.scrollTop;page='source';current=id;render();
    requestAnimationFrame(()=>q('.mem-origin')?.scrollIntoView({block:'center'}));
  }
  function back(){
    if(page==='source'){
      page=backTo;current=null;render();scroll.scrollTop=offset;
    }else if(page){page='';render();}
    else if(focus){focus='';render();}
    else if(sample){sample=false;reset();index();render();}
    else dialog.close();
  }
  function destructive(parent,label,description,fn){
    const block=el('div','mem-confirm');
    block.append(button(label,()=>{
      if(busy)return;
      block.replaceChildren(el('p','',description),button('取消',()=>render(true),'mem-chip'),button('确认'+label,fn,'mem-danger'));
      block.scrollIntoView({block:'nearest'});
    },'mem-danger'));parent.append(block);
  }
  function sourceView(){
    const all=list(),pos=all.findIndex(m=>m.id===current),m=all[pos];
    if(!m){main.append(el('p','mem-note','这条消息已不可用。'));return;}
    const mark=sample?'':data.marks[m.id],card=el('section','mem-card');
    card.append(el('strong','',date(m.sentAt)+' · '+time(m.sentAt)),el('p','mem-quiet',sample?'示例对话':token?'你们都能看到这里的收藏和移除操作。':'仅保存在这台设备。'));
    if(!sample){
      if(mark==='hide')card.append(button('恢复到记忆',()=>update('reset',m.id),'mem-action'));
      else {
        card.append(button(mark==='star'?'★ 取消收藏':'☆ 收藏到时光轴',()=>update(mark==='star'?'reset':'star',m.id),'mem-action'));
        if(m.text)card.append(button(data.likes[m.id]?'从喜好档案移除':'记到喜好档案',()=>update(data.likes[m.id]?'dismiss':'like',m.id),'mem-chip'));
        destructive(card,'移出记忆','将从图谱、词云、心情和时光轴移除这条消息，并删除它的 AI 标注、关联日记和小报。原聊天会保留。',()=>update('hide',m.id));
      }
    }
    main.append(card);
    const thread=el('div','mem-thread');
    for(const item of all.slice(Math.max(0,pos-3),pos+4)){
      if(!sample&&item.id!==current&&data.marks[item.id]==='hide')continue;
      const line=el('div',item.id===current?'mem-origin':'');
      line.append(el('small','',`${name(item)} · ${date(item.sentAt)} ${time(item.sentAt)}`),row(item));thread.append(line);
    }
    main.append(thread);
  }
  let paperDay='';
  function bell(){
    const b=q('[data-morning-bell]');if(!b)return;
    const sub=window.morningAlert;
    b.disabled=!sub||sub.busy;
    b.textContent=sub?(sub.enabled?'已开启早安提醒 · 关闭':'开启这台手机的早安提醒'):'从 iPhone 主屏幕打开可订阅提醒';
    b.setAttribute('aria-pressed',String(!!sub?.enabled));
    b.onclick=()=>sub?.toggle();
  }
  window.addEventListener('morning-alert',bell);
  function deliveryOptions(card){
    if(!token||sample)return;
    const mine=data.auto.includes(pair().me);
    card.append(el('p','mem-quiet',`自动整理 · ${data.auto.length}/2 人开启。双方同意后，DeepSeek 每小时整理新文字，次日把昨天的对话、心情和特别的事编成小报。只处理共同开启之后的文字。`));
    if(data.ready||mine)card.append(button(mine?'暂停自动整理':'我同意自动整理',()=>update(mine?'pause':'enable'),'mem-chip'));
    const b=button('',null,'mem-action');b.dataset.morningBell='';card.append(b);
    card.append(el('small','','北京时间早上 8:00 开始推送。锁屏不显示正文，没有可整理的对话就不打扰。'));
  }
  function paper(){
    const archive=data.papers||{},days=Object.keys(archive).sort().reverse();
    if(!days.includes(paperDay))paperDay=days[0]||'';
    const demo=!paperDay||sample;
    const iso=new Date(Date.now()+8*3600000-86400000).toISOString().slice(0,10);
    const day=demo?iso:paperDay;
    const story=demo?{title:'把周末装进一张车票',text:'午休时，一张去见你的车票终于买好了。你们聊起车站旁的火锅店，还约好吃完去江边散步。夜里，有人悄悄把这次见面写进了练字的纸里。',quote:1,
      moods:{cat:{mood:'开心'},dog:{mood:'期待'}},events:[{text:'买好了周末见面的车票'},{text:'约好一起吃火锅、沿江散步'}],
      games:[{game:'五子棋',result:'dog',at:'20:38'},{game:'你画我猜',result:'team',at:'19:12'}]}:archive[day];
    const tools=el('div','mp-tools');
    tools.append(button('‹  回记忆',()=>{page='';render();}));
    if(!demo){
      const select=el('select');select.setAttribute('aria-label','选择小报日期');
      for(const d of days)select.add(new Option(d,d));
      select.value=day;select.onchange=()=>{paperDay=select.value;render();};tools.append(select);
    }else tools.append(el('strong','','示例刊 · 虚构对话'));
    main.append(tools);
    if(demo&&token&&!sample)main.append(el('p','mem-quiet',data.auto.length===2?'第一份小报还在等你们的故事，先看看样刊。':'两人开启自动整理后，明早来收你们的第一份小报。'));
    const sheet=el('article','mp-paper');main.append(sheet);
    const mast=el('div','mp-mast');
    const date=new Date(day+'T00:00Z');
    mast.append(el('span','','✦  小窝早报'),el('time','',`${day.replaceAll('-',' . ')}  周${'日一二三四五六'[date.getUTCDay()]}`));
    sheet.append(mast);
    const cover=el('div','mp-cover');
    const pose=(role,act)=>{const pet=el('img');pet.alt='';pet.src=`light/${pair()[role].pose.split('-')[0]}-${act}.webp`;return pet;};
    cover.append(pose('cat','eat'),el('div','mp-sun','☀'),pose('dog','drowsy'));
    sheet.append(cover,el('h2','',story.title),el('p','mp-story',story.text));
    const cited=(id,cls,text)=>!demo&&id?button(text,()=>context(id),cls):el('div',cls,text);
    function section(title){sheet.append(el('h4','',title));}
    const mood=el('div','mp-mood');
    for(const role of ['cat','dog']){
      const info=story.moods[role],card=cited(info?.id,role,'');
      card.append(image(role),el('small','',pair()[role].name),el('strong','',info?.mood||'留白'));
      mood.append(card);
    }
    if(Object.keys(story.moods).length){section('心情气象站');sheet.append(mood);}
    if(story.events.length){
      section('特别的事');
      for(const e of story.events)sheet.append(cited(e.id,'mp-event','✦  '+e.text));
    }
    const quote=demo?{text:'练了整整一页，写得最好的是你的名字。',sender:'dog'}:indexed.find(r=>r.id===story.quote);
    if(quote){
      const strip=cited(quote.id,'mp-quote','');
      strip.append(el('b','','“'),el('span','',quote.text),el('small','','— '+name(quote)));sheet.append(strip);
    }
    if(story.games.length){
      section(`双人赛场  ·  最近 ${story.games.length} 局`);
      for(const game of story.games){
        const line=el('div','mp-match');
        const outcome=['cat','dog'].includes(game.result)?pair()[game.result].name+' 胜':game.result;
        line.append(el('time','',game.at.slice(-5)),el('span','',game.game),el('strong','',outcome));sheet.append(line);
      }
    }
    if(!demo){
      const trail=el('details','mp-links');trail.append(el('summary','','翻看原话 · '+story.ids.length));
      results(trail,indexed.filter(r=>story.ids.includes(r.id)).reverse());sheet.append(trail);
    }
    sheet.append(el('div','mp-end',demo?'✦  小窝样刊  ✦':'✦  两个人的故事 · DeepSeek 整理  ✦'));
    if(token&&!sample){const panel=el('section','mem-card');main.append(panel);deliveryOptions(panel);bell();}
  }
  function paperLink(){
    const b=button('',()=>{page='morning';render();},'mp-link');
    const latest=Object.keys(data.papers||{}).sort().at(-1);
    const caption=!sample&&latest?`${latest.slice(5)} · ${data.papers[latest].title}`:'先翻翻样刊，看看明早会收到什么';
    const copy=el('div');copy.append(el('strong','','早安小报'),el('span','',caption));
    const art=el('img');art.src='light/'+pair().dog.pose.split('-')[0]+'-drowsy.webp';art.alt='';
    b.append(art,copy,el('b','','›'));main.append(b);
  }
  function settings(){
    paperLink();
    const card=el('section','mem-card');
    card.append(el('strong','','DeepSeek Flash'),el('p','mem-quiet',token?'手动整理、生成日记或提问时，将对应文字、表情、消息编号、角色和问题交给 DeepSeek。照片和草稿不发送。日记和标注两人共享。':'本机体验只在这个浏览器里整理，不会把对话传给 AI。使用双人专属链接后可连接 DeepSeek。'));
    if(token){
      card.append(el('p','',`已整理 ${data.processed} 条 · 待整理 ${data.pending} 条`));
      if(!data.ready)card.append(el('p','mem-quiet','小窝还没连接 DeepSeek。现在显示的是本地提取的内容。'));
      else if(data.batch)card.append(button(`整理最新 ${data.batch} 条`,()=>update('organize'),'mem-action'));
      else card.append(el('p','mem-quiet','没有待整理的文字。'));
      const linked=data.access.includes(pair().me);
      card.append(el('h3','','助手的记忆'),el('p','mem-quiet',`已连接 ${data.access.length}/2 人。双方连接后，普通 @ 问答会把近 7 天聊天、历史收藏、喜好、重要事件和常聊话题的相关原话，以及最多 5 局相关战绩交给 DeepSeek。可随时断开。联网搜索和识图不带这些记忆。`));
      card.append(button(linked?'断开我的记忆连接':'同意连接聊天记忆',()=>update(linked?'disconnect':'connect'),'mem-action'));
      card.append(el('h3','','早安小报'));deliveryOptions(card);
      if(data.processed||Object.keys(data.diaries).length||Object.keys(data.papers).length)destructive(card,'清除 AI 结果','清除两个人的 AI 标注、日记和小报，断开助手记忆并暂停自动整理。保留原聊天和收藏。',()=>update('clear'));
    }
    main.append(card);bell();
    const hidden=messages.filter(m=>data.marks[m.id]==='hide').reverse();
    const manage=el('section','mem-card');
    manage.append(el('strong','',`已移出记忆 · ${hidden.length}`),el('p','mem-quiet','移出的消息仍在聊天里，不再参与整理。点原句可以恢复。'));
    if(hidden.length)results(manage,hidden);
    main.append(manage);
    if(muted.size){
      const block=el('section','mem-card');
      block.append(el('strong','','本机隐藏的话题'),el('p','mem-quiet','只影响本机图谱和词云，点词恢复。'));
      for(const t of muted)block.append(button(t+' ＋',()=>toggleTopic(t),'mem-chip'));
      main.append(block);
    }
    main.append(button('刷新记忆',()=>{reset();load();},'mem-action'));
  }
  function results(parent,items,eventMode=false){
    let count=0;
    const more=button('查看更多',add,'mem-more');
    function add(){
      more.remove();
      for(const r of items.slice(count,count+16)){
        const b=button('',()=>{
          if(!r.petCard)return context(r.id);
          dialog.close();window.dispatchEvent(new CustomEvent('open-pet-card',{detail:r.petCard}));
        },'mem-result');
        const body=el('div');
        const marker=r.star?'★ ':r.ai?'✦ ':'';
        body.append(el('small','',`${marker}${r.petCard?r.event:name(r)} · ${date(r.sentAt)} ${time(r.sentAt)}${r.confirmed?' · 已确认喜好':''}${r.mood?' · '+r.mood:''}`));
        if(eventMode&&r.event)body.append(el('strong','',r.event));
        if(!eventMode||r.event!==r.text){
          const text=el('span');writeMessage(text,(r.hasImage?'▧ 照片  ':'')+r.text.slice(0,102));body.append(text);
        }
        b.append(image(r.sender),body,el('i','','›'));parent.append(b);
      }
      count+=16;if(count<items.length)parent.append(more);
    }
    add();
  }
  function tabs(parent,choices,value,fn,cls='mem-pills'){
    const bar=el('div',cls);
    choices.forEach(([k,v])=>{
      const b=button(v,()=>fn(k));b.setAttribute('aria-pressed',String(value===k));bar.append(b);
    });parent.append(bar);
  }
  function showGraph(parent,model,rows){
    if(!model.nodes.length){
      parent.append(el('p','mem-note','这些消息里暂时没有明确的话题。语气词和简单应答仍在原聊天里。'));
      if(search.trim())results(parent,rows);
      return;
    }
    const pick=id=>{focus=focus===id?'':id;expanded=false;render(true);};
    const chart=memoryGraph(model,focus,pick,avatar);
    const tools=el('div','mem-tools');
    tools.append(el('span','mem-quiet','◎ 常聊　✦ 事件　★ 留存'));
    if(expanded||model.more)tools.append(button(expanded?'精简':'展开更多',()=>{expanded=!expanded;render(true);},'mem-expand'));
    for(const [label,title,fn] of [['−','缩小',()=>chart.zoom(.8)],['＋','放大',()=>chart.zoom(1.25)],['复位','复位',chart.reset]]){
      const b=button(label,fn);b.setAttribute('aria-label',title);tools.append(b);
    }
    parent.append(chart.stage,tools);
    if(focus&&model.sources.has(focus)){
      const items=model.sources.get(focus),node=model.nodes.find(n=>n.id===focus),p=model.stats.get(focus);
      const section=el('section','mem-card mem-insight');
      const summary=[items.length+' 条原话'];
      if(p){
        if(p.days>1)summary.push(`${date(p.first)} 至 ${date(p.last)} · 共 ${p.days} 天`);
        if(p.shared)summary.push('两人都提过');
        if(p.recurring)summary.push('跨周常聊');
        if(items.some(r=>r.confirmed))summary.push('已确认喜好');
        if(items.some(r=>r.star))summary.push('有收藏');
        if(items.some(r=>r.milestone))summary.push('有特别的事');
      }
      section.append(button('返回全图',()=>pick(''),'mem-clear'),el('strong','',node.label),el('p','mem-quiet',summary.join(' · ')));
      const evidence=el('div'),chips=el('div','mem-relations');
      function filterBy(b,rows){
        for(const child of chips.children)child.setAttribute('aria-pressed',String(child===b));
        evidence.replaceChildren();results(evidence,rows);
      }
      function relation(label,rows){
        const b=button(label,()=>filterBy(b,rows),'mem-chip');chips.append(b);return b;
      }
      const all=relation('全部原话',items);
      const label=id=>model.nodes.find(n=>n.id===id).label;
      for(const {a,b,type,items:rows} of model.relations){
        const role=a==='cat'||a==='dog';
        const verb=MemoryIndex.relationNames[type];
        const caption=role?`${focus===a?'':label(a)}${verb}${focus===a?' · '+label(b):''}`:
          `${verb} · ${label(focus===a?b:a)}`;
        relation(`${caption} (${rows.length})`,rows);
      }
      filterBy(all,items);section.append(chips);
      if(p&&!sample)section.append(button('隐藏这个话题',()=>toggleTopic(node.label),'mem-mute'));
      section.append(evidence);parent.append(section);
    }else{
      parent.append(el('p','mem-quiet mem-hint','点节点查看关系和原话 · 拖动或双指缩放'));
      const top=[...model.stats].sort((a,b)=>b[1].score-a[1].score).slice(0,4);
      if(top.length){
        const card=el('section','mem-card mem-traces');
        card.append(el('strong','',scope==='recent'?'这周聊起的事':scope==='lasting'?'留在记忆里的事':'聊天里的线索'));
        for(const [id,p] of top){
          const b=button('',()=>{pick(id);scroll.scrollTop=0;},'mem-trace');
          const items=model.sources.get(id),detail=p.shared?'两人都提过':name(items[0])+'提过';
          b.append(el('b','',id.slice(2)),el('small','',`${detail} · ${p.days} 天 · ${items.length} 条 ›`));card.append(b);
        }
        parent.append(card);
      }
      const highlights=model.events.slice(0,3);
      if(highlights.length){const block=el('section','mem-card');block.append(el('strong','','特别的事'));results(block,highlights,true);parent.append(block);}
    }
  }
  function showCloud(parent,{ranked}){
    if(!ranked.length){parent.append(el('p','mem-note','多聊几句，常提起的词会出现在这里。'));return;}
    const cloud=el('section','mem-cloud');
    const top=ranked.slice(0,45),peak=top[0][1].length;
    // Put heavier words near the middle and vary the baseline like scattered type.
    const ordered=[];
    top.forEach(([t,items],i)=>i%2?ordered.unshift([t,items,i]):ordered.push([t,items,i]));
    for(const [t,items,i] of ordered){
      const b=button(t,()=>{tab=0;focus=topicId(t);render();},'ink-'+tint[i%5]);
      const size=13+Math.sqrt((items.length-1)/Math.max(1,peak-1))*17+5/(i+1);
      b.style.fontSize=`${Math.min(size,230/t.length)}px`;
      b.style.transform=`rotate(${[0,-5,4,0,3,-3][i%6]}deg)`;
      b.setAttribute('aria-label',`${t}，${items.length} 条消息`);cloud.append(b);
    }
    parent.append(cloud,el('p','mem-quiet mem-hint','字越大，聊到它的消息越多。点词看关联。'));
    const rank=el('section','mem-card');rank.append(el('strong','','常聊的话题'));
    for(const [t,items] of ranked.slice(0,10)){
      const b=button('',()=>{tab=0;focus=topicId(t);render();},'mem-rank');
      const line=el('i');line.style.setProperty('--pct',items.length/peak*100+'%');
      b.append(el('span','',t),line,el('small','',items.length+' 条'));rank.append(b);
    }
    parent.append(rank);
  }
  function showMoods(parent,{speakers}){
    parent.append(el('p','mem-quiet','只摘出聊天里表达过的感受，代表那一刻。点心情查看原句。'));
    for(const id of ['cat','dog']){
      const all=speakers[id].filter(r=>r.mood),latest=all[0];
      const card=el('section','mem-card'),head=el('div','mem-profile');
      head.append(image(id),el('strong','',pair()[id].name),el('small','',latest?date(latest.sentAt)+' 最近一次':''));card.append(head);
      if(!latest)card.append(el('p','mem-quiet','这段时间还没有明显的心情表达。'));
      else {
        const summary=button(latest.mood,()=>context(latest.id),'mem-mood');
        const text=el('span');writeMessage(text,caption(latest));summary.append(text);card.append(summary);
        const list=el('div','mem-feelings'),detail=el('div');
        for(const mood of moods){
          const items=all.filter(r=>r.mood===mood);if(!items.length)continue;
          const b=button(`${mood} ${items.length}`,()=>{
            const active=b.getAttribute('aria-pressed')==='true';
            for(const sibling of list.children)sibling.setAttribute('aria-pressed','false');
            detail.replaceChildren();if(!active){b.setAttribute('aria-pressed','true');results(detail,items);}
          },'mem-chip');list.append(b);
        }
        card.append(list,detail);
      }
      parent.append(card);
    }
  }
  function showTimeline(parent,model,rows){
    const groups={'特别的事':model.events,'收藏':rows.filter(r=>r.star),'照片':rows.filter(r=>r.hasImage),'全部':rows};
    if(!sample&&(petRows.length||filter==='宠物'))groups.宠物=rows.filter(x=>x.petCard);
    if(!sample&&(fulfilled.length||filter==='心愿'))groups.心愿=fulfilled.filter(w=>
      (!days||w.done>=Date.now()-days*86400000)&&[w.title,w.detail,w.reflection].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
    tabs(parent,Object.keys(groups).map(k=>[k,k]),filter,k=>{filter=k;render(true);});
    if(filter==='心愿'){
      if(!groups.心愿?.length)parent.append(el('p','mem-note','还没有符合筛选的已实现愿望。'));
      for(const w of groups.心愿||[]){
        const card=el('section','mem-card');
        card.append(el('small','mem-quiet',`${date(w.done)} · 一起实现`),el('h3','',w.title));
        if(w.detail)card.append(el('p','',w.detail));
        if(w.reflection)card.append(el('p','mem-story',w.reflection));
        parent.append(card);
      }
      return;
    }
    if(!groups[filter].length){parent.append(el('p','mem-note','还没有这类片段。聊天气泡旁的 ··· 可以收藏消息。'));return;}
    const feed=el('section','mem-card mem-feed');
    results(feed,groups[filter],true);parent.append(feed);
  }
  async function writeStory(cmd){
    if(busy||sample||!token)return;
    busy=true;const owner=epoch;notice.textContent='正在对照原话…';
    try{
      const story=await api(cmd);
      if(owner!==epoch)return;
      if(cmd.op==='diary')data.diaries[cmd.day]=story;
      else if(cmd.question===question)answer=story;
      render(true);
    }catch(e){if(owner===epoch)notice.textContent=e.message;}
    finally{if(owner===epoch)busy=false;}
  }
  function notebook(){
    const ai=token&&!sample&&data.ready;
    tabs(main,['日记','喜好档案','问记忆'].map(s=>[s,s]),journal,k=>{journal=k;render();});
    const card=el('section','mem-card');main.append(card);
    function show(target,story){
      target.append(el('p','mem-story',story.text),el('small','mem-quiet','✦ DeepSeek · 对照原话'));
      results(target,indexed.filter(r=>story.ids.includes(r.id)));
    }
    if(journal==='日记'){
      const day=t=>new Date(t+8*3600000).toISOString().slice(0,10);
      const dates=[...new Set(indexed.map(m=>day(m.sentAt)))];
      const select=el('select','mem-date');select.setAttribute('aria-label','选择日记日期');
      dates.forEach(s=>select.add(new Option(s,s)));
      if(!dates.includes(selectedDay))selectedDay=dates[0];
      select.value=selectedDay;select.onchange=()=>{selectedDay=select.value;render();};
      card.append(select);
      const entries=indexed.filter(m=>day(m.sentAt)===selectedDay),story=!sample&&data.diaries[selectedDay];
      if(story)show(card,story);
      else{
        const events=entries.filter(m=>m.event||m.mood||m.hasImage||m.star);
        card.append(el('p','mem-quiet',`这一天的 ${entries.length} 个片段 · 本地摘录`));
        results(card,(events.length?events:entries).slice(0,6).reverse());
      }
      if(ai&&entries.some(m=>m.text))card.append(button(`${story?'重写':'生成'} AI 日记 · 当日最新 48 条内`,()=>writeStory({op:'diary',day:selectedDay}),'mem-action'));
      return;
    }
    if(journal==='喜好档案'){
      const saved=r=>!sample&&data.likes[r.id]===1;
      card.append(el('p','mem-quiet','点原话即可记下或移除。只把确认过的喜好收入档案。'));
      for(const role of ['cat','dog']){
        const likes=indexed.filter(r=>r.sender===role&&saved(r));
        const head=el('div','mem-profile');
        head.append(image(role),el('strong','',`${pair()[role].name} · ${likes.length} 条`));
        card.append(head);results(card,likes);
      }
      const picks=indexed.filter(r=>(sample||data.likes[r.id]===undefined)&&MemoryIndex.preference(r));
      if(picks.length){
        card.append(el('strong','','可能想记住的原话'));results(card,picks);
      }
      return;
    }
    const form=el('form','mem-question'),input=el('input','mem-date'),output=el('div');
    input.placeholder='她喜欢吃什么？';input.setAttribute('aria-label','问记忆');input.maxLength=120;
    input.value=question;input.required=true;
    const submit=button('找原话',null,'mem-chip');submit.type='submit';form.append(input,submit);
    card.append(form,el('p','mem-quiet','先在本地找线索。点「问 AI」才发送问题和下方的原话。'),output);
    function lookup(){
      output.replaceChildren();if(!question)return;
      const rows=MemoryIndex.find(indexed,question,pair().me);
      if(!rows.length)return output.append(el('p','mem-note','暂时没找到，试试具体的食物、地点或日期。'));
      if(answer){show(output,answer);return;}
      if(ai)output.append(button(`问 AI · 引用这 ${rows.length} 条`,()=>writeStory({op:'ask',question,ids:rows.map(r=>r.id)}),'mem-action'));
      results(output,rows);
    }
    form.onsubmit=e=>{e.preventDefault();answer=null;question=input.value.trim();lookup();};
    lookup();
  }
  function view(){
    if(!tab)paperLink();
    if(!indexed.length&&!petRows.length&&!(tab===3&&fulfilled.length)){
      const empty=el('section','mem-empty');
      empty.append(image('cat'),el('i','','✦'),image('dog'));
      main.append(empty,el('h3','',messages.length?'记忆暂时收起来了':'你们的第一颗星，等一句话'),
        el('p','mem-note',messages.length?'在「整理」里可以恢复移出的消息。':'聊聊今天，或发张照片。你们常说的词和特别的日子会慢慢连成一张图。'),
        button('看看示例图谱',()=>{reset();sample=true;example=examples();index();render();},'mem-action'));
      if(fulfilled.length)main.append(button('看看已实现的心愿',()=>{tab=3;filter='心愿';render();},'mem-action'));
      return;
    }
    if(sample)main.append(button('示例对话 · 退出示例',()=>{sample=false;reset();index();render();},'mem-sample'));
    tabs(main,labels.map((s,i)=>[i,s]),tab,i=>{tab=i;focus='';render();},'mem-tabs');
    if(tab===4){paperLink();return notebook();}
    if(tab<2){
      tabs(main,[['all','全部记忆'],['recent','短期 · 7 天'],['lasting','长期记忆']],scope,k=>{
        scope=k;focus='';days=0;expanded=false;render();
      },'mem-pills mem-horizons');
      if(scope!=='all')main.append(el('p','mem-quiet mem-rule',scope==='recent'?
        '近 7 天的对话，最近提到的话题优先。':'收藏、已确认的喜好、重要事件，以及跨 7 天、至少 3 天提到的话题。'));
    }
    const toolbar=el('div','mem-filters'),input=el('input');input.type='search';input.placeholder='搜索话题或原话';input.value=search;input.setAttribute('aria-label','搜索记忆');
    const period=el('select');period.setAttribute('aria-label','时间范围');
    for(const [v,t] of [[0,'全部时间'],[7,'近 7 天'],[30,'近 30 天'],[90,'近 90 天']])period.add(new Option(t,String(v)));
    period.value=days;toolbar.append(input,period);period.hidden=tab<2&&scope==='recent';main.append(toolbar);
    const content=el('div');main.append(content);
    function refresh(){
      const key=search.trim().toLowerCase(),cutoff=Date.now()-days*86400000;
      let pool=tab<2?layers[scope]:indexed;
      if(!sample&&petRows.length&&tab!==2){
        const pets=petRows.filter(r=>tab===3||scope!=='recent'||r.sentAt>=Date.now()-7*86400000);
        pool=[...pool,...pets.map(x=>({...x,topics:x.topics.filter(t=>!muted.has(t))}))].sort((a,b)=>b.sentAt-a.sentAt);
      }
      const rows=pool.filter(r=>(period.hidden||!days||r.sentAt>=cutoff)&&(!key||[r.text,r.event,r.mood,name(r),...r.topics].join(' ').toLowerCase().includes(key)));
      content.replaceChildren();
      if(!pool.length&&tab<2){
        content.append(el('p','mem-note',scope==='recent'?'最近 7 天还没有新对话。':'还没有长期记忆。点聊天气泡旁的「···」收藏原话，就能留在这里。'),
          button('查看全部记忆',()=>{scope='all';days=0;search='';render();},'mem-action'));return;
      }
      if(!rows.length&&tab!==3){content.append(el('p','mem-note','这段时间没有找到相关的对话。'),button('清除筛选',()=>{days=0;search='';render();},'mem-action'));return;}
      const model=build(rows,pair(),focus,expanded&&tab===0?64:14);
      if(focus&&!model.sources.get(focus)?.length)focus='';
      const count=el('div','mem-count');
      count.append(el('span','',`${rows.length} 条${rows.some(x=>x.petCard)?'记忆':'对话'}`),el('span','',`${model.ranked.length} 个话题`),el('span','',`${model.events.length} 件特别的事`));
      content.append(count);
      [showGraph,showCloud,showMoods,showTimeline][tab](content,model,rows);
    }
    input.oninput=e=>{if(!e.isComposing){focus='';search=input.value;refresh();}};
    input.oncompositionend=()=>{focus='';search=input.value;refresh();};
    period.onchange=()=>{focus='';days=Number(period.value);refresh();};refresh();
  }
  function render(keep=false){
    const y=scroll.scrollTop;notice.textContent='';main.replaceChildren();
    q('[data-back]').setAttribute('aria-label',page||focus||sample?'返回':'返回聊天');
    q('#mem-title').textContent=page==='source'?'那一刻的对话':page==='settings'?'整理记忆':page==='morning'?'早安小报':'我们的记忆';
    q('[data-manage]').hidden=!!page||sample;
    if(page==='source')sourceView();else if(page==='settings')settings();else if(page==='morning')paper();else view();
    scroll.scrollTop=keep?y:0;
  }
  q('[data-manage]').onclick=()=>{if(!busy){page='settings';render();}};
  q('[data-back]').onclick=back;
  dialog.oncancel=e=>{e.preventDefault();back();};
  dialog.onclose=()=>{epoch++;busy=false;main.replaceChildren();notice.textContent='';};
  return {
    open(id,target=''){sample=false;reset();page=target;paperDay='';if(!dialog.open)dialog.showModal();load(id);},
    invalidate(ids){
      if(!token)for(const key of [localKey,localKey+'.likes']){
        try{const obj=JSON.parse(localStorage.getItem(key))||{};for(const id of ids)delete obj[id];localStorage.setItem(key,JSON.stringify(obj));}catch{}
      }
      epoch++;messages=[];data=plain();indexed=[];busy=false;reset();
      if(dialog.open){sample=false;load();}
    },
    incoming(id){
      if(!dialog.open||busy||sample||id<=(messages.at(-1)?.id||0))return;
      notice.replaceChildren(button('有新消息 · 更新记忆',()=>{reset();load();}));
    },
    close(){if(dialog.open)dialog.close();messages=[];data=plain();indexed=[];layers=null;}
  };
}
