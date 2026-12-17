function mountCompanions(send){
  const {breeds,goods,levels,steps,level,needs,moves,stats,today}=Companions;
  const {animal,icon,supplies}=CompanionArt;
  const open=document.querySelector('#cp-open'),sheet=document.querySelector('#cp-home');
  const roles=['cat','dog'],followers=[null,null];
  const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
  const box=(cls,...kids)=>{const n=el('div','cp-'+cls);n.append(...kids);return n};
  function button(text,fn,cls=''){
    const b=el('button',cls?'cp-'+cls:'',text);b.type='button';b.onclick=fn;return b;
  }
  function art(html){const n=el('i');n.innerHTML=html;return n}
  const animalNode=i=>{const n=art(animal(i));n.className='cp-animal cp-breed'+i;return n};
  let state,c,pair,me,id=0,page=0,edit=false,busy=false,spot,previous='',message='';
  const who=p=>pair[roles[p]].name;
  const note=el('div','cp-note');note.setAttribute('role','status');
  const content=box('content');
  const caption=el('strong','','宠物小屋');caption.id='cp-title';
  sheet.append(box('title',caption,button('完成',()=>sheet.close())),content);
  const select=(i,tab=0)=>{id=i;page=tab;edit=false;message='';render();sheet.scrollTop=0};
  function visit(i){select(i??c.follow[me]??Math.max(0,c.pets.findIndex(Boolean)));sheet.showModal()}
  open.onclick=()=>visit();
  function reaction(e){
    if(!moves[e.op])return;
    const act=e.used===2?'bath':e.op;
    const targets=followers.filter(n=>n?.pet===e.id);
    if(sheet.open&&id===e.id&&spot)targets.push(spot);
    for(const n of targets){
      clearTimeout(n.timer);delete n.dataset.action;void n.offsetWidth;n.dataset.action=act;
      n.timer=setTimeout(()=>delete n.dataset.action,act==='nap'?5500:2500);
    }
  }
  function describe(e){
    if(e.source)return `${e.source} · ${goods[e.item][0]} +1`;
    const title={adopt:'接回家',name:'取新名字',follow:'带在身边',stay:'回小屋休息'}[e.op]||moves[e.op]?.[0];
    const detail=[e.used!=null?'用'+goods[e.used][0]:title,e.xp?'亲密 +'+e.xp:'',e.bonus!=null?'双人礼 · '+goods[e.bonus][0]+' +1':'',e.level?'升到 Lv.'+e.level+' · 小鱼冻干 +1':''];
    return `${who(e.p)}和${c.pets[e.id].name} · ${detail.filter(Boolean).join(' · ')}`;
  }
  async function act(...v){
    if(busy)return;busy=true;sheet.setAttribute('aria-busy','true');
    try{
      const ok=await send(v);
      if(!ok){note.textContent=document.querySelector('#play-notice').textContent||'正在同步，请再试一次。';return}
      const e=c.log[0];message=describe(e);
      edit=false;if(v[0]==='use')page=0;
      render();reaction(e);
    }finally{busy=false;sheet.removeAttribute('aria-busy')}
  }
  function dock(){
    const i=c.follow[me]??c.pets.findIndex(Boolean),pet=c.pets[i];
    const pictures=box('portraits',...(pet?[i]:[0,2]).map(animalNode));
    const j=pet?stats(pet,Date.now()).findIndex(v=>v<30):-1;
    const hint=!pet?'给小猫小狗取个名字，接回家':j>=0?['肚子咕咕叫啦','想跟你玩一会儿','该梳梳毛啦','想打个小盹'][j]:`${pet.name} · Lv.${level(pet)} ${levels[level(pet)-1]}`;
    open.replaceChildren(pictures,box('intro',el('strong','','宠物小屋'),el('small','',hint)),el('b','',pet?'照顾 ›':'领养 ›'));open.hidden=false;
  }
  function scene(pet){
    const last=c.log[0],acting=last?.id===id&&moves[last.op]&&Date.now()-last.at<6000;
    const role=acting?last.p:me;
    const img=petAvatar(roles[role]);
    const owner=box('owner',img);
    const hit=button('',()=>pet?act('pet',id):sheet.querySelector('input')?.focus(),'hit');
    hit.setAttribute('aria-label',pet?'摸摸'+pet.name:'为它取名');hit.append(animalNode(id));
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
    const prop=box('props',...['pet','feed','play','brush','bath','nap','fetch','snuggle'].map(a=>{
      const node=art(icon(a));node.className='cp-prop-'+a;return node;
    }));
    const label=pet?`Lv.${level(pet)} · ${levels[level(pet)-1]}`:breeds[id][0];
    spot=box('scene',owner,hit,prop,el('span','cp-tag',label),el('span','cp-heart','♥'),el('span','cp-z','z Z'));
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
    else content.append(el('p','cp-tip','四只都可以免费领养。你们一起照顾，每人可以带一只在身边。'));
  }
  function care(pet){
    const follow=c.follow.indexOf(id),lv=level(pet),day=today(pet,Date.now());
    const walk=button(follow===me?'回窝休息':follow<0?'跟我走':`跟着${who(follow)}`,()=>act('follow',id),'link');walk.disabled=follow===1-me;
    content.append(box('row',button(`${pet.name} ✎`,()=>{edit=true;render()},'rename'),walk));
    const statsBox=box('stats');stats(pet,Date.now()).forEach((v,i)=>{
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
      const use=button('使用',()=>act('use',id,i),'primary');use.disabled=!pet||!c.bag[i];use.setAttribute('aria-label','使用'+name);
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
      b.append(animalNode(i),el('span','',c.pets[i]?.name||breed));list.append(b);
    });
    const tabs=box('tabs',...['陪伴','背包 & 小铺','成长日记'].map((t,i)=>{const b=button(t,()=>select(id,i));b.setAttribute('aria-pressed',String(page===i));return b}));
    content.replaceChildren(list,tabs);spot=null;
    if(page===0)scene(pet);
    note.textContent=message;content.append(note);
    if(page===1)bag(pet);else if(page===2)journal(pet);else if(!pet||edit)naming(pet);else care(pet);
    sheet.scrollTop=scroll;
  }
  // Follow the same world-space foot anchors as the two people (including furniture avoidance).
  let room;
  function place(stage,points,stopped){
    room={stage,points,stopped};if(!c)return;
    const occupied=points.map(Together.world);
    c.follow.forEach((i,p)=>{
      let node=followers[p];
      if(node&&node.pet!==i){node.remove();followers[p]=node=null;}
      if(i==null)return;
      const [r]=points[p],[x,y]=occupied[p],size=r===0?106:92;
      const [left,top,w,h]=Together.floors[r];
      const options=[];
      for(const dx of [p?103:-103,p?-103:103,0,-148,148])for(const dy of [30,68,-8]){
        const u=Math.max(left+48,Math.min(left+w-48,x+dx));
        const v=Math.min(1508,Math.max(top+35,Math.min(top+h-4,y+dy)));
        const distance=Math.min(...occupied.map(([a,b])=>Math.hypot(u-a,(v-b)*1.4)));
        options.push({u,v,score:Math.min(distance,105)-Math.abs(dy-30)*.12-Math.abs(dx)*.04});
      }
      const {u,v}=options.sort((a,b)=>b.score-a.score)[0];occupied.push([u,v]);
      if(!node){
        node=followers[p]=button('',e=>{e.stopPropagation();visit(i)},'follower');node.pet=i;
        node.append(animalNode(i));stage.append(node);
      }else if(!stopped&&(node.x!==u||node.y!==v)){
        node.classList.add('cp-moving');clearTimeout(node.walk);node.walk=setTimeout(()=>node.classList.remove('cp-moving'),850);
      }
      node.x=u;node.y=v;node.setAttribute('aria-label','照顾'+c.pets[i].name);
      node.classList.toggle('cp-flip',u<x);node.classList.toggle('cp-drowsy',pair[roles[p]].pose.endsWith('-sleep'));
      Object.assign(node.style,{left:`${u/10.24}%`,top:`${v/15.36}%`,width:`${size/10.24}%`,zIndex:Math.round(v*2)+2});
    });
  }
  function pairChanged(next){
    const side=Number(next.me==='dog');if(c&&side!==me)sheet.close();pair=next;me=side;
    if(c)dock();
  }
  function paint(next,people){
    state=next;pair=people;me=Number(pair.me==='dog');c=state.companions;
    const key=JSON.stringify(c),event=c.log[0],fresh=previous&&previous!==key;
    previous=key;dock();if(room)place(room.stage,room.points,room.stopped);
    if(!busy&&fresh&&event){
      const adopted=event.op==='adopt'&&event.id===id&&!edit;
      if(sheet.open&&(adopted||!sheet.querySelector('input'))){message=describe(event);render()}
      reaction(event);
    }
  }
  function refresh(){
    if(!c||document.hidden)return;dock();
    if(sheet.open&&!busy&&!sheet.querySelector('input'))render();
  }
  document.addEventListener('visibilitychange',refresh);setInterval(refresh,60000);
  return {paint,pairChanged,place};
}
