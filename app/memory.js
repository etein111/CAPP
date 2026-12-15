function mountMemory({token,store,avatar,pair,row}) {
  const dialog=document.getElementById('memory'),q=s=>dialog.querySelector(s);
  const main=q('.mem-main'),scroll=q('.mem-scroll'),notice=q('[data-alert]');
  const {entry,build,topicId,moods}=MemoryIndex;
  const localKey='capp.chat.memory.local.v1';
  const labels=['图谱','词云','心情','时光轴'];
  const tint=['rose','sage','gold','blue','lilac'];
  const plain=()=>({marks:{},notes:{},pending:0,processed:0});
  let messages=[],data=plain(),indexed=[],sample=false,example=[],epoch=0,busy=false;
  let tab=0,days=0,search='',focus='',page='',current,backTo='',offset=0,filter='全部',expanded=false;
  const cache=new WeakMap();
  function el(tag,cls='',text=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
  }
  function button(label,fn,cls=''){
    const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;
  }
  function image(role){const img=new Image();img.src=avatar(role);img.alt='';return img;}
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
      [0,'dog','今天练字很开心，想给你写封信'],[0,'cat','好想你，期待下次见面[爱心]']
    ];
    return lines.map(([days,sender,text],i)=>({id:i+1,sender,text,sentAt:Date.now()-days*86400000-(lines.length-i)*60000}));
  }
  async function api(cmd,after) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),cmd?.op==='organize'?65000:15000);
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
      const signature=JSON.stringify([note,mark]),prev=cache.get(m);
      if(prev?.signature===signature)return prev.row;
      const row=entry(m,note,mark);cache.set(m,{signature,row});return row;
    }).reverse();
  }
  function reset(){tab=days=offset=0;search=focus=page=backTo='';filter='全部';current=null;expanded=false;}
  async function load(id){
    const owner=++epoch;
    notice.textContent='';main.replaceChildren(el('p','mem-note','正在拾起聊天里的小片段…'));
    busy=true;
    try{
      if(token){const next=await api();if(epoch!==owner)return;data=next;}
      else {
        data=plain();try{data.marks=JSON.parse(localStorage.getItem(localKey))||{};}catch{}
      }
      let more=true;
      while(more){
        const cursor=messages.at(-1)?.id||0;
        const part=token?await api(null,cursor):await store.memoryPage(cursor);
        if(epoch!==owner)return;
        messages.push(...part.items);more=part.more;
      }
      index();busy=false;
      if(id)context(id);else render();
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
      else {
        const marks={...data.marks};if(op==='reset')delete marks[id];else marks[id]=op;
        localStorage.setItem(localKey,JSON.stringify(marks));next={...data,marks};
      }
      if(epoch!==owner)return;
      data=next;index();busy=false;
      if(op==='hide'){page='';focus='';current=null;}
      if(op==='organize'||op==='clear')focus='';
      render();notice.textContent=({hide:'已移出记忆，原消息还在。',star:'已收藏到时光轴。',reset:'记忆已更新。',clear:'已清除 AI 整理结果。',organize:`本次整理了 ${data.added} 条消息。`})[op];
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
        destructive(card,'移出记忆','将从图谱、词云、心情和时光轴移除这条消息，并删除它的 AI 标注。原聊天会保留。',()=>update('hide',m.id));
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
  function settings(){
    const card=el('section','mem-card');
    card.append(el('strong','','DeepSeek Flash'),el('p','mem-quiet',token?'只在点整理时，把这一批已发送的文字、微信表情、消息编号和猫狗角色交给 DeepSeek。照片和草稿不发送。提炼的话题、心情和事件由两人共享。':'本机体验只在这个浏览器里整理，不会把对话传给 AI。使用双人专属链接后可连接 DeepSeek。'));
    if(token){
      card.append(el('p','',`已整理 ${data.processed} 条 · 待整理 ${data.pending} 条`));
      if(!data.ready)card.append(el('p','mem-quiet','小窝还没连接 DeepSeek。现在显示的是本地提取的内容。'));
      else if(data.batch)card.append(button(`整理最新 ${data.batch} 条`,()=>update('organize'),'mem-action'));
      else card.append(el('p','mem-quiet','没有待整理的文字。'));
      if(data.processed)destructive(card,'清除 AI 结果','两个人的 AI 标注都会清除。保留原聊天、收藏和本地提取的记忆。',()=>update('clear'));
    }
    main.append(card);
    const hidden=messages.filter(m=>data.marks[m.id]==='hide').reverse();
    const manage=el('section','mem-card');
    manage.append(el('strong','',`已移出记忆 · ${hidden.length}`),el('p','mem-quiet','移出的消息仍在聊天里，不再参与整理。点原句可以恢复。'));
    if(hidden.length)results(manage,hidden);
    main.append(manage,button('刷新记忆',()=>{reset();load();},'mem-action'));
  }
  function results(parent,items,eventMode=false){
    let count=0;
    const more=button('查看更多',add,'mem-more');
    function add(){
      more.remove();
      for(const r of items.slice(count,count+16)){
        const b=button('',()=>context(r.id),'mem-result');
        const body=el('div');
        const marker=r.star?'★ ':r.ai?'✦ ':'';
        body.append(el('small','',`${marker}${name(r)} · ${date(r.sentAt)} ${time(r.sentAt)}${r.mood?' · '+r.mood:''}`));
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
  function showGraph(parent,model){
    const chart=memoryGraph(model,focus,id=>{focus=focus===id?'':id;expanded=false;render(true);},avatar);
    const tools=el('div','mem-tools');
    const legend=el('span','mem-quiet','● 话题　✦ 事件');
    tools.append(legend);
    if(expanded||model.more)tools.append(button(expanded?'精简':'展开更多',()=>{expanded=!expanded;render(true);},'mem-expand'));
    for(const [label,title,fn] of [['−','缩小',()=>chart.zoom(.8)],['＋','放大',()=>chart.zoom(1.25)],['复位','复位',chart.reset]]){
      const b=button(label,fn);b.setAttribute('aria-label',title);tools.append(b);
    }
    parent.append(chart.stage,tools);
    if(focus&&model.sources.has(focus)){
      const items=model.sources.get(focus),title=focus.startsWith('t:')?focus.slice(2):focus.startsWith('e:')?items[0].event:pair()[focus].name;
      const section=el('section','mem-card');
      section.append(button('返回全图',()=>{focus='';render(true);},'mem-clear'),el('strong','',title),el('p','mem-quiet',`${items.length} 条相关消息 · 点开看原话`));
      results(section,items);parent.append(section);
    }else {
      parent.append(el('p','mem-quiet mem-hint','点节点看关联对话 · 可拖动、双指缩放'));
      const highlights=model.events.slice(0,2);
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
    tabs(parent,Object.keys(groups).map(k=>[k,k]),filter,k=>{filter=k;render(true);});
    if(!groups[filter].length){parent.append(el('p','mem-note','还没有这类片段。聊天气泡旁的 ··· 可以收藏消息。'));return;}
    const feed=el('section','mem-card mem-feed');
    results(feed,groups[filter],true);parent.append(feed);
  }
  function view(){
    if(!indexed.length){
      const empty=el('section','mem-empty');
      empty.append(image('cat'),el('i','','✦'),image('dog'));
      main.append(empty,el('h3','',messages.length?'记忆暂时收起来了':'你们的第一颗星，等一句话'),
        el('p','mem-note',messages.length?'在「整理」里可以恢复移出的消息。':'聊聊今天，或发张照片。你们常说的词和特别的日子会慢慢连成一张图。'),
        button('看看示例图谱',()=>{reset();sample=true;example=examples();index();render();},'mem-action'));
      return;
    }
    if(sample)main.append(button('示例对话 · 退出示例',()=>{sample=false;reset();index();render();},'mem-sample'));
    tabs(main,labels.map((s,i)=>[i,s]),tab,i=>{tab=i;focus='';render();},'mem-tabs');
    const toolbar=el('div','mem-filters'),input=el('input');input.type='search';input.placeholder='搜索话题或原话';input.value=search;input.setAttribute('aria-label','搜索记忆');
    const period=el('select');period.setAttribute('aria-label','时间范围');
    for(const [v,t] of [[0,'全部时间'],[7,'近 7 天'],[30,'近 30 天'],[90,'近 90 天']])period.add(new Option(t,String(v)));
    period.value=days;toolbar.append(input,period);main.append(toolbar);
    const content=el('div');main.append(content);
    function refresh(){
      const key=search.trim().toLowerCase(),cutoff=Date.now()-days*86400000;
      const rows=indexed.filter(r=>(!days||r.sentAt>=cutoff)&&(!key||[r.text,r.event,r.mood,name(r),...r.topics].join(' ').toLowerCase().includes(key)));
      content.replaceChildren();
      if(!rows.length){content.append(el('p','mem-note','这段时间没有找到相关的对话。'),button('清除筛选',()=>{days=0;search='';render();},'mem-action'));return;}
      const model=build(rows,pair(),focus,expanded&&tab===0?64:14);
      const count=el('div','mem-count');
      count.append(el('span','',`${rows.length} 条对话`),el('span','',`${model.ranked.length} 个话题`),el('span','',`${model.events.length} 件特别的事`));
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
    q('#mem-title').textContent=page==='source'?'那一刻的对话':page==='settings'?'整理记忆':'我们的记忆';
    q('[data-manage]').hidden=!!page||sample;
    if(page==='source')sourceView();else if(page==='settings')settings();else view();
    scroll.scrollTop=keep?y:0;
  }
  q('[data-manage]').onclick=()=>{if(!busy){page='settings';render();}};
  q('[data-back]').onclick=back;
  dialog.oncancel=e=>{e.preventDefault();back();};
  dialog.onclose=()=>{epoch++;busy=false;main.replaceChildren();notice.textContent='';};
  return {
    open(id){sample=false;reset();dialog.showModal();load(id);},
    incoming(id){
      if(!dialog.open||busy||sample||id<=(messages.at(-1)?.id||0))return;
      notice.replaceChildren(button('有新消息 · 更新记忆',()=>{reset();load();}));
    },
    close(){if(dialog.open)dialog.close();messages=[];data=plain();indexed=[];}
  };
}
