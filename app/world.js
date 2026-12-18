function mountLittleWorld(api){
  const H=Homestead,M=LittleMap,{el,button}=Tables,now=api.now;
  const dialog=document.querySelector('#wo'),entry=document.querySelector('#wo-open');
  const roles=['cat','dog'];
  const detail=['一起荡秋千','四季播种，生长快 25%','面粉产量翻倍','每 5 分钟可采蜜','在小镇许个愿','给庭院围上花篱'];
  const titles={...Object.fromEntries(M.places.map(([k,v])=>[k,v])),bag:'共享背包',log:'田园手记',invite:'一起散步',emote:'打个招呼',routes:'爪印小镇 · 导览',plot:'菜地'};
  let pair,store,me,state,w,map,root,tip,toastTimer,hud,peer,atlas,mask,sheet,label,body,nav,inbox,tools,dock;
  let panel='',arg,loading=false,writing=false,outgoing,second,heartbeat,timer,fishTick,refreshAt;
  let stage,cancelWork;
  const name=p=>pair[roles[p]].name,has=k=>H.has(w,k),count=k=>H.count(w,k);
  const sky=()=>document.querySelector('#pw-room').dataset.sky||'day';
  const covered=()=>!!document.querySelector('dialog[open]:not(#wo)');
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
    const text=[gifts&&`${gifts} 份礼物待拆`,harvest&&`${harvest} 块田可收`,online&&`${name(1-me)}在${M.districts[M.district(trail)][0]}`].filter(Boolean).join(' · ')||'穿过庭院，去小镇和湖边散步';
    const hint=entry.querySelector('small'),mail=gifts?'礼物 '+gifts:'信箱';
    if(hint.textContent!==text)hint.textContent=text;
    if(inbox&&inbox.textContent!==mail)inbox.textContent=mail;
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
  const descriptions={
    home:'回到两个人的小家，换个心情，挨在一起休息。',tree:'给纪念树浇水。两个人今天都来过，就能收下一颗星露。',
    wood:'点林间的树枝拾木，收进背包后可以建造庭院设施。',craft:'翻看图纸、磨面粉，或为小窝做一件家具。',
    kitchen:'挑一道料理，在灶台试摆成品，再把它寄给搭档。',post:'拆开对方的礼物，或寄出刚做好的花束和料理。',
    farm:'点一块田播种。帮对方浇水，收成会多一份。',pen:'点小鸡、奶牛或白兔，喂食后记得回来收取产物。',bee:'用木材和雏菊搭起蜂箱，采蜜做果茶。',
    fish:'抛竿后留意浮漂，看到它下沉就点一下，收集三种鱼。',closet:'试穿收藏的套装，换好衣服再去散步。',game:'选一场双人游戏，和搭档比比手气和默契。',
    box:'看看今天的惊喜，转动扭蛋机，拆一份盲盒。',store:'挑选新家具，把喜欢的角落搬回家。',memory:'翻开聊天里的回忆，看看最近一起经历的事。',
    chat:'找个靠窗的座位，和对方聊聊今天。',mail:'给对方留一句悄悄话，送上一份贴贴。',florist:'把田里的雏菊扎成花束，送给想念的人。',
    cafe:'一起经营甜品店，接单、备料，招待客人。',swing:'用木材和绒毛搭好秋千，一起坐在树荫下。',spring:'用星露和锦鲤建造喷池，记下想一起完成的心愿。'
  };
  const place=k=>M.places.find(p=>p[0]===k),region=p=>M.district(p.slice(2,4));
  const portrait=k=>k in Meadow.structures?Meadow.model(k):map.house(place(k)[5]);
  const area=k=>k==='plot'?'farm':k;
  let back,guide,spots,selection;
  function preview(k,i){
    if(loading)return;
    map.cancelArrival();show('preview',{k,i});
  }
  function overview(){
    const {k,i}=arg,key=area(k),p=place(key),nowAt=now();
    const stat={farm:`空田 ${w.plots.filter(x=>!x).length} · 可收 ${w.plots.filter(x=>x&&x.ready<=nowAt).length}`,
      pen:`等待喂食 ${w.pens.filter(x=>!x).length} · 可收 ${w.pens.filter(x=>x&&x<=nowAt).length}`,
      fish:`图鉴 ${w.caught.filter(Boolean).length}/3`,wood:`木材 ×${count('木材')}`,post:`待拆 ${w.post.filter(x=>x.from!==me).length} 份`,
      tree:`累计浇水 ${w.tree[0]+w.tree[1]} 次`,bee:has('小蜂箱')?w.honey>nowAt?'酿蜜中':'可以采蜜':'待建造',
      swing:has('双人秋千')?'已建成':'待建造',spring:has('星泉喷池')?'已建成':'待建造',florist:`雏菊 ×${count('雏菊')}`,
      craft:`已建成 ${w.built.length}/${H.buildings.length}`,kitchen:`料理 ${H.food.reduce((n,k)=>n+count(k),0)} 份`};
    const district=region(p),title=k==='plot'?`${i+1} 号田`:p[1];
    label.textContent=M.districts[district][0]+' · 地点预览';
    const info=group('wo-info',strong(title),note(stat[key]||H.seasons[H.season(now())]+'季 · '+M.districts[district][0]));
    const enter=button('进入'+title,()=>{closePanel();map.visit(k,i);},'primary');
    body.append(row(Meadow.icon(portrait(key),54),info,enter),note(descriptions[key]));
    for(const until of ({farm:w.plots.map(f=>f?.ready),pen:w.pens,bee:[w.honey]}[key]||[]))if(until>nowAt)refreshAt=Math.min(refreshAt,until);
  }
  function directory(){
    body.append(note('点地点先预览，选好再出发。'));
    M.districts.forEach(([name],i)=>{
      const list=grid();list.classList.add('wo-directory');
      for(const [k,title] of M.places.filter(p=>region(p)===i)){
        const b=button(title,()=>preview(k));b.prepend(Meadow.icon(portrait(k),40));list.append(b);
      }
      body.append(strong(name),list);
    });
  }
  function hotspot(text,x,y,fn,disabled=false){
    const b=button(text,()=>{if(!loading)fn();},'wo-hot',disabled);
    b.style.left=x+'%';b.style.top=y+'%';spots.append(b);return b;
  }
  function localNotes(){
    const d=H.daily(w,now()),goal={farm:0,fish:1,post:2}[panel];
    const supplies={wood:['木材'],tree:['星露'],pen:['鸡蛋','牛奶','绒毛'],bee:['蜂蜜','木材','雏菊'],florist:['雏菊','花束'],spring:['锦鲤','星露','木材'],swing:['木材','绒毛'],farm:['肥料','小麦','胡萝卜']}[panel];
    if(goal!=null){
      const [title,total]=H.jobs[goal],n=d.done[goal];
      body.append(row(group('wo-info',strong('今日合作 · '+title),note(n>=total?'已获得 2 颗星星':'完成后获得 2 颗星星')),strong(n+' / '+total)));
    }
    if(supplies){
      body.append(strong('两个人的库存'),group('wo-supplies',...supplies.map(k=>group('wo-stock',Meadow.icon(Meadow.item(k)),strong(k+' ×'+count(k))))));
    }
    const nearby={tree:['wood','swing','post'],wood:['tree','swing'],swing:['tree','post'],spring:['tree','fish'],pen:['kitchen','craft'],bee:['farm','florist'],fish:['kitchen','spring','craft'],florist:['post','bee']}[panel];
    if(nearby)body.append(row(...nearby.map(k=>link(titles[k],k))));
  }
  function hotspots(){
    if(panel==='farm')w.plots.forEach((f,i)=>hotspot(`${i+1} · ${!f?'播种':f.ready<=now()?'收获':f.water===null?'浇水':'生长'}`,33+i%3*26,i<3?54:89,()=>show('plot',i)));
    if(panel==='pen')H.animals.forEach(([k],i)=>hotspot(k,34+i*24,92,()=>show('pen',i)));
    if(panel==='fish'){
      const b=hotspot('',64,91,()=>body.querySelector('button:not([hidden])')?.click()),tick=fishTick;
      fishTick=()=>{tick();const text=body.querySelector('button:not([hidden])').textContent;if(b.textContent!==text)b.textContent=text;};fishTick();
    }
    if(['tree','wood','bee','florist','spring','swing','post'].includes(panel)){
      const target=body.querySelector('button.primary');
      if(target)hotspot(target.textContent,65,92,()=>target.click(),target.disabled);
    }
  }
  function closePanel(){
    cancelWork?.();stage.set('');panel='';fishTick=null;mask.hidden=true;body.replaceChildren();
    root.inert=nav.inert=tools.inert=dock.inert=false;
  }
  function goto(k){preview(k);}
  function show(k,i){
    if(cancelWork)return;
    if(k==='home')return dialog.close();
    if(['game','box','cafe'].includes(k)){dialog.close();api.page(k==='box'?'box':'game');if(k==='cafe')api.cafe();return;}
    if(['mail','closet','store'].includes(k))return api.life({mail:'贴贴',closet:'衣柜',store:'小铺'}[k]);
    if(k==='chat'||k==='memory'){chat();if(k==='memory'&&document.querySelector('#chat').open)document.querySelector('#chat [data-memory]').click();return;}
    if(k!==panel||arg!==i)selection=null;
    panel=k;arg=i;mask.hidden=false;root.inert=nav.inert=tools.inert=dock.inert=true;render(true);
  }
  function perform(j){
    j.start=performance.now();stage.start(j);map.wave(j.id);
    api.sound(j.type==='wood'?'brush':'drop');
    const exit=back;exit.textContent='取消动作';
    return new Promise(resolve=>{
      const taps=j.type==='wood'?[400,1160,1930].map(t=>setTimeout(()=>api.sound('black'),t)):[];
      const timeout=setTimeout(()=>finish(true),j.ms);
      function finish(ok){
        clearTimeout(timeout);taps.forEach(clearTimeout);cancelWork=null;
        exit.textContent='‹ 地图';if(!ok)map.wave(0);resolve(ok);
      }
      cancelWork=()=>finish(false);
    });
  }
  async function act(...v){
    if(loading||!panel)return;
    const owner=stage,container=sheet,controls=body,initial=w,j=Meadow.job(v,w);
    loading=true;container.setAttribute('aria-busy','true');controls.inert=true;
    let reward;
    try{
      if(j){
        if(!await perform(j)||!dialog.open||owner!==stage)return;
        // Don't turn a collect into a second feeding, or water a replacement
        // crop, if a shared slot changed while the animation was playing.
        const [op,i]=v;
        if((op==='pen'&&initial.pens[i]!==w.pens[i])||
           (['pick','water','feedSoil'].includes(op)&&initial.plots[i]?.at!==w.plots[i]?.at)){
          return toast('搭档刚照料过这里，已同步最新状态');
        }
      }
      const ok=await api.act(v);
      if(!dialog.open||stage!==owner)return;
      if(!ok)return toast(document.querySelector('#play-notice').textContent||'正在同步，请稍后再试');
      const op=v[0],msg=w.log.find(e=>e.p===me&&!e.text.startsWith('完成「'))?.text;
      const miss=op==='reel'&&msg?.includes('溜走');
      if(op==='reel'&&!miss)reward=Meadow.item(H.fish.find((k,i)=>w.caught[i]>initial.caught[i]));
      else if(j?.product&&j.type!=='pen')reward=Meadow.item(j.product);
      api.sound(miss?'miss':({wood:'haul',pick:'haul',cast:'splash',water:'splash',send:'draw',receive:'win',make:'magic',reel:'haul'})[op]||'drop');
      if(op!=='cast')toast(msg);
      if(panel==='plot'&&arg===v[1]&&['pick','plant'].includes(op))show('farm');
    }finally{
      owner.finish(reward);loading=false;container.removeAttribute('aria-busy');controls.inert=false;
    }
  }
  const action=(text,disabled,...cmd)=>button(text,()=>act(...cmd),'primary',disabled);
  const link=(text,k)=>button(text,()=>goto(k));
  function time(t,duration){
    if(t>now())refreshAt=Math.min(t,refreshAt);
    const s=el('small','',remaining(t));s.dataset.until=t;
    if(!duration)return s;
    const p=el('progress');p.max=duration;p.value=duration-(t-now());p.setAttribute('aria-label','等待进度');
    return group('wo-wait',s,p);
  }
  function farm(){
    const land=grid();land.classList.add('lands');
    w.plots.forEach((f,i)=>{
      if(!f)return;
      const b=button('',()=>show('plot',i)),ready=f.ready<=now();
      b.append(Meadow.icon(Meadow.item(H.crops[f.crop][0])),strong(`${i+1} · ${H.crops[f.crop][0]}`),!ready?time(f.ready,f.ready-f.at):el('small','','收获'));
      if(ready)b.className='ripe';land.append(b);
    });
    body.append(strong(H.seasons[H.season(now())]+'季 · '+(has('玻璃温室')?'温室开放':'当季作物 '+H.crops.find(c=>c[3]===H.season(now()))[0])),note('点画面里的田地播种，种子免费。帮对方浇水，每块田多收一份。'),land.children.length?land:button('播下第一包种子',()=>show('plot',0),'primary'),row(link('🐮 牧场','pen'),link('🐝 蜂房','bee'),link('🧺 木作坊','craft')));
  }
  function plot(){
    const f=w.plots[arg];label.textContent=`${arg+1} 号田`;
    if(!f){
      const seeds=grid();
      H.crops.forEach(([k,sec,n,s],i)=>{
        const locked=s!=null&&s!==H.season(now())&&!has('玻璃温室');
        const b=button('',()=>act('plant',arg,i),'',locked);
        b.append(Meadow.icon(Meadow.item(k)),strong(`${k} ×${n}`),el('small','',locked?H.seasons[s]+'季或温室':Math.ceil(sec*(has('玻璃温室') ? .75 : 1))+' 秒'));seeds.append(b);
      });body.append(note('选一包种子种下吧 · '+H.seasons[H.season(now())]+'季'),seeds);
    }else{
      const [k,,n]=H.crops[f.crop],ready=f.ready<=now(),plus=f.water!==null&&f.water!==f.owner;
      body.append(row(strong(`${name(f.owner)}种的${k} ×${n+Number(plus)+Number(f.fed)}`),ready?action('收获',false,'pick',arg):time(f.ready,f.ready-f.at)));
      if(!ready)body.append(note('浇水让剩余时间减半。施肥再缩短 60%，增产一份，也更容易发现星露。'),row(action(f.water===null?f.owner===me?'浇水':'帮浇水 +1':name(f.water)+'浇过了',f.water!==null,'water',arg),action(f.fed?'已施肥':'施肥 · 余 '+count('肥料'),f.fed||!count('肥料'),'feedSoil',arg)));
    }
    body.append(button('‹ 查看六块田',()=>show('farm')));
  }
  function pen(){
    body.append(row(button('全部',()=>show('pen'),arg==null?'primary':''),...H.animals.map(([k],i)=>button(k,()=>show('pen',i),arg===i?'primary':''))));
    H.animals.forEach(([k,feed,item,sec],i)=>{
      if(arg!=null&&arg!==i)return;
      const t=w.pens[i],ready=t&&t<=now();
      body.append(row(Meadow.icon(Meadow.animal(i,ready?1:t?3:0),50),group('wo-info',strong(k),note(`${item} ×2 · ${sec} 秒`)),ready?action('收取'+item,false,'pen',i):t?time(t,sec*1000):action(`喂${feed} · 余 ${count(feed)}`,!count(feed),'pen',i)));
    });body.append(link('去种饲料','farm'));
  }
  function fishing(){
    const pond=stage.root;
    const line=w.lines[me],cast=action('抛竿',false,'cast'),reel=action('提竿！',false,'reel',line?.id),status=strong('');
    body.append(row(status,cast,reel),note('看到浮漂下沉就提竿，每次有两次咬钩机会。'),row(...H.fish.map((k,i)=>group('wo-catch',Meadow.icon(Meadow.animal(i+3),52),strong(`${k} ×${w.caught[i]}`)))));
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
    if(cook||shop)body.append(note('点名称预览成品 · 材料显示背包数量 / 所需数量'));
    if(shop&&!arg)body.append(note('面粉用来烘焙，花束可以送人，肥料能加快作物生长。'));
    H.recipes.forEach(([k,cost],i)=>{
      const building=H.buildings.indexOf(k),furniture=Living.catalog.findIndex(r=>r[0]===k);
      if(cook?!H.food.includes(k):shop?H.food.includes(k)||(building>=0?1:furniture>=0?2:0)!==(arg||0):facility!==i)return;
      const done=has(k)||furniture>=0&&Living.own(state,furniture),need=Object.entries(cost),ready=need.every(([key,n])=>count(key)>=n);
      const pick=button(`${k}${H.outputs(w,k)>1?' ×2':''}`,()=>{selection=k;render();},'wo-sample');
      if(shop||cook){selection??=k;pick.setAttribute('aria-pressed',String(selection===k));}
      const info=group('wo-info',shop||cook?pick:strong(k));
      if(building>=0)info.append(note(detail[building]));if(furniture>=0)info.append(note('回小窝装修时摆放'));
      if(!done)info.append(note(need.map(([key,n])=>`${key} ${count(key)}/${n}`).join(' · ')));
      body.append(row(Meadow.icon(Meadow.item(k),48),info,action(done?'已拥有':building>=0?'建造':cook?'烹饪':'制作',done||!ready,'make',i)));
    });
    if(cook)body.append(row(link('磨面粉','craft'),link('送给搭档','post')));
    else body.append(row(link('去拾木','wood'),link('去农场','farm'),link('去钓鱼','fish')));
  }
  function post(){
    const incoming=w.post.filter(x=>x.from!==me);
    for(const x of incoming)body.append(row(Meadow.icon(Meadow.item(x.item)),strong(`${name(x.from)}留的${x.item}`),action('拆开',false,'receive',x.id)));
    body.append(note(`寄给${name(1-me)} · 已寄出 ${w.post.length-incoming.length} 份待拆。拆开后两人各成长 2 点。`));
    const gifts=grid();H.gifts.forEach((k,i)=>{
      if(!count(k))return;
      const send=action(`寄出${k} ×1`,w.post.length>=20,'send',i);
      send.prepend(Meadow.icon(Meadow.item(k)));gifts.append(send);
    });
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
    const full=panel in Meadow.landscapes;
    label.textContent=titles[panel];sheet.dataset.panel=panel;sheet.classList.toggle('wo-detail',full);
    back.textContent=cancelWork?'取消动作':full?'‹ 地图':'收起 ↓';guide.hidden=!full&&panel!=='preview';
    spots.replaceChildren();
    const d=H.daily(w,now());
    switch(panel){
      case 'preview':overview();break;
      case 'farm':farm();break;
      case 'plot':plot();break;
      case 'pen':pen();break;
      case 'post':post();break;
      case 'fish':fishing();break;
      case 'log':journal();break;
      case 'bag':{
        const items=grid();items.classList.add('items');
        for(const [k,n] of Object.entries(w.bag))if(n)items.append(group('wo-stock',Meadow.icon(Meadow.item(k)),strong(`${k} ×${n}`)));
        body.append(note('两个人共用材料和收成。鱼优先使用银鲫，时令指四季限定作物。'),items,row(link('去厨房','kitchen'),link('去木作坊','craft'),link('寄礼物','post')));break;
      }
      case 'tree':body.append(note('一天一次。两个人都浇了水，树下就会落下一颗星露。'),row(...roles.map((r,i)=>strong(`${name(i)} ${d.water[i]?'💧':'○'} · ${w.tree[i]} 次`))),action(d.water[me]?'今天浇过啦':'给树浇水',d.water[me],'tree'));break;
      case 'wood':{
        const next=w.wood[me];if(next>now())refreshAt=next;
        body.append(row(Meadow.icon(Meadow.item('木材'),54),group('wo-info',strong(`共享木材 ×${count('木材')}`),note('每人每 90 秒可拾取两份')),action(next>now()?'等待再生':'拾取木材 ×2',next>now(),'wood')),link('去木作坊','craft'));break;
      }
      case 'bee':if(!has('小蜂箱'))recipes();else body.append(note('收集蜂蜜来做面包和果茶。'),w.honey>now()?time(w.honey,300000):action('采蜂蜜 ×2',false,'honey'),link('去厨房','kitchen'));break;
      case 'swing':if(!has('双人秋千'))recipes();else body.append(note('坐上秋千，等另一只也坐过来。'),button('坐上秋千',()=>{closePanel();map.wave(5);},'primary'));break;
      case 'spring':if(!has('星泉喷池'))recipes();else body.append(button('许下一个心愿',()=>api.life('心愿'),'primary'));break;
      case 'invite':body.append(note('搭档还没出门。可以先留份礼物，或在聊天里约好见面的地方。'),row(link('留礼物','post'),button('聊天',chat)));break;
      case 'emote':body.append(grid(...['💗 比心','👋 招手','🌸 撒花','🎵 哼歌'].map((k,i)=>button(k,()=>{closePanel();map.wave(i+1);api.sound('magic');}))));break;
      case 'routes':directory();break;
      default:recipes();
    }
    const key=panel==='preview'?arg.k:panel;
    stage.set(key,panel==='preview'?arg.i:arg,full,selection);
    if(full){hotspots();localNotes();}
    body.scrollTop=scroll;
  }
  function tick(){
    if(!dialog.open||document.hidden)return;
    fishTick?.();const sec=Math.floor(now()/1000);if(sec===second)return;second=sec;
    summary();if(root.dataset.sky!==sky())root.dataset.sky=sky();
    if(panel&&(now()>=refreshAt||Living.day(now())!==Living.day(now()-1000)))render();
    else for(const node of body.querySelectorAll('[data-until]')){
      const t=+node.dataset.until;node.textContent=remaining(t);
      const bar=node.nextElementSibling;if(bar?.tagName==='PROGRESS')bar.value=bar.max-(t-now());
    }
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
    stage=meadowStage({me,world:()=>w,hero:()=>map?.art(),portrait,now,sky,covered,remaining});
    label=strong('');body=el('div','wo-body');back=button('收起 ↓',closePanel);
    guide=button('导览',()=>show('routes'));spots=el('div','wo-spots');stage.view.append(spots);
    sheet=group('wo-sheet',row(back,label,guide),stage.root,body);
    mask=group('wo-mask',sheet);mask.hidden=true;mask.onclick=e=>{if(e.target===mask)closePanel();};
    tip=el('div','wo-toast','正在铺开地图…');tip.setAttribute('role','status');
    dialog.replaceChildren(top,root,tools,nav,dock,mask,tip);dialog.showModal();api.music('world');summary();
    nav.inert=dock.inert=tools.inert=atlas.disabled=true;
    try{
      const mounted=await M.mount(scene,{me,pair:()=>pair,state:()=>w,now,sky,covered,freeHeight:()=>panel?Math.max(48,root.clientHeight+nav.offsetHeight+dock.offsetHeight-sheet.offsetHeight):0,fishing:()=>panel==='fish',inside:()=>panel in Meadow.landscapes,preview,visit:show,publish,locate});
      if(scene!==root||!dialog.open){mounted?.dispose();return;}
      map=mounted;nav.inert=dock.inert=tools.inert=atlas.disabled=false;
      tip.hidden=true;heartbeat=setInterval(()=>{if(!document.hidden)map.pulse();},25000);timer=setInterval(tick,100);
      if(key)preview(key);else if(!w.log.length)toast('点建筑预览地点，拖动看看四周');
    }catch(e){console.error(e);if(scene===root)tip.textContent='地图加载失败，请回家后再试';}
  }
  dialog.oncancel=e=>{if(panel){e.preventDefault();closePanel();}};
  dialog.onclose=()=>{
    cancelWork?.();stage.dispose();clearInterval(timer);clearInterval(heartbeat);clearTimeout(toastTimer);panel='';map?.dispose();map=root=inbox=fishTick=null;
    dialog.replaceChildren();publish(null);if(!document.querySelector('#pw-home').hidden)api.music(null);
  };
  document.addEventListener('visibilitychange',()=>{if(map&&!document.hidden)map.pulse();});
  entry.onclick=()=>open();setInterval(()=>{if(!dialog.open&&!document.hidden)summary();},5000);
  return {open,pairChanged(next,session){if(pair&&next.me!==pair.me&&dialog.open)dialog.close();pair=next;store=session;me=Number(pair.me==='dog');summary();},
    paint(s){state=s;w=s.world||H.fresh();entry.hidden=false;summary();if(dialog.open)render();}};
}
