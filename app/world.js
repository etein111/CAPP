function mountLittleWorld(api){
  const H=Homestead,M=LittleMap,{el,button}=Tables,now=api.now;
  const dialog=document.querySelector('#wo'),entry=document.querySelector('#wo-open');
  const roles=['cat','dog'];
  const detail=['一起荡秋千','四季播种，生长快 25%','面粉产量翻倍','每 5 分钟可采蜜','在小镇许个愿','给庭院围上花篱'];
  const titles={...Object.fromEntries(M.places.map(([k,v])=>[k,v])),bag:'共享背包',log:'田园手记',invite:'一起散步',emote:'打个招呼',routes:'爪印小镇 · 导览',plot:'菜地',plan:'计划木牌'};
  let pair,store,me,state,w,map,root,tip,toastTimer,hud,peer,atlas,mask,sheet,label,body,nav,inbox,tools,dock;
  let panel='',arg,loading=false,writing=false,outgoing,second,heartbeat,timer,fishTick,refreshAt;
  let stage,cancelWork,resume,deferred,marker,planButton,urgent;
  const positions=new Map();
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
    if(marker){const best=urgent=priority();marker.hidden=!best;if(best&&marker.textContent!==best.text)marker.textContent=best.text;}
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
  const portrait=k=>Meadow.facade(k)||(k in Meadow.structures?Meadow.model(k):map.house(place(k)[5]));
  const area=k=>k==='plot'?'farm':k;
  let back,guide,spots,selection;
  const ui={plate:0,paper:0,prep:0,pose:0,swatch:0,prize:16,recipient:1,region:0,bay:0,album:'全部',season:'四季',gift:null};
  const own=k=>{const f=Living.catalog.findIndex(r=>r[0]===k);return has(k)||f>=0&&Living.own(state,f);};
  const recipe=i=>H.recipes[i][0],goal=()=>w.plan&&recipe(w.plan.i);
  const flag=()=>w.plan&&!w.plan.done&&w.plan.plot!=null&&w.plots[w.plan.plot]?.at===w.plan.sown?w.plan.plot:null;
  const together=()=>{const t=pair.trails?.[roles[1-me]];return t?.[2]===5&&now()-t[3]<75000;};
  function priority(){
    if(w.post.some(g=>g.from!==me))return {key:'post',icon:'✉',text:'拆礼物'};
    const plot=flag(),f=w.plots[plot],help=f&&(f.ready<=now()||f.water===null&&f.owner!==me);
    const key=help?'farm':H.next(w);
    if(key)return {key,icon:'⚑',text:help?`${plot+1} 号田 · ${f.ready<=now()?'收获':'帮浇水'}`:goal()+' · '+titles[key],plot:help?plot:null};
    if(w.plots.some(f=>f&&f.ready<=now()))return {key:'farm',icon:'✓',text:'收获成熟作物'};
    if(w.pens.some(t=>t&&t<=now()))return {key:'pen',icon:'✓',text:'收取牧场产物'};
  }
  const choice=(text,active,fn)=>{const b=button(text,fn);b.setAttribute('aria-pressed',String(active));return b;};
  const options=(values,key,fn)=>group('wo-choices',...values.map((v,i)=>choice(v,ui[key]===i,()=>{ui[key]=i;fn?.(i);render();})));
  const itemIcon=(k,n)=>Meadow.icon(Meadow.item(k==='鱼'?'银鲫':k==='时令'?H.crops[5+H.season(now())][0]:k)||Meadow.prop(1),n);
  const path=(k)=>button('去'+titles[H.origin(k)],()=>{ui.find=k;preview(H.origin(k));},'wo-way');
  const steps=list=>group('wo-steps',...list.map(e=>note(`${name(e.p)} · ${e.step}`)));
  function materials(i){
    const list=group('wo-ingredients');
    for(const [k,n] of Object.entries(H.recipes[i][1])){
      const have=count(k),missing=n-have,r=row(itemIcon(k,34),strong(`${k} ${have}/${n}`));
      if(missing>0)r.append(note('缺 '+missing),path(k));else r.append(note('✓ 齐了'));
      list.append(r);
    }return list;
  }
  function pin(i){
    const a=w.plan;
    if(a&&i===a.i&&!a.done)return show('plan');
    if(a&&!confirm(`「${goal()}」${a.done?'已完成':'进行中'}\n${a.steps.map(e=>name(e.p)+' · '+e.step).join('、')||'还没有记录'}\n${i===null?'收起木牌':'换成「'+recipe(i)+'」'}？已有物品会保留。`))return;
    act('plan',i,a?.id||0);
  }
  function board(){
    const a=w.plan;
    if(a){
      const k=goal(),next=H.next(w);
      body.append(group('wo-board',row(itemIcon(k,58),group('wo-info',strong(k),note(name(a.by)+(a.done?' · 已完成':' · 想一起做'))),button('收起',()=>pin(null))),steps(a.steps)));
      if(flag()!=null)body.append(button(`⚑ 去看 ${a.plot+1} 号田 · ${H.crops[w.plots[a.plot].crop][0]}`,()=>preview('plot',a.plot)));
      if(!a.done)body.append(materials(a.i));
      if(next)body.append(button('下一步 · '+titles[next],()=>preview(next),'primary'));
      else body.append(link('看看我们的纪念卡','memory'));
    }else body.append(row(Meadow.icon(Meadow.prop(0),66),group('wo-info',strong('今天一起做什么？'),note('钉好一张图纸，对方上线就能接手。'))));
    body.append(note('计划不占用材料，随时能换。种下作物后可以在田边插旗。'),strong(a?'换一张图纸':'选一张图纸'));
    const list=grid();for(const i of [9,3,16,1,0,2,4,5,6,7,8,10,11,12,13,14,15]){
      const k=recipe(i);if(own(k)||a?.i===i&&!a.done)continue;
      const b=button(k,()=>pin(i));b.prepend(itemIcon(k,46));list.append(b);
    }body.append(list);
  }
  function draft(key,placeholder,max,init=''){
    const input=el('input','wo-draft');input.placeholder=placeholder;input.type='text';input.maxLength=max;input.lang='zh-CN';input.setAttribute('aria-label',placeholder);
    const id='wo:'+me+':'+key;
    try{input.value=sessionStorage.getItem(id)??init;}catch{input.value=init;}
    input.oninput=()=>{try{sessionStorage.setItem(id,input.value);}catch{}};
    input.onblur=()=>{if(deferred)setTimeout(()=>{if(deferred)render();},160);};return input;
  }
  function clearDraft(key){try{sessionStorage.removeItem('wo:'+me+':'+key);}catch{}}
  function wraps(){
    return group('wo-choices',...H.papers.map((k,i)=>{
      const b=choice(k,ui.paper===i,()=>{ui.paper=i;render();});b.prepend(Meadow.icon(Meadow.prop(7+i),46));return b;
    }));
  }
  function direct(k,game){
    if(k==='home')return dialog.close();
    if(['game','box','cafe'].includes(k)){
      resume={panel,arg,scroll:body.scrollTop,selection,view:map.snapshot()};
      dialog.close();api.page(k==='box'?'box':'game');if(k==='cafe'||game)api.game(game||'cafe');return;
    }
    if(['mail','closet','store'].includes(k))return api.life({mail:'贴贴',closet:'衣柜',store:'小铺'}[k]);
    chat();if(k==='memory'&&document.querySelector('#chat').open)document.querySelector('#chat [data-memory]').click();
  }
  const shortcuts={game:'游乐场',cafe:'经营甜品店',box:'惊喜站',home:'回家',closet:'衣柜',store:'小铺',mail:'贴贴',chat:'聊天',memory:'记忆图谱'};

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
    const help=H.needs(w).filter(r=>r.have<r.n&&r.at===key);
    if(key==='farm'&&flag()!=null)stat.farm+=` · ⚑ ${flag()+1} 号田`;
    if(key==='wood'&&w.wood[me]>nowAt){stat.wood+=' · 再生 '+remaining(w.wood[me]);refreshAt=w.wood[me];}
    if(key==='spring'&&w.pool)stat.spring='有共同心愿 · '+(w.pool.echo?'已回应':'待回应');
    if(key==='memory')stat.memory=`纪念册 · ${w.memories?.length||0} 张`;
    if(key==='home')stat.home=(w.exhibit||w.display!=null?'展架有新布置':'空展架')+` · ${w.post.length} 份礼物`;
    if(key==='chat')stat.chat=H.moods[w.moods?.[1-me]]||'窗边双人座';
    if(key==='box')stat.box=`惊喜币 ${Station.get(state).coins}`;
    if(key==='game')stat.game=state.invite?.status==='pending'?'有待回应的约战票':`进行中 ${Arcade.matches(state).filter(g=>!g.result).length} 场`;
    if(key==='closet')stat.closet=w.hanger?.[1-me]!=null?'搭档留了一套穿搭':'双人试衣间';
    if(key==='store')stat.store=w.rooms?.[1-me]?'有新样板间':'试摆家具';
    if(key==='mail')stat.mail=`明信片 ${state.life?.mail.filter(m=>m.stamp!=null).length||0} 张`;
    if(key==='cafe')stat.cafe=w.taste?.day===Living.day(nowAt)?'今日试吃已开始':'等你来试吃';
    const district=region(p),title=k==='plot'?`${i+1} 号田`:p[1];
    label.textContent=M.districts[district][0]+' · 地点预览';
    const info=group('wo-info',strong(title),note(stat[key]||H.seasons[H.season(now())]+'季 · '+M.districts[district][0]));
    const enter=button('进入'+title,()=>{closePanel();map.visit(k,i);},'primary');
    body.append(row(Meadow.icon(portrait(key),54),info,enter),note(descriptions[key]));
    if(help.length)body.append(strong('⚑ '+goal()+' · '+help.map(r=>`${r.k} 还缺 ${r.n-r.have}`).join('、')));
    if(shortcuts[key])body.append(button('直达'+shortcuts[key],()=>direct(key)));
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
    if(panel==='craft'||panel==='kitchen'){const target=[...body.querySelectorAll('button.primary')].find(b=>/手磨|制作|烹饪|建造/.test(b.textContent));if(target)hotspot(target.disabled?'看缺料':panel==='craft'?'动手制作':'开始烹饪',60,92,()=>target.disabled?body.querySelector('.wo-ingredients')?.scrollIntoView({block:'nearest'}):target.click());}
    if(panel==='farm')w.plots.forEach((f,i)=>hotspot(`${i+1} · ${!f?'播种':f.ready<=now()?'收获':f.water===null?'浇水':'生长'}`,33+i%3*26,i<3?54:89,()=>show('plot',i)));
    if(panel==='pen')H.animals.forEach(([k],i)=>hotspot(k,34+i*24,92,()=>show('pen',i)));
    if(panel==='fish'){
      const b=hotspot('',64,91,()=>body.querySelector('.wo-hook button:not([hidden])')?.click()),tick=fishTick;
      fishTick=()=>{tick();const text=body.querySelector('.wo-hook button:not([hidden])').textContent;if(b.textContent!==text)b.textContent=text;};fishTick();
    }
    if(['tree','wood','bee','florist','spring','swing','post'].includes(panel)){
      const target=body.querySelector('button.primary:not(:disabled)');
      if(target)hotspot(target.textContent,65,92,()=>target.click(),target.disabled);
    }
  }
  function closePanel(){
    if(panel==='swing')map.wave(0);
    if(panel)positions.set(panel+':'+arg,body.scrollTop);
    cancelWork?.();stage.set('');panel='';fishTick=null;mask.hidden=true;body.replaceChildren();
    root.inert=nav.inert=tools.inert=dock.inert=false;
  }
  function goto(k){preview(k);}
  function show(k,i){
    if(cancelWork)return;
    if(panel==='swing'&&k!=='swing')map.wave(0);
    if(k==='home')ui.display=undefined;
    if(panel&&panel!=='preview')positions.set(panel+':'+arg,body.scrollTop);
    if(k in Meadow.landscapes){
      ui.visited|=1<<region(place(area(k)));
      try{localStorage.setItem('wo-regions:'+me,String(ui.visited));}catch{}
      if(k==='swing'&&has('双人秋千'))map.wave(5);
      if(k==='craft'&&i==null&&w.plan&&!w.plan.done&&H.bench(goal())==='craft')i=w.plan.i>=15?2:H.buildings.includes(goal())?1:0;
    }
    if(k!==panel||arg!==i){selection=null;ui.prep=0;}
    if(k==='craft'&&ui.find==='面粉'){i=0;selection='面粉';ui.find=null;}
    if(k==='pen'&&i==null&&w.plan&&!w.plan.done){const target=H.needs(w).find(r=>r.at==='pen'&&r.have<r.n);if(target)i=H.animals.findIndex(row=>row[2]===target.k);}
    if(k==='post'&&ui.gift==null&&w.plan?.parcel)ui.gift=H.gifts.indexOf(goal());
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
    if(deferred){deferred=false;render(true);return toast('搭档刚更新了这里，请确认后再试。');}
    if(navigator.onLine===false&&location.protocol!=='file:')return toast('离线中 · 可以先逛逛，联网后再操作');
    const revision=api.revision(),owner=stage,container=sheet,controls=body,initial=w,j=Meadow.job(v,w);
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
          render();return toast('搭档刚照料过这里，已同步最新状态');
        }
      }
      const startPanel=panel,ok=await api.act(v,revision);
      if(!dialog.open||stage!==owner||panel!==startPanel)return;
      if(!ok){render();return toast(document.querySelector('#play-notice').textContent||'正在同步，请稍后再试');}
      const op=v[0],msg=w.log.find(e=>e.p===me&&!e.text.startsWith('完成「'))?.text;
      const miss=op==='reel'&&msg?.includes('溜走');
      if(op==='receive')reward=Meadow.item(w.memories?.find(c=>c.parcel===v[1])?.title);
      if(op==='cardMail')clearDraft('mail');
      if(op==='send'){clearDraft('gift');ui.gift=null;}
      if(op==='annotate')clearDraft('note'+v[1]);
      if(op==='ring'){for(let i=0;i<3;i++)setTimeout(()=>{if(dialog.open&&panel==='swing')api.sound(['drop','magic','draw'][(i+w.bell.tone)%3]);},220*i);}
      if(op==='make')ui.prep=0;
      if(op==='reel'&&!miss)reward=Meadow.item(H.fish.find((k,i)=>w.caught[i]>initial.caught[i]));
      else if(j?.product&&j.type!=='pen')reward=Meadow.item(j.product);
      api.sound(miss?'miss':({wood:'haul',pick:'haul',cast:'splash',water:'splash',send:'draw',receive:'win',make:'magic',reel:'haul'})[op]||'drop');
      if(op!=='cast')toast(msg);
      loading=false;
      if(panel==='plot'&&arg===v[1]&&op==='pick')show('farm');
      else if(op==='make'&&panel==='kitchen'&&ui.recipient===1)pack(recipe(v[1]));
      else if(op==='plan'&&panel!=='plan')show('plan');
      else render();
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
    if(flag()!=null)body.append(button(`⚑ ${flag()+1} 号田 · ${goal()}`,()=>show('plot',flag()),'primary'));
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
        const wanted=H.needs(w).some(r=>r.have<r.n&&(r.k===k||r.k==='时令'&&s!=null||r.k==='面粉'&&k==='小麦'||r.k==='花束'&&k==='雏菊'));
        const b=button('',()=>act('plant',arg,i),wanted&&!locked?'wo-needed':'',locked);
        b.append(Meadow.icon(Meadow.item(k)),strong(`${k} ×${n}`),el('small','',locked?H.seasons[s]+'季或温室':Math.ceil(sec*(has('玻璃温室') ? .75 : 1))+' 秒'));seeds.append(b);
      });body.append(note('选一包种子种下吧 · '+H.seasons[H.season(now())]+'季'),seeds);
    }else{
      const [k,,n]=H.crops[f.crop],ready=f.ready<=now(),plus=f.water!==null&&f.water!==f.owner;
      body.append(row(strong(`${name(f.owner)}种的${k} ×${n+Number(plus)+Number(f.fed)}`),ready?action('收获',false,'pick',arg):time(f.ready,f.ready-f.at)));
      if(w.plan&&!w.plan.done)body.append(action(flag()===arg?'⚑ 木牌已插在这里':'⚑ 插旗 · 请搭档接手',flag()===arg,'flag',arg,w.plan.id));
      else if(!w.plan)body.append(button('新建合作计划',()=>show('plan')));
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
      if(t)body.append(row(note((w.fedBy?.[i]!=null?name(w.fedBy[i])+'喂了'+feed+' · ':'')+(ready?'可以收取':'在休息')),button('摸摸'+k,()=>{ui.pat={i,at:performance.now()};api.sound('drop');toast(['小鸡扑扑翅膀','奶牛蹭蹭手心','白兔抖抖耳朵'][i]);})));
      if(!t&&!count(feed))body.append(path(feed));
    });body.append(link('去种饲料','farm'));
  }
  function fishing(){
    const pond=stage.root;
    const line=w.lines[me],cast=action('抛竿',false,'cast'),reel=action('提竿！',false,'reel',line?.id,sky()),status=strong('');
    body.append(group('wo-row wo-hook',status,cast,reel),note('看到浮漂下沉就提竿，每次有两次咬钩机会。'),options(['近岸','荷叶湾'],'bay'),strong('鱼拓图鉴 · 首次捕获'));
    H.fish.forEach((k,i)=>{
      const first=w.first?.[i],printed=w.memories?.some(c=>c.kind==='fish'&&c.title===k);
      body.append(row(Meadow.icon(Meadow.animal(i+3),52),group('wo-info',strong(`${k} ×${w.caught[i]}`),note(first?`${name(first.by)} · ${Living.day(first.at)} · ${({day:'晴',rain:'雨',snow:'雪',night:'夜',dusk:'晚霞'})[first.sky]}`:w.caught[i]?'已发现':'未发现')),action(printed?'已拓印':'拓印',!w.caught[i]||printed,'imprint',i)));
    });
    body.append(row(...[10,13,16].map(i=>button(recipe(i),()=>pin(i),'',own(recipe(i))))));
    let last;
    fishTick=()=>{
      const phase=line?H.bite(line,now()):'idle';if(phase===last)return;last=phase;
      if(phase==='bite')api.sound('magic');
      pond.dataset.phase=phase;status.textContent={wait:'静静等一等…',bite:'咬钩啦！',idle:'湖面很平静',gone:'鱼儿游远了'}[phase];
      reel.hidden=['idle','gone'].includes(phase);cast.hidden=!reel.hidden;
    };fishTick();
  }
  function recipes(){
    const cook=panel==='kitchen',shop=panel==='craft',florist=panel==='florist',facility={swing:3,bee:6,spring:7,florist:1}[panel];
    const section=i=>H.buildings.includes(recipe(i))?1:i>=15?2:0;
    if(shop)body.append(row(...['材料','庭院','家具'].map((k,i)=>choice(k,i===(arg||0),()=>show('craft',i)))));
    if(cook)body.append(options(['放进共享背包','做给'+name(1-me)],'recipient'));
    const ids=H.recipes.map((_,i)=>i).filter(i=>cook?H.food.includes(recipe(i)):shop?!H.food.includes(recipe(i))&&section(i)===(arg||0):facility===i);
    const active=ids.find(i=>recipe(i)===selection)??ids.find(i=>w.plan?.i===i&&!w.plan.done)??ids[0];
    const k=selection=recipe(active),built=own(k),can=Object.entries(H.recipes[active][1]).every(([n,q])=>count(n)>=q);
    if(shop||cook){
      const list=group('wo-menu');for(const i of ids){
        const b=choice(recipe(i),i===active,()=>{selection=recipe(i);ui.prep=0;render();});b.prepend(itemIcon(recipe(i),38));list.append(b);
      }body.append(list);
    }
    const help=detail[H.buildings.indexOf(k)]||({面粉:has('风车磨坊')?'风车磨坊 · 每次产出 2 份':'手磨 · 每次产出 1 份',番茄烤鱼:'依次消耗银鲫、锦鲤、月光鱼',四季果茶:'依次使用樱花、西瓜、南瓜、雪梨',花束:'换包装不消耗雏菊'})[k]||(active>=15?'做好后回小窝装修摆放':'确认制作时才消耗材料');
    body.append(row(itemIcon(k,52),group('wo-info',strong(k+(built?' · 已拥有':'')),note(help)),built?button('回家布置',()=>direct('home')):button(w.plan?.i===active&&!w.plan.done?'⚑ 进行中':'钉到木牌',()=>pin(active))));
    if(!built){
      body.append(materials(active));
      if(florist)body.append(wraps(),button('转动花束',()=>{ui.reverse=!ui.reverse;}));
      if(cook){
        if(['蜂蜜面包','四季果茶'].includes(k))body.append(note('蜂蜜 · '+H.scents[w.scentJar||0]+'香'));
        body.append(options(['看成品','备料','搅拌','摆盘'],'prep'));
        if(ui.prep===3)body.append(options(['奶油白','樱花粉','青瓷绿'],'plate'));
      }
      const label=cook?(ui.prep?'确认制作':'一键烹饪'):florist?'扎好花束':active===0?'转动手磨':H.buildings.includes(k)?'建造':'制作';
      body.append(action(`${label} · ${k} ×${H.outputs(w,k)}`,!can,'make',active,florist?ui.paper:null,cook?ui.plate:null));
    }
    if(H.gifts.includes(k)&&count(k))body.append(button(`去包装${k} · 余 ${count(k)}`,()=>pack(k),'primary'));
    if(cook)body.append(row(link('磨面粉','craft'),link('送给搭档','post')));
    if(shop)body.append(row(link('去拾木','wood'),link('去农场','farm'),link('去厨房','kitchen')));
  }
  function pack(k){ui.gift=H.gifts.indexOf(k);if(k==='花束')ui.paper=w.ribbon||0;preview('post');}
  function post(){
    const incoming=w.post.filter(x=>x.from!==me),full=w.post.length>=20;
    for(const x of incoming)body.append(row(Meadow.icon(Meadow.prop(7+(x.paper||0)),56),strong(`${name(x.from)}的礼物`),action('拆开',false,'receive',x.id)));
    const card=w.memories?.find(c=>c.kind==='post');if(card)cardView(card,true);
    body.append(note(`寄给${name(1-me)} · 已寄出 ${w.post.length-incoming.length} 份待拆。拆开后两人各成长 2 点。`));
    const gifts=grid();H.gifts.forEach((k,i)=>{
      if(!count(k))return;
      const b=choice(`${k} ×${count(k)}`,ui.gift===i,()=>{ui.gift=i;if(k==='花束')ui.paper=w.ribbon||0;render();});
      b.prepend(itemIcon(k));gifts.append(b);
    });
    if(!gifts.children.length)body.append(strong('先做份料理或扎束花吧'));
    body.append(gifts);
    const k=H.gifts[ui.gift];
    if(k&&count(k)){
      const text=draft('gift','给礼物加一句短签（可留空）',42);
      body.append(wraps(),text,button(full?'信箱满了 · 先拆礼物':`确认寄出 · 消耗${k} ×1`,()=>act('send',ui.gift,ui.paper,text.value),'primary',full));
    }
    body.append(row(link('去做饭','kitchen'),link('去扎花','florist'),link('寄明信片','mail')));
  }
  const cardPlaces={post:'庭院信箱',craft:'木作坊',swing:'双人秋千',mail:'小镇邮局',game:'游戏厅',cafe:'甜品店',fish:'垂钓栈桥'};
  function cardView(c,compact=false){
    const saved=c.votes.every(Boolean),stamp=c.reply!=null?' · '+H.reactions[c.reply]:'',stage=group('wo-card');
    stage.dataset.kind=c.kind;
    const pic=Meadow.item(c.title)||Meadow.prop(({mail:15,post:10,game:0,swing:12,cafe:6})[c.kind]??1);
    stage.append(row(Meadow.icon(pic,54),group('wo-info',strong(c.title+stamp),note(`${cardPlaces[c.kind]} · ${Living.day(c.at)}`))));
    if(c.note)stage.append(el('p','wo-letter',c.note));
    if(c.steps?.length)stage.append(steps(c.steps));
    if(c.looks){const photo=group('wo-photo');c.looks.forEach((look,p)=>photo.append(Wardrobe.sample(pair[roles[p]].pose.split('-')[0],look[1]||look[0],look)));stage.append(photo);}
    if(c.picks)stage.append(note(c.picks.map((k,i)=>name(i)+' · '+H.desserts[k]).join('　')));
    if(c.match)stage.append(note(Tables.catalog[c.game]?.[0]+' · '+(Number.isInteger(c.winner)?name(c.winner)+'赢了':c.winner==='tie'?'平局':'一起玩过')));
    if(c.kind==='post')stage.append(note(`${name(c.from)} → ${name(c.author)} · ${H.papers[c.paper]}包装${c.scent?' · '+H.scents[c.scent]+'香':''}`));
    if(c.kind==='post'&&c.author===me&&c.reply==null)stage.append(group('wo-choices',...H.reactions.map((k,i)=>button(k,()=>act('react',c.id,i)))));
    c.notes.forEach((n,i)=>{if(n)stage.append(note(name(i)+'：「'+n+'」'));});
    const controls=row();
    if(!c.votes[me])controls.append(action(c.votes[1-me]?'同意收藏':'提议收藏',false,'keep',c.id));
    else if(!saved)controls.append(note('已提议 · 等另一枚爪印'));
    if(saved)controls.append(action(w.exhibit===c.id?'撤展':'摆到门廊',false,'exhibit',w.exhibit===c.id?null:c.id));
    if(compact)controls.append(link('到图书馆','memory'));
    else controls.append(button(ui.flipped===c.id?'正面':'翻到背面',()=>{ui.flipped=ui.flipped===c.id?null:c.id;render();}));
    stage.append(controls);
    if(!compact&&ui.flipped===c.id){
      const source=document.querySelector('#chat');
      if(c.source)stage.append(row(button('查看原消息',()=>{chat();if(source.open)source.dispatchEvent(new CustomEvent('world-source',{detail:c.source}));}),action('取消关联',false,'source',c.id,null)));
      else stage.append(button('从聊天里选一条 · 点消息旁的 ···',()=>{
        chat();if(source.open)source.dispatchEvent(new CustomEvent('world-pick',{detail:id=>act('source',c.id,id)}));
      }));
      const text=draft('note'+c.id,'我的图注',48,c.notes[me]);
      stage.append(group('wo-back',note(c.votes.map((v,i)=>name(i)+(v?' ✓ 已盖章':' · 待盖章')).join('　')),text,row(button('写入图注',()=>act('annotate',c.id,text.value),'primary'),button('移除卡片',()=>{if(confirm('从两个人的相册移除这张卡？已经获得的物品会保留。'))act('removeCard',c.id);}))));
    }
    body.append(stage);
  }
  function album(saved=false){
    const cards=w.memories||[];
    if(!cards.length){body.append(note('还没有共同纪念。一起做份蛋糕，寄出并拆开就有第一张。'),link('去小厨房','kitchen'));return;}
    if(!saved){
      for(const [key,values] of [['album',['全部','已收藏',...new Set(cards.map(c=>cardPlaces[c.kind]))]],['season',['四季',...H.seasons]]]){
        body.append(group('wo-choices',...values.map(v=>choice(v,ui[key]===v,()=>{ui[key]=v;ui.page=0;render();}))));
      }
    }
    const list=cards.filter(c=>saved?c.votes.every(Boolean):(ui.album==='全部'||ui.album===cardPlaces[c.kind]||ui.album==='已收藏'&&c.votes.every(Boolean))&&(ui.season==='四季'||ui.season===H.seasons[H.season(c.at)]));
    if(!list.length)return body.append(note(saved?'双方盖章的卡才会出现在这里。':'这个筛选下还没有卡。'));
    const i=Math.min(ui.page||0,list.length-1);cardView(list[i]);
    if(list.length>1)body.append(row(button('‹ 上一张',()=>{ui.page=i-1;render();},'',!i),strong(`${i+1} / ${list.length}`),button('下一张 ›',()=>{ui.page=i+1;render();},'',i===list.length-1)));
  }
  function furniture(i){const n=el('i','room-item');n.style.backgroundPosition=(i%4)*100/3+'% '+Math.floor(i/4)*50+'%';return n;}
  function porch(){
    body.append(row(strong('玄关展架'),button('回到小窝',()=>direct('home'),'primary')));
    const current=w.memories?.find(c=>c.id===w.exhibit);
    if(current)cardView(current);else if(w.display!=null)body.append(row(furniture(w.display),strong(Living.catalog[w.display][0]),action('撤展',false,'exhibit',null)));
    else body.append(note('展架还空着。一起收藏一张卡片，或挑一件家里已有的摆件。'));
    body.append(link('选一张纪念卡','memory'));
    const list=grid();Living.catalog.forEach(([k],i)=>{if(!Living.own(state,i))return;const b=choice(k,ui.display===i,()=>{ui.display=i;render();});b.prepend(furniture(i));list.append(b);});body.append(list);
    if(ui.display!=null)body.append(action('换展 · '+Living.catalog[ui.display][0],false,'display',ui.display));
  }
  function town(){
    const l=Living.get(state),other=1-me;
    if(panel==='memory'){
      body.append(row(strong('手作纪念册'),button('记忆图谱',()=>direct('memory'))));album();
    }else if(panel==='mail'){
      const text=draft('mail','给搭档写一句话',56);
      body.append(row(Meadow.icon(Meadow.prop(11),55),strong('盖上旅途邮戳'),button('贴贴',()=>direct('mail'))));
      const regions=group('wo-choices');M.districts.forEach(([k],i)=>{
        if(ui.visited&(1<<i))regions.append(choice(k,ui.region===i,()=>{ui.region=i;render();}));
      });
      body.append(note('到访各区解锁明信片。用贴贴寄送，不消耗背包里的物品。'),regions,text,button('盖章并寄出',()=>act('cardMail',ui.region,text.value),'primary'));
      for(const m of l.mail.filter(m=>m.stamp!=null)){
        const r=group('wo-card',row(Meadow.icon(Meadow.prop(15),43),strong(m.back?'往返双人邮票':name(m.from)+'的来信')),note(m.note));
        if(!m.back&&m.from!==me)r.append(action('盖回程戳',false,'returnStamp',m.id));body.append(r);
      }body.append(link('寄一份礼物','post'));
    }else if(panel==='chat'){
      body.append(row(strong('窗边双人座'),button('打开聊天',chat,'primary')),note(roles.map((_,i)=>`${name(i)} · ${H.moods[w.moods?.[i]]||'还没点单'}`).join('　')),
        group('wo-choices',...H.moods.map((k,i)=>choice(k,w.moods?.[me]===i,()=>act('mood',i)))),strong('选一张话题卡 · 仅放进草稿'));
      for(const q of ['今天哪一刻，你突然想让我也在？','下次见面，我们第一顿吃什么？','如果把今天画成一种天气，会是什么？'])body.append(button(q,()=>{
        const input=document.querySelector('#chat .chat-input');if(input.value&&!confirm('聊天里已经有草稿，要把问题追加在末尾吗？'))return;
        if(input.value.length+q.length>=2000)return toast('草稿太长啦，先整理一下');
        chat();if(!document.querySelector('#chat').open)return;
        input.value+=(input.value?'\n':'')+q;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
      }));
    }else if(panel==='closet'){
      ui.suit??=w.hanger?.[other]??0;
      const chosen=ui.suit;
      ui.looks=roles.map(r=>Wardrobe.sample(pair[r].pose.split('-')[0],chosen));
      if(w.hanger?.[other]!=null)body.append(row(note(name(other)+'给你挂了「'+Living.outfits[w.hanger[other]]+'」'),button('试一试',()=>{ui.suit=w.hanger[other];render();})));
      body.append(options(['站立','浇水','坐秋千'],'pose'),options(['蜜桃','青瓷','海盐','芋泥'],'swatch'));
      const list=group('wo-menu');Living.outfits.forEach((k,i)=>{if(k)list.append(choice(k,chosen===i,()=>{ui.suit=i;render();}));});
      body.append(list,row(action('挂到对方衣架',false,'hanger',chosen),button(Station.unlocked(state,chosen)?'去衣柜试穿':'未解锁 · 去惊喜站',()=>Station.unlocked(state,chosen)?api.life('衣柜',chosen):direct('box'))));
    }else if(panel==='store')sampleRoom();
    else if(panel==='box')cabinet();
    else if(panel==='game')games();
    else if(panel==='cafe')dessert();
  }
  function cabinet(){
    const station=Station.get(state),item=Station.prizes[ui.prize],last=station.log.find(l=>l.item!=null&&['box','spin','craft'].includes(l.op));
    body.append(row(strong(`惊喜币 ${station.coins} · 星砂 ${station.dust}`),button('转动把手 · 去惊喜站',()=>direct('box'),'primary')),
      note(`扭蛋 ${Station.fees.spin} 币 · 套装 ${Station.fees.box} 币 · 气泡 ${Station.bubbleBox.price} 币。重复款变 1 片星砂，扭蛋集齐后变 2 颗星。进站后再确认抽取。`));
    if(last)body.append(note((last.at+86400000>now()&&!last.repeat?'今日橱窗':'上次开出')+' · '+Station.prizes[last.item].name));
    if(item.suit)body.append(group('wo-photo',...roles.map(r=>Wardrobe.sample(pair[r].pose.split('-')[0],item.suit))));
    if(item.bubble){const demo=el('div','ss-sample',item.sample);demo.dataset.skin=item.bubble;body.append(group('ss wo-bubble',demo));}
    const list=group('wo-menu');Station.prizes.forEach(({name},i)=>list.append(choice((station.album.includes(i)?'✓ ':'')+name,i===ui.prize,()=>{ui.prize=i;render();})));
    body.append(strong(item.name+' · '+item.type),note(item.desc),list,note('对方的祝福 · '+(H.reactions[w.bless?.[1-me]]||'等一枚贴纸')),group('wo-choices',...H.reactions.map((k,i)=>choice(k,w.bless?.[me]===i,()=>act('blessing',i)))));
  }
  function sampleRoom(){
    const partner=w.rooms?.[1-me],ownRoom=w.rooms?.[me];
    ui.room??=ownRoom?.room||0;ui.drafts??=[{},{}];ui.piece??=10;
    const d=ui.drafts[ui.room],initial=ownRoom?.room===ui.room?ownRoom.items:null;
    const items=d.items??=Living.catalog.map((_,i)=>initial?.[i]?.slice()||null);
    const roomBox=(pts,r,edit)=>{
      const node=group('wo-mini');node.dataset.room=r;
      const move=(i,x,y,save)=>{
        const pt=[r,x,y,0],ok=H.roomFits(pts,i,pt);
        if(!save)return ok;
        if(!ok)return toast('请避开通道和其他家具');
        pts[i]=pt;render();
      };
      pts.forEach((pt,i)=>{
        if(!pt)return;const n=furniture(i);n.dataset.chosen=i===ui.piece&&edit;node.append(n);
        const draw=(x,y)=>{n.style.left=x+'%';n.style.top=y+'%';};draw(pt[1],pt[2]);
        if(!edit)return;
        n.onpointerdown=e=>{e.stopPropagation();n.setPointerCapture(e.pointerId);ui.piece=i;};
        const point=e=>{const box=node.getBoundingClientRect();return [Math.round(100*(e.clientX-box.left)/box.width),Math.round(100*(e.clientY-box.top)/box.height)];};
        n.onpointermove=e=>{if(!n.hasPointerCapture(e.pointerId))return;const [x,y]=point(e);draw(x,y);n.dataset.legal=move(i,x,y,false);};
        n.onpointerup=e=>{e.stopPropagation();draw(pt[1],pt[2]);move(i,...point(e),true);};
        n.onpointercancel=()=>draw(pt[1],pt[2]);
      });
      if(edit)node.onpointerup=e=>{if(e.target!==node)return;const box=node.getBoundingClientRect();move(ui.piece,Math.round(100*(e.clientX-box.left)/box.width),Math.round(100*(e.clientY-box.top)/box.height),true);};
      return node;
    };
    body.append(options(['窗边读书','深夜游戏'],'room'),roomBox(items,ui.room,true),note('选已有家具，点地板放下，拖动换位置。中间留作通道，试摆不改变小家。'));
    const list=group('wo-menu');Living.catalog.forEach(([k],i)=>{
      const unlocked=Living.own(state,i),b=choice(k+(unlocked?'':' · 获取'),ui.piece===i,()=>{
        if(!unlocked)return i===0||i===6?preview('craft'):i===8||i===9?direct('box'):api.life('小铺');
        ui.piece=i;render();
      });b.prepend(furniture(i));list.append(b);
    });
    body.append(list,row(button('移走',()=>{items[ui.piece]=null;render();},'',!items[ui.piece]),action('展示方案',!items.some(Boolean),'sampleRoom',ui.room,items.map(pt=>pt?[pt[1]-13,pt[2]-48]:null)),button('回家装修',()=>{dialog.close();api.decorate();})));
    if(ownRoom?.vote)body.append(note('♥ 搭档喜欢你的方案'));
    if(partner)body.append(strong(name(1-me)+'的方案'),roomBox(partner.items,partner.room,false),action(partner.vote?'♥ 已投票':'投一颗心',partner.vote,'voteRoom',partner.id));
  }
  function games(){
    const invite=state.invite,title=k=>Tables.catalog[k]?.[0]||'双人游戏',matches=Arcade.matches(state);
    const respond=async(op,v)=>{
      if(!await api.invite(op,v))return toast(document.querySelector('#play-notice').textContent||'邀请已更新');
      if(op==='accept')direct('game',invite.kind);else toast(op==='invite'?'约战票已挂好':'邀请已更新');
    };
    if(invite?.status==='pending'){
      const mine=invite.from===me;
      body.append(row(strong(title(invite.kind)+' · '+(mine?'等回复':'约你玩')),mine?button('取消',()=>respond('cancelInvite',invite.id)):button('接受并进入',()=>respond('accept',invite.id),'primary'),mine?'':button('这次不玩',()=>respond('decline',invite.id))));
    }
    for(const k of ['gomoku','market','mine']){
      const g=matches.find(g=>g.kind===k&&!g.result),mode=g?(k==='market'?Market.baseDays(g.mode):g.mode):Arcade.modes[k][0];
      const v=[k,mode,!!g?.plus];if(g?.world)v.push(g.world);
      body.append(row(group('wo-info',strong(title(k)),note(g?'进行中':k==='market'?'支持三花陪玩':'双人桌')),button(g?'继续':'去玩',()=>direct('game',k),'primary'),button('约战',()=>respond('invite',v),'',invite?.status==='pending'&&invite.from!==me)));
    }
    body.append(button('全部游戏',()=>direct('game')));
    for(const g of state.history.slice(0,6)){
      const saved=w.memories?.some(c=>c.match===g.id);body.append(row(note(Living.day(g.at)+' · '+title(g.kind)),action(saved?'已留票根':'印票根',saved,'ticket',g.id)));
    }
  }
  function dessert(){
    const g=Arcade.matches(state).find(g=>g.kind==='cafe'),day=g?.bakery&&g.offer,vote=w.taste?.day===Living.day(now())?w.taste.picks:[null,null];
    const sales=Array(6).fill(0);for(const a of g?.reveals?.[0]?.accounts||[])for(const m of a.menu)sales[m.dish]+=m.sold;
    body.append(row(strong('今天的暗号甜点'),button(g&&!g.result?'继续营业':'经营甜品店',()=>direct('cafe'),'primary')));
    if(day)body.append(note(CafeRules.weather[day.weather]+' · '+day.guests.length+' 位客人'));
    ui.sweet=vote[me]??(sales.some(Boolean)?sales.indexOf(Math.max(...sales)):2);
    if(sales.some(Boolean))body.append(note('上次畅销 · '+CafeRules.food[sales.indexOf(Math.max(...sales))]));
    if(vote[me]==null)body.append(note('猜猜对方会选哪一款？都选好再揭晓，不花食材和营业款。'),grid(...H.desserts.map((k,i)=>{const b=action(k,false,'taste',i);b.prepend(CafeScene.dish(i));return b;})));
    else if(vote[1-me]==null)body.append(note('选好了「'+H.desserts[vote[me]]+'」，等另一张小票。'));
    else{const c=w.memories?.find(c=>c.kind==='cafe'&&Living.day(c.at)===Living.day(now()));if(c)cardView(c,true);else body.append(note(vote.map(i=>H.desserts[i]).join(' · ')));}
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
    if(!reset&&document.activeElement?.classList.contains('wo-draft')){deferred=true;return;}
    deferred=false;const scroll=reset?positions.get(panel+':'+arg)||0:body.scrollTop;body.replaceChildren();fishTick=null;refreshAt=Infinity;
    const full=panel in Meadow.landscapes;
    label.textContent=titles[panel];sheet.dataset.panel=panel;sheet.classList.toggle('wo-detail',full);
    back.textContent=cancelWork?'取消动作':full?'‹ 地图':'收起 ↓';guide.hidden=!full&&panel!=='preview';
    spots.replaceChildren();
    const d=H.daily(w,now());
    switch(panel){
      case 'preview':overview();break;
      case 'plan':board();break;
      case 'home':porch();break;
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
      case 'tree':body.append(note('一天一次。两个人都浇了水，树下就会落下一颗星露。'),row(...roles.map((r,i)=>strong(`${name(i)} ${d.water[i]?'💧':'○'} · ${w.tree[i]} 次`))),action(d.water[me]?'今天浇过啦':'给树浇水',d.water[me],'tree'));if(w.memories?.length)album(true);break;
      case 'wood':{
        const next=w.wood[me];if(next>now())refreshAt=next;
        body.append(row(Meadow.icon(Meadow.item('木材'),54),group('wo-info',strong(`共享木材 ×${count('木材')}`),note('每人每 90 秒可拾取两份')),action(next>now()?'等待再生':'拾取木材 ×2',next>now(),'wood')),link('去木作坊','craft'));break;
      }
      case 'bee':if(!has('小蜂箱'))recipes();else body.append(note('本轮 · '+H.scents[w.scent||0]+'香。切换只影响下一轮，不消耗花。'),w.honey>now()?time(w.honey,300000):action('采蜂蜜 ×2',false,'honey'),group('wo-choices',...H.scents.map((k,i)=>choice(k,(w.nextScent||0)===i,()=>act('scent',i)))),link('去厨房','kitchen'));break;
      case 'swing':{
        if(!has('双人秋千')){recipes();break;}
        const ride=w.ride&&w.ride.at+30000>now()?w.ride:null;
        if(ride)refreshAt=ride.at+30000;
        body.append(row(strong(together()?'一起荡秋千':'等搭档来坐'),action(`轻推 · ${ride?.n||0}/3`,!together()||ride&&ride.n<3&&ride.p===me,'push')),note('两人轮流轻推三次留下合影。错开时间，可以挂个风铃。'));
        if(w.bell)body.append(row(note(name(w.bell.from)+' · '+H.chimes[w.bell.tone]+'风铃'),action(w.bell.rung?'已响过':'摇一摇',w.bell.rung||w.bell.from===me,'ring',w.bell.id)));
        body.append(group('wo-choices',...H.chimes.map((k,i)=>button('挂'+k,()=>act('bell',i)))));
        const c=w.memories?.find(c=>c.kind==='swing');if(c)cardView(c,true);break;
      }
      case 'spring':{
        if(!has('星泉喷池')){recipes();break;}
        body.append(note(`星砖 ${w.bricks||0} 枚 · 回应星星不会完成心愿。`),button('打开共同心愿',()=>api.life('心愿')));
        for(const wish of Living.get(state).wishes.filter(x=>!x.done)){
          const lit=w.pool?.id===wish.id;
          body.append(row(strong(wish.title),action(!lit?'映入泉中':w.pool.echo?'已回应':w.pool.by===me?'等回应':'回应星',lit&&(w.pool.echo||w.pool.by===me),'wishLight',wish.id)));
        }break;
      }
      case 'invite':body.append(note('搭档还没出门。可以先留份礼物，或在聊天里约好见面的地方。'),row(link('留礼物','post'),button('聊天',chat)));break;
      case 'emote':body.append(grid(...['💗 比心','👋 招手','🌸 撒花','🎵 哼歌'].map((k,i)=>button(k,()=>{closePanel();map.wave(i+1);api.sound('magic');}))));break;
      case 'routes':directory();break;
      default:if(H.towns.includes(panel)&&panel!=='florist')town();else recipes();
    }
    planButton.hidden=!full;
    const key=panel==='preview'?arg.k:panel;
    stage.set(key,panel==='preview'?arg.i:arg,full,selection);
    if(full){hotspots();localNotes();}
    body.scrollTop=scroll;for(const b of body.querySelectorAll('.wo-menu [aria-pressed=true]'))b.parentElement.scrollLeft=Math.max(0,b.offsetLeft-b.parentElement.offsetLeft-42);
  }
  function tick(){
    if(!dialog.open||document.hidden)return;
    fishTick?.();const sec=Math.floor(now()/1000);if(sec===second)return;second=sec;
    summary();if(root.dataset.sky!==sky())root.dataset.sky=sky();
    if(panel&&!loading&&(now()>=refreshAt||Living.day(now())!==Living.day(now()-1000)))render();
    else for(const node of body.querySelectorAll('[data-until]')){
      const t=+node.dataset.until;node.textContent=remaining(t);
      const bar=node.nextElementSibling;if(bar?.tagName==='PROGRESS')bar.value=bar.max-(t-now());
    }
  }
  async function open(key,restore){
    if(!w||dialog.open||root)return;
    try{ui.visited=Number(localStorage.getItem('wo-regions:'+me))|1;}catch{ui.visited=1;}
    const scene=root=el('div','wo-map');root.dataset.sky=sky();
    hud=strong('庭院');peer=el('small');atlas=button('全图',()=>map?.overview());
    const top=group('wo-head',button('‹ 回家',()=>dialog.close()),group('wo-place',hud,peer),atlas);
    tools=group('wo-tools',button('＋',()=>map?.scale(1.2)),button('−',()=>map?.scale(1/1.2)),button('◎',()=>map?.center()),button('♫',()=>document.querySelector('#sound-open').click()));
    ['放大','缩小','回到我身边','声音设置'].forEach((v,i)=>tools.children[i].setAttribute('aria-label',v));
    nav=group('wo-nav',...M.districts.map(([k],i)=>button(['🌳','🏡','🌾','🎣'][i]+' '+k,()=>map?.go(i))));
    inbox=button('信箱',()=>goto('post'));
    dock=group('wo-dock',button('导览',()=>show('routes')),button('木牌',()=>show('plan')),button('背包',()=>show('bag')),inbox,button('手记',()=>show('log')),button('互动',()=>show('emote')),button('会合',()=>map?.meet(),'primary'));
    marker=button('',()=>{const p=priority();if(p)p.plot!=null?preview('plot',p.plot):preview(p.key);},'wo-marker');
    stage=meadowStage({me,ui:()=>ui,together,world:()=>w,hero:p=>map?.art(p),portrait,now,sky,covered,remaining});
    label=strong('');body=el('div','wo-body');back=button('收起 ↓',closePanel);
    guide=button('导览',()=>show('routes'));spots=el('div','wo-spots');stage.view.append(spots);
    planButton=button('木牌',()=>show('plan'));
    sheet=group('wo-sheet',row(back,label,planButton,guide),stage.root,body);
    mask=group('wo-mask',sheet);mask.hidden=true;mask.onclick=e=>{if(e.target===mask)closePanel();};
    tip=el('div','wo-toast','正在铺开地图…');tip.setAttribute('role','status');
    dialog.replaceChildren(top,root,tools,nav,dock,mask,tip,marker);dialog.showModal();api.music('world');summary();
    nav.inert=dock.inert=tools.inert=atlas.disabled=true;
    try{
      const mounted=await M.mount(scene,{me,priority:()=>urgent,restore:restore?.view,pair:()=>pair,state:()=>w,now,sky,covered,freeHeight:()=>panel?Math.max(48,root.clientHeight+nav.offsetHeight+dock.offsetHeight-sheet.offsetHeight):0,fishing:()=>panel==='fish',inside:()=>panel in Meadow.landscapes,preview,visit:show,publish,locate});
      if(scene!==root||!dialog.open){mounted?.dispose();return;}
      map=mounted;nav.inert=dock.inert=tools.inert=atlas.disabled=false;
      tip.hidden=true;heartbeat=setInterval(()=>{if(!document.hidden){if(panel==='swing'&&has('双人秋千'))map.wave(5);else map.pulse();}},25000);timer=setInterval(tick,100);
      if(restore){show(restore.panel,restore.arg);selection=restore.selection;render();body.scrollTop=restore.scroll;}else if(key)preview(key);else if(!w.log.length)toast('点建筑预览地点，拖动看看四周');
    }catch(e){console.error(e);if(scene===root)tip.textContent='地图加载失败，请回家后再试';}
  }
  dialog.oncancel=e=>{if(panel){e.preventDefault();closePanel();}};
  dialog.onclose=()=>{
    cancelWork?.();stage.dispose();clearInterval(timer);clearInterval(heartbeat);clearTimeout(toastTimer);panel='';map?.dispose();map=root=inbox=fishTick=marker=null;
    dialog.replaceChildren();publish(null);if(!document.querySelector('#pw-home').hidden)api.music(null);
  };
  document.addEventListener('visibilitychange',()=>{if(map&&!document.hidden)map.pulse();});
  entry.onclick=()=>open();setInterval(()=>{if(!dialog.open&&!document.hidden)summary();},5000);
  return {open,pairChanged(next,session){if(pair&&next.me!==pair.me&&dialog.open)dialog.close();const was=pair&&together();pair=next;store=session;me=Number(pair.me==='dog');summary();if(panel==='swing'&&was!==together())render();},
    resume(){if(resume){const last=resume;resume=null;setTimeout(()=>open(null,last),0);}},
    paint(s,changed){state=s;w=s.world||H.fresh();entry.hidden=false;summary();if(dialog.open&&!loading&&(changed||panel==='game'||panel==='cafe'))render();}};
}
