// Pet albums are composed from the same local art as the apartment.
function mountPetStudio(ui){
  const {el,box,art,act,button,now,who,sheet,token,note,render}=ui;
  const {animal,icon}=CompanionArt,L=PetLife;
  const tip=t=>el('p','cp-tip',t),title=t=>el('strong','cp-caption',t),row=(...xs)=>box('row',...xs);
  const primary=(label,fn,disabled=false)=>{const b=button(label,fn,'primary');b.disabled=disabled;return b};
  const choose=(options,label)=>{
    const select=el('select');select.setAttribute('aria-label',label);
    for(const [i,text] of options)select.add(new Option(text,i));return select;
  };
  const meter=(name,value)=>{
    const p=el('progress');p.max=100;p.value=value;p.setAttribute('aria-label',name);
    return box('meter',el('span','',name),p,el('b','',value));
  };
  let clock,recorder,draft={},urls=[],generation=0;
  function release(){clearInterval(clock);urls.forEach(URL.revokeObjectURL);urls=[];generation++}
  function cleanup(){release();stop();clearDraft()}
  function clearDraft(){draft={}}
  function reveal(serial){
    requestAnimationFrame(()=>{
      const shelf=sheet.querySelector('.cp-shelf');
      while(shelf?.querySelector('.cp-more')&&!shelf.querySelector(`[data-card="${serial}"]`))shelf.more();
      const card=sheet.querySelector(`[data-card="${serial}"]`);card?.scrollIntoView({block:'center'});card?.classList.add('cp-highlight')});
  }
  function vista(dest){
    const art=box('vista');art.style.setProperty('--u',dest%2?'99.6%':'.4%');art.style.setProperty('--v',(.15+Math.floor(dest/2)*33.23)+'%');return art;
  }
  function postcard(c,ids,dest,family=false,styles,at){
    const scene=dest==null?box('indoor'):vista(dest),cast=box('cast');
    if(family)cast.append(petAvatar('cat'));
    ids.forEach((i,k)=>{
      const pet=c.pets[i];
      cast.append(animal(i,!at,styles?{...pet,style:styles[k]}:pet,at??now()));
    });
    if(family)cast.append(petAvatar('dog'));
    const film=box('postcard',scene,cast);
    if(dest!=null){
      film.dataset.land=dest;
      film.append(el('span','cp-postmark',L.places[dest][0]));
      const dust=box('weather');
      for(let j=0;j<8;j++){
        const fleck=el('i','',['✧','❀','❧','✧','•','❄','✦','♥'][dest]);
        fleck.style.cssText=`left:${5+(j*37)%91}%;animation-delay:-${(j*1.7)%5}s;font-size:${9+j%4*2}px`;
        dust.append(fleck);
      }
      dust.setAttribute('aria-hidden','true');film.append(dust);
    }
    if(dest!=null&&at)film.append(el('span','cp-stamp',L.places[dest][2]));
    if(!at){
      film.classList.add('cp-interactive');film.setAttribute('role','button');film.tabIndex=0;
      film.setAttribute('aria-label','呼唤'+ids.map(i=>c.pets[i].name).join('和'));
      film.onclick=()=>{
        ui.sound('coin');film.dataset.action='snuggle';
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
          cast.querySelectorAll('.cp-animal').forEach((a,j)=>a.animate([{translate:'0 0'},{translate:'0 -22%'},{translate:'0 0'}],{duration:460,delay:j*120}));
        clearTimeout(film.timer);film.timer=setTimeout(()=>delete film.dataset.action,680);
      };
      film.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();film.click()}};
    }
    return film;
  }
  function home({pet,c,id,me,content}){
    const date=Living.day(now()),invite=pet.ritual?.day===date?pet.ritual:null;
    const panel=box('paper',title('两个人的接力'));
    if(invite){
      const [name,first,second]=L.rituals[invite.k];
      panel.append(tip(`${name} · ${who(invite.from)}已经${first}，等${who(1-invite.from)}${second}。`),invite.from===me?
        button('取消邀请',()=>act('cancelPet',id),'link'):primary('接力 · '+second,()=>act('joinPet',id,invite.k)));
    }else if(pet.duoDay===date)panel.append(tip('今天已一起完成，合照放进成长相册了。'));
    else{
      const select=choose(L.rituals.map(([t],i)=>[i,t]),'选择接力');const first=primary('',()=>act('invitePet',id,+select.value));
      select.onchange=()=>first.textContent='先'+L.rituals[select.value][1];select.onchange();
      panel.append(row(select,first),tip('一人先开始，另一人今天内接着做。送用品、默契和合照。'));
    }
    const event=L.encounter(pet,id,now());
    if(event){
      const [text,...choices]=L.meetings[event.k];
      content.append(box('paper cp-story',title('✦ '+pet.name+text),row(...choices.map((x,i)=>button(x,()=>act('discover',id,event.slot,i),'chip')))));
    }
    content.append(panel);
    const others=c.pets.flatMap((x,i)=>x&&i!==id&&!x.trip?[i]:[]);
    if(others.length)content.append(title('小小朋友圈'));
    for(const i of others){
      const value=L.love(c,id,i),round=c.social?.[L.index(id,i)];
      const buttons=['追球','理毛','打盹'].map((name,k)=>{
        const b=button(name,()=>act('pairPets',id,i,k),'chip');b.disabled=round?.day===date&&round.done.includes(k);return b;
      });
      content.append(box('friend',animal(i,false,c.pets[i],now()),box('intro',el('b','',`${c.pets[i].name} · ${L.friends[L.rank(value)]} ♥ ${value}`),row(...buttons))));
    }
  }
  function shop({pet,c,id,state,content}){
    content.append(row(title('方巾收藏 · '+c.styles.length+'/6'),el('b','',`✦ ${state.stars}`)));
    if(c.styles.length<6)content.append(primary('✦ 5 拆一条新方巾',()=>act('surprise',id),state.stars<5),tip('不会抽到重复款，游戏和盲盒也有机会额外掉落。'));
    const choices=box('ribbons');
    for(const i of [-1,...c.styles]){
      const b=button(i<0?'原样':L.themes[i],()=>act('wear',id,i),'chip');b.prepend(animal(id,false,{...pet,style:i},now()));b.disabled=(pet.style??-1)===i;choices.append(b);
    }
    content.append(choices,title('小窝布置'));
    L.gear.forEach(([name,effect,cost,prop],i)=>{
      const room=choose(Living.places.map((t,j)=>[j,t]),name+'位置'),owned=c.decor[i]!=null;
      room.value=c.decor[i]??[2,1,0,4,3,0][i];
      const buy=button(owned?'移动':`✦${cost} 买`,()=>act('decorate',id,i,+room.value),'link');buy.disabled=!owned&&state.stars<cost;
      content.append(box('good',art(icon(prop)),box('intro',el('b','',name),el('small','',effect)),room,buy));
      if(i===0&&owned){const remaining=pet.feeder?3-L.portions(pet,now()):0;
        content.append(button(remaining?`还剩 ${remaining} 份口粮`:'用 1 罐头补充口粮',remaining?null:()=>act('refill',id),'link'));}
      if(i===5&&owned)content.append(button('拍全家福',()=>act('photo',id),'link'));
    });
  }
  function album({pet,c,id,content}){
    const day=Living.day(now()),cards=c.cards.filter(m=>m.id===id||m.ids?.includes(id));
    content.append(box('paper',title(`${L.ages[L.stage(pet,now())]} · 到家第 ${L.age(pet,now())} 天`),
      tip(L.traits(pet,id).map(i=>L.nature[i]).join('　')+' · 最后一项随相处习惯改变'),
      box('stats',...L.talents.map((name,i)=>meter(name,pet.talents[i]))),
      tip('分别和你们的亲密度'),box('stats',...pet.bonds.map((x,i)=>meter(who(i),x))),
      tip(`共同照顾 ${pet.together||0} 天 · 双人接力 ${pet.duos||0} 次 · 旅行 ${pet.journeys} 次`)));
    const stages=el('details','cp-milestones'),stage=L.stage(pet,now());
    const preview=box('growth'),portrait=box('portrait'),rail=box('ages');
    function showAge(k){
      portrait.replaceChildren(animal(id,true,k),box('intro',el('strong','',L.ages[k]+(k===stage?' · 现在':'')),el('small','',`第 ${L.limits[k]} 天起`),tip(perks[k])));
      [...rail.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(k===j)));
    }
    const perks=['认识新家，留下第一枚脚印','每日新动作多 1 点个人亲密','训练再加 1 点个人亲密','旅行幸运率多 5 个百分点','结伴回家多 1 点友情'];
    L.ages.forEach((t,k)=>{
      const b=button(t.slice(0,-1),()=>showAge(k));b.prepend(animal(id,false,k));rail.append(b);
    });
    showAge(stage);preview.append(portrait,rail);
    content.insertBefore(preview,content.querySelector('.cp-paper'));
    stages.append(el('summary','',stage===4?'五个成长阶段已完成':`再过 ${L.limits[stage+1]-L.age(pet,now())} 天进入${L.ages[stage+1]} · 查看成长路线`));
    L.ages.forEach((name,i)=>stages.append(box('step',el('b','',`${i<=stage?'✓ ':''}${name} · ${L.limits[i]} 天`),el('small','',perks[i]))));
    stages.append(tip('聪明和勇气影响岔路收获，体质加快旅行，幸运影响奇遇和掉落。社交越高越爱找人，默契满 20 后每天新动作再加 5 心情。'));
    content.append(stages);
    if(pet.diaryDay!==day){
      const write=kind=>{note.textContent='正在写日记…';act('saveDay',id,kind)};
      content.append(title('今天的爪印日记'),tip('每天一篇。DeepSeek 只看宠物名字和当天活动，服务不可用时自动写本地版。'),
        row(button('本地日记',()=>write('local'),'chip'),primary('请 AI 写',()=>write('ai'),!token())));
    }
    content.append(title('成长相册 · '+cards.length));
    const shelf=box('shelf');content.append(shelf);
    let count=0;
    function more(){
      shelf.querySelector('.cp-more')?.remove();
      for(const m of cards.slice(count,count+8)){
        const card=box('paper cp-memory');card.dataset.card=m.serial;
        card.append(row(el('b','',m.kind+(m.ai?' · DeepSeek':'')+(m.rare?' · 幸运版':'')),el('small','',Living.day(m.at))));
        if(m.family||m.dest!=null||m.ids)card.append(postcard(c,m.ids||[id],m.dest,m.family,m.styles,m.at));
        if(m.names)card.append(el('small','',m.names.join(' · ')));
        card.append(el('p','',m.text),button(m.pinned?'★ 已连到记忆图谱':'☆ 收藏到记忆图谱',async()=>{if(await act('pin',m.id,m.serial))reveal(m.serial)},'link'));shelf.append(card);
      }
      count+=8;if(count<cards.length)shelf.append(button('继续翻相册',more,'more'));
    }
    more();shelf.more=more;
  }
  function travel({pet,c,id,content}){
    const trip=pet.trip;
    if(trip){
      const film=postcard(c,trip.ids,trip.dest),panel=box('paper'),meter=el('progress'),eta=title('');
      const walker=animal(id,false,pet,now());meter.max=trip.end-trip.start;
      panel.append(film,title(trip.ids.map(i=>c.pets[i].name).join(' 和 ')+'的旅行'),box('tripbar',meter,walker),eta);content.append(panel);
      const pick=box('detour');panel.append(pick);
      const [story,...choices]=L.stops[trip.stop];
      if(trip.choice==null)pick.append(title(story),row(...choices.map((x,i)=>button(x,()=>act('detour',id,trip.serial,i),'chip'))),tip('左边练聪明，右边练勇气，冒险还能提高幸运掉落。未选默认左边。'));
      else pick.append(tip(story+' · '+choices[trip.choice]));
      function tick(){
        const left=Math.max(0,Math.ceil((trip.end-now())/1000));meter.value=now()-trip.start;walker.style.left=(6+88*meter.position)+'%';
        eta.textContent=left?`还有 ${Math.floor(left/60)} 分 ${left%60} 秒`:'带着纪念品到家了！';
        if(!left){clearInterval(clock);pick.replaceChildren(primary('拆行李 · 看明信片',()=>act('collect',id,trip.serial)))}
      }
      clock=setInterval(tick,1000);tick();return;
    }
    const routes=box('routes'),film=box('window'),pack=el('input');pack.type='checkbox';pack.disabled=!c.bag[0];
    const label=el('label');label.append(pack,' 带一份罐头，多带一件礼物');
    const other=choose([['','独自出发'],...c.pets.flatMap((x,i)=>x&&!x.trip&&i!==id&&L.love(c,id,i)>=2?[[i,'和'+x.name+'结伴']]:[])],'结伴旅行');
    let dest=pet.destinations.length?Math.max(0,L.places.findIndex((_,i)=>!pet.destinations.includes(i))):0;
    const start=primary('出发',()=>act('explore',id,dest,other.value===''?null:+other.value,pack.checked));
    function preview(i){
      dest=i;const ids=other.value===''?[id]:[id,+other.value];film.replaceChildren(postcard(c,ids,i));
      [...routes.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
      start.textContent='去'+L.places[i][0];
    }
    other.onchange=()=>preview(dest);
    L.places.forEach(([name,time,souvenir],i)=>{
      const b=button(name,()=>{preview(i);film.scrollIntoView({block:'nearest'})});b.prepend(vista(i));b.append(el('small','',`${time>=60?time/60+' 小时':time+' 分'} · ${pet.destinations.includes(i)?'✓ '+souvenir:'未探索'}`));routes.append(b);
    });
    preview(dest);content.append(film,row(title('旅行图鉴 '+pet.destinations.length+'/8'),other),label,start,routes,
      tip('先在陪伴页和伙伴玩两次，就可以结伴。实际时间随成长、体质和行囊缩短。门口花园每天首次有奖励，重复出游仍有明信片。'));
  }
  async function imageData(file){
    const img=new Image(),url=URL.createObjectURL(file);
    try{
      img.src=url;await img.decode();const k=Math.min(1,640/Math.max(img.width,img.height)),canvas=el('canvas');
      canvas.width=img.width*k;canvas.height=img.height*k;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',.82);
    }finally{URL.revokeObjectURL(url)}
  }
  function stop(){
    if(!recorder)return;
    if(recorder.state==='recording')recorder.stop();recorder.stream.getTracks().forEach(t=>t.stop());recorder=null;
  }
  async function previewMedia(node,src){
    const gen=generation;
    try{
      const photo=src.startsWith('photo:')||src.startsWith('data:image');
      const media=el(photo?'img':'audio');if(!photo)media.controls=true;
      if(src.startsWith('data:'))media.src=src;
      else{
        const response=await fetch('/api/pet-media/'+src.split(':')[1],{headers:{Authorization:'Bearer '+token()}});
        if(!response.ok)throw Error();const blob=await response.blob();if(gen!==generation)return;
        media.src=URL.createObjectURL(blob);urls.push(media.src);
      }
      node.replaceChildren(media);
    }catch{node.textContent='附件暂时打不开，请重新打开邮局。'}
  }
  function mail({pet,id,c,me,content}){
    const out=c.post.find(m=>!m.open&&m.from===me),inbox=c.post.filter(m=>m.id===id);
    if(out)content.append(tip(c.pets[out.id].name+'正等着对方拆信。'));
    const mailList=box('letters');
    for(const m of inbox){
      const from=who(m.from),sealed=!m.open&&m.from!==me;
      const card=box('paper cp-envelope',row(title(from+' → '+who(1-m.from)),el('small','',Living.day(m.at))));
      if(sealed)card.append(primary('拆开 '+pet.name+' 送的信',()=>act('openLetter',id,m.serial)));
      else{
        if(m.names)card.append(el('small','',m.names.join(' · ')));
        card.append(el('p','',m.text));if(m.gift!=null)card.append(tip('随信带来 · '+Companions.goods[m.gift][0]));
        if(m.media){const bin=box('attachment');card.append(bin);previewMedia(bin,m.media)}
        card.append(tip(m.open?'已拆封':'等待拆封'));
      }
      if(sealed)content.append(card);else mailList.append(card);
    }
    if(!out&&!pet.trip){
      const letter=el('textarea'),file=el('input'),bin=box('attachment'),tools=box('tools');
      const gift=choose([['','不带礼物'],...Companions.goods.flatMap(([name],i)=>c.bag[i]?[[i,name+' ×'+c.bag[i]]]:[])],'随信礼物');
      gift.value=draft.gift||'';gift.onchange=()=>draft.gift=gift.value;
      letter.placeholder=`让${pet.name}捎句话给${who(1-me)}…`;letter.maxLength=180;letter.value=draft.text||'';letter.oninput=()=>draft.text=letter.value;
      file.type='file';file.accept='image/*';file.hidden=true;
      const send=primary('交给'+pet.name,()=>act('letter',id,letter.value,gift.value===''?null:+gift.value,draft.media||null));
      const remove=button('移除附件',()=>attach(null),'link');
      function attach(src){draft.media=src;remove.hidden=!src;bin.replaceChildren();if(src)previewMedia(bin,src)}
      attach(draft.media);
      file.onchange=async()=>{
        if(!file.files[0])return;send.disabled=true;
        try{const img=await imageData(file.files[0]);if(file.isConnected)attach(img)}catch{note.textContent='这张照片读不出来，换一张试试。'}
        finally{file.value='';send.disabled=false}
      };
      const photo=button('照片',()=>file.click(),'chip');tools.append(photo);
      if(window.MediaRecorder&&navigator.mediaDevices?.getUserMedia){
        const voice=button('录音 15 秒',async()=>{
          if(recorder){stop();return}
          let stream;send.disabled=photo.disabled=voice.disabled=true;
          try{
            stream=await navigator.mediaDevices.getUserMedia({audio:true});
            if(!voice.isConnected){stream.getTracks().forEach(t=>t.stop());return}
            const mime=['audio/mp4','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime)throw Error();
            const rec=recorder=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:64000}),chunks=[];
            rec.ondataavailable=e=>chunks.push(e.data);
            rec.onstop=()=>{
              stream.getTracks().forEach(t=>t.stop());if(!voice.isConnected)return;
              const data=new Blob(chunks,{type:mime}),reader=new FileReader();
              reader.onloadend=()=>{
                if(voice.isConnected&&data.size&&data.size<=900000)attach(reader.result);else note.textContent='录音太长或无声音，请重新录制。';
                send.disabled=photo.disabled=false;voice.textContent='录音 15 秒';
              };reader.readAsDataURL(data);
            };
            rec.start();voice.textContent='停止录音';setTimeout(()=>{if(recorder===rec)stop()},15000);
          }catch{stream?.getTracks().forEach(t=>t.stop());recorder=null;note.textContent='无法录音，请检查麦克风权限。';send.disabled=photo.disabled=false}
          finally{voice.disabled=false}
        },'chip');tools.append(voice);
      }
      content.append(box('paper cp-envelope',title('爪印邮局'),letter,file,tools,bin,remove,row(gift,send),tip('可以附一张照片或一段语音。礼物从共享背包取出，拆信后放回并给宠物加心情。')));
    }
    content.append(title('往来信件 · 全家保留最近 16 封'),mailList);
  }
  function draw(ctx){
    stop();release();const {page,pet}=ctx;
    if(pet.trip&&[0,3,4].includes(page))return travel(ctx);
    [home,shop,album,c=>petTraining(ui,c),travel,mail][page](ctx);
  }
  function composing(){return !!(recorder||draft.text||draft.media||draft.gift||sheet.querySelector('.cp-envelope textarea:focus,.cp-tools button:disabled'))}
  return {draw,cleanup,clearDraft,reveal,composing};
}
