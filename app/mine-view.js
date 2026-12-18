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
    if(typeof k==='number'&&k>=10&&k<ores.length&&cls.includes('mn-creature')){
      n.append(MineScenes.sprite(k));return n;
    }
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
  function badge(w){return icon(w.targets[1],'mn-creature mn-badge');}
  function place(n,x,y){n.style.left=x/4+'%';n.style.top=y/5+'%';}
  function treasure(g,k,cls=''){
    if(k>=10)return icon(k,'mn-creature '+cls);
    const art=g.world&&MineScenes.treasure(Mine.world(g).id,k);
    const n=icon(k,cls);
    if(art){n.classList.add('mn-creature');n.append(art);}
    return n;
  }
  function ore(g,r,featured){
    const n=treasure(g,r.k,'mn-ore ore-'+r.k+(featured?' mn-rich':''));
    n.style.width=ores[r.k][2]*(r.fly ? .65 : .56)+'%';place(n,r.x,r.y);
    n.dataset.ore=r.id;n.title=Mine.label(g,r.k);if(r.left)n.classList.add('mn-left');return n;
  }
  function rig(scene,[x,y]=origin,player){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 400 500');svg.classList.add('mn-rig');
    svg.innerHTML=`<g transform="translate(${x} ${y})"><g stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#fff2b2" stroke-dasharray="2 7" stroke-width="2.5" opacity=".8"/>
      <g stroke-width="6"><path stroke="#542f26"/><path stroke="#ffcc76" stroke-width="3"/></g>
      <g stroke="#4e2726" stroke-width="2.6" fill="#ffb94b">
        <path d="M-3 -8 L-17 0 -17 10 -9 16 -12 4 1 -2Z"/>
        <path d="M3 -8 L17 0 17 10 9 16 12 4 -1 -2Z"/>
        <rect x="-8" y="-14" width="16" height="12" rx="4"/><circle cy="-8" r="2.6" fill="#fff6c4" stroke-width="1"/>
      </g></g></g>`;
    const arm=svg.firstChild.firstChild,[guide,rope,claw]=arm.children;
    const winch=icon(12,'mn-winch');scene.append(svg,winch);
    if(player!=null){
      winch.remove();svg.classList.add('mn-reel-'+player);
      rope.children[1].setAttribute('stroke',player?'#7bf4ff':'#ffac4e');
    }
    return (angle,len,reach,closed,tool)=>{
      arm.setAttribute('transform',`rotate(${-angle})`);
      guide.setAttribute('d',reach?`M0 ${len+11}V${reach}`:'');
      claw.setAttribute('transform',`translate(0 ${len})`);
      claw.setAttribute('fill',({0:'#56edb0',1:'#5edcef',5:'#fff16a'})[tool]||(player?'#67efff':'#ffb94b'));
      for(const path of rope.children)path.setAttribute('d',`M0 0V${len-10}`);
      for(const i of [0,1])claw.children[i].setAttribute('transform',`rotate(${(i?1:-1)*(closed?22:-8)} 0 -8)`);
    };
  }
  function report(g,last,names){
    const what=last.taken.map(r=>Mine.label(g,r.k)).join(' + ');
    return `${names[last.p]} · ${last.locked?'宝箱上锁，先捞钥匙或买开锁器':what?`${what} +${last.points} 分`:'空钩啦'}${last.events.length?' · '+last.events.join(' · '):''}`;
  }
  function journal(g){
    const details=el('details','mn-guide');details.append(el('summary','','宝物图鉴 · 连击规则'));
    for(const [k,[name,value,,desc]] of ores.entries()){
      if(k>=10&&!Mine.world(g).targets.includes(k))continue;
      const r=el('div');r.append(treasure(g,k),el('strong','',Mine.label(g,k)+' '+value),el('span','',Mine.describe(g,desc)));details.append(r);
    }
    details.append(line(Mine.describe(g,'同一人连续捞到珍宝，第 2、3、4 钩起分别多 20、40、60 分。只捞到顽石会中断连击，空钩或撞锁时有弹力绳可以保住连击。每件珍宝得 1 矿币，顽石除外。特殊抓钩出钩就消耗。每层集齐委托里的两种物品即可领赏一次，合作可以分头找。')));
    return details;
  }
  function summary(g){
    const box=el('div','mn-log');
    for(const [i,{total,goal,gain}] of g.log.entries()){
      const entry=el('div');entry.append(el('b','',`${i+1} · ${g.log[i].title||layers[i][0]}`),el('span','',gain.join(' + ')),el('b','',g.race?total:`${total} / ${goal}`));box.append(entry);
    }
    return box;
  }
  function orderView(g){
    const bits=g.orders?.[g.race?g.turn:0]||0,bar=el('div','mn-order');
    bar.append(el('strong','',g.race?'个人委托':'双人委托'));
    Mine.targets(g).forEach((k,i)=>{
      const done=!!(bits&(1<<i)),item=el('span',done?'found':'');
      item.append(treasure(g,k),el('b','',Mine.label(g,k)+(done?' ✓':'')));bar.append(item);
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
      const next=layers[g.round],upcoming={...g,round:g.round+1,world:g.world||'valley'};
      sheet.append(line(`本层 ${g.gain[0]+g.gain[1]} 分 · 各补贴 2 币`),el('b','',`下一层 · ${Mine.title(upcoming)}　${Mine.label(upcoming,next[2])} +${next[3]} 分`),line(Mine.world(g,g.round+1).hint),line(Mine.describe(upcoming,Mine.traits[g.round])));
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
        const label=el('div');label.append(el('strong','',`${name}　${count}/${max}`),line(id===4&&!field?'下一层额外多 1 钩':Mine.describe(g,desc)));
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
  function targetStatus(g,p){
    if(!g.world)return '';
    const zone=Mine.world(g);
    if(zone.id==='forest')return '我的伙伴 · '+zone.targets.map((k,i)=>Mine.label(g,k)+((g.friends?.[p]||0)&(1<<i)?' ✓':'')).join('　');
    if(zone.id==='candy'&&g.flavor?.[p])return `上次：${Mine.label(g,g.flavor[p])} · 换口味 +${Math.min(3,g.sweets[p]+1)*70}`;
    return '';
  }
  function drawSprint(ctx){
    const {me,pad,names,move,sound,scorePanel}=ctx;
    let g=ctx.g;
    const zone=Mine.world(g),players=[0,1],other=1-me;
    if(g.result){
      pad.append(line('时间到 · 只计算已收回的宝物'),line(`两人共出钩 ${g.casts} 次`));return;
    }
    const head=el('div','mn-head'),clock=el('b','mn-clock'),bar=el('div','mn-track'),progress=el('i');
    head.append(el('strong','',zone.name),clock,el('strong','','不限钩数'));bar.append(progress);
    const board=el('div','mn-board mn-rush'),scene=button('',fire,'mn-scene');
    scene.setAttribute('aria-label','按当前方向出钩');board.dataset.zone=zone.id;
    if(zone.id!=='valley')scene.append(MineScenes.scene(zone.id,g.round));
    scene.append(miner(0),miner(1));
    const nodes=g.rocks.map(r=>{
      const n=ore(g,r,false);scene.append(n);return n;
    });
    const reels=players.map(p=>{
      const status=el('span','mn-state side-'+p),paint=rig(scene,Mine.port(p),p);
      scene.append(status);return {paint,status,score:scorePanel.querySelector('.p'+p+' small')};
    });
    const countdown=el('strong','mn-count');scene.append(countdown);board.append(scene);pad.append(head,bar,board);
    const info=el('div','mn-feedback','轻物先到，重物慢收。抓到汽水就能补充道具。');
    const set=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
    if(g.phase==='ready'){
      scene.disabled=true;clock.textContent=g.depth+' 秒';progress.style.width='100%';
      reels.forEach(({paint,status},p)=>{paint(p?25:-25,40,82,false,-1);status.textContent=names[p];});
      countdown.textContent='双方准备后倒数 3 秒';
      pad.append(button(g.ready[me]?'等待搭档准备':'我准备好了',()=>move('ready'),'a-primary mn-ready',g.ready[me]),info,
        line('每人自带一瓶闪电、一瓶冰雪。闪电可以解冻并加速，冰雪能让对手暂停回收。'));return;
    }
    const tools=el('div','mn-tools'),launch=button('出钩',fire,'mn-cast');
    const items=['加速','冰冻'].map((title,i)=>{
      const node=button('',()=>use(i),'mn-tool'),label=el('span','',title);
      node.append(treasure(g,i+18),label);tools.append(node);return {node,label,title};
    });
    const tracker=line(targetStatus(g,me));
    tools.append(launch);pad.append(tools,info,tracker,line('闪电：解冻，剩余回收时间减 65% · 冰雪：冻住对手 1.8 秒。每钩各限一次。'));
    const book=el('details','mn-guide');book.append(el('summary','','宝物分数 · 回收速度'));
    for(const k of new Set(g.rocks.map(r=>r.k))){
      const row=el('div');row.append(treasure(g,k),el('strong','',Mine.label(g,k)+' '+ores[k][1]),
        el('span','',`中距离约 ${(Mine.reelTime(k,200)/1000).toFixed(1)} 秒`));book.append(row);
    }
    pad.append(book);
    let busy=false,stamp=0,angle=0,retry=0;
    ctx.draft.refresh=next=>{
      if(!pad.isConnected)return false;
      g=next;set(tracker,targetStatus(g,me));return true;
    };
    async function send(data){
      if(busy)return;
      busy=true;try{await move(data);}finally{busy=false;}
    }
    function fire(){if(!launch.disabled)send(['cast',g.seq[me],angle,stamp]);}
    function use(i){const h=g.hooks[i?other:me];if(h)send([i?'ice':'boost',g.seq[me],h.id]);}
    function tag(text,x,y){
      const n=el('span','mn-spark',text);place(n,Math.min(330,Math.max(70,x)),y);scene.append(n);setTimeout(()=>n.remove(),850);
    }
    function paintReel(p,now,tick){
      const reel=reels[p],h=g.hooks[p],mine=p===me;
      const {score}=Mine.balance(g,p,now),side=mine?'你':names[p];
      set(reel.score,`${score} 分`);
      if(h&&reel.id!==h.id){
        reel.cargo?.remove();reel.id=h.id;reel.contact=false;reel.home=false;reel.frozen=false;
        if(now<h.contact)sound.effect('slide');
        if(h.rock){
          reel.cargo=ore(g,h.rock,false);reel.cargo.classList.add('mn-cargo');scene.append(reel.cargo);
        }
      }
      if(h&&now>=h.contact&&!reel.contact){
        reel.contact=true;
        if(now<h.end){
          const k=h.rock?.k;
          sound.effect(!h.rock?'empty':k>=20?'haul':k>=18?'reveal':k>=15?'orbit':k>=12?'splash':'haul');
          if(!h.rock&&mine){
            if(!document.hidden)navigator.vibrate?.([55,40,70]);
            board.classList.add('mn-miss');setTimeout(()=>board.classList.remove('mn-miss'),350);
          }
          const what=h.rock?Mine.label(g,k):h.lost?'慢了一步':'空钩';
          tag(what,h.x,h.y);set(info,[side,what,...h.events,h.rock?`收回得 ${h.points} 分`:''].filter(Boolean).join(' · '));
        }
      }
      if(!h||now>=h.end){
        if(h&&!reel.home){
          reel.home=true;reel.cargo?.remove();reel.cargo=null;
          if(h.rock&&now-h.end<350){
            set(info,`${side}收回${Mine.label(g,h.rock.k)} · +${h.points} 分`);
            sound.effect('coin');tag(`+${h.points}`+([18,19].includes(h.rock.k)?' · 道具 +1':''),Mine.port(p)[0],145);
          }
        }
        const a=Mine.swing(g,tick+(p?1560:0));if(mine)angle=a;
        reel.paint(a,37,87,false,-1);set(reel.status,mine?'我':'搭档');
        reel.frozen=false;reel.status.classList.remove('icy','turbo');return;
      }
      const frozen=h.iced&&now<h.resume,fast=h.boosted&&!frozen;
      if(frozen&&!reel.frozen){
        sound.effect('lock');set(info,side+'被冻住了！'+(mine?'用闪电汽水解冻。':''));
      }
      if(reel.frozen&&!frozen){
        sound.effect('reveal');set(info,side+(fast?'已解冻，正在加速回收':'已解冻，继续回收'));
      }
      reel.frozen=frozen;
      reel.status.classList.toggle('icy',!!frozen);reel.status.classList.toggle('turbo',!!fast);
      const fraction=Mine.progress(h,now),down=Math.min(1,(now-h.start)/(h.contact-h.start));
      const len=37+(h.length-37)*(down-fraction);
      reel.paint(h.angle,len,0,now>=h.contact,-1);
      if(h.rock){
        const [x,y]=Mine.port(p);place(reel.cargo,h.rock.x+(x-h.rock.x)*fraction,h.rock.y+(y+37-h.rock.y)*fraction);
        reel.cargo.classList.toggle('icy',!!frozen);reel.cargo.classList.toggle('turbo',!!fast);
      }
      const left=((frozen?h.resume-now:h.end-now)/1000).toFixed(1);
      set(reel.status,(frozen?'冰封 ':fast?'加速 ':now<h.contact?'出钩 ':h.rock?'回收 ':'空钩 ')+left+'s');
    }
    function frame(){
      if(!pad.isConnected||pad.closest('[hidden]'))return;
      const now=stamp=ctx.now(),tick=Mine.elapsed(g,now),left=g.endsAt-now,live=now>=g.resumeAt&&left>0;
      set(clock,`${Math.min(g.depth,Math.max(0,left/1000)).toFixed(1)} 秒`);
      clock.classList.toggle('urgent',left<=10000);progress.style.width=Math.max(0,Math.min(100,left/(10*g.depth)))+'%';
      countdown.hidden=live;
      if(!live)set(countdown,left<=0?'时间到 · 结算中':String(Math.ceil((g.resumeAt-now)/1000)));
      if(left<=0){
        scene.disabled=launch.disabled=true;for(const {node} of items)node.disabled=true;
        if(now>g.endsAt+80+me*450&&now>retry){retry=now+1800;send('finish');}
        requestAnimationFrame(frame);return;
      }
      g.rocks.forEach((r,i)=>{
        const n=nodes[i];n.hidden=r.until>now;
        if(n.hidden||!r.fly)return;
        const pos=Mine.position(r,tick);place(n,pos.x,pos.y);n.classList.toggle('mn-left',pos.left&&(r.k<15||r.k>=20));
        n.classList.toggle('mn-gate',r.k>=15&&r.k<=17&&Mine.inGate(pos));
      });
      for(const p of players)paintReel(p,now,tick);
      const own=g.hooks[me],pulling=own&&own.end>now;
      scene.disabled=launch.disabled=busy||!live||!!pulling;
      set(launch,!live?'倒数中':pulling?reels[me].status.textContent:'出钩');
      const {pack}=Mine.balance(g,me,now);
      items.forEach(({node,label,title},i)=>{
        const h=g.hooks[i?other:me];
        node.disabled=busy||!live||!pack[i]||!h?.rock||now<h.contact||now>=h.end||!!(i?h.iced:h.boosted);
        set(label,(!i&&reels[me].frozen?'解冻':title)+' ×'+pack[i]);
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function draw(ctx){
    if(ctx.g.sprint)return drawSprint(ctx);
    const {g,previous,pad,move,playable,names,draft}=ctx;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const last=g.last,replay=animating(g,previous);
    const [,,featured,extra]=layers[g.round-1];
    const zone=Mine.world(g),title=Mine.title(g),goal=Mine.goal(g);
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
    const feedback=el('div','mn-feedback',last?report(g,last,names):g.world?zone.hint:'看准方向，点场景或下方按钮出钩');
    feedback.setAttribute('role','status');
    function finish(){
      pad.replaceChildren(feedback);
      if(g.result)pad.append(el('h3','','淘金手记'),summary(g));else shopView(ctx);
    }
    function vibrate(){
      if(!document.hidden&&(ctx.offline||last.p===ctx.me))navigator.vibrate?.([55,40,70]);
    }
    if(reduce&&last&&previous&&last.id!==previous.casts&&!last.taken.length)vibrate();
    if(!replay && g.phase!=='dig'){finish();return;}
    const board=el('div','mn-board');board.dataset.layer=g.round;board.dataset.zone=g.world?zone.id:'valley';
    const scene=button('',fire,'mn-scene',!playable||g.phase!=='dig');
    scene.setAttribute('aria-label',title+' · 按当前角度出钩');
    if(board.dataset.zone!=='valley')scene.append(MineScenes.scene(zone.id,g.round));
    const movers=[];
    scene.append(miner(0),miner(1));
    for(const r of g.rocks){
      const changing=replay&&last.changed.includes(r.id);
      const n=ore(g,changing?{...r,k:2}:r,r.k===featured&&!changing);
      if(changing){n.classList.add('mn-transform');n.dataset.id=r.id;}
      if(r.fly)movers.push({r,n});
      scene.append(n);
    }
    function placeMovers(t){
      for(const {r,n} of movers){
        const pos=Mine.position(r,t);place(n,pos.x,pos.y);
        n.classList.toggle('mn-left',pos.left&&(r.k<15||r.k>=20));
        n.classList.toggle('mn-gate',r.k>=15&&r.k<=17&&Mine.inGate(pos));
      }
    }
    placeMovers(replay?g.motionAt:Mine.elapsed(g,ctx.now()));
    const rigAt=rig(scene),perks=el('div','mn-perks');
    perks.append(treasure(g,featured),el('b','',`+${extra}`));scene.append(perks);
    const key=el('div','mn-key'),lock=el('b','',(replay?previous:g).key?'已解锁':'找钥匙');
    key.append(icon(7),lock);scene.append(key);
    board.append(scene);pad.append(board);
    const bag=g.gear[g.turn],tools=el('div','mn-tools'),buttons=[];
    if(draft.cast!==g.casts)Object.assign(draft,{cast:g.casts,shopping:false,angle:0,tool:-1});
    let angle=draft.angle,tool=draft.tool,busy=!!replay,manual=reduce,frame,stamp;
    function openShop(){
      if(!playable||busy||g.phase!=='dig')return;
      busy=true;Object.assign(draft,{shopping:true,angle,tool});
      shopView(ctx,aim);
    }
    try{manual ||= localStorage.getItem(manualKey)==='1';}catch{}
    const slider=el('input','mn-aim');slider.type='range';slider.min=-limit;slider.max=limit;slider.value=angle;
    slider.setAttribute('aria-label','瞄准角度');slider.disabled=!playable;
    const toggle=button('',()=>{
      manual=!manual;slider.value=angle;draft.angle=angle;syncMode();share();
      try{localStorage.setItem(manualKey,manual?'1':'0');}catch{}
    },'mn-toggle',!playable||reduce);
    function syncMode(){slider.hidden=!manual||!playable;toggle.textContent=manual?'手动':'摆动';toggle.setAttribute('aria-pressed',String(manual));}
    syncMode();
    function share(){if(ctx.shareAngle)ctx.shareAngle(manual?angle:null);}
    function display(){
      const tick=Mine.elapsed(g,stamp);
      const reach=bag[3]?Mine.trace(g.rocks.map(r=>Mine.position(r,tick)),angle,tool).length:85;
      rigAt(angle,40,reach,false,tool);
    }
    slider.oninput=()=>{angle=Number(slider.value);draft.angle=angle;display();};
    slider.onchange=share;
    function swing(){
      if(!pad.isConnected||busy||pad.closest('[hidden]'))return;
      stamp=ctx.now();const tick=Mine.elapsed(g,stamp);
      if(!playable)angle=ctx.peerAngle()??(reduce?0:Mine.swing(g,tick));
      else if(!manual)angle=Mine.swing(g,tick);
      placeMovers(tick);display();frame=requestAnimationFrame(swing);
    }
    function aim(){
      busy=false;board.classList.remove('mn-moving');pad.inert=false;board.dataset.player=g.turn;
      stamp=ctx.now();display();cancelAnimationFrame(frame);frame=requestAnimationFrame(swing);
      if(playable&&(manual||ctx.peerAngle()!=null))share();
    }
    async function fire(){
      if(!playable||busy||g.phase!=='dig')return;
      busy=true;pad.inert=true;
      // Send the last painted frame, never a target ID or a client score.
      if(!await move([angle,tool,stamp]) && pad.isConnected)aim();
    }
    for(const i of Mine.hooks){
      const count=bag[i]||0;
      const b=button('',()=>{
        tool=tool===i?-1:i;draft.tool=tool;buttons.forEach((node,j)=>node.setAttribute('aria-pressed',String(Mine.hooks[j]===tool)));display();
        feedback.textContent=tool===-1?'普通抓钩':Mine.describe(g,shop[tool][4])+' · 本钩生效';
      },'mn-tool',!playable||!bag[i]);
      b.setAttribute('aria-label',shop[i][0]+'，剩余 '+count);b.setAttribute('aria-pressed',String(tool===i));
      b.append(icon(shop[i][1]),el('span','',shop[i][0].slice(0,2)+count));buttons.push(b);tools.append(b);
    }
    const launch=button(playable?'出钩':'等待中',fire,'mn-cast',!playable);
    tools.append(launch,toggle);pad.append(slider,tools,feedback);
    pad.append(orderView(g));
    if(g.round>1)pad.append(line(Mine.describe(g,Mine.traits[g.round-1])));
    const perksHeld=[2,3,6,7,8].filter(i=>bag[i]).map(i=>shop[i][0]+(i===2?' Lv.'+bag[i]:i===7?' ×'+bag[i]:''));
    if(g.chain[g.turn])perksHeld.push(g.chain[g.turn]+' 连击');
    if(perksHeld.length)pad.append(line(perksHeld.join(' · ')));
    if(g.world&&last)pad.append(line(zone.hint));
    const tracker=targetStatus(g,ctx.me);if(tracker)pad.append(line(tracker));
    pad.append(journal(g));
    if(!replay){if(draft.shopping&&playable)openShop();else aim();return;}
    // Reconstruct the trip from the confirmed receipt, including the removed sprites.
    pad.inert=true;board.dataset.player=last.p;board.classList.add('mn-moving');
    const gilded=last.tool===5&&previous.rocks.some(r=>r.id===last.taken[0]?.id&&r.k===2);
    const cargo=last.taken.map(r=>{const n=ore(g,gilded?{...r,k:2}:r,false);scene.append(n);return n;});
    let transformed=false,contact=false;
    const {down,up,total:duration}=Mine.timing(last);
    const dx=(last.x-ox)/last.length,dy=(last.y-oy)/last.length;
    feedback.textContent=`${names[last.p]}正在出钩…`;
    const started=performance.now();
    function animate(now){
      if(!pad.isConnected)return;
      const t=Math.max(0,now-started),pull=Math.min(1,Math.max(0,(t-down-120)/up));
      const len=40+(last.length-40)*(Math.min(1,t/down)-pull);
      rigAt(last.angle,len,0,t>=down,last.tool);
      if(t>=down&&!contact){
        contact=true;
        if(!last.taken.length){
          vibrate();board.classList.add('mn-miss');
          feedback.textContent=last.locked?'宝箱还锁着，先找钥匙':'落空啦，试试换个角度';
        }else{
          const spark=el('span','mn-spark',last.taken.map(r=>Mine.label(g,r.k)).join(' + '));
          place(spark,Math.max(66,Math.min(334,last.x)),last.y-18);scene.append(spark);
          cargo.forEach(n=>n.classList.add('mn-gate'));
        }
      }
      if(t>=down&&gilded&&!transformed){
        transformed=true;
        const gold=ore(g,last.taken[0],true);gold.classList.add('mn-gilded');cargo[0].replaceWith(gold);cargo[0]=gold;
      }
      if(t>=down)last.taken.forEach((r,i)=>{
        const gather=Math.min(1,(t-down)/160),offset=i?12:0;
        place(cargo[i],r.x+(ox+dx*(len+10)+offset-r.x)*gather,r.y+(oy+dy*(len+10)+offset-r.y)*gather);
        cargo[i].style.transform=`translate(-50%,-50%) scale(${1-.4*pull})`;
      });
      if(t<duration){requestAnimationFrame(animate);return;}
      update(g);ctx.onLand();if(!pad.isConnected)return;lock.textContent=g.key?'已解锁':'找钥匙';
      cargo.forEach(n=>n.remove());feedback.textContent=report(g,last,names);
      const popup=el('span','mn-flash',last.points?`+${last.points}`:last.locked?'还没钥匙':'空钩');
      if(last.coins)popup.append(el('small','',`+${last.coins} 矿币`));scene.append(popup);
      for(const n of scene.querySelectorAll('.mn-transform')){
        n.replaceWith(ore(g,g.rocks.find(r=>r.id===Number(n.dataset.id)),true));
      }
      if(g.phase==='dig')aim();else setTimeout(()=>{finish();pad.inert=false;},550);
    }
    requestAnimationFrame(animate);
  }
  return {draw,animating,miner,syncCrew,badge};
})();
Tables.draw.mine=MineView.draw;
