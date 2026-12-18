const DEFAULT_CALICO='三花';
const calicoName=pair=>pair?.chat?.calico?.name||DEFAULT_CALICO;
async function calicoApi(token,path='',data){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
  try{
    const res=await fetch('/api/calico'+path,{method:data?'POST':'GET',cache:'no-store',signal:ctrl.signal,
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:data&&JSON.stringify(data)});
    if(!res.ok)throw Error(res.status===409?'changed':'error');
    return await res.json();
  }finally{clearTimeout(timer);}
}
function calicoArt(pose){const img=new Image();img.src=`light/cat-${pose}.webp`;img.alt='';return img;}
function mountCalico({token,log,nearEnd,bottom,markRead,clearWarm,mention,rename}){
  const {el,button}=Tables,dialog=document.getElementById('calico'),body=dialog.querySelector('.cc-body');
  const status=dialog.querySelector('.cc-status'),opener=document.getElementById('chat-calico');
  let pair,stamp,timer,version=0,saving=false;
  const editor=dialog.querySelector('.cc-rename'),field=editor.querySelector('input'),hint=editor.querySelector('[role=status]');
  const save=editor.querySelector('[type=submit]');
  let nickname=DEFAULT_CALICO,nameRev=0,editingRev=0;
  function tag(){return el('span','cc-nick',nickname);}
  function named(node,before='',after=''){
    node.append(before,tag(),after);return node;
  }
  function applyName(info){
    if(!info?.name||info.nameRev<nameRev)return;
    nameRev=info.nameRev;
    if(nickname===info.name)return;
    nickname=info.name;
    opener.querySelector('span').textContent=nickname;
    opener.setAttribute('aria-label',nickname+'助手');
    dialog.querySelector('#cc-title').textContent=nickname+'的小桌';
    for(const root of [body,log])for(const node of root.querySelectorAll('.cc-nick'))node.textContent=nickname;
    rename(nickname);
  }
  function editName(){
    editingRev=nameRev;field.value=nickname;hint.textContent='';
    editor.hidden=false;body.hidden=true;field.focus();field.select();
  }
  function closeEditor(){editor.hidden=true;body.hidden=false;}
  editor.querySelector('[data-cancel-name]').onclick=closeEditor;
  field.oninput=()=>{hint.textContent='';};
  editor.querySelector('[data-default]').onclick=()=>{hint.textContent='';field.value=DEFAULT_CALICO;field.focus();};
  editor.onsubmit=async e=>{
    e.preventDefault();if(save.disabled)return;
    const name=field.value.trim();
    if(!/^[a-zA-Z0-9\u3400-\u4dbf\u4e00-\u9fff]{1,8}$/.test(name)){
      hint.textContent='请输入 1～8 个汉字、英文字母或数字。';field.focus();return;
    }
    save.disabled=true;field.readOnly=true;hint.textContent='正在保存…';
    editor.querySelector('[data-default]').disabled=true;
    const requestRev=editingRev;
    try{
      const result=await calicoApi(token,'',{op:'rename',name,nameRev:requestRev});
      applyName(result);
      if(!editor.hidden&&field.value.trim()===name&&requestRev===editingRev)closeEditor();
    }catch(e){
      if(e.message==='changed'){
        editingRev=nameRev;
        hint.textContent='对方刚修改了名字，请核对上方的新名字后再保存。';
      }else hint.textContent='没有保存成功，请再试一次。';
    }finally{
      save.disabled=false;field.readOnly=false;
      editor.querySelector('[data-default]').disabled=false;
    }
  };
  const md=window.markdownit?.({html:false,linkify:true});
  function link(url){
    let dest;try{dest=new URL(url);}catch{return el('span');}
    if(!['http:','https:'].includes(dest.protocol)||dest.username||dest.password)return el('span');
    const a=el('a');a.href=dest.href;a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function copyButton(label,value,success='已复制'){
    const copy=button(label,async()=>{
      try{await navigator.clipboard.writeText(value);copy.textContent=success;}
      catch{copy.textContent='请长按复制';}
      setTimeout(()=>copy.textContent=label,2400);
    });
    return copy;
  }
  // Build a small set of DOM elements from tokens. Never load remote images
  // or interpret model text, code samples or arbitrary attributes as HTML.
  const tags=new Set('p h1 h2 h3 h4 h5 h6 strong em s ol ul li blockquote table thead tbody tr th td a'.split(' '));
  function renderTokens(parent,tokens){
    let node=parent;
    for(const t of tokens){
      if(t.hidden)continue;
      if(t.type==='inline')renderTokens(node,t.children);
      else if(t.type==='text')writeMessage(node,t.content);
      else if(t.type==='softbreak'||t.type==='hardbreak')node.append(el('br'));
      else if(t.type==='hr')node.append(el('hr'));
      else if(t.type==='code_inline')node.append(el('code','',t.content));
      else if(t.type==='image'){
        const a=link(t.attrGet('src'));a.textContent=t.content||'查看图片';node.append(a);
      }else if(t.type==='fence'||t.type==='code_block'){
        const block=el('div','cc-code'),bar=el('div'),pre=el('pre');
        bar.append(el('span','',t.info.trim().split(/\s+/)[0]||'代码'),copyButton('复制代码',t.content));
        pre.append(el('code','',t.content));block.append(bar,pre);node.append(block);
      }else if(tags.has(t.tag)&&t.nesting===1){
        const child=t.tag==='a'?link(t.attrGet('href')):el(t.tag);
        if(t.tag==='ol'&&t.attrGet('start'))child.start=Number(t.attrGet('start'));
        if(t.tag==='th'||t.tag==='td'){
          const align=t.attrGet('style')?.match(/^text-align:(left|right|center)$/);
          if(align)child.style.textAlign=align[1];
        }
        if(t.tag==='table'){
          const scroll=el('div','cc-table');scroll.append(child);node.append(scroll);
        }else node.append(child);
        node=child;
      }else if(tags.has(t.tag)&&t.nesting===-1){
        node=t.tag==='table'?node.parentElement.parentElement:node.parentElement;
      }
    }
  }
  function article(card,r){
    const text=el('div','cc-article'),actions=el('div','cc-actions');
    try{if(md)renderTokens(text,md.parse(r.text,{}));}
    catch{text.replaceChildren();}
    if(!text.hasChildNodes())text.append(el('p','',r.text));
    card.append(text);
    if(r.text.length<=120&&!r.links?.length&&r.text.split('\n').length<=9)return;
    if(r.text.length>320||r.text.split('\n').length>9){
      const toggle=button('阅读全文',()=>{
        const folded=text.classList.toggle('cc-folded');
        toggle.textContent=folded?'阅读全文':'收起';
        toggle.setAttribute('aria-expanded',String(!folded));
        const history=log.closest('.chat-history');
        history.scrollTop+=card.getBoundingClientRect().top-history.getBoundingClientRect().top-8;
      });
      text.classList.add('cc-folded');toggle.setAttribute('aria-expanded','false');actions.append(toggle);
    }
    const refs=(r.links||[]).map((s,i)=>`[${i+1}] ${s.title} ${s.url}`);
    actions.append(copyButton('复制全文',[r.text,...refs].join('\n\n'),refs.length?'已复制含来源':'已复制'));
    card.append(actions);
  }
  function reply(r){
    const wrap=el('div','cc-reply'),card=el('div');wrap.dataset.calico=r.id;wrap.dataset.stamp=r.stamp;
    const vision=r.kind==='vision'||r.kind==='vision_web';
    const pose=vision?'work':({task:'chores',search:'work',record:'game'}[r.kind]||'idle');
    wrap.append(calicoArt(pose),card);
    const label=vision?'识图':r.kind==='task'?'任务':r.kind==='record'?'约定簿战绩':'助手';
    const webLabel={searched:'已联网',unused:'未使用搜索',failed:'搜索失败'}[r.webStatus];
    const status=webLabel?(vision?'识图 · ':'')+webLabel:r.links?.length?'联网搜索':label;
    card.append(named(el('strong'),'',' · '+status));
    if(r.pending){
      wrap.classList.add('cc-thinking');card.append(r.kind==='search'?el('p','','DeepSeek 正在处理问题…'):named(el('p'),'',vision?'正在看图…':'正在想…'));
      schedule();return wrap;
    }
    if(r.evidence&&!r.failed){
      const {recent,lasting,games}=r.evidence;
      const used=[recent&&`近期 ${recent} 条`,lasting&&`长期 ${lasting} 条`,games&&`战绩 ${games} 局`].filter(Boolean);
      if(used.length)card.append(el('small','cc-evidence','参考了 '+used.join(' · ')));
    }
    if(r.kind==='record')card.append(el('p','',r.text));
    else if(!r.steps&&!r.failed)article(card,r);
    else{const text=el('p');writeMessage(text,r.text);card.append(text);}
    if(r.steps){
      wrap.classList.add('cc-task');
      card.append(button(`查看清单 · ${r.done.filter(Boolean).length}/${r.steps.length} ›`,()=>show(r.id)));
    }
    if(r.links?.length){
      const sources=el('details','cc-sources');
      sources.append(el('summary','',`查看来源 · ${r.links.length} 篇`));
      r.links.forEach((item,i)=>{
        const a=link(item.url);a.textContent=`[${i+1}] ${item.title}`;sources.append(a);
        if(item.publisher)sources.append(el('small','',[item.publisher,item.published].filter(Boolean).join(' · ')));
        if(item.snippet)sources.append(el('small','',item.snippet));
      });
      card.append(sources);
    }
    return wrap;
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(refresh,1700);}
  function update(rows){
    const atEnd=nearEnd();let changed=false;
    for(const r of rows){
      const node=log.querySelector(`[data-calico="${r.id}"]`);
      if(node&&node.dataset.stamp<r.stamp){node.replaceWith(reply(r));changed=true;}
    }
    if(changed&&atEnd)bottom();
  }
  async function refresh(includeTasks=false){
    const ids=[...log.querySelectorAll(includeTasks?'.cc-thinking,.cc-task':'.cc-thinking')].map(n=>n.dataset.calico).slice(-40);
    if(!ids.length)return;
    try{if(!document.hidden)update(await calicoApi(token,'?ids='+ids.join(',')));}
    catch{}finally{if(log.querySelector('.cc-thinking'))schedule();}
  }
  function taskCard(r){
    const card=el('div','cc-list'),done=r.done.filter(Boolean).length;
    card.dataset.task=r.id;card.append(el('small','',`一起完成 · ${done}/${r.steps.length}`),el('strong','',r.title));
    r.steps.forEach((step,k)=>{
      const who=r.done[k],b=button('',()=>tasks({id:r.id,step:k,stamp:r.stamp}));
      b.append(el('i','',who?'✓':''),el('span','',step));
      if(who)b.append(el('small','',pair[who].name));
      b.setAttribute('aria-pressed',String(!!who));card.append(b);
    });return card;
  }
  async function tasks(cmd,target){
    if(!dialog.open||saving)return;
    const seq=++version;if(cmd)saving=true;
    try{
      const rows=await calicoApi(token,'',cmd);if(seq!==version)return;
      update(rows);status.textContent='';const list=body.querySelector('.cc-tasks');
      list.replaceChildren(...rows.map(taskCard));
      if(!rows.length)list.append(named(el('p'),'还没有清单。试试「@',' 任务 买菜、做饭、洗碗」。'));
      if(target)list.querySelector(`[data-task="${target}"]`)?.scrollIntoView({block:'center'});
    }catch(e){
      if(seq!==version)return;
      if(e.message==='changed'){saving=false;await tasks();status.textContent='另一台设备刚更新了清单。';}
      else status.replaceChildren(button('暂时没连上，点我刷新',()=>tasks()));
    }finally{if(cmd)saving=false;}
  }
  function show(target){
    status.textContent='';body.replaceChildren();
    const hero=el('div','cc-hero'),copy=el('div');
    closeEditor();
    const intro=el('div','cc-intro');
    intro.append(named(el('strong'),'你好，我是'),button('改名',editName));
    copy.append(intro,el('p','','输入 @ 让我写文章、查资料、分析问题，也可以发图或引用图片提问。'));
    hero.append(copy,calicoArt('idle'));
    const tools=el('div','cc-tools');
    for(const [name,icon,cmd] of [['','miss',''],['记任务','chores','任务 ']]){
      const b=button('',()=>{dialog.close();mention(cmd);});
      b.append(calicoArt(icon),name?el('b','',name):named(el('b'),'@'));tools.append(b);
    }
    const settings=button('连接聊天记忆 · 设置早安小报  ›',()=>{
      dialog.close();window.dispatchEvent(new Event('open-memory-settings'));
    });
    settings.className='cc-memory';
    body.append(hero,tools,settings,named(el('p','cc-note'),'可以接着最近 4 次 @',' 的文字问答追问。问「上次游戏谁赢了」会直接查约定簿。双方连接后，普通问答会参考近期对话、长期记忆和相关战绩。联网搜索和识图不附加这些记忆。'),el('h3','','一起做的事'),el('div','cc-tasks','正在翻找清单…'));
    if(!dialog.open)dialog.showModal();body.scrollTop=0;tasks(null,target);
  }
  opener.hidden=!token;opener.onclick=()=>show();
  dialog.querySelector('.cc-head button').onclick=()=>dialog.close();
  dialog.onclose=()=>{version++;markRead();};
  function sync(next){
    pair=next;const info=next.chat?.calico;if(!info)return;
    applyName(info);
    if(stamp===info.stamp)return;
    stamp=info.stamp;clearWarm();refresh(true);
    if(dialog.open)tasks();
  }
  return {reply,sync};
}

function mountCalicoMarket({token,area,sound,active,enter,back,render}){
  const {el,button,line,row}=Tables;
  let pair,room,rooms,previous,pending=false,again=false,timer,confirm=false,error='',selected=false;
  let world='island',days=Market.startDays[0],level='smart',local={};
  const here=()=>active()&&!area.hidden;
  const current=()=>rooms?.[room]?.game;
  const name=role=>role==='bot'?calicoName(pair):pair[role].name;
  // The rules engine stores the original bot label in receipts, including
  // older saves. Localize only those generated strings, never the saved game.
  function displayGame(g){
    if(!g||name('bot')===DEFAULT_CALICO)return g;
    const label=text=>text.replaceAll(DEFAULT_CALICO,name('bot'));
    return {...g,notes:g.notes.map(label),album:g.album.map(card=>({...card,label:label(card.label)})),
      result:g.result&&{...g.result,why:label(g.result.why)}};
  }
  async function request(cmd){
    if(token)return calicoApi(token,'/game',cmd);
    const key='capp.calico.market.'+pair.me;
    try{local[key]??=JSON.parse(localStorage.getItem(key));}catch{}
    const old=local[key]||{rev:0,game:null};
    if(cmd){
      const game=CalicoGames.act(old.game,pair.me,room,cmd);
      local[key]={rev:old.rev+1,game};
      try{localStorage.setItem(key,JSON.stringify(local[key]));}catch{}
    }
    const {rev,game}=local[key]||old;
    return {[pair.me]:{rev,game:CalicoGames.view(game)}};
  }
  async function load(op,v){
    if(!here())return;
    if(pending){if(!op)again=true;return;}
    const old=current(),oldRev=rooms?.[room]?.rev,origin=room;
    const cmd=op?{op,v,room,rev:oldRev,world,days,level}:null;
    pending=true;error='';let repaint=false;
    try{
      const next=await request(cmd);
      if(origin!==room){again=true;return;}
      rooms=next;
      if(op==='start'||op==='join'||(old?.waiting&&old.id===current()?.id))selected=!current()?.waiting;
      if(!current())selected=false;
      if(oldRev===rooms[room].rev&&!op&&!area.querySelector('.cc-error'))return;
      confirm=false;repaint=true;
      if(here()&&old&&current()&&old.id===current().id){
        previous=old;
        if(MarketFX.fresh(current(),old))sound.change(old,current(),current().players.indexOf(pair.me));
      }
    }catch(e){
      if(e.message==='changed')again=true;
      else {error='没能同步商街进度，请重新连接。';repaint=true;}
    }finally{
      pending=false;
      if(here()&&repaint)render();
      if(again){again=false;load();}
    }
  }
  function setup(){
    const hero=el('div','cc-hero'),copy=el('div');
    copy.append(el('strong','',`和${name('bot')}逛商街`),el('p','','独立存档 · 不影响双人对局和奖惩'));
    hero.append(copy,calicoArt('game'));area.append(hero);
    if(!rooms){area.append(line('正在找回商街…'));return;}
    const pane=el('div','cc-config');area.append(pane);
    function select(label,values,value,change){
      const group=el('div','cc-options');
      group.setAttribute('aria-label',label);
      for(const [k,t] of values){
        const b=button(t,()=>{if(!pending){change(k);confirm=false;render();}});
        b.setAttribute('aria-pressed',String(k===value));group.append(b);
      }
      pane.append(group);
    }
    select('陪玩人数',[[pair.me,`1+1 · 我和${name('bot')}`],...(token?[['pair','2+1 · 三人赛']]:[])],room,k=>room=k);
    if(!token)pane.append(line('配对后可邀请另一位加入 2+1。'));
    const g=displayGame(current());
    if(g&&!g.result){
      const join=g.waiting&&pair.me!==g.players[0];
      pane.append(el('strong','',`${Market.forGame(g).world.name} · 第 ${Math.ceil(g.step/g.players.length)} / ${g.days} 天`),
        line(g.waiting?join?`${name(g.players[0])} 和${name('bot')}在等你加入。`:`邀请已发出，等对方从游乐场的「${name('bot')}陪玩」加入。`:`轮到${name(g.players[g.turn])}了`));
      if(!g.waiting||join)pane.append(button(join?'加入三人赛':'继续陪玩',()=>{if(join)load('join');else{selected=true;render();}},'a-primary'));
      pane.append(button(g.waiting?(join?'婉拒邀请':'取消邀请'):'结束本局',()=>{confirm=true;render();},'a-plain'));
      return;
    }
    if(g)pane.append(button(`${Market.forGame(g).canExtend(g)?'原局续营':'上局'} · ${g.result.why} ›`,()=>{selected=true;render();},'a-plain'));
    pane.append(el('strong','','挑一座商街'));
    const maps=el('div','cc-maps');
    for(const w of Market.worlds){
      const b=button('',()=>{world=w.id;render();});b.dataset.world=w.id;
      b.setAttribute('aria-pressed',String(world===w.id));
      b.append(marketModel(Market.forGame({world:w.id}).map.find(t=>t.kind==='shop'),3),el('b','',w.name));maps.append(b);
    }
    pane.append(maps,line(Market.forGame({world}).world.feature));
    select('天数',Market.startDays.map(n=>[n,n+' 天']),days,k=>days=k);
    select('难度',[['easy','悠闲'+name('bot')],['smart','精明店长']],level,k=>level=k);
    pane.append(line(room==='pair'?'发起者先走，另一位加入后开局。三家各自经营，按净资产比高低。':`你先走。${name('bot')}也要掷骰、交租、经营店铺，按净资产比高低。`),
      button(room==='pair'?'邀请'+name(pair.me==='cat'?'dog':'cat')+'加入':`和${name('bot')}开一局`,()=>load('start'),'a-primary'));
  }
  function draw(){
    clearTimeout(timer);
    const g=displayGame(current()),old=previous;previous=null;
    const bar=el('div','a-bar');
    bar.append(button(selected?'‹ 陪玩':'‹ 游乐场',()=>{
      if(selected){selected=false;confirm=false;render();}else back();
    },'a-plain'),el('h3','',g&&selected?`${Market.forGame(g).world.name} · ${Math.ceil(g.step/g.players.length)}/${g.days} 天`:`爪印商街 · ${name('bot')}陪玩`));
    area.append(bar);
    if(error){area.append(button(error+' 点此刷新',()=>load(),'a-choice cc-error'));return;}
    if(g&&confirm){area.append(el('div','a-warning','结束后无法恢复这局进度。'),row(button('继续保留',()=>{confirm=false;render();},'a-choice'),button('确认结束',()=>load('leave'),'a-primary')));return;}
    if(!selected||!g||g.waiting){setup();return;}
    const names=g.players.map(name),me=g.players.indexOf(pair.me),bot=g.players[g.turn]==='bot';
    if(!g.result)bar.append(button('结束',()=>{confirm=true;render();},'a-plain'));
    function scores(state){
      const panel=el('div','a-score cc-scores');panel.dataset.kind='market';panel.dataset.count=names.length;
      names.forEach((label,p)=>{
        const side=el('div',`a-side p${p}`),copy=el('div');
        if(!state.result&&p===state.turn)side.classList.add('active');
        copy.append(el('strong','',label+(state.surge[p]?' ↑':'')),el('small','',`现金 ${state.cash[p]}\n净值 ${state.score[p]}`));
        side.append(MarketFX.pet(g,p),copy);panel.append(side);
      });return panel;
    }
    const touring=MarketFX.animating(g,old),score=scores(touring?old:g),turn=el('div','a-turn');
    const text=me===g.turn?'轮到你啦':bot?name('bot')+'在盘算…':`等${names[g.turn]}行动`;
    turn.append(el('strong','',touring?'商街结算中…':text),line(`${names.length-1}+1 · ${g.difficulty==='easy'?'悠闲'+name('bot'):'精明店长'}`));
    area.append(score,turn);
    if(g.result&&!touring){
      const block=el('div','a-finish');
      block.append(el('strong','',g.result.winner==='tie'?'平分秋色':names[g.result.winner]+'赢啦！'),line(g.result.why));
      if(Market.forGame(g).canExtend(g))block.append(marketContinuation(g,names,n=>load('extend',n)));
      block.append(button('再来一局',()=>{selected=false;render();},'a-plain'));
      turn.replaceWith(block);
    }
    const pad=el('div','a-pad');pad.dataset.kind='market';pad.dataset.first=0;
    Tables.draw.market({g,previous:old,pad,me,names,sound,scorePanel:score,playable:!g.result&&me===g.turn,move:v=>load('move',v),onLand(){
      if(!pad.isConnected||!here())return;
      if(touring&&g.result){render();return;}
      if(touring){score.replaceWith(scores(g));turn.firstChild.textContent=text;}
      if(!g.result&&bot)timer=setTimeout(()=>{if(pad.isConnected&&here()&&!document.hidden)load('bot');},g.phase==='letter'?1400:850);
    }});
    area.append(pad);
  }
  function open(selectedWorld){
    clearTimeout(timer);room=token&&pair.chat?.calico?.invite?'pair':pair.me;
    if(selectedWorld)world=selectedWorld;
    previous=null;rooms=null;confirm=selected=false;error='';enter();load();
  }
  function sync(next){
    const changed=pair?.me!==next.me;pair=next;
    if(!here())return;
    if(changed){room=pair.me;rooms=null;selected=false;render();load();return;}
    const info=next.chat?.calico;
    if(info&&rooms&&(info.rev>rooms.pair.rev||info.solo>rooms[pair.me].rev))load();
  }
  document.addEventListener('visibilitychange',()=>{if(here()&&!document.hidden){render();load();}});
  return {open,draw,sync,refresh:()=>load()};
}
