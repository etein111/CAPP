function mountCompanions(send,token,sound){
  const {breeds,goods,levels,steps,level,needs,moves,stats,today}=Companions;
  const {animal,icon,supplies}=CompanionArt;
  const open=document.querySelector('#cp-open'),sheet=document.querySelector('#cp-home');
  const roles=['cat','dog'];
  const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
  const box=(cls,...kids)=>{const n=el('div','cp-'+cls);n.append(...kids);return n};
  function button(text,fn,cls=''){
    const b=el('button',cls?'cp-'+cls:'',text);b.type='button';b.onclick=fn;return b;
  }
  function art(html){const n=el('i');n.innerHTML=html;return n}
  let state,c,pair,me,id=0,page=0,edit=false,busy=false,spot,previous='',message='';
  const now=()=>Date.now()+(state?.clockOffset||0);
  const who=p=>pair[roles[p]].name;
  const note=el('div','cp-note');note.setAttribute('role','status');
  const content=box('content');
  const caption=el('strong','','宠物小屋');caption.id='cp-title';
  sheet.append(box('title',caption,button('完成',()=>sheet.close())),content);
  const select=(i,tab=0)=>{studio.cleanup();id=i;page=tab;edit=false;message='';render();sheet.scrollTop=0};
  function props(){
    return box('props',...['pet','feed','play','brush','bath','nap','fetch','snuggle'].map(a=>{
      const node=art(icon(a));node.className='cp-prop-'+a;return node;
    }));
  }
  const room=mountCompanionRoom({button,box,el,art,props,act,visit});
  function visit(i,tab=0){select(i??c.follow[me]??Math.max(0,c.pets.findIndex(Boolean)),tab);sheet.showModal()}
  const studio=mountPetStudio({button,box,el,art,act,select,now,who,sheet,token,sound,note,props,render});
  sheet.addEventListener('close',studio.cleanup);
  function alertFor(){
    const mail=c.post.find(m=>m.from!==me&&!m.open);if(mail)return [mail.id,5,'有一封爪印信'];
    const duo=c.pets.findIndex(x=>x?.ritual?.day===Living.day(now())&&x.ritual.from!==me);
    if(duo>=0)return [duo,0,'等你一起接力'];
    const back=c.pets.findIndex(x=>x?.trip?.end<=now());if(back>=0)return [back,4,'旅行回来啦'];
  }
  open.onclick=()=>visit(...(alertFor()||[]));
  window.addEventListener('open-pet-card',({detail:x})=>{visit(x.id,2);studio.reveal(x.serial)});
  function reaction(e){
    if(!moves[e.op]&&!e.animation)return;
    const act=e.animation||(e.used===2?'bath':e.op);
    room.respond(e);
    const targets=room.nodes.filter(n=>n&&(n.pet===e.id||e.op==='pairPets'&&c.playdate.ids.includes(n.pet)));
    if(sheet.open&&id===e.id&&spot)targets.push(spot);
    for(const n of targets){
      clearTimeout(n.timer);delete n.dataset.action;void n.offsetWidth;n.dataset.action=act;
      if(e.trick!=null)n.dataset.trick=e.trick;else delete n.dataset.trick;
      n.timer=setTimeout(()=>{delete n.dataset.action;delete n.dataset.trick},act==='nap'?5500:2500);
    }
  }
  function describe(e){
    if(e.text)return c.pets[e.id].name+' · '+e.text;
    if(e.source)return `${e.source} · ${goods[e.item][0]} +1`+(e.ribbon!=null?' · '+PetLife.themes[e.ribbon]+'方巾':'');
    const title={adopt:'接回家',name:'取新名字',follow:'带在身边',stay:'自由活动'}[e.op]||moves[e.op]?.[0];
    const detail=[e.used!=null?'用'+goods[e.used][0]:title,e.xp?'亲密 +'+e.xp:'',e.bonus!=null?'双人礼 · '+goods[e.bonus][0]+' +1':'',e.level?'升到 Lv.'+e.level+' · 小鱼冻干 +1':''];
    return `${who(e.p)}和${c.pets[e.id].name} · ${detail.filter(Boolean).join(' · ')}`;
  }
  async function act(...v){
    if(busy)return;busy=true;sheet.setAttribute('aria-busy','true');
    try{
      if(v[0]==='adopt')v.push(Together.address(pair,me)[0]);
      const ok=await send(v);
      if(!ok){
        const reason=document.querySelector('#play-notice').textContent||'正在同步，请再试一次。';
        if(sheet.open)note.textContent=reason;else room.feedback(reason);return false;
      }
      if(v[0]==='meet')return true;
      const e=c.log[0];message=describe(e);
      if(v[0]==='letter')studio.clearDraft();
      if(v[0]==='explore')page=4;
      if(v[0]==='collect')page=2;
      if(v[0]==='perform')page=0;
      if(e.animation)sound('coin');
      edit=false;if(v[0]==='use')page=0;
      if(sheet.open){render();if(PetLife.actions.includes(v[0]))note.scrollIntoView({block:'nearest'})}else room.feedback(message);
      reaction(e);return true;
    }finally{busy=false;sheet.removeAttribute('aria-busy')}
  }
  let lastDock;
  function dock(){
    const alert=alertFor(),i=alert?.[0]??c.follow[me]??c.pets.findIndex(Boolean),pet=c.pets[i];
    const hint=alert?pet.name+' · '+alert[2]:pet?.trip?PetLife.scenic(c,i,me,now()):pet?`${pet.name} · Lv.${level(pet)} · ${Companions.wander(pet,i,now()).label}`:'给小猫小狗取个名字，接回家';
    if(lastDock===i+hint)return;lastDock=i+hint;
    open.classList.toggle('cp-unread',!!alert);
    const pictures=box('portraits',...(pet?[animal(i,false,pet,now())]:[el('i','cp-tile'),el('i','cp-tile')]));
    open.replaceChildren(pictures,box('intro',el('strong','','宠物小屋'),el('small','',hint)),el('b','',pet?'照顾 ›':'领养 ›'));open.hidden=false;
  }
  function scene(pet){
    const last=c.log[0],acting=last?.id===id&&(moves[last.op]||last.animation)&&now()-last.at<6000;
    const role=acting?last.p:me;
    const img=petAvatar(roles[role]);
    const owner=box('owner',img);
    const hit=button('',()=>pet?act('pet',id):sheet.querySelector('input')?.focus(),'hit');
    hit.setAttribute('aria-label',pet?'摸摸'+pet.name:'为它取名');hit.append(animal(id,true,pet,now()));
    // A drag is one caress, regardless of the number of pointer events. Taps remain accessible.
    if(pet){
      let pointer,start,moved=false;
      hit.classList.add('cp-touch');
      hit.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0)return;
        pointer=e.pointerId;start=e.clientX;moved=false;hit.setPointerCapture(pointer);
      };
      hit.onpointermove=e=>{
        if(e.pointerId!==pointer)return;
        const dx=e.clientX-start;
        moved ||=Math.abs(dx)>5;
        if(!moved)return;
        hit.classList.add('cp-stroking');
        hit.style.setProperty('--turn',Math.max(-12,Math.min(12,dx*.48))+'deg');
      };
      hit.onpointercancel=()=>{pointer=null;moved=false;hit.classList.remove('cp-stroking')};
      hit.onpointerup=e=>{
        if(e.pointerId!==pointer)return;
        pointer=null;hit.classList.remove('cp-stroking');if(moved)act('pet',id);
      };
      hit.onclick=e=>{if(!moved||!e.detail)act('pet',id);moved=false};
    }
    const label=pet?`${PetLife.ages[PetLife.stage(pet,now())]} · Lv.${level(pet)} · ${Companions.wander(pet,id,now()).label}`:breeds[id][0];
    spot=box('scene',owner,hit,props(),el('span','cp-tag',label),el('span','cp-heart','♥'),el('span','cp-z','z Z'));
    if(acting&&last.op==='pairPets')spot.append(box('second',animal(c.playdate.ids[1],true,c.pets[c.playdate.ids[1]],now())));
    if(acting&&['joinPet','photo'].includes(last.op)){
      const second=petAvatar(roles[1-role]);spot.append(box('owner cp-partner',second));
      Wardrobe.preview(second,pair[roles[1-role]].pose.split('-')[0]+'-idle',Living.look(state.life,1-role));
    }
    content.append(spot);
    Wardrobe.preview(img,pair[roles[role]].pose.split('-')[0]+'-idle',Living.look(state.life,role));
  }
  function naming(pet){
    const form=el('form','cp-form'),input=el('input');input.maxLength=8;input.required=true;input.autocomplete='off';
    input.setAttribute('aria-label','小伙伴名字');input.placeholder='给它取个名字';input.value=pet?.name||breeds[id][1];
    const submit=button(pet?'保存名字':'接回家',null,'primary');submit.type='submit';
    form.onsubmit=e=>{e.preventDefault();act(pet?'name':'adopt',id,input.value.trim())};
    form.append(input,submit);
    content.append(el('strong','cp-caption',breeds[id][0]+' · '+breeds[id][2]),form);
    if(pet)content.append(button('取消改名',()=>select(id),'link'));
    else content.append(el('p','cp-tip','四只都可以接回家。它们会自己逛小窝，点房间气泡就能去找它。'));
  }
  function care(pet){
    const follow=Companions.leader(c,id),lv=level(pet),day=today(pet,now());
    const walk=button(follow===me?'自由活动':follow<0?'跟我走':`跟着${who(follow)}`,()=>act('lead',id,room.nodes[id]?.point.slice(0,3)),'link');walk.disabled=follow===1-me;
    content.append(box('row',button(`${pet.name} ✎`,()=>{edit=true;render()},'rename'),walk));
    const statsBox=box('stats');stats(pet,now()).forEach((v,i)=>{
      const meter=el('progress');meter.max=100;meter.value=v;meter.setAttribute('aria-label',needs[i]);
      statsBox.append(box('meter',el('span','',needs[i]),meter,el('b','',Math.round(v))));
    });content.append(statsBox);
    const actions=box('actions');
    for(const [k,[title]] of Object.entries(moves)){
      if(k==='fetch'&&lv<2||k==='snuggle'&&lv<3)continue;
      const b=button(title,()=>act(k,id));b.prepend(art(icon(k)));if(day.care[me].includes(k))b.classList.add('cp-done');actions.append(b);
    }
    content.append(actions,el('p','cp-tip',`亲密 ${pet.xp}${lv<5?' / '+steps[lv]: ' · 满级'}　${breeds[id][2]} · 偏爱「${moves[breeds[id][3]][0]}」`));
    const done=day.care.map((a,p)=>who(p)+(a.length?' ✓':' 待照顾'));
    content.append(box('daily',el('b','',day.both?'今天的双人礼已收下':'一起照顾，得双人礼'),el('span','',done.join(' · '))));
  }
  function bag(pet){
    content.append(box('row',el('strong','',pet?'给'+pet.name+'用':'共享背包'),el('b','',`✦ ${state.stars}`)));
    goods.forEach(([name,hint,price],i)=>{
      const buy=button(`✦${price} 买`,()=>act('buy',i),'link');buy.disabled=state.stars<price;
      buy.setAttribute('aria-label',`用${price}星买${name}`);
      const use=button('使用',()=>act('use',id,i),'primary');use.disabled=!pet||!!pet.trip||!c.bag[i];use.setAttribute('aria-label','使用'+name);
      content.append(box('good',art(icon(supplies[i])),box('intro',el('strong','',name+' ×'+c.bag[i]),el('small','',hint)),buy,use));
    });
    content.append(el('p','cp-tip','每局游戏结算、开盲盒、拆扭蛋都会收到一件用品。两人共用，每件用一次。'));
  }
  function journal(pet){
    if(pet){
      content.append(el('strong','cp-caption',`${pet.name} · ${breeds[id][0]} · 照顾了 ${pet.days} 天`),
        el('p','cp-tip',`${Living.day(pet.born)} 到家　${who(0)}照顾 ${pet.counts[0]} 次 · ${who(1)} ${pet.counts[1]} 次`));
      levels.forEach((label,i)=>content.append(box('step',el('strong','',`${level(pet)>i?'✓':'○'} ${label}`),el('span','',`${steps[i]} 亲密 · ${['接回家','解锁飞盘','解锁蹭一蹭','冻干礼物','冻干礼物'][i]}`))));
    }
    content.append(el('p','cp-tip','每天每人首次做一种动作 +2 亲密，偏爱动作 +4。每只每天最多 +18，升级送冻干。每天一起照顾同一只，送一件随机用品和双方各 1 点成长。北京时间零点刷新。'));
    content.append(el('strong','cp-caption','全家的爪印'));
    for(const e of c.log)content.append(box('record',el('small','',Living.day(e.at).slice(5)),el('span','',describe(e))));
    if(!c.log.length)content.append(el('p','cp-tip','第一枚小爪印，等你们一起留下。'));
  }
  function render(){
    const scroll=sheet.scrollTop,pet=c.pets[id],list=box('list');
    breeds.forEach(([breed],i)=>{
      const b=button('',()=>select(i));b.setAttribute('aria-pressed',String(i===id));
      b.append(animal(i,false,c.pets[i],now()),el('span','',c.pets[i]?.name||breed));
      if(c.post.some(m=>m.from!==me&&!m.open&&m.id===i)||c.pets[i]?.trip?.end<=now()||c.pets[i]?.ritual?.from===1-me&&c.pets[i].ritual.day===Living.day(now()))b.classList.add('cp-waiting');
      list.append(b);
    });
    const tabs=box('tabs',...['陪伴','小铺','成长','训练','旅行','邮局'].map((t,i)=>{const b=button(t,()=>select(id,i));b.setAttribute('aria-pressed',String(page===i));return b}));
    content.replaceChildren(list,tabs);spot=null;
    if(page===0&&!pet?.trip)scene(pet);
    note.textContent=message;content.append(note);
    if(!pet||edit){if(page===1)bag(pet);else naming(pet)}else{
      if(!page&&!pet.trip)care(pet);
      studio.draw({id,pet,c,state,pair,me,page,content});
      if(page===1)bag(pet);
      if(page===2)journal(pet);
    }
    sheet.scrollTop=scroll;
  }
  function pairChanged(next){
    const side=Number(next.me==='dog');if(c&&side!==me)sheet.close();pair=next;me=side;
    if(c)dock();
  }
  function paint(next,people){
    state=next;pair=people;me=Number(pair.me==='dog');c=state.companions;
    const key=JSON.stringify(c.log),event=c.log[0],fresh=previous&&previous!==key;
    previous=key;dock();room.paint(state);
    if(!busy&&fresh&&event){
      const adopted=event.op==='adopt'&&event.id===id&&!edit;
      if(sheet.open&&(adopted||page===5&&!studio.composing()&&!sheet.querySelector('audio')||!sheet.querySelector('input,textarea,.cp-session,select:focus,audio'))){message=describe(event);render()}
      reaction(event);
    }
  }
  function refresh(){
    if(!c||document.hidden)return;dock();
    if(sheet.open&&!busy&&!sheet.querySelector('input,textarea,.cp-session,select:focus,audio'))render();
  }
  document.addEventListener('visibilitychange',refresh);setInterval(refresh,60000);
  return {paint,pairChanged,place:room.place};
}
