const MineView=(()=>{
  'use strict';
  const {el,button,line}=Tables,{ores,layers,shop,limit,origin}=Mine;
  const [ox,oy]=origin;
  const manualKey='capp.mine.manual';
  // Each quadrant is a complete character, including ears, lamp and workwear.
  function syncCrew(area,pair){
    const poses={tusong:'0% 0%',pig:'100% 0%',cat:'0% 100%',samoyed:'100% 100%'};
    for(const [p,role] of ['cat','dog'].entries()){
      area.style.setProperty('--mn-pet-'+p,poses[pair[role].pose.split('-')[0]]);
    }
  }
  function miner(p){
    const n=el('span','mn-crew miner-'+p);n.setAttribute('aria-hidden','true');return n;
  }
  function icon(k,cls=''){
    const n=el('i','mn-icon '+cls);n.setAttribute('aria-hidden','true');
    if(k==='rope'){
      n.style.background='none';
      n.innerHTML=`<svg viewBox="0 0 36 36" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path id="mn-coil" d="M16 23C7 20 15 10 21 15S21 30 13 28C-2 25 5 4 18 5S35 21 28 28L31 32" stroke="#552634" stroke-width="8"/>
        <use href="#mn-coil" stroke="#f18b49" stroke-width="5"/><use href="#mn-coil" stroke="#ffe094" stroke-width="4" stroke-dasharray="2 4"/>
        <path d="M24 27L30 23L33 26L26 31Z" stroke="#552634" stroke-width="2" fill="#7aebc2"/></svg>`;
      return n;
    }
    n.style.backgroundPosition=`${k%4*100/3}% ${Math.floor(k/4)*100/3}%`;return n;
  }
  function place(n,x,y){n.style.left=x/4+'%';n.style.top=y/5+'%';}
  function ore(r,featured){
    const n=icon(r.k,'mn-ore ore-'+r.k+(featured?' mn-rich':''));
    n.style.width=ores[r.k][2]*.56+'%';place(n,r.x,r.y);return n;
  }
  function rig(scene){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 400 500');svg.classList.add('mn-rig');
    svg.innerHTML=`<g transform="translate(${ox} ${oy})"><g stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#fff2b2" stroke-dasharray="2 7" stroke-width="2.5" opacity=".8"/>
      <g stroke-width="6"><path stroke="#542f26"/><path stroke="#ffcc76" stroke-width="3"/></g>
      <g stroke="#4e2726" stroke-width="2.6" fill="#ffb94b">
        <path d="M-3 -8 L-17 0 -17 10 -9 16 -12 4 1 -2Z"/>
        <path d="M3 -8 L17 0 17 10 9 16 12 4 -1 -2Z"/>
        <rect x="-8" y="-14" width="16" height="12" rx="4"/><circle cy="-8" r="2.6" fill="#fff6c4" stroke-width="1"/>
      </g></g></g>`;
    const arm=svg.firstChild.firstChild,[guide,rope,claw]=arm.children;
    const winch=icon(12,'mn-winch');scene.append(svg,winch);
    return (angle,len,reach,closed,tool)=>{
      arm.setAttribute('transform',`rotate(${-angle})`);
      guide.setAttribute('d',reach?`M0 ${len+11}V${reach}`:'');
      claw.setAttribute('transform',`translate(0 ${len})`);
      claw.setAttribute('fill',({0:'#56edb0',1:'#5edcef',5:'#fff16a'})[tool]||'#ffb94b');
      for(const path of rope.children)path.setAttribute('d',`M0 0V${len-10}`);
      for(const i of [0,1])claw.children[i].setAttribute('transform',`rotate(${(i?1:-1)*(closed?22:-8)} 0 -8)`);
    };
  }
  function report(last,names){
    const what=last.taken.map(r=>ores[r.k][0]).join(' + ');
    return `${names[last.p]} · ${last.locked?'宝箱上锁，先捞钥匙或买开锁器':what?`${what} +${last.points} 分`:'空钩啦'}${last.events.length?' · '+last.events.join(' · '):''}`;
  }
  function journal(){
    const details=el('details','mn-guide');details.append(el('summary','','矿物图鉴 · 连击规则'));
    for(const [k,[name,value,,desc]] of ores.entries()){
      const r=el('div');r.append(icon(k),el('strong','',name+' '+value),el('span','',desc));details.append(r);
    }
    details.append(line('同一人连续捞到珍宝，第 2、3、4 钩起分别多 20、40、60 分。只捞到顽石会中断连击，空钩或撞锁时有弹力绳可以保住连击。每件珍宝得 1 矿币，顽石除外。特殊抓钩出钩就消耗。每层集齐委托里的两种物品即可领赏一次，合作可以分头找。'));
    return details;
  }
  function summary(g){
    const box=el('div','mn-log');
    for(const [i,{total,goal,gain}] of g.log.entries()){
      const entry=el('div');entry.append(el('b','',`${i+1} · ${layers[i][0]}`),el('span','',gain.join(' + ')),el('b','',g.race?total:`${total} / ${goal}`));box.append(entry);
    }
    return box;
  }
  function orderView(g){
    const bits=g.orders?.[g.race?g.turn:0]||0,bar=el('div','mn-order');
    bar.append(el('strong','',g.race?'个人委托':'双人委托'));
    Mine.orders[g.round-1].forEach((k,i)=>{
      const done=!!(bits&(1<<i)),item=el('span',done?'found':'');
      item.append(icon(k),el('b','',ores[k][0]+(done?' ✓':'')));bar.append(item);
    });
    bar.append(el('b','',bits===3?'已领赏':g.race?'+3 币':'各 +2 币'));
    return bar;
  }
  function shopView(ctx,close){
    const {g,pad,move,playable,names,draft,previous}=ctx;
    const p=g.turn,field=!!close,sheet=el(field?'dialog':'section','mn-camp');
    const head=el('div','mn-banner'),wallet=el('div','mn-wallet');
    head.append(miner(p),el('strong','',field?'矿井补给铺':'营地补给铺'));
    if(field){
      sheet.setAttribute('aria-label','矿井补给铺');
      head.append(button('返回矿井',()=>sheet.close(),'mn-close'));
      sheet.onclose=()=>{if(sheet.isConnected){draft.shopping=false;sheet.remove();close();}};
    }
    wallet.append(el('strong','',names[p]+'的背包'),el('b','',g.coins[p]+' 矿币'));
    sheet.append(head,wallet);
    if(!field){
      const next=layers[g.round];
      sheet.append(line(`本层 ${g.gain[0]+g.gain[1]} 分 · 各补贴 2 币`),el('b','',`下一层 · ${next[0]}　${ores[next[2]][0]} +${next[3]} 分`),line(Mine.traits[g.round]));
    }
    const tabs=el('div','mn-tabs'),items=el('div','mn-shelf');
    const groups=[['抓钩',Mine.hooks],['补给',[7,6,4]],['装备',[2,3,8]]];
    const bought=previous?.phase===g.phase&&previous.casts===g.casts&&previous.turn===p&&previous.coins[p]>g.coins[p];
    const added=bought?shop.findIndex((_,i)=>Mine.stock(g,p,i)>Mine.stock(previous,p,i)):-1;
    const hint=el('div','mn-receipt',added>=0?`${shop[added][0]} · 已购入　−${shop[added][2]} 币`:field?'购买不扣钩，装备立即生效':'矿币和装备可以带到下一层');
    hint.setAttribute('role','status');
    if(added>=0)hint.classList.add('success');
    function show(n){
      draft.shelf=n;items.replaceChildren();
      [...tabs.children].forEach((t,i)=>t.setAttribute('aria-pressed',String(n===i)));
      for(const id of groups[n][1]){
        const [name,sprite,price,max,desc]=shop[id],count=Mine.stock(g,p,id);
        const full=count>=max,short=price-g.coins[p];
        const buy=button('',()=>move(field?['buy',id]:id),'mn-buy',!playable||full||short>0);
        buy.dataset.item=id;
        const label=el('div');label.append(el('strong','',`${name}　${count}/${max}`),line(id===4&&!field?'下一层额外多 1 钩':desc));
        const cost=el('b','',full?'已满':price+' 币');
        if(!full&&short>0)cost.append(el('small','',`差 ${short} 币`));
        buy.append(icon(sprite),label,cost);items.append(buy);
      }
    }
    groups.forEach(([name],i)=>tabs.append(button(name,()=>show(i))));
    show(draft.shelf??0);sheet.append(tabs,items,hint);
    if(!field)sheet.append(button(playable?(g.readyCamp[1-p]?'准备好，进入下一层':'买好了，换搭档补给'):`等${names[p]}补给`,()=>move('ready'),'a-primary mn-ready',!playable));
    pad.append(sheet);
    if(field)requestAnimationFrame(()=>{if(sheet.isConnected&&!pad.closest('[hidden]'))sheet.showModal();});
  }
  function animating(g,previous){
    return !!(g.last && previous && g.last.id!==previous.casts && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function draw(ctx){
    const {g,previous,pad,move,playable,names,draft}=ctx;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const last=g.last,replay=animating(g,previous);
    const [title,goal,featured,extra]=layers[g.round-1];
    const info=el('div','mn-head'),bar=el('div','mn-track'),progress=el('i');
    const readout=el('b');
    const store=button('',openShop,'mn-store',!playable);
    store.append(icon(15),el('span','',`补给铺 · ${g.coins[g.turn]} 币`));
    info.append(el('strong','',`${g.round}/${g.depth} · ${title}`),readout,store);
    function update(state){
      const total=state.gain[0]+state.gain[1];
      progress.style.width=(g.race?state.step/(state.step+state.left[0]+state.left[1]):Math.min(1,total/goal))*100+'%';
      readout.textContent=g.race?`本层 ${state.gain.join(' : ')}`:`${total>=goal?'✓ ':''}${total} / ${goal} 分`;
    }
    update(replay && previous.round===g.round?previous:g);
    bar.append(progress);pad.append(info,bar);
    const feedback=el('div','mn-feedback',last?report(last,names):'看准方向，点矿洞或下方按钮出钩');
    feedback.setAttribute('role','status');
    function finish(){
      pad.replaceChildren(feedback);
      if(g.result)pad.append(el('h3','','淘金手记'),summary(g));else shopView(ctx);
    }
    if(!replay && g.phase!=='dig'){finish();return;}
    const board=el('div','mn-board');board.dataset.layer=g.round;
    const scene=button('',fire,'mn-scene',!playable||g.phase!=='dig');
    scene.setAttribute('aria-label','矿谷 · 按当前角度出钩');
    scene.append(miner(0),miner(1));
    for(const r of g.rocks){
      const changing=replay&&last.changed.includes(r.id);
      const n=ore(changing?{...r,k:2}:r,r.k===featured&&!changing);
      if(changing){n.classList.add('mn-transform');n.dataset.id=r.id;}
      scene.append(n);
    }
    const rigAt=rig(scene),perks=el('div','mn-perks');
    perks.append(icon(featured),el('b','',`+${extra}`));scene.append(perks);
    const key=el('div','mn-key'),lock=el('b','',(replay?previous:g).key?'已解锁':'找钥匙');
    key.append(icon(7),lock);scene.append(key);
    board.append(scene);pad.append(board);
    const bag=g.gear[g.turn],tools=el('div','mn-tools'),buttons=[];
    if(draft.cast!==g.casts)Object.assign(draft,{cast:g.casts,shopping:false,angle:0,tool:-1});
    let angle=draft.angle,tool=draft.tool,busy=!!replay,manual=reduce,start=0;
    function openShop(){
      if(!playable||busy||g.phase!=='dig')return;
      busy=true;Object.assign(draft,{shopping:true,angle,tool});
      shopView(ctx,()=>{start=0;aim();});
    }
    try{manual ||= localStorage.getItem(manualKey)==='1';}catch{}
    const slider=el('input','mn-aim');slider.type='range';slider.min=-limit;slider.max=limit;slider.value=angle;
    slider.setAttribute('aria-label','瞄准角度');slider.disabled=!playable;
    const toggle=button('',()=>{
      manual=!manual;slider.value=angle;start=0;syncMode();
      try{localStorage.setItem(manualKey,manual?'1':'0');}catch{}
    },'mn-toggle',!playable||reduce);
    function syncMode(){slider.hidden=!manual||!playable;toggle.textContent=manual?'手动':'摆动';toggle.setAttribute('aria-pressed',String(manual));}
    syncMode();
    function display(){
      const reach=bag[3]?Mine.trace(g.rocks,angle,tool).length:85;
      rigAt(angle,40,reach,false,tool);
    }
    slider.oninput=()=>{angle=Number(slider.value);draft.angle=angle;display();};
    function swing(t){
      if(!pad.isConnected||busy||manual||!playable||pad.closest('[hidden]'))return;
      if(!start)start=t-Math.asin(angle/limit)*(760-22*g.round);
      angle=Math.round(limit*Math.sin((t-start)/(760-22*g.round)));display();requestAnimationFrame(swing);
    }
    function aim(){
      busy=false;board.classList.remove('mn-moving');pad.inert=false;board.dataset.player=g.turn;
      display();if(!manual&&playable)requestAnimationFrame(swing);
    }
    async function fire(){
      if(!playable||busy||g.phase!=='dig')return;
      busy=true;pad.inert=true;
      if(!await move([angle,tool]) && pad.isConnected)aim();
    }
    for(const i of Mine.hooks){
      const count=bag[i]||0;
      const b=button('',()=>{
        tool=tool===i?-1:i;draft.tool=tool;buttons.forEach((node,j)=>node.setAttribute('aria-pressed',String(Mine.hooks[j]===tool)));display();
        feedback.textContent=tool===-1?'普通抓钩':shop[tool][4]+' · 本钩生效';
      },'mn-tool',!playable||!bag[i]);
      b.setAttribute('aria-label',shop[i][0]+'，剩余 '+count);b.setAttribute('aria-pressed',String(tool===i));
      b.append(icon(shop[i][1]),el('span','',shop[i][0].slice(0,2)+count));buttons.push(b);tools.append(b);
    }
    const launch=button(playable?'出钩':'等待中',fire,'mn-cast',!playable);
    toggle.addEventListener('click',()=>{if(!manual)requestAnimationFrame(swing);});
    tools.append(launch,toggle);pad.append(slider,tools,feedback);
    pad.append(orderView(g));
    if(g.round>1)pad.append(line(Mine.traits[g.round-1]));
    const perksHeld=[2,3,6,7,8].filter(i=>bag[i]).map(i=>shop[i][0]+(i===2?' Lv.'+bag[i]:i===7?' ×'+bag[i]:''));
    if(g.chain[g.turn])perksHeld.push(g.chain[g.turn]+' 连击');
    if(perksHeld.length)pad.append(line(perksHeld.join(' · ')));
    pad.append(journal());
    if(!replay){if(draft.shopping&&playable)openShop();else aim();return;}
    // Reconstruct the trip from the confirmed receipt, including the removed sprites.
    pad.inert=true;board.dataset.player=last.p;board.classList.add('mn-moving');
    const gilded=last.tool===5&&previous.rocks.some(r=>r.id===last.taken[0]?.id&&r.k===2);
    const cargo=last.taken.map(r=>{const n=ore(gilded?{...r,k:2}:r,false);scene.append(n);return n;});
    let transformed=false;
    const {down,up,total:duration}=Mine.timing(last);
    const dx=(last.x-ox)/last.length,dy=(last.y-oy)/last.length;
    feedback.textContent=`${names[last.p]}正在出钩…`;
    const started=performance.now();
    function animate(now){
      if(!pad.isConnected)return;
      const t=Math.max(0,now-started),pull=Math.min(1,Math.max(0,(t-down-120)/up));
      const len=40+(last.length-40)*(Math.min(1,t/down)-pull);
      rigAt(last.angle,len,0,t>=down,last.tool);
      if(t>=down&&gilded&&!transformed){
        transformed=true;
        const gold=ore(last.taken[0],true);gold.classList.add('mn-gilded');cargo[0].replaceWith(gold);cargo[0]=gold;
      }
      if(t>=down)last.taken.forEach((r,i)=>{
        const gather=Math.min(1,(t-down)/160),offset=i?12:0;
        place(cargo[i],r.x+(ox+dx*(len+10)+offset-r.x)*gather,r.y+(oy+dy*(len+10)+offset-r.y)*gather);
        cargo[i].style.transform=`translate(-50%,-50%) scale(${1-.4*pull})`;
      });
      if(t<duration){requestAnimationFrame(animate);return;}
      update(g);ctx.onLand();lock.textContent=g.key?'已解锁':'找钥匙';
      cargo.forEach(n=>n.remove());feedback.textContent=report(last,names);
      const popup=el('span','mn-flash',last.points?`+${last.points}`:last.locked?'还没钥匙':'空钩');
      if(last.coins)popup.append(el('small','',`+${last.coins} 矿币`));scene.append(popup);
      for(const n of scene.querySelectorAll('.mn-transform')){
        n.replaceWith(ore(g.rocks.find(r=>r.id===Number(n.dataset.id)),true));
      }
      if(g.phase==='dig')aim();else setTimeout(()=>{finish();pad.inert=false;},550);
    }
    requestAnimationFrame(animate);
  }
  return {draw,animating,miner,syncCrew};
})();
Tables.draw.mine=MineView.draw;
