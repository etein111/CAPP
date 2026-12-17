function mountStation(send,links){
  const {prizes,fees,series,goals,bubbleBox}=Station,{el,button}=Tables;
  const q=s=>document.querySelector(s),area=q('#pw-box'),trigger=q('[data-page="box"]');
  const shop=q('.shop-front'),wallet=q('[data-wallet]'),tabs=q('.ss-tabs'),scene=q('.ss-scene');
  const body=q('.ss-body'),bottom=q('.ss-bottom'),modal=q('#ss-modal'),note=q('.ss-note');
  const chat=q('#chat'),bubbleButton=q('#chat-bubbles');
  const btn=(t,fn,c='',disabled=false)=>button(t,fn,c,disabled);
  const text=t=>el('p','ss-copy',t),title=t=>el('strong','ss-heading',t);
  const group=(cls,...nodes)=>{const r=el('div','ss-'+cls);r.append(...nodes);return r};
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const names=i=>pair[i?'dog':'cat'].name;
  const pet=i=>pair[i?'dog':'cat'].pose.split('-')[0];
  const owns=i=>w.album.includes(i);
  const earnings=()=>Station.progress(w,talk);
  let w,pair,me,talk,busy=false,tab=0,set=0,draft='',latest;
  const coin=()=>el('i','ss-coin','♥');
  const go=page=>{modal.close();q(`[data-page="${page}"]`).click()};
  const use=fn=>()=>{go('home');fn()};
  function art(i,role=me){
    const a=el('span','ss-art');a.setAttribute('aria-hidden','true');
    if(prizes[i].bubble){
      a.classList.add('ss-bubble-art');a.dataset.skin=prizes[i].bubble;
    }else if(prizes[i].suit)a.append(Wardrobe.sample(pet(role),prizes[i].suit));
    else{
      a.classList.add('ss-sticker');
      a.style.backgroundPosition=`${i%4*100/3}% ${Math.floor(i/4)*100/3}%`;
    }
    return a;
  }
  function dialog(heading,...nodes){
    const close=btn('×',()=>modal.close(),'ss-close');close.setAttribute('aria-label','关闭');
    const h=title(heading);h.id='ss-title';
    modal.replaceChildren(close,h,...nodes,el('p','ss-error'));
    if(!modal.open)modal.showModal();modal.scrollTop=0;
  }
  function select(i){if(busy)return;modal.close();tab=i;note.textContent='';render()}
  function toSuit(suit){set=series.findIndex(g=>g.items.some(i=>prizes[i].suit===suit));select(0)}
  window.addEventListener('show-suit',e=>toSuit(e.detail));
  wallet.onclick=()=>select(3);
  function badge(){trigger.classList.toggle('ss-waiting',!!w?.parcels[me]||!!w&&earnings().available>0)}
  async function act(value,after,animation=''){
    if(busy)return;
    busy=true;note.textContent='';shop.setAttribute('aria-busy','true');
    if(animation){
      modal.close();scene.classList.add(animation);links.sound(animation==='turning'?'lock':'paper');
    }
    try{
      const ok=await send('station',value,talk);
      if(!ok){
        const error=q('#play-notice').textContent||'正在同步，请稍后再试。';
        (modal.open?modal.querySelector('.ss-error'):note).textContent=error;return;
      }
      const entry=w.log[0];
      if(animation&&!reduced())await delay(730);
      if(area.hidden&&!modal.open)return;
      links.sound(animation?'reveal':'coin');after?.(entry);
    }finally{
      busy=false;shop.removeAttribute('aria-busy');scene.classList.remove('turning','opening');render();
    }
  }
  function draw(op,id){
    act([op,id],entry=>detail(entry.item,entry),op==='spin'?'turning':'opening');
  }
  function sample(i,copy){
    const b=el('span','ss-sample',copy);
    b.dataset.skin=prizes[i].bubble;return b;
  }
  function wear(i){
    act(['bubble',i],()=>{
      modal.close();
      note.textContent=i===null?'已恢复默认气泡。':`已换上「${prizes[i].name}」，去聊天看看吧。`;
    });
  }
  function bubbleGrid(picking=false){
    const grid=group('bubble-grid');
    for(const i of bubbleBox.items){
      const active=w.bubbles[me]===i;
      const b=btn('',()=>picking&&owns(i)?wear(i):detail(i));
      b.append(sample(i,prizes[i].name),el('small','',active?'使用中 ✓':owns(i)?picking?'点按换上':'已解锁':'预览 ›'));
      if(active)b.classList.add('worn');
      grid.append(b);
    }
    return grid;
  }
  function openBoxes(){
    if(chat.open)chat.close();
    go('box');select(4);
  }
  bubbleButton.onclick=()=>{
    modal.classList.remove('ss-reveal');
    const parts=[text('两人共享，各自选择，对方也看得到。'),bubbleGrid(true)];
    if(w.bubbles[me]!==null)parts.push(btn('恢复默认气泡',()=>wear(null),'ss-soft'));
    if(!bubbleBox.items.every(owns))parts.push(btn('去惊喜站看盲盒',openBoxes,'ss-primary'));
    dialog('我的聊天气泡',...parts);
  };
  function detail(i,entry){
    const {name,type,desc,suit,bubble}=prizes[i],owned=owns(i),parts=[];
    const ribbon=entry?(entry.guarantee?'第五颗 · 保底新款':entry.repeat?'再次相遇':'新收藏'):(owned?'已收藏':'未收集');
    const picture=bubble?group('try-on',sample(i,prizes[i].sample),petAvatar(pair.me)):
      suit?group('duo',art(i,0),art(i,1)):art(i);
    parts.push(group('prize',picture),el('b','ss-prize-name',name),text(desc));
    if(entry?.supply!=null)parts.push(text('随盒附赠 · '+Companions.goods[entry.supply][0]+' ×1，已放进宠物背包。'));
    if(entry?.note)parts.push(el('blockquote','',`${names(1-entry.p)} 写给你：${entry.note}`));
    if(entry?.repeat)parts.push(text(entry.stars?'扭蛋已集齐，返还 2 颗小窝星星。':'重复款化成了 1 片星砂。'));
    if(bubble){
      const active=w.bubbles[me]===i;
      if(owned)parts.push(btn(active?'恢复默认气泡':'换上气泡',()=>wear(active?null:i),'ss-primary'));
      else parts.push(btn('查看气泡盲盒',openBoxes,'ss-primary'));
      if(chat.open)parts.push(btn('返回我的气泡',bubbleButton.onclick,'ss-soft'));
    }else if(suit){
      const d=ThemeSkins.details[suit];parts.push(text(d.slice(1,4).join(' · ')),text(d[4]));
      if(owned)parts.push(btn('整套穿上',async()=>{
        if(busy)return;
        busy=true;
        try{
          const ok=await send('life',['dress',me,suit,suit,suit]);
          if(ok)go('home');else modal.querySelector('.ss-error').textContent='穿搭未保存，请重新试试。';
        }finally{busy=false;render()}
      },'ss-primary'));
      else parts.push(btn('去开这套盲盒',()=>toSuit(suit),'ss-primary'));
      parts.push(btn(owned?'去衣柜混搭':'去衣柜试穿',use(()=>links.closet(suit)),'ss-soft'));
    }else if(!owned){
      parts.push(btn(`星砂兑换 · ${w.dust} / ${fees.craft}`,()=>draw('craft',i),'ss-primary',w.dust<fees.craft));
      parts.push(btn('去扭蛋机',()=>select(1),'ss-soft'));
    }else if(i<4)parts.push(btn(i<2?'去成长页穿戴':'去小窝摆放',use(i<2?links.growth:()=>links.decorate(i+6)),'ss-primary'));
    else if(i<12){
      parts.push(btn(w.tickets[i]?`放进约定簿 · 剩 ${w.tickets[i]} 张`:'约会券已用完',()=>act(['redeem',i],()=>{go('game');links.book()}),'ss-primary',!w.tickets[i]));
    }
    if(owned&&!chat.open)parts.push(btn(w.pin===i?'从柜台取下':'摆在惊喜站柜台',()=>act(['pin',w.pin===i?null:i],()=>modal.close()),'ss-soft'));
    dialog(`${ribbon} · ${type}`,...parts);
    modal.classList.toggle('ss-reveal',!!entry);
  }
  function wrap(){
    const input=el('input','ss-letter');input.maxLength=80;input.value=draft;input.placeholder='想让你拆开时看到这句话…';input.setAttribute('aria-label','写给对方的悄悄话');
    const confirm=btn(`封进扭蛋 · ${fees.wrap} 币`,()=>act(['wrap',draft],()=>{
      draft='';modal.close();note.textContent=`已藏好，等${names(1-me)}来拆。`;
    }),'ss-primary',!draft.trim());
    input.oninput=()=>{draft=input.value;confirm.disabled=!draft.trim()};
    dialog(`寄给${names(1-me)}`,art(5),text('把一句悄悄话藏进扭蛋。只有对方能拆，拆开后还会获得一份随机收藏。'),input,confirm);
  }
  function shopAction(label,cost,fn,done=false){
    const poor=w.coins<cost;
    const b=btn(done?'本系列已集齐 · 看图鉴':poor?`还差 ${cost-w.coins} 币 · 去赚币`:label,done?()=>select(2):poor?()=>select(3):fn,'ss-primary');
    if(!poor&&!done)b.append(group('price',coin(),String(cost)));
    body.append(b);
    // Only the priced button spends coins; touching the illustration previews its motion.
    scene.onclick=()=>{
      if(busy||reduced())return;
      const motion=tab===1?'turning':'opening';
      scene.classList.add(motion);links.sound(tab===1?'lock':'paper');
      setTimeout(()=>{if(!busy)scene.classList.remove(motion)},760);
    };
  }
  function bubbleBoxes(){
    const count=bubbleBox.items.filter(owns).length;
    body.append(group('row',title('悄悄话系列'),el('b','',`已收藏 ${count} / ${bubbleBox.items.length}`)),bubbleGrid());
    shopAction('拆气泡盲盒',bubbleBox.price,()=>draw('box',bubbleBox.id),count===bubbleBox.items.length);
    body.append(text('每盒随机一款不重复 · 两人共享，聊天里各自换'));
  }
  function boxes(){
    const picker=group('picker');
    series.forEach(({name,items},j)=>{
      const b=btn(name,()=>{set=j;render()});b.setAttribute('aria-pressed',String(j===set));
      b.dataset.series=j;picker.append(b);
    });
    const pool=series[set].items,done=pool.every(owns),looks=group('looks');
    pool.forEach((i,n)=>{
      const b=btn('',()=>detail(i));
      b.append(art(i,n),group('label',el('b','',prizes[i].name),el('small','',owns(i)?'已解锁 ✓':'预览套装 ›')));looks.append(b);
    });
    body.append(picker,looks);
    shopAction('拆一盒',fees.box,()=>draw('box',set),done);
    body.append(text('每盒一整套 · 同系列不重复 · 两个人都能穿 · 另送一件宠物用品'));
  }
  function capsules(){
    const meter=group('meter');
    for(let i=0;i<5;i++)meter.append(el('i',i<w.spins%5?'lit':'',i===4?'★':'♥'));
    const count=w.album.filter(i=>i<16).length;
    body.append(group('row',meter,el('b','',count===16?'全套已集齐':`再 ${5-w.spins%5} 颗必出新款`)));
    shopAction('扭一颗',fees.spin,()=>draw('spin'));
    body.append(text('经典装扮、家具、约会券和限定摆件 · 共 16 款。每颗另送一件宠物用品。'));
    const details=el('details');details.append(el('summary','','扭蛋掉率与星砂规则'),text('普通款 12 件各 7.5%，限定摆件 4 件各 2.5%。每第 5 颗从未收集款中等概率抽取，收到的扭蛋也计入。重复款给 1 片星砂，4 片可去图鉴选一件缺少的扭蛋；集齐后重复款改送 2 颗小窝星星。重复的约会券仍可用。'));body.append(details);
  }
  function gallery(){
    body.append(group('row',title(`我们的收藏  ${w.album.length} / ${prizes.length}`),el('b','','星砂 '+w.dust)),text('点图案试穿、使用约会券，或兑换未收集的扭蛋。'));
    body.append(title('聊天气泡'),bubbleGrid());
    for(const [name,start,end] of [['限定套装',16,22],['经典装扮与家具',0,4],['约会券',4,12],['限定摆件',12,16]]){
      const shelf=group('shelf');
      for(let i=start;i<end;i++){
        const b=btn(prizes[i].name,()=>detail(i),owns(i)?'collected':'missing');b.prepend(art(i));
        if(w.tickets[i])b.append(el('small','',`×${w.tickets[i]}`));
        shelf.append(b);
      }
      if(start===16)shelf.classList.add('suits');
      body.append(title(name),shelf);
    }
  }
  function earn(){
    const {count,paid,available}=earnings(),bar=group('goals');let total=0;
    for(const [n,reward] of goals){
      total+=reward;bar.append(group('goal'+(count>=n?' reached':''),el('b','',paid>=total?'已领取':`+${reward} 币`),el('small','',n+' 条')));
    }
    body.append(group('row',title('今天聊几句'),el('b','',`${count} / 15`)),bar,
      text('两人合计，文字、表情和照片都算。每天北京时间零点重新开始。'),
      btn(available?`领取 ${available} 枚惊喜币`:paid>=total?'今天已领完':'去聊天',available?()=>act(['claim'],e=>{note.textContent=`已入账 ${e.coins} 枚惊喜币。`}):()=>q('#quick-chat').click(),'ss-primary',paid>=total),
      group('row',title('一起玩一局'),btn('去游乐场 ›',()=>go('game'),'ss-link')),
      text('每局结算自动存入共享钱包，通常 2–6 币，合作未过关也有 1 币。提前结束不计。'));
  }
  function history(){
    const list=el('details','ss-log');list.open=tab===3;
    list.append(el('summary','','最近的收支与礼物'));
    for(const e of w.log){
      const labels={spin:'扭蛋',box:'盲盒',craft:'星砂兑换',unwrap:'收礼',claim:'聊天奖励',wrap:'寄出扭蛋',redeem:'约会券入簿'};
      const label=e.op==='game'?Tables.catalog[e.kind][0]:`${names(e.p)} · ${labels[e.op]}`;
      const b=el('div','ss-entry');
      const line=group('label',el('small','',`${Living.day(e.at).slice(5)}　${label}`));
      if(e.item!==undefined){
        const link=btn(prizes[e.item].name+' ›',()=>detail(e.item),'ss-link');link.prepend(art(e.item));line.append(link);
      }
      if(e.supply!=null)line.append(el('small','','宠物 · '+Companions.goods[e.supply][0]+' +1'));
      b.append(line,el('strong','',e.coins?`${e.coins>0?'+':''}${e.coins} 币`:e.op==='craft'?'−4 星砂':''));
      if(e.note)b.append(el('blockquote','',`${names(1-e.p)}：${e.note}`));list.append(b);
    }
    if(w.log.length<24)list.append(text('开张礼 · 两个人共享 12 枚惊喜币'));
    return list;
  }
  function render(){
    badge();if(!w||busy||area.hidden)return;
    scene.classList.remove('opening','turning');
    wallet.replaceChildren(coin(),el('b','',String(w.coins)),'惊喜币 ›');
    const logo=shop.querySelector('.shop-title strong');logo.replaceChildren('两个人的杂货铺');
    if(w.pin!==null)logo.prepend(art(w.pin));
    shop.dataset.mode=tab;
    tabs.replaceChildren();[[0,'套装盲盒'],[4,'气泡盲盒'],[1,'扭蛋机'],[2,'图鉴'],[3,'赚币']].forEach(([i,name])=>{
      const b=btn(name,()=>select(i));b.setAttribute('aria-pressed',String(i===tab));
      if(i===3&&earnings().available)b.classList.add('ss-waiting');tabs.append(b);
    });
    scene.hidden=tab===2||tab===3;body.replaceChildren();[boxes,capsules,gallery,earn,bubbleBoxes][tab]();
    const waiting=w.parcels[1-me],poor=w.coins<fees.wrap;
    const gift=btn('',waiting?null:poor?()=>select(3):wrap,'ss-gift',!!waiting);
    gift.append(art(5),group('label',el('b','',waiting?'礼物已寄出':`给${names(1-me)}藏个扭蛋`),el('small','',waiting?'等对方拆开悄悄话':'附一张秘密纸条 · 3 币')),el('b','',waiting?'♡':poor?'赚币 ›':'写一张 ›'));
    bottom.replaceChildren(gift,history());
    if(w.parcels[me]){
      const receive=btn(`${names(1-me)} 给你藏了扭蛋 · 免费拆开`,()=>draw('unwrap'),'ss-receive');
      body.prepend(receive);
    }
  }
  window.addEventListener('station-talk',e=>{talk=e.detail;badge();if(tab===3)render()});
  function pairChanged(next){
    if(pair?.me!==next.me){modal.close();draft=''}
    pair=next;me=Number(pair.me==='dog');
    const key=[me,pair.cat.name,pair.dog.name,pet(0),pet(1)].join(':');
    if(key!==latest){latest=key;render()}
  }
  function paint(state,next){
    const previous=w?.bubbles;
    w=state.station;
    bubbleButton.disabled=false;
    if(w.bubbles.some((id,p)=>id!==previous?.[p])){
      const [cat,dog]=w.bubbles.map(i=>prizes[i]?.bubble);
      window.dispatchEvent(new CustomEvent('chat-skins',{detail:{cat,dog}}));
    }
    pairChanged(next);render();
  }
  return {pairChanged,paint,page(){if(!area.hidden)render()}};
}
