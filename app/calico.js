async function calicoApi(token,path='',data){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
  try{
    const res=await fetch('/api/calico'+path,{method:data?'POST':'GET',cache:'no-store',signal:ctrl.signal,
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:data&&JSON.stringify(data)});
    if(!res.ok)throw Error(res.status===409?'changed':'error');
    return await res.json();
  }finally{clearTimeout(timer);}
}
function openCalico(room,world){
  document.getElementById('calico').close();document.getElementById('chat').close();
  if(document.getElementById('pw-game').hidden)document.querySelector('[data-page=game]').click();
  window.dispatchEvent(new CustomEvent('calico-market',{detail:{room,world}}));
}
function calicoArt(pose){const img=new Image();img.src=`light/cat-${pose}.webp`;img.alt='';return img;}
function mountCalico({token,log,nearEnd,bottom,markRead,clearWarm,mention}){
  const {el,button}=Tables,dialog=document.getElementById('calico'),body=dialog.querySelector('.cc-body');
  const status=dialog.querySelector('.cc-status'),opener=document.getElementById('chat-calico'),invite=document.getElementById('calico-invite');
  let pair,stamp,timer,version=0,saving=false;
  function source(node,title,url){
    let dest;try{dest=new URL(url);}catch{return;}
    if(!['http:','https:'].includes(dest.protocol))return;
    const a=el('a','',title);a.href=dest.href;a.target='_blank';a.rel='noopener noreferrer';node.append(a);
  }
  function reply(r){
    const wrap=el('div','cc-reply'),card=el('div');wrap.dataset.calico=r.id;wrap.dataset.stamp=r.stamp;
    const vision=r.kind==='vision'||r.kind==='vision_web';
    const pose=vision?'work':({game:'game',task:'chores',search:'work'}[r.kind]||'idle');
    wrap.append(calicoArt(pose),card);
    card.append(el('strong','','三花 · '+({game:'陪玩',task:'任务',search:'联网搜索',chat:'小窝助手',vision:'识图',vision_web:r.links?'识图与联网搜索':'识图'}[r.kind])));
    if(r.pending){
      wrap.classList.add('cc-thinking');card.append(el('p','',vision?'三花正在看图…':r.kind==='search'?'三花正在查资料…':'三花正在想…'));
      schedule();return wrap;
    }
    const text=el('p');writeMessage(text,r.text);card.append(text);
    if(r.kind==='game'&&!r.failed)card.append(button('去爪印商街 ›',()=>openCalico(/2\s*[+＋]\s*1|三人/.test(r.request)?'pair':undefined)));
    if(r.steps){
      wrap.classList.add('cc-task');
      card.append(button(`查看清单 · ${r.done.filter(Boolean).length}/${r.steps.length} ›`,()=>show(r.id)));
    }
    if(r.links?.length){
      const sources=el('details','cc-sources');
      sources.append(el('summary','',`查看来源 · ${r.links.length} 篇`));
      r.links.forEach((item,i)=>{
        source(sources,`[${i+1}] ${item.title}`,item.url);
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
      if(!rows.length)list.append(el('p','','还没有清单。试试「@三花 任务 买菜、做饭、洗碗」。'));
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
    copy.append(el('strong','','喵，叫我三花就好'),el('p','','输入 @ 就能叫我。附上或引用图片，还可以问我图里有什么。'));
    hero.append(copy,calicoArt('idle'));
    const tools=el('div','cc-tools');
    for(const [name,icon,cmd] of [['@三花','miss',''],['记任务','chores','任务 '],['大富翁','game',null]]){
      const b=button('',()=>{dialog.close();if(cmd===null)openCalico();else mention(cmd);});
      b.append(calicoArt(icon),el('b','',name));tools.append(b);
    }
    body.append(hero,tools,el('p','cc-note','普通对话只带上最近 4 次 @三花的聊天。打开输入框上方的「联网搜索」，DeepSeek 会根据本次问题提炼关键词，通过必应查找资料并附上来源。'),el('h3','','一起做的事'),el('div','cc-tasks','正在翻找清单…'));
    if(!dialog.open)dialog.showModal();body.scrollTop=0;tasks(null,target);
  }
  opener.hidden=!token;opener.onclick=()=>show();
  dialog.querySelector('.cc-head button').onclick=()=>dialog.close();
  dialog.onclose=()=>{version++;markRead();};
  invite.onclick=()=>openCalico('pair');
  function sync(next){
    pair=next;const info=next.chat?.calico;if(!info)return;
    const game=info.invite;
    invite.hidden=!(game?.waiting&&game.host!==pair.me);
    if(!invite.hidden)invite.textContent=pair[game.host].name+' 和三花等你来玩爪印商街 · 加入 ›';
    opener.classList.toggle('cc-ping',!invite.hidden);
    if(stamp===info.stamp)return;
    stamp=info.stamp;clearWarm();refresh(true);
    if(dialog.open)tasks();
  }
  return {reply,sync};
}

function mountCalicoMarket({token,area,sound,active,enter,back,render}){
  const {el,button,line,row}=Tables;
  let pair,room,rooms,previous,pending=false,again=false,timer,confirm=false,error='',selected=false;
  let world='island',days=12,level='smart',local={};
  const here=()=>active()&&!area.hidden;
  const current=()=>rooms?.[room]?.game;
  const name=role=>role==='bot'?'三花':pair[role].name;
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
    copy.append(el('strong','','和三花逛商街'),el('p','','独立存档 · 不影响双人对局和奖惩'));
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
    select('陪玩人数',[[pair.me,'1+1 · 我和三花'],...(token?[['pair','2+1 · 三人赛']]:[])],room,k=>room=k);
    if(!token)pane.append(line('配对后可邀请另一位加入 2+1。'));
    const g=current();
    if(g&&!g.result){
      const join=g.waiting&&pair.me!==g.players[0];
      pane.append(el('strong','',`${Market.forGame(g).world.name} · 第 ${Math.ceil(g.step/g.players.length)} / ${g.days} 天`),
        line(g.waiting?join?`${name(g.players[0])} 和三花在等你加入。`:'邀请已放在对方的聊天窗口和游乐场里。':`轮到${name(g.players[g.turn])}了`));
      if(!g.waiting||join)pane.append(button(join?'加入三人赛':'继续陪玩',()=>{if(join)load('join');else{selected=true;render();}},'a-primary'));
      pane.append(button(g.waiting?(join?'婉拒邀请':'取消邀请'):'结束本局',()=>{confirm=true;render();},'a-plain'));
      return;
    }
    if(g)pane.append(button(`上局 · ${g.result.why} ›`,()=>{selected=true;render();},'a-plain'));
    pane.append(el('strong','','挑一座商街'));
    const maps=el('div','cc-maps');
    for(const w of Market.worlds){
      const b=button('',()=>{world=w.id;render();});b.dataset.world=w.id;
      b.setAttribute('aria-pressed',String(world===w.id));
      b.append(marketModel(Market.forGame({world:w.id}).map.find(t=>t.kind==='shop'),3),el('b','',w.name));maps.append(b);
    }
    pane.append(maps,line(Market.forGame({world}).world.feature));
    select('天数',[12,24,40].map(n=>[n,n+' 天']),days,k=>days=k);
    select('难度',[['easy','悠闲三花'],['smart','精明店长']],level,k=>level=k);
    pane.append(line(room==='pair'?'发起者先走，另一位加入后开局。三家各自经营，按净资产比高低。':'你先走。三花也要掷骰、交租、经营店铺，按净资产比高低。'),
      button(room==='pair'?'邀请'+name(pair.me==='cat'?'dog':'cat')+'加入':'和三花开一局',()=>load('start'),'a-primary'));
  }
  function draw(){
    clearTimeout(timer);
    const g=current(),old=previous;previous=null;
    const bar=el('div','a-bar');
    bar.append(button(selected?'‹ 陪玩':'‹ 游乐场',()=>{
      if(selected){selected=false;confirm=false;render();}else back();
    },'a-plain'),el('h3','',g&&selected?`${Market.forGame(g).world.name} · ${Math.ceil(g.step/g.players.length)}/${g.days} 天`:'爪印商街 · 三花陪玩'));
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
    const text=me===g.turn?'轮到你啦':bot?'三花在盘算…':`等${names[g.turn]}行动`;
    turn.append(el('strong','',touring?'商街结算中…':text),line(`${names.length-1}+1 · ${g.difficulty==='easy'?'悠闲三花':'精明店长'}`));
    area.append(score,turn);
    if(g.result&&!touring){
      const block=el('div','a-finish');
      block.append(el('strong','',g.result.winner==='tie'?'平分秋色':names[g.result.winner]+'赢啦！'),line(g.result.why),button('再来一局',()=>{selected=false;render();},'a-primary'));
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
  window.addEventListener('calico-market',({detail})=>{
    clearTimeout(timer);room=token&&(detail.room==='pair'||(!detail.room&&pair.chat?.calico?.invite))?'pair':pair.me;
    if(detail.world)world=detail.world;
    previous=null;rooms=null;confirm=selected=false;error='';enter();load();
  });
  function sync(next){
    const changed=pair?.me!==next.me;pair=next;
    if(!here())return;
    if(changed){room=pair.me;rooms=null;selected=false;render();load();return;}
    const info=next.chat?.calico;
    if(info&&rooms&&(info.rev>rooms.pair.rev||info.solo>rooms[pair.me].rev))load();
  }
  document.addEventListener('visibilitychange',()=>{if(here()&&!document.hidden){render();load();}});
  return {draw,sync,refresh:()=>load()};
}
