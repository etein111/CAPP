function mountLife(home,gifts,save,markReleases){
  const {el,button,row,pet}=Tables;
  const {weather,gestures,categories,places,catalog,levels,steps,level,day,timestamp,own}=Living;
  const q=s=>document.querySelector(s);
  const dock=q('#life-dock'),dialog=q('#life'),body=q('#lf-body'),status=q('#lf-status');
  const room=q('#pw-room'),letters=q('#lf-mail');
  const icons=['heart','star','coffee','letter','cloud','flower'];
  let state,l,pair,me,page,edit,dirty=false,sending=false,prevMail,previewTimer;
  const read=new Set();
  let expanded='',onlyUnread=false,draft='';
  const unreadNotes=()=>releaseNotes.filter(n=>!read.has(n.version));
  const unclaimed=()=>l.mail.filter(x=>x.from!==me&&!x.seen);
  let selected=day(Date.now()),showDone=false,tab='家具',item=0;
  const names=p=>pair[p?'dog':'cat'].name;
  const btn=(text,fn,on=false,off=false)=>{
    const b=button(text,fn,on?'lf-on':'',off);return b;
  };
  const note=t=>el('p','lf-note',t);
  const heading=t=>el('h3','',t);
  function icon(id){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 96 96');
    svg.classList.add('lf-icon');use.setAttribute('href','keepsakes.svg#'+id);svg.append(use);return svg;
  }
  function card(...children){
    const c=el('section','lf-card');c.append(...children);body.append(c);return c;
  }
  function choose(options,current,onChange){
    const r=el('div','lf-choices');
    options.forEach((s,i)=>{
      const b=btn(s,()=>onChange(i),i===current);
      b.setAttribute('aria-pressed',String(i===current));r.append(b);
    });
    return r;
  }
  function open(next,suit){
    fitting=null;edit=null;page=next;dirty=false;
    if(next==='衣柜'&&suit){
      fitting={pieces:[suit,suit,suit],pose:pair[pair.me].pose.split('-')[0]+'-idle',slot:0};
      dirty=true;
    }
    expanded='';onlyUnread=false;draft='';
    if(!dialog.open)dialog.showModal();
    render();dialog.scrollTop=0;
  }
  async function act(value,after){
    if(sending)return;
    sending=true;status.textContent='正在送往小窝…';
    const ok=await save(value);
    sending=false;
    if(!ok){
      status.textContent=q('#play-notice').textContent||'操作还没有保存，请重试。';return;
    }
    dirty=false;
    if(!dialog.open)return;
    if(after)after();else render();
  }
  function render(){
    status.textContent='';body.replaceChildren();
    q('#life-title').textContent=page==='贴贴'?'信箱':page;
    dialog.querySelector('[data-dismiss]').textContent=page==='衣柜'?'取消':'完成';
    if(edit)return editor();
    if(page==='信箱'||page==='贴贴')mailTabs();
    ({衣柜:closet,贴贴:mailbox,信箱:announcements,小铺:shop,成长:growth,日历:calendar,心愿:wishes,天空:sky})[page]();
    if(page==='信箱'||page==='贴贴')updateMail();
  }
  dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
  dialog.onclose=()=>{if(page==='衣柜')body.replaceChildren();dirty=false;edit=null;};
  body.addEventListener('input',()=>{dirty=true;});
  for(const [name,key] of [['贴贴','heart'],['衣柜','closet'],['小铺','basket'],['成长','star'],['日历','diary'],['心愿','letter']]){
    const b=btn(name,()=>open(name));b.prepend(icon(key));dock.querySelector('.lf-tools').append(b);
  }
  dock.querySelectorAll('[data-life]').forEach(b=>b.onclick=()=>open(b.dataset.life));
  letters.onclick=()=>open(unclaimed().length?'贴贴':'信箱');
  let fitting;
  function closet(){
    const pose=pair[pair.me].pose,profiles=petProfiles[pose.split('-')[0]];
    if(!fitting||!dirty)fitting={pieces:Living.look(l,me),pose:fitting?.pose||pose,slot:fitting?.slot||0};
    if(!profiles.some(([id])=>id===fitting.pose))fitting.pose=pose;
    const pet=pose.split('-')[0];
    const f=fitting,view=el('div','closet-stage'),img=new Image(),label=el('strong');
    const controls=el('div','closet-controls');
    const shift=n=>{
      const i=profiles.findIndex(a=>a[0]===f.pose);
      f.pose=profiles[(i+n+profiles.length)%profiles.length][0];preview();
    };
    const back=btn('‹',()=>shift(-1)),next=btn('›',()=>shift(1));
    back.setAttribute('aria-label','上一个动作');next.setAttribute('aria-label','下一个动作');
    img.alt='';view.append(back,img,next,label);body.append(view,controls);
    function preview(){
      const full=ThemeSkins.full(f.pose,f.pieces[1]);
      label.textContent=full?'全身展示 · 空闲':'试穿 · '+profiles.find(a=>a[0]===f.pose)[1];
      view.dataset.theme=f.pieces[1];
      img.src=`motion/${f.pose}.webp`;
      Wardrobe.preview(img,f.pose,f.pieces);
    }
    function options(){
      const update=()=>{dirty=true;options();preview()};
      const tabs=choose(['套装','头饰','衣服','特效'],f.slot,i=>{f.slot=i;options()});
      const grid=el('div','closet-grid');controls.replaceChildren(tabs,grid);
      const items=[...Living.outfits];
      if(f.slot===me+1&&state.collection.includes(me))items[4]=me?'薄荷围巾':'草莓帽';
      for(const i of [...items.keys()].sort((a,b)=>Number(b>=5)-Number(a>=5))){
        const name=ThemeSkins.details[i]?.[f.slot]||items[i];
        if(!name)continue;
        const locked=!Station.unlocked(state,i);
        const on=f.slot?f.pieces[f.slot-1]===i:f.pieces.every(k=>k===i);
        const b=btn((locked?'试穿 · ':'')+(i?name:(f.slot?'取下':'原装')),()=>{
          if(f.slot)f.pieces[f.slot-1]=i;else f.pieces.fill(i);
          if(i>=5&&(!f.slot||f.slot===2))f.pose=pet+'-idle';
          update();
        },on);
        b.setAttribute('aria-pressed',String(on));
        if(i>=5){
          b.classList.add('theme-card');b.dataset.theme=i;
          b.prepend(Wardrobe.sample(pet,i));
        }else b.prepend(el('i','swatch tone-'+i));
        grid.append(b);
      }
      const matched=f.pieces[0]&&f.pieces[0]===f.pieces[1]&&Living.look(l,1-me).slice(0,2).every(i=>i===f.pieces[0]);
      const locked=f.pieces.find(i=>!Station.unlocked(state,i));
      const save=locked?btn('去惊喜站开套装',()=>{
        dialog.close();q('[data-page="box"]').click();
        window.dispatchEvent(new CustomEvent('show-suit',{detail:locked}));
      },true):btn('穿去小窝',()=>act(['dress',me,...f.pieces],()=>dialog.close()),true);
      save.classList.add('closet-save');
      controls.append(note(matched?'♡ 和对方穿成一对啦！':(ThemeSkins.details[f.pieces[1]]?.[4]||'切换动作只做预览，穿搭会跟随你的状态。')),save);
    }
    options();preview();
  }
  const themes=[['','跟随北京时间'],['day','樱花小院'],['rain','绣球听雨'],['snow','暖冬可可'],['dusk','枫糖黄昏'],['night','月亮与萤火']];
  const skyButton=q('[data-life="天空"]'),plan=room.querySelector('.floorplan');
  function automatic(now){
    const local=new Date(now+28800000),hour=local.getUTCHours();
    if(hour<6||hour>=20)return 5;
    if(hour>=17)return 4;
    return [1,1,2,1,2,1,3][local.getUTCDay()];
  }
  function sky(){
    const grid=el('div','sky-choices');
    weather.forEach((name,i)=>{
      const b=btn('',()=>act(['weather',i],()=>dialog.close()),l.weather===i);
      b.setAttribute('aria-pressed',String(l.weather===i));
      const preview=el('span','sky-preview');
      for(const key of i?[themes[i][0]]:['day','dusk','night']){
        const img=new Image();img.alt='';img.src=`weather/${key}-thumb.webp`;preview.append(img);
      }
      b.append(preview,el('b','',name),el('small','',themes[i][1]));grid.append(b);
    });
    card(heading('给小窝换一片天空'),note('选好后，两个人的房间和庭院会一起变换。'),grid);
  }
  // Anchor the moving details to the glass and garden in the 1024 × 1536 artwork.
  const panes=[[224,67,139,49],[69,488,65,59],[305,488,49,49],[246,858,74,63],[660,851,133,73],[678,24,317,711]];
  function outside(){
    const layer=el('div','sky-outside');
    for(const [x,y,w,h] of panes){
      const pane=el('i');
      Object.assign(pane.style,{left:x/1024*100+'%',top:y/1536*100+'%',width:w/1024*100+'%',height:h/1536*100+'%'});
      layer.append(pane);
    }
    return layer;
  }
  const glass=outside();plan.append(glass);
  let pending;
  async function changeScene(key){
    if(key===pending?.key)return;
    pending=null;
    if(key===room.dataset.sky)return;
    if(!room.dataset.sky)plan.style.background=`url(weather/${key}-thumb.webp) center/cover`;
    const img=new Image();img.alt='';img.src=`weather/${key}.webp`;
    pending={img,key};
    try{await img.decode()}
    catch{
      if(pending?.img!==img)return;
      pending=null;

      skyButton.textContent='重选天气 ›';return;
    }
    if(pending?.img!==img)return;
    pending=null;
    const old=plan.querySelector('img:last-of-type');
    plan.insertBefore(img,glass);plan.style.background='';
    room.dataset.sky=key;room.style.setProperty('--garden',`url("${img.src}")`);
    if(old&&!room.classList.contains('is-still')){
      const fade=img.animate([{opacity:0},{opacity:1}],{duration:530,easing:'ease-in-out'});
      fade.onfinish=()=>old.remove();
    }else old?.remove();
  }
  function ambient(){
    if(!l)return;
    const now=Date.now(),type=l.weather||automatic(now);
    skyButton.textContent=['','☀ ','☂ ','❄ ','☼ ','☾ '][type]+weather[type]+' ›';
    changeScene(themes[type][0]);
    const future=l.events.map(e=>({...e,ts:timestamp(e.date,e.time)})).filter(e=>e.ts>=now).sort((a,b)=>a.ts-b.ts);
    const next=future.find(e=>!e.category)||future[0];
    const diff=next?.ts-now,mins=Math.ceil(diff/60000);
    const left=mins>=1440?`${Math.floor(mins/1440)} 天 ${Math.floor(mins%1440/60)} 时`:
      `${Math.floor(mins/60)} 时 ${mins%60} 分`;
    q('[data-life="日历"]').textContent=next?`距${next.category?next.title:'见面'} ${left} ›`:'约好下次见面 ›';
  }
  setInterval(ambient,30000);
  document.addEventListener('visibilitychange',ambient);
  function animate(m){
    clearTimeout(previewTimer);
    room.querySelector('.lf-reaction')?.remove();
    const reaction=el('div','lf-reaction'),who=1-m.from;
    reaction.dataset.type=m.type;
    if(m.type===0){
      reaction.append(pet(0),icon('heart'),pet(1));
      room.querySelector('.home-viewport').append(reaction);
    }else{
      reaction.append(icon(icons[m.type]));
      room.querySelector(who?'.pup':'.kitty').append(reaction);
    }
    previewTimer=setTimeout(()=>reaction.remove(),3600);
  }
  const pairLine=()=>{
    const a=pair.cat.pose.split('-')[1],b=pair.dog.pose.split('-')[1];
    if(a==='miss'&&b==='miss')return '原来刚刚，你也在想我。抱一下吧！';
    const other=me?a:b;
    const prompts={
      miss:'对方正在想你，回一个隔空抱抱吧。',
      chores:'对方在忙家务，给今天的小小劳动家送朵花吧。',
      shopping:'逛到什么好东西了？留张便签问问吧。',
      drowsy:'已经开始打盹啦，轻轻帮对方盖个被子吧。',
      subway:'地铁里挤不挤？留句「到家告诉我」吧。',
      workout:'对方正在撸铁，留句「最后一组，我陪你数！」吧。',
      cold:'对方有点冷，送杯热咖啡暖暖手吧。'
    };
    if(prompts[other])return prompts[other];
    if((me?b:a)==='miss')return '把「我在想你」装进一张小便签吧。';
    if(a==='sleep'&&b==='sleep')return '一起睡着了，晚安留在枕头边。';
    if(a==='idle'&&b==='idle')return '都空闲，来一个隔空抱抱吧。';
    if(a==='hotpot'&&b==='hotpot')return '隔着两口锅，也想把第一颗丸子夹给你。';
    if(a==='lesson'&&b==='lesson')return '偷偷传张小纸条，约好下课见。';
    if(a==='outing'&&b==='outing')return '各自拍一张今天最喜欢的风景，回来交换吧。';
    if((me?a:b)==='outing')return '等你玩回来，想听听今天的趣事。';
    if((me?a:b)==='lesson')return '给下课的你留一句悄悄话。';
    if((me?a:b)==='hotpot')return '今天吃的是什么锅底呀？';
    if(a==='work'&&['school','calligraphy'].includes(b))return '一起专注，咖啡放在手边。';
    if(a==='cook'&&b==='eat'||b==='cook'&&a==='eat')return '一个掌勺，一个尝味，刚刚好。';
    return pair[me?'cat':'dog'].pose.endsWith('sleep')?'对方已经睡着，留张醒来看得到的便签吧。':'从这里送去一点想念。';
  };
  function mailPreview(){
    const personal=unclaimed(),news=unreadNotes(),count=personal.length+news.length;
    const n=personal[0],latest=news[0]||releaseNotes[0];
    const preview=n?`${names(n.from)}：${n.note||gestures[n.type]}`:`v${latest.version} · ${latest.title}`;
    letters.replaceChildren(icon('letter'),el('b','','信箱'),el('span','',preview));
    if(count){
      const badge=el('b','lf-count',String(count));
      badge.setAttribute('aria-label',`${count} 封未读`);letters.append(badge);
    }
    letters.append(el('i','','›'));
  }
  function mailTabs(){
    const tabs=choose(['贴贴来信','更新公告'],Number(page==='信箱'),i=>{
      if(i===Number(page==='信箱'))return;
      page=i?'信箱':'贴贴';dirty=!!draft&&!i;
      render();dialog.scrollTop=0;
    });
    tabs.id='lf-mail-tabs';body.append(tabs);
  }
  function updateMail(){
    mailPreview();
    const tabs=body.querySelector('#lf-mail-tabs');
    if(!dialog.open||!tabs)return;
    const count=unreadNotes().length,notes=unclaimed().length;
    tabs.children[0].textContent='贴贴来信'+(notes?` · ${notes}`:'');
    tabs.children[1].textContent='更新公告'+(count?` · ${count}`:'');
    const all=body.querySelector('#lf-read-all');
    if(!all)return;
    if(!count)status.replaceChildren();
    all.disabled=!count;all.textContent=count?'全部已读':'已全部读完';
    body.querySelector('.lf-news-total').textContent=`未读 ${count} 封`;
    for(const c of body.querySelectorAll('[data-release]')){
      const seen=read.has(c.dataset.release),open=expanded===c.dataset.release;
      c.hidden=onlyUnread&&seen&&!open;
      c.classList.toggle('is-new',!seen);
      c.querySelector('.lf-seen').textContent=seen?'已读':'未读';
      c.querySelector('button').setAttribute('aria-expanded',String(open));
      c.querySelector('ul').hidden=!open;
    }
    body.querySelector('.lf-empty').hidden=!onlyUnread||!!count||!!expanded;
  }
  async function mark(versions){
    const owner=me;
    try{
      await markReleases(versions);
      if(owner!==me)return;
      versions.forEach(v=>read.add(v));
      updateMail();
    }catch{
      if(owner!==me||!dialog.open||page!=='信箱'||versions.every(v=>read.has(v)))return;
      status.textContent='已读状态未保存。';
      status.append(btn('重试',()=>{status.replaceChildren();mark(versions)}));
    }
  }
  function announcements(){
    const filter=btn('只看未读',()=>{
      onlyUnread=!onlyUnread;expanded='';render();
    },onlyUnread);
    filter.setAttribute('aria-pressed',String(onlyUnread));
    const all=btn('全部已读',()=>mark(unreadNotes().map(n=>n.version)));
    all.id='lf-read-all';
    const tools=row(el('small','lf-news-total'),filter,all);
    tools.classList.add('lf-news-tools');body.append(tools);
    for(const {version,date,title,changes,icon:id} of releaseNotes){
      const b=btn('',()=>{
        expanded=expanded===version?'':version;
        updateMail();
        if(expanded)c.scrollIntoView({block:'nearest'});
        if(expanded&&!read.has(version))mark([version]);
      });
      const stamp=el('span','lf-stamp');stamp.append(icon(id));
      const text=el('span','lf-headline');
      text.append(el('small','',`v${version}  ·  ${date.replaceAll('-','.')}`),el('strong','',title));
      b.append(stamp,text,el('span','lf-seen'),el('i','','›'));
      const list=el('ul');
      for(const change of changes)list.append(el('li','',change));
      const c=card(b,list);c.dataset.release=version;
    }
    body.append(el('p','lf-empty','来信都读完啦，下次更新见 ♡'));
  }
  function mailbox(){
    const form=card(heading('给'+names(1-me)),note(pairLine()));
    const input=el('textarea');input.maxLength=80;input.rows=2;
    input.value=draft;input.oninput=()=>{draft=input.value};
    input.placeholder='附一句悄悄话，最多 80 字';input.setAttribute('aria-label','悄悄话');
    const grid=el('div','lf-grid');
    gestures.forEach((label,i)=>{
      const b=btn(label,()=>{
        if(i===3&&!input.value.trim()){status.textContent='便签要先写点什么哦。';input.focus();return;}
        act(['mail',i,input.value],()=>dialog.close());
      });
      b.prepend(icon(icons[i]));grid.append(b);
    });
    form.append(input,grid,note('点图案直接送出，保留最近 36 次互动。'));
    for(const m of l.mail){
      const mine=m.from===me;
      const head=row(icon(icons[m.type]),el('b','',`${names(m.from)} · ${gestures[m.type]}`),
        el('small','',`${day(m.at).slice(5)} ${new Date(m.at+28800000).toISOString().slice(11,16)}`));
      const c=card(head);
      if(m.note)c.append(el('p','',m.note));
      c.append(mine||m.seen?note(m.seen?'对方已收下 ♡':'等对方收下'):btn('收下，回个爱心',()=>act(['read',m.id]),true));
    }
  }
  function furniture(){
    home.furnish(state,save,()=>open('小铺'));
    Wardrobe.update(l);
    const [a,b]=[0,1].map(p=>Living.look(l,p));
    room.classList.toggle('matching',!!a[0]&&a[0]===a[1]&&a[0]===b[0]&&a[1]===b[1]);
  }
  function paint(next,data){
    if(pair?.me!==data.me)read.clear();
    const previous=l;state=next;l=Living.get(state);pair=data;me=Number(data.me==='dog');
    dock.hidden=false;ambient();furniture();
    // checkRelease owns the button once it becomes a refresh prompt.
    const release=q('#release');
    if(release.disabled){
      release.disabled=false;release.onclick=()=>open('信箱');
    }
    for(const version of data.readReleases||[])read.add(version);
    mailPreview();
    const m=l.mail[0];
    if(m){
      if(prevMail!==m.id&&(previous||Date.now()-m.at<15000))animate(m);
      prevMail=m.id;
    }
    if(dialog.open&&!sending){
      if(page==='信箱')updateMail();
      else if(!edit&&!dirty)render();
      else if(previous&&JSON.stringify(previous)!==JSON.stringify(l))status.textContent='小窝有更新，正在编辑的内容已保留。';
    }
  }
  function pairChanged(data){
    if(!state)return;
    if(data.me!==pair.me&&dialog.open)dialog.close();
    if(data.me!==pair.me||['cat','dog'].some(p=>data[p].name!==pair[p].name||data[p].pose!==pair[p].pose))paint(state,data);
    else if(data.readReleases?.some(v=>!read.has(v))){
      for(const v of data.readReleases)read.add(v);
      updateMail();
    }
  }
  function growth(){
    const today=day(Date.now());
    for(const p of [0,1]){
      const value=l.xp[p],n=level(value),title=el('div');
      title.append(heading(`${names(p)} · Lv.${n}`),note(`${levels[n-1]} · ${value}${n<5?' / '+steps[n]:''} 点`));
      const meter=el('progress');meter.max=steps[n]||steps[4];meter.value=value;
      meter.setAttribute('aria-label',names(p)+'的成长');
      const c=card(row(pet(p),title),meter);
      const fed=l.daily[p]===today;
      c.append(note(`今日贴贴 ${l.last[p]===today?'✓':'○'}　点心 ${fed?'✓':'○'}`));
      if(p===me&&!fed)c.append(btn('喂一颗小鱼饼 +2',()=>act(['snack']),true));
      if(state.collection.includes(p)){
        c.append(note(`${gifts[p].name} · ${l.worn[p]?'已穿戴':'已收藏'}`));
        if(p===me)c.append(btn(l.worn[p]?'收起装扮':'穿上试试',()=>act(['wear',p])));
      }
    }
    card(note('每天首次贴贴、喂食各 +2，双方喂食后共享 +3 星。经典局 +3，进阶局 +4，合作挑战未过关 +1。共同确认约定 +2，实现心愿 +4。'));
    const grid=el('div','lf-badges');
    for(const [kind,[label]] of Object.entries(Tables.catalog)){
      const chip=el('small',l.won.includes(kind)?'earned':'',label);
      if(Advanced.info[kind])chip.prepend(Advanced.art(kind));
      else chip.prepend(icon(kind==='market'?'case':'star'));
      grid.append(chip);
    }
    card(heading(`游乐场印章 · ${l.won.length}/${Object.keys(Tables.catalog).length}`),note('从这一版开始，每玩完一种游戏就盖一枚章。'),grid);
    const trophies=card(heading(`进阶挑战 · ${Object.keys(l.honors||{}).length}/12`),note('两个人一起收集，每个挑战第一次达成多得 3 星。'));
    for(const [kind,[name,condition]] of Object.entries(ArcadePlus.goals)){
      const badge=l.honors?.[kind],info=el('details');
      info.append(el('summary','',`${badge?'★':'☆'} ${name} · ${Tables.catalog[kind][0]}`),note(condition));
      if(badge)info.append(note(`第 ${badge.first} 局初次达成 · 共 ${badge.times} 次`));
      trophies.append(info);
    }
  }
  function shop(){
    const tabs=['家具','盲盒图鉴'];
    body.append(choose(tabs,tabs.indexOf(tab),i=>{tab=tabs[i];render();}));
    if(tab==='盲盒图鉴'){
      body.append(note(`经典收藏 ${state.collection.length} / 6 · 套装与完整图鉴请到惊喜站查看。`));
      gifts.forEach((g,i)=>{
        const has=state.collection.includes(i);
        const c=card(row(i===2||i===3?icon(catalog[i+6][3]):icon(['heart','star','','','case','letter'][i]),
          el('b','',g.name),el('small','',has?'已获得':'未收集')),note(g.desc));
        if(has&&i<4)c.append(btn(i<2?'去成长页穿戴':'摆到家里',()=>{
          if(i<2)open('成长');else{item=i+6;tab='家具';render();}
        }));
      });
      body.append(btn('去惊喜站',()=>{dialog.close();q('[data-page="box"]').click();},true));return;
    }
    const available=level(Math.min(...l.xp)),grid=el('div','lf-grid');
    body.append(note(`共有 ✦ ${state.stars} · 两只都达到 Lv.${available} · 收藏 ${catalog.filter((_,i)=>own(state,i)).length}/${catalog.length}`));
    const [name,cost,min,key]=catalog[item],where=Living.layout(l).items[item]?.[0]??-1;
    const detail=card(row(home.itemArt(item),heading(name)));
    if(own(state,item)){
      detail.append(note(where<0?'可以自由摆放、移动或翻转。':'现在在'+places[where]+'，可移动到其他房间。'),
        btn('去装修',()=>{dialog.close();q('#wo')?.close();home.decorate(item)},true));
    }else if(cost===null)detail.append(note('这是惊喜站的扭蛋限定家具。'));
    else detail.append(btn(available<min?`两只达到 Lv.${min} 解锁`:
      state.stars<cost?`还差 ${cost-state.stars} 颗星`:`用 ${cost} 颗星兑换`,()=>act(['buy',item]),true,available<min||state.stars<cost));
    catalog.forEach(([name,price,n,key],i)=>{
      const b=btn(name,()=>{item=i;render();dialog.scrollTop=0;},i===item);
      const used=Living.layout(l).items[i]?.[0]??-1;
      b.prepend(home.itemArt(i));b.append(el('small','',used>=0?places[used]:own(state,i)?'已收藏':price===null?'盲盒':n>available?`Lv.${n}`:`✦ ${price}`));grid.append(b);
    });
    body.append(grid);
  }
  function editing(kind,record={}){
    edit={kind,record};render();dialog.scrollTop=0;
  }
  function remove(kind,target,c){
    c.append(btn('删除',()=>{
      c.replaceChildren(note(`确认删除「${target.title}」？`),row(btn('取消',render),
        btn('确认删除',()=>act(['remove',target.id,kind]),true)));
    }));
  }
  function wishes(){
    const tabs=['想一起做','已实现'];
    body.append(choose(tabs,Number(showDone),i=>{showDone=!!i;render();}),
      btn('＋ 写个愿望',()=>editing('wish'),true),note('每天第一件共同确认的愿望 +5 星，双方各 +4 成长。'));
    const list=l.wishes.filter(w=>!!w.done===showDone);
    if(!list.length)card(icon('letter'),note(showDone?'还没有实现的愿望。':'把下一次想一起去的地方写下来吧。'));
    for(const w of list){
      const c=card(note(`${names(w.from)} · ${day(w.done||w.at)}`),heading(w.title));
      if(w.detail)c.append(el('p','',w.detail));
      if(w.reflection)c.append(note('那一天 · '+w.reflection));
      if(w.pending){
        if(w.pending.by!==me)c.append(btn('一起确认实现',()=>act(['confirm',w.id],()=>{showDone=true;render();}),true));
        else c.append(note('等对方确认实现 ♡'));
        c.append(btn('再等等',()=>act(['reopen',w.id])));
      }else if(!w.done){
        c.append(btn('我们做到了',()=>editing('fulfil',w),true));
        c.append(btn('约时间',()=>{
          const now=Date.now();
          page='日历';selected=day(now+(timestamp(day(now),'18:00')<=now?86400000:0));
          editing('event',{title:w.title,category:1});
        }));
        if(w.from===me)c.append(btn('修改',()=>editing('wish',w)));
      }
      if(w.from===me)remove('wish',w,c);
    }
  }
  function calendar(){
    const [y,m]=selected.split('-').map(Number),month=selected.slice(0,7);
    const first=new Date(Date.UTC(y,m-1,1)).getUTCDay();
    const count=new Date(Date.UTC(y,m,0)).getUTCDate();
    const turn=n=>{selected=day(Date.UTC(y,m-1+n,1));render();};
    const top=row(btn('上月',()=>turn(-1),false,month==='2000-01'),heading(`${y} 年 ${m} 月`),
      btn('下月',()=>turn(1),false,month==='2099-12'));
    const grid=el('div','lf-calendar');
    for(const s of '一二三四五六日')grid.append(el('small','',s));
    for(let k=0;k<(first+6)%7;k++)grid.append(el('i'));
    const today=day(Date.now());
    for(let k=1;k<=count;k++){
      const date=`${month}-${String(k).padStart(2,'0')}`,events=l.events.filter(e=>e.date===date);
      const b=btn(k,()=>{selected=date;render();},selected===date);
      if(date===today)b.classList.add('today');
      if(events.length)b.classList.add('marked');
      b.setAttribute('aria-label',`${date} · ${events.length} 件事`);grid.append(b);
    }
    const sorted=l.events.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    card(top,grid,row(btn('今天',()=>{selected=today;render();}),btn(`＋ ${selected.slice(5)} 添加日程`,()=>editing('event'),true)));
    const dateList=sorted.filter(e=>e.date===selected);
    if(!dateList.length)body.append(note('这一天还没有安排，给彼此留点时间。'));
    for(const e of dateList){
      const c=card(note(`${e.time} · ${categories[e.category]} · ${names(e.from)}添加`),heading(e.title));
      if(e.from===me){c.append(btn('修改',()=>editing('event',e)));remove('event',e,c);}
    }
    const upcoming=sorted.filter(e=>timestamp(e.date,e.time)>=Date.now());
    if(upcoming.length){
      const c=card(heading('接下来的约定'));
      for(const e of upcoming)c.append(btn(`${e.date} ${e.time} · ${e.title}`,()=>{
        selected=e.date;render();dialog.scrollTop=0;
      }));
    }
  }
  function editor(){
    const {kind,record:r}=edit,form=el('form','lf-card');
    const schedule=kind==='event',done=kind==='fulfil';
    form.append(heading(done?r.title:schedule?'记到我们的日历':'想和你一起'));
    function field(label,type,value,max,required=true){
      const wrap=el('label','',label),input=el('input');
      input.type=type;input.required=required;input.value=value||'';
      if(max)input.maxLength=max;
      wrap.append(input);form.append(wrap);return input;
    }
    const title=done?null:field('标题','text',r.title,42);
    let category,date,time,detail;
    if(schedule){
      category=el('select');category.setAttribute('aria-label','日程类型');
      categories.forEach((c,i)=>category.add(new Option(c,String(i))));
      category.value=r.category??0;form.append(category);
      date=field('日期','date',r.date||selected);date.min='2000-01-01';date.max='2099-12-31';
      const later=new Date(Math.ceil((Date.now()+28800000+15*60000)/1800000)*1800000);
      const nextHour=later.toISOString().slice(11,16);
      const suggested=selected===day(Date.now())&&timestamp(selected,'18:00')<=Date.now()?
        (later.toISOString().slice(0,10)===selected?nextHour:'23:59'):'18:00';
      time=field('北京时间','time',r.time||suggested);
      form.append(note('选择「见面」，小窝会自动倒数到最近的一次见面。'));
    }else detail=field(done?'这一刻的感想（可选）':'补充细节（可选）','text',done?'':r.detail,100,false);
    const submit=btn(done?'请对方确认':'保存',null,true);submit.type='submit';
    form.append(row(btn('取消',()=>open(page)),submit));body.append(form);
    form.onsubmit=e=>{
      e.preventDefault();
      if(r.id){
        const current=(schedule?l.events:l.wishes).find(x=>x.id===r.id);
        if(JSON.stringify(current)!==JSON.stringify(r)){
          status.textContent='这条记录已变化，请取消并重新打开。';return;
        }
      }
      const cmd=done?[kind,r.id,detail.value]:schedule?
        [kind,r.id??null,title.value,Number(category.value),date.value,time.value]:
        [kind,r.id??null,title.value,detail.value];
      act(cmd,()=>{
        if(schedule)selected=date.value;
        if(!schedule)showDone=false;
        open(page);
      });
    };
  }
  return {paint,pairChanged,open};
}
