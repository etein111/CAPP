function mountLife(home,gifts,save){
  const {el,button,row,pet}=Tables;
  const {weather,gestures,categories,places,slots,catalog,levels,steps,level,day,timestamp,own}=Living;
  const q=s=>document.querySelector(s);
  const dock=q('#life-dock'),dialog=q('#life'),body=q('#lf-body'),status=q('#lf-status');
  const room=q('#pw-room'),letters=q('#lf-mail'),decor=q('#lf-furniture');
  const icons=['heart','star','coffee','letter','cloud','flower'];
  let state,l,pair,me,page,edit,dirty=false,sending=false,prevMail,previewTimer;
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
  function open(next){
    edit=null;page=next;dirty=false;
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
    q('#life-title').textContent=page;
    if(edit)return editor();
    ({贴贴:mailbox,小铺:shop,成长:growth,日历:calendar,心愿:wishes,天空:sky})[page]();
  }
  dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
  dialog.onclose=()=>{dirty=false;edit=null;};
  body.addEventListener('input',()=>{dirty=true;});
  for(const [name,key] of [['贴贴','heart'],['小铺','basket'],['成长','star'],['日历','diary'],['心愿','letter']]){
    const b=btn(name,()=>open(name));b.prepend(icon(key));dock.querySelector('.lf-tools').append(b);
  }
  dock.querySelectorAll('[data-life]').forEach(b=>b.onclick=()=>open(b.dataset.life));
  letters.onclick=()=>open('贴贴');
  function sky(){
    card(heading('今天想要什么天气？'),
      note('跟随北京时间变化，也可以为两个人选一片特别的天空。这里是小窝的想象天气。'),
      choose(weather,l.weather,i=>act(['weather',i],()=>dialog.close())));
  }
  function ambient(){
    if(!l)return;
    const now=Date.now(),hour=new Date(now+28800000).getUTCHours();
    const auto=[1,1,2,1,2,1,3][new Date(now+28800000).getUTCDay()];
    const type=l.weather||auto,night=type===5||(!l.weather&&(hour<6||hour>=20));
    const dusk=type===4||(!l.weather&&hour>=17&&hour<20);
    room.dataset.sky=night?'night':dusk?'dusk':type===2?'rain':'day';
    room.dataset.drops=type===2?'rain':type===3?'snow':'';
    q('[data-life="天空"]').textContent=(night?'☾ ':dusk?'☼ ':type===2?'☂ ':type===3?'❄ ':'☀ ')+
      (night?'星夜':dusk?'晚霞':weather[type])+' ›';
    const future=l.events.map(e=>({...e,ts:timestamp(e.date,e.time)})).filter(e=>e.ts>=now).sort((a,b)=>a.ts-b.ts);
    const next=future.find(e=>!e.category)||future[0];
    const diff=next?.ts-now,mins=Math.ceil(diff/60000);
    const left=mins>=1440?`${Math.floor(mins/1440)} 天 ${Math.floor(mins%1440/60)} 时`:
      `${Math.floor(mins/60)} 时 ${mins%60} 分`;
    q('[data-life="日历"]').textContent=next?`距${next.category?next.title:'见面'} ${left} ›`:'约好下次见面 ›';
  }
  const flakes=el('div','lf-flakes');flakes.setAttribute('aria-hidden','true');
  for(let i=0;i<30;i++){
    const f=el('i');f.style.left=(i*31%101)+'%';f.style.animationDelay=(-i*.43)+'s';flakes.append(f);
  }
  room.querySelector('.home-viewport').append(flakes);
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
    if(a==='sleep'&&b==='sleep')return '一起睡着了，晚安留在枕头边。';
    if(a==='idle'&&b==='idle')return '都空闲，来一个隔空抱抱吧。';
    if(a==='work'&&['school','calligraphy'].includes(b))return '一起专注，咖啡放在手边。';
    if(a==='cook'&&b==='eat'||b==='cook'&&a==='eat')return '一个掌勺，一个尝味，刚刚好。';
    return pair[me?'cat':'dog'].pose.endsWith('sleep')?'对方已经睡着，留张醒来看得到的便签吧。':'从这里送去一点想念。';
  };
  function mailbox(){
    const form=card(heading('给'+names(1-me)),note(pairLine()));
    const input=el('textarea');input.maxLength=80;input.rows=2;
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
    decor.replaceChildren();
    l.placed.forEach((id,i)=>{
      if(id===null)return;
      const [x,y,w]=slots[i],obj=icon(catalog[id][3]);
      obj.dataset.item=id;Object.assign(obj.style,{left:x+'%',top:y+'%',width:w+'%'});
      decor.append(obj);
    });
    for(const p of [0,1]){
      const actor=room.querySelector(p?'.pup':'.kitty');
      actor.classList.toggle('lf-worn',l.worn[p]);
      if(!actor.querySelector('.lf-wear'))actor.append(el('i','lf-wear'));
    }
  }
  function paint(next,data){
    const previous=l;state=next;l=Living.get(state);pair=data;me=Number(data.me==='dog');
    dock.hidden=false;ambient();furniture();
    const m=l.mail[0],unread=l.mail.filter(x=>x.from!==me&&!x.seen);
    letters.hidden=!m;
    if(m){
      const n=unread[0]||m;
      letters.replaceChildren(icon(icons[n.type]),el('span','',`${unread.length?'未收 '+unread.length+' · ':''}${names(n.from)}：${n.note||gestures[n.type]}${n.seen?' ♥':''}`));
      if(prevMail!==m.id&&(previous||Date.now()-m.at<15000))animate(m);
      prevMail=m.id;
    }
    if(dialog.open&&!sending){
      if(!edit&&!dirty)render();
      else if(previous&&JSON.stringify(previous)!==JSON.stringify(l))status.textContent='小窝有更新，正在编辑的内容已保留。';
    }
  }
  function pairChanged(data){
    if(!state)return;
    if(data.me!==pair.me&&dialog.open)dialog.close();
    if(data.me!==pair.me||['cat','dog'].some(p=>data[p].name!==pair[p].name||data[p].pose!==pair[p].pose))paint(state,data);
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
    card(heading(`游乐场印章 · ${l.won.length}/14`),note('从这一版开始，每玩完一种游戏就盖一枚章。'),grid);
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
      body.append(note(`收集 ${state.collection.length} / 6 · 已拆 ${state.draws} 份 · 第五抽优先送未拥有的装饰。`));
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
    const [name,cost,min,key]=catalog[item],where=l.placed.indexOf(item);
    const detail=card(row(icon(key),heading(name)));
    if(own(state,item)){
      detail.append(note('选房间即可摆放，会把原家具收回图鉴。'),
        choose(places,where,i=>act(['place',item,i],()=>{dialog.close();home.select([1,2,3,5][i]);})));
      if(where>=0)detail.append(btn('收回图鉴',()=>act(['place',null,where])));
    }else if(cost===null)detail.append(note('这是惊喜站的盲盒限定家具。'));
    else detail.append(btn(available<min?`两只达到 Lv.${min} 解锁`:
      state.stars<cost?`还差 ${cost-state.stars} 颗星`:`用 ${cost} 颗星兑换`,()=>act(['buy',item]),true,available<min||state.stars<cost));
    catalog.forEach(([name,price,n,key],i)=>{
      const b=btn(name,()=>{item=i;render();dialog.scrollTop=0;},i===item);
      const used=l.placed.indexOf(i);
      b.prepend(icon(key));b.append(el('small','',used>=0?places[used]:own(state,i)?'已收藏':price===null?'盲盒':n>available?`Lv.${n}`:`✦ ${price}`));grid.append(b);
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
  return {paint,pairChanged};
}
