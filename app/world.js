function mountLittleWorld(api){
  const H=Homestead,M=LittleMap,{el,button}=Tables,now=api.now;
  const dialog=document.querySelector('#wo'),entry=document.querySelector('#wo-open');
  const roles=['cat','dog'],icons={小麦:'🌾',胡萝卜:'🥕',番茄:'🍅',草莓:'🍓',鸡蛋:'🥚',木材:'🪵',肥料:'🪴',牛奶:'🥛',绒毛:'🧶',蜂蜜:'🍯',星露:'💧',银鲫:'🐟',锦鲤:'🐠',月光鱼:'🐡',面粉:'🥣',花束:'💐',鱼:'🐟',时令:'🍐'};
  const dishes=['🍰','🍅','🥘','🍞','🥧','🍹'],buildIcons=['🎀','🌱','🌬️','🐝','⛲','🌷'];
  H.food.forEach((k,i)=>icons[k]=dishes[i]);H.buildings.forEach((k,i)=>icons[k]=buildIcons[i]);H.crops.forEach(([k],i)=>icons[k]=M.crops[i]);
  const detail=['一起荡秋千','四季播种，生长快 25%','面粉产量翻倍','每 5 分钟可采蜜','在小镇许个愿','给庭院围上花篱'];
  const titles={...Object.fromEntries(M.places.map(([k,v])=>[k,v])),bag:'共享背包',log:'田园手记',invite:'一起散步',emote:'打个招呼',routes:'爪印小镇 · 导览',plot:'菜地'};
  let pair,store,me,state,w,map,root,tip,toastTimer,hud,peer,atlas,mask,sheet,label,body,nav,inbox,tools,dock;
  let panel='',arg,loading=false,writing=false,outgoing,second,heartbeat,timer,fishTick,refreshAt;
  const name=p=>pair[roles[p]].name,has=k=>H.has(w,k),count=k=>H.count(w,k);
  const sky=()=>document.querySelector('#pw-room').dataset.sky||'day';
  const remaining=t=>{const s=Math.max(0,Math.ceil((t-now())/1000));return s<60?s+' 秒':Math.floor(s/60)+' 分 '+s%60+' 秒';};
  const group=(cls,...nodes)=>{const r=el('div',cls);r.append(...nodes);return r;};
  const row=(...nodes)=>group('wo-row',...nodes),grid=(...nodes)=>group('wo-grid',...nodes);
  const note=t=>el('p','wo-note',t),strong=t=>el('b','',t);
  const chat=()=>{if(document.querySelector('#chat-open').disabled)return toast('连接小窝后就能聊天啦');api.chat();};
  function toast(text){
    if(!dialog.open)return;
    tip.textContent=text;tip.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>tip.hidden=true,2800);
  }
  async function publish(point){
    outgoing=point;
    if(writing)return;
    writing=true;
    while(outgoing!==undefined){
      const point=outgoing;outgoing=undefined;
      try{await store.trail(point);}catch{if(point)toast('位置暂未同步，稍后自动重连');}
    }
    writing=false;
  }
  function summary(){
    if(!w)return;
    const trail=pair.trails?.[roles[1-me]],online=trail&&now()-trail[3]<75000;
    const harvest=w.plots.filter(f=>f&&f.ready<=now()).length,gifts=w.post.filter(g=>g.from!==me).length;
    entry.querySelector('small').textContent=[gifts&&`${gifts} 份礼物待拆`,harvest&&`${harvest} 块田可收`,online&&`${name(1-me)}在${M.districts[M.district(trail)][0]}`].filter(Boolean).join(' · ')||'穿过庭院，去小镇和湖边散步';
    if(inbox)inbox.textContent=gifts?'礼物 '+gifts:'信箱';
  }
  function locate(i,j,overview){
    const text=overview?'我们的小世界':M.districts[i][0];
    if(hud.textContent!==text)hud.textContent=text;
    const status=j<0?'等'+name(1-me)+'出门':name(1-me)+'在'+M.districts[j][0];
    if(peer.textContent!==status)peer.textContent=status;
    const mode=overview?'返回':'全图';if(atlas.textContent!==mode)atlas.textContent=mode;
    if(nav.dataset.current!==String(i)){
      nav.dataset.current=i;[...nav.children].forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
    }
  }
  function closePanel(){panel='';fishTick=null;mask.hidden=true;body.replaceChildren();root.inert=nav.inert=tools.inert=dock.inert=false;}
  function goto(k){closePanel();map?.visit(k);}
  function show(k,i){
    if(k==='home')return dialog.close();
    if(['game','box','cafe'].includes(k)){dialog.close();api.page(k==='box'?'box':'game');if(k==='cafe')api.cafe();return;}
    if(['mail','closet','store'].includes(k))return api.life({mail:'贴贴',closet:'衣柜',store:'小铺'}[k]);
    if(k==='chat'||k==='memory'){chat();if(k==='memory'&&document.querySelector('#chat').open)document.querySelector('#chat [data-memory]').click();return;}
    panel=k;arg=i;mask.hidden=false;root.inert=nav.inert=tools.inert=dock.inert=true;render(true);
  }
  async function act(...v){
    if(loading)return;
    loading=true;sheet.setAttribute('aria-busy','true');
    try{
      const ok=await api.act(v);
      if(!dialog.open)return;
      if(!ok)return toast(document.querySelector('#play-notice').textContent||'正在同步，请稍后再试');
      const op=v[0],msg=w.log.find(e=>e.p===me&&!e.text.startsWith('完成「'))?.text;
      const miss=op==='reel'&&msg?.includes('溜走');
      api.sound(miss?'miss':({pick:'haul',cast:'splash',water:'splash',send:'draw',receive:'win',make:'magic',reel:'haul'})[op]||'drop');
      if(op!=='cast')toast(msg);
      if(['receive','pick','make','send'].includes(op)||op==='reel'&&!miss){
        const burst=el('div','wo-burst',op==='receive'?'🎁  💗  ✨':'✨  🌟  ✨');dialog.append(burst);setTimeout(()=>burst.remove(),1100);
      }
      if(panel==='plot'&&arg===v[1]&&['pick','plant'].includes(op))show('farm');
    }finally{loading=false;sheet.removeAttribute('aria-busy');}
  }
  const action=(text,disabled,...cmd)=>button(text,()=>act(...cmd),'primary',disabled);
  const link=(text,k)=>button(text,()=>goto(k));
  function time(t){if(t>now())refreshAt=Math.min(t,refreshAt);const s=el('small','',remaining(t));s.dataset.until=t;return s;}
  function farm(){
    const land=grid();land.classList.add('lands');
    w.plots.forEach((f,i)=>{
      const b=button('',()=>show('plot',i)),ready=f&&f.ready<=now();
      b.append(el('span','',f?M.crops[f.crop]:'＋'),strong(f?H.crops[f.crop][0]:`${i+1} 号田`),f&&!ready?time(f.ready):el('small','',ready?'收获':'播种'));
      if(ready)b.className='ripe';land.append(b);
    });
    body.append(note('种子免费，成熟后不会枯萎。互相浇水，每块田多收一份。'),land,row(link('🐮 牧场','pen'),link('🐝 蜂房','bee'),link('🧺 木作坊','craft')));
  }
  function plot(){
    const f=w.plots[arg];label.textContent=`${arg+1} 号田`;
    if(!f){
      const seeds=grid();
      H.crops.forEach(([k,sec,n,s],i)=>{
        const locked=s!=null&&s!==H.season(now())&&!has('玻璃温室');
        const b=button('',()=>act('plant',arg,i),'',locked);
        b.append(strong(`${M.crops[i]} ${k} ×${n}`),el('small','',locked?H.seasons[s]+'季或温室':Math.ceil(sec*(has('玻璃温室') ? .75 : 1))+' 秒'));seeds.append(b);
      });body.append(note('选一包种子种下吧 · '+H.seasons[H.season(now())]+'季'),seeds);
    }else{
      const [k,,n]=H.crops[f.crop],ready=f.ready<=now(),plus=f.water!==null&&f.water!==f.owner;
      body.append(row(strong(`${M.crops[f.crop]} ${name(f.owner)}种的${k} ×${n+Number(plus)+Number(f.fed)}`),ready?action('收获',false,'pick',arg):time(f.ready)));
      if(!ready)body.append(note('浇水让剩余时间减半。施肥再缩短 60%，增产一份，也更容易发现星露。'),row(action(f.water===null?f.owner===me?'浇水':'帮浇水 +1':name(f.water)+'浇过了',f.water!==null,'water',arg),action(f.fed?'已施肥':'施肥 · 余 '+count('肥料'),f.fed||!count('肥料'),'feedSoil',arg)));
    }
    body.append(button('‹ 查看六块田',()=>show('farm')));
  }
  function pen(){
    H.animals.forEach(([k,feed,item,sec],i)=>{
      const t=w.pens[i],ready=t&&t<=now();
      body.append(row(group('wo-info',strong(['🐥','🐮','🐰'][i]+' '+k),note(`${item} ×2 · ${sec} 秒`)),ready?action('收取'+item,false,'pen',i):t?time(t):action(`喂${feed} · 余 ${count(feed)}`,!count(feed),'pen',i)));
    });body.append(link('去种饲料','farm'));
  }
  function fishing(){
    const pond=group('wo-pond',el('i','','🐟'),el('b','','‼'),el('span','','🐠'));
    const line=w.lines[me],cast=action('抛竿',false,'cast'),reel=action('提竿！',false,'reel',line?.id),status=strong('');
    body.append(pond,row(status,cast,reel),note('看到浮漂下沉就提竿，每次有两次咬钩机会。'),row(...H.fish.map((k,i)=>strong(`${icons[k]} ${k} ×${w.caught[i]}`))));
    let last;
    fishTick=()=>{
      const phase=line?H.bite(line,now()):'idle';if(phase===last)return;last=phase;
      if(phase==='bite')api.sound('magic');
      pond.dataset.phase=phase;status.textContent={wait:'静静等一等…',bite:'咬钩啦！',idle:'湖面很平静',gone:'鱼儿游远了'}[phase];
      reel.hidden=['idle','gone'].includes(phase);cast.hidden=!reel.hidden;
    };fishTick();
  }
  function recipes(){
    const cook=panel==='kitchen',shop=panel==='craft',facility={swing:3,bee:6,spring:7,florist:1}[panel];
    const sections=['材料','庭院','家具'];
    if(shop)body.append(row(...sections.map((k,i)=>button(k,()=>show('craft',i),i===(arg||0)?'primary':''))));
    if(cook)body.append(note('做好的料理可以放进庭院信箱，等对方回家拆开。'));
    if(shop&&!arg)body.append(note('面粉用来烘焙，花束可以送人，肥料能加快作物生长。'));
    H.recipes.forEach(([k,cost],i)=>{
      const building=H.buildings.indexOf(k),furniture=Living.catalog.findIndex(r=>r[0]===k);
      if(cook?!H.food.includes(k):shop?H.food.includes(k)||(building>=0?1:furniture>=0?2:0)!==(arg||0):facility!==i)return;
      const done=has(k)||furniture>=0&&Living.own(state,furniture),need=Object.entries(cost),ready=need.every(([key,n])=>count(key)>=n);
      const info=group('wo-info',strong(`${icons[k]||'🪴'} ${k}${H.outputs(w,k)>1?' ×2':''}`));
      if(building>=0)info.append(note(detail[building]));if(furniture>=0)info.append(note('回小窝装修时摆放'));
      if(!done)info.append(note(need.map(([key,n])=>`${key} ${count(key)}/${n}`).join(' · ')));
      body.append(row(info,action(done?'已拥有':building>=0?'建造':cook?'烹饪':'制作',done||!ready,'make',i)));
    });
    if(cook)body.append(row(link('磨面粉','craft'),link('送给搭档','post')));
    else body.append(row(link('去拾木','wood'),link('去农场','farm'),link('去钓鱼','fish')));
  }
  function post(){
    const incoming=w.post.filter(x=>x.from!==me);
    for(const x of incoming)body.append(row(strong(`🎁 ${name(x.from)}留的${x.item}`),action('拆开',false,'receive',x.id)));
    body.append(note(`寄给${name(1-me)} · 已寄出 ${w.post.length-incoming.length} 份待拆。拆开后两人各成长 2 点。`));
    const gifts=grid();H.gifts.forEach((k,i)=>{if(count(k))gifts.append(action(`${icons[k]} 寄出${k} ×1`,w.post.length>=20,'send',i));});
    if(!gifts.children.length)body.append(strong('先做份料理或扎束花吧'));
    body.append(gifts,row(link('去做饭','kitchen'),link('去扎花','florist'),button('写封信',()=>api.life('贴贴'))));
  }
  function journal(){
    const d=H.daily(w,now());body.append(strong(`田园等级 ${1+Math.floor(w.xp/30)} · ${w.xp%30} / 30`),note('今日合作 · 每项自动奖励 2 颗小窝星星'));
    H.jobs.forEach(([k,n],i)=>body.append(row(strong(k),el('span','',d.done[i]===n?'✓ 已完成':`${d.done[i]} / ${n}`))));
    body.append(strong('我们最近的脚印'));
    for(const {p,text,at} of w.log)body.append(note(`${new Date(at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}　${name(p)} · ${text}`));
    if(!w.log.length)body.append(note('来种下我们的第一颗种子吧。'));
  }
  function render(reset=false){
    if(!panel)return;
    const scroll=reset?0:body.scrollTop;body.replaceChildren();fishTick=null;refreshAt=Infinity;
    label.textContent=titles[panel];sheet.dataset.panel=panel;
    const d=H.daily(w,now());
    switch(panel){
      case 'farm':farm();break;
      case 'plot':plot();break;
      case 'pen':pen();break;
      case 'post':post();break;
      case 'fish':fishing();break;
      case 'log':journal();break;
      case 'bag':{
        const items=grid();items.classList.add('items');
        for(const [k,n] of Object.entries(w.bag))if(n)items.append(strong(`${icons[k]||'✨'} ${k} ×${n}`));
        body.append(note('两个人共用材料和收成。鱼优先使用银鲫，时令指四季限定作物。'),items,row(link('去厨房','kitchen'),link('去木作坊','craft'),link('寄礼物','post')));break;
      }
      case 'tree':body.append(note('一天一次。两个人都浇了水，树下就会落下一颗星露。'),row(...roles.map((r,i)=>strong(`${name(i)} ${d.water[i]?'💧':'○'} · ${w.tree[i]} 次`))),action(d.water[me]?'今天浇过啦':'给树浇水',d.water[me],'tree'));break;
      case 'wood':body.append(note(`每人每 90 秒可以捡两根树枝。背包里有 ${count('木材')} 份木材。`),w.wood[me]>now()?time(w.wood[me]):action('拾取木材 ×2',false,'wood'),link('去木作坊','craft'));break;
      case 'bee':if(!has('小蜂箱'))recipes();else body.append(note('收集蜂蜜来做面包和果茶。'),w.honey>now()?time(w.honey):action('采蜂蜜 ×2',false,'honey'),link('去厨房','kitchen'));break;
      case 'swing':if(!has('双人秋千'))recipes();else body.append(note('坐上秋千，等另一只也坐过来。'),button('坐上秋千',()=>{closePanel();map.wave(5);},'primary'));break;
      case 'spring':if(!has('星泉喷池'))recipes();else body.append(button('许下一个心愿',()=>api.life('心愿'),'primary'));break;
      case 'invite':body.append(note('搭档还没出门。可以先留份礼物，或在聊天里约好见面的地方。'),row(link('留礼物','post'),button('聊天',chat)));break;
      case 'emote':body.append(grid(...['💗 比心','👋 招手','🌸 撒花','🎵 哼歌'].map((k,i)=>button(k,()=>{closePanel();map.wave(i+1);api.sound('magic');}))));break;
      case 'routes':body.append(note('点地面散步，拖动看远处，双指缩放。选好目的地就会自动走过去。'),grid(...M.places.map(([k,v])=>link(v,k))));break;
      default:recipes();
    }
    body.scrollTop=scroll;
  }
  function tick(){
    if(!dialog.open||document.hidden)return;
    fishTick?.();const sec=Math.floor(now()/1000);if(sec===second)return;second=sec;
    summary();root.dataset.sky=sky();
    if(panel&&(now()>=refreshAt||Living.day(now())!==Living.day(now()-1000)))render();
    else for(const node of body.querySelectorAll('[data-until]'))node.textContent=remaining(+node.dataset.until);
  }
  async function open(key){
    if(!w||dialog.open||root)return;
    const scene=root=el('div','wo-map');root.dataset.sky=sky();
    hud=strong('庭院');peer=el('small');atlas=button('全图',()=>map?.overview());
    const top=group('wo-head',button('‹ 回家',()=>dialog.close()),group('wo-place',hud,peer),atlas);
    tools=group('wo-tools',button('＋',()=>map?.scale(1.2)),button('−',()=>map?.scale(1/1.2)),button('◎',()=>map?.center()),button('♫',()=>document.querySelector('#sound-open').click()));
    ['放大','缩小','回到我身边','声音设置'].forEach((v,i)=>tools.children[i].setAttribute('aria-label',v));
    nav=group('wo-nav',...M.districts.map(([k],i)=>button(['🌳','🏡','🌾','🎣'][i]+' '+k,()=>map?.go(i))));
    inbox=button('信箱',()=>goto('post'));
    dock=group('wo-dock',button('导览',()=>show('routes')),button('背包',()=>show('bag')),inbox,button('手记',()=>show('log')),button('互动',()=>show('emote')),button('会合',()=>map?.meet(),'primary'));
    label=strong('');body=el('div','wo-body');sheet=group('wo-sheet',row(label,button('收起 ↓',closePanel)),body);
    mask=group('wo-mask',sheet);mask.hidden=true;mask.onclick=e=>{if(e.target===mask)closePanel();};
    tip=el('div','wo-toast','正在铺开地图…');tip.setAttribute('role','status');
    dialog.replaceChildren(top,root,tools,nav,dock,mask,tip);dialog.showModal();api.music('world');summary();
    nav.inert=dock.inert=tools.inert=atlas.disabled=true;
    try{
      const mounted=await M.mount(scene,{me,pair:()=>pair,state:()=>w,now,sky,fishing:()=>panel==='fish',visit:show,publish,locate});
      if(scene!==root||!dialog.open){mounted?.dispose();return;}
      map=mounted;nav.inert=dock.inert=tools.inert=atlas.disabled=false;
      tip.hidden=true;heartbeat=setInterval(()=>{if(!document.hidden)map.pulse();},25000);timer=setInterval(tick,100);
      if(key)map.visit(key);else if(!w.log.length)toast('点建筑就能进去，拖动看看四周');
    }catch(e){console.error(e);if(scene===root)tip.textContent='地图加载失败，请回家后再试';}
  }
  dialog.oncancel=e=>{if(panel){e.preventDefault();closePanel();}};
  dialog.onclose=()=>{
    clearInterval(timer);clearInterval(heartbeat);clearTimeout(toastTimer);panel='';map?.dispose();map=root=inbox=fishTick=null;
    dialog.replaceChildren();publish(null);if(!document.querySelector('#pw-home').hidden)api.music(null);
  };
  document.addEventListener('visibilitychange',()=>{if(map&&!document.hidden)map.pulse();});
  entry.onclick=()=>open();setInterval(()=>{if(!dialog.open&&!document.hidden)summary();},5000);
  return {open,pairChanged(next,session){if(pair&&next.me!==pair.me&&dialog.open)dialog.close();pair=next;store=session;me=Number(pair.me==='dog');summary();},
    paint(s){state=s;w=s.world||H.fresh();entry.hidden=false;summary();if(dialog.open)render();}};
}
