function mountArcade(token,onState) {
  const {catalog,draw,el,button,row,line,pet}=Tables;
  const root=document.getElementById('pet-couple-world'),area=document.getElementById('pw-game');
  const tab=root.querySelector('[data-page=game]'),notice=document.getElementById('play-notice');
  const sound=mountArcadeAudio(area);
  const storeKey='capp.arcade.v1';
  const offline=!token;
  let selectedKind,selectedMode,s,raw,pair,me,names,view='lobby',category='全部',handoff=false,confirmLeave=false;
  let pending=false,reading=false,refreshQueued=false,focusTable=false,cardSection='约定',lastRole;
  const drafts={};
  let plus=false,selectedWorld='island',mineWorld='valley',mineOffset=0;
  let clockSample=0,clockRtt=Infinity,aimSending=false,nextAim=null;
  async function shareAim(g,angle){
    nextAim={op:'mineAim',id:g.id,casts:g.casts,rev:s.rev,v:angle};
    if(aimSending)return;
    aimSending=true;
    // Only the newest slider release matters while an earlier one is in flight.
    while(nextAim){
      const cue=nextAim;nextAim=null;
      await request(cue).catch(()=>{});
    }
    aimSending=false;
  }
  const newTables={memory:PastryView,code:LockView,cafe:CafeView,truth:TruthView};
  function drawGame(ctx){
    const table=newTables[ctx.g.kind];
    if(table)return table.render(ctx);
    if(ctx.g.plus)return Advanced.draw(ctx);
    draw[ctx.g.kind](ctx);
  }
  const selectedGame=state=>state && Arcade.matches(state).find(g=>g.kind===selectedKind&&(g.kind!=='market'||(g.world??'island')===selectedWorld));
  function invited(){
    const invite=pair?.chat?.calico?.invite;
    return invite?.waiting&&invite.host!==pair.me;
  }
  const hasTurn=()=>invited()||Arcade.matches(s).some(g=>!g.result && (g.turn===me || g.turn===null && !g.ready[me]));
  function restore() {
    const state=Arcade.fresh();
    try {
      const saved=JSON.parse(localStorage.getItem(storeKey));
      if(saved && Number.isInteger(saved.rev))return saved;
      const legacy=JSON.parse(localStorage.getItem('capp.play.v1'));
      if(legacy) {
        for(const k of ['stars','draws','lastGift'])if(Number.isInteger(legacy[k]))state[k]=legacy[k];
        if(Array.isArray(legacy.collection))state.collection=legacy.collection.filter(i=>Number.isInteger(i)&&i>=0&&i<6);
        state.fed=legacy.fed===true;
      }
    }catch{}
    return state;
  }
  if(offline)raw=restore();
  function showNotice(t) {notice.textContent=t;notice.hidden=!t;}
  async function request(cmd) {
    const headers={Authorization:'Bearer '+token};
    if(!cmd && s)headers['X-Play-Revision']=String(s.rev);
    if(cmd)headers['Content-Type']='application/json';
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),cmd?.op==='companion'&&cmd.v[0]==='saveDay'?60000:10000);
    try {
      const sent=Date.now();
      const res=await fetch('/api/play',{method:cmd?'POST':'GET',headers,cache:'no-store',
        signal:controller.signal,body:cmd?JSON.stringify(cmd):undefined});
      if(res.headers.has('X-Play-Time')&&res.ok){
        const received=Date.now(),rtt=received-sent;
        // Don't let a slow request jump both the hook and the moving targets.
        if(rtt>=0&&(rtt<=clockRtt||received-clockSample>30000||received<clockSample)){
          mineOffset=Math.round(Number(res.headers.get('X-Play-Time'))-(sent+received)/2);
          clockSample=received;clockRtt=rtt;
        }
      }
      if(res.status===204)return null;
      if(res.status===503)throw Error('双人游乐场尚未启动，请使用小窝的 Python 3.11 虚拟环境。');
      if(!res.ok) {
        const body=await res.json().catch(()=>({}));
        throw Error(body.error||'小窝暂时没连上，请稍后重试。');
      }
      const state=await res.json();
      // Correct substantial phone clock drift for shared, time-based room activity.
      const offset=Date.parse(res.headers.get('Date'))+500-Date.now();
      if(Number.isFinite(offset)&&Math.abs(offset)>1500)state.clockOffset=offset;
      return state;
    } catch(e) {
      if(e.name==='AbortError'||e.name==='TypeError')throw Error('连接暂时中断，正在重新同步…');
      throw e;
    } finally {clearTimeout(timeout);}
  }
  function localView() {
    const g=selectedGame(raw);
    me=Number(pair.me==='dog');
    if(g && !g.result)me=g.turn??(g.moves[g.first]===null?g.first:1-g.first);
    return Arcade.view(raw,me);
  }
  function receive(state,force=false) {
    if(!state || (!force && s && state.rev<=s.rev))return;
    const prev=selectedGame(s),g=selectedGame(state);
    if(prev?.id!==g?.id) {
      if(view==='table' && !g)view='lobby';
      confirmLeave=false;
    }
    if(drafts.truth){
      const mail=Arcade.matches(state).find(m=>m.kind==='truth');
      if(!mail||mail.ready[me]||drafts.truth.key!==draftKey(mail))delete drafts.truth;
    }
    const oldState=s;
    let lead=0;
    s=state;
    // An ordinary shot cannot change home, wardrobe or pet journals. Only
    // skip their redraw on a contiguous move, never across a revision gap.
    const mineMove=!force&&g?.kind==='mine'&&g.id===prev?.id&&!g.result&&state.rev===oldState.rev+1&&
      (g.casts!==prev.casts||g.sprint&&g.seq.some((n,p)=>n!==prev.seq[p]));
    if(!mineMove)onState(s);
    updateInvite();
    tab.classList.toggle('has-turn',area.hidden && hasTurn());
    if(!force&&oldState&&view==='intro'&&selectedKind==='market'){
      const atlasKey=state=>JSON.stringify(Arcade.matches(state).filter(g=>g.kind==='market')
        .map(g=>[g.id,g.world,g.step,g.turn,g.days,!!g.result]));
      if(atlasKey(oldState)===atlasKey(s))return;
    }
    // Moves on another board must not interrupt aiming a stone or drawing a stroke.
    if(view==='table' && g) {
      const changed=JSON.stringify(prev)!==JSON.stringify(g);
      if(!force && !changed)return;
      if(!force&&!offline&&!area.hidden&&g.kind==='truth'&&g.id===prev?.id&&prev.ticket===g.ticket&&prev.phase===g.phase&&
        !g.ready[me]&&drafts.truth?.refresh?.(g)){
        sound.change(prev,g,me);return;
      }
      if(!force&&g.sprint&&g.phase==='rush'&&prev?.id===g.id&&prev.phase==='rush'&&drafts.mine?.refresh?.(g))return;
      if(!force&&g.kind==='mine'&&prev?.id===g.id&&g.last?.id===prev.casts+1){
        lead=drafts.mine?.lead?.(g.last)||0;
      }
      if(changed && !area.hidden && (!force||prev))sound.change(prev,g,offline?null:me,lead);
    }
    if(view==='practice'&&oldState)return;
    if(!area.hidden)render(prev?.id===g?.id && !force ? prev : null,lead);
  }
  async function sync() {
    if(offline || !pair || document.hidden)return;
    if(reading||pending){refreshQueued=true;return;}
    refreshQueued=false;
    reading=true;
    try {
      const result=await request();
      if(!pending){
        receive(result);
        if(s&&pair.playRev>s.rev)refreshQueued=true;
      }
      if(notice.textContent.startsWith('连接暂时')||notice.textContent.startsWith('双人游乐场'))showNotice('');
    }catch(e){showNotice(e.message);}finally{reading=false;if(refreshQueued&&!pending)sync();}
  }
  async function act(op,v,role=me,talk,revision) {
    if(pending||!s)return false;
    const g=selectedGame(s), cmd={rev:revision??s.rev,id:g?.id,round:g?.round,op,v};
    if(op==='world')cmd.receipt=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    pending=true;showNotice('');area.setAttribute('aria-busy','true');
    const status=!offline&&op==='move'&&g?.kind==='market'&&area.querySelector('.a-turn > strong');
    const oldText=status?.textContent;
    if(status)status.textContent='正在同步这一步…';
    try {
      let result;
      if(offline) {
        const next=Arcade.change(JSON.parse(JSON.stringify(raw)),role,cmd,talk);
        try{localStorage.setItem(storeKey,JSON.stringify(next));}catch{showNotice('本机存储不可用，这局只能保留到关闭页面。');}
        raw=next;result=localView();
      } else {
        try{result=await request(cmd);}catch(err){
          if(!cmd.receipt||!err.message.startsWith('连接暂时'))throw err;
          // A response may be lost after commit. Reconcile before retrying the exact request.
          const latest=await request()||s;
          if(latest.receipts?.includes(cmd.receipt))result=latest;
          else if(latest.rev===cmd.rev)result=await request(cmd);
          else{receive(latest);throw Error('搭档刚更新了这里，请再确认一次。');}
        }
      }
      if(op==='start'||op==='extend') {view='table';focusTable=true;}
      if(op==='leave')view='lobby';
      if(op==='move' && selectedGame(result)?.result)focusTable=true;
      if(offline && ['start','move'].includes(op)) {
        const next=selectedGame(result);
        handoff=!next.result && (next.kind==='sketch' && next.phase!=='swap' && (op==='start'||g.turn!==next.turn||v==='next') || next.turn===null && next.ready.some(Boolean) && (next.kind!=='truth'||role!==me||op==='start'));
      }
      receive(result);
      if(op==='card' && view==='book' && ['open','swap'].includes(v[1]))sound.effect('draw');
      return true;
    }catch(e){
      if(g?.sprint&&op==='move'&&v==='finish')refreshQueued=true;
      else showNotice(e.message);
      return false;
    }
    finally{
      pending=false;area.removeAttribute('aria-busy');
      if(status?.isConnected)status.textContent=oldText;
      if(refreshQueued||!notice.hidden||pair.playRev>s.rev)sync();
    }
  }
  const types={prize:'赢家奖励',dare:'趣味惩罚',together:'双人约定'};
  const resolved=c=>['skip','done'].includes(c.status);
  const outcome=w=>Number.isInteger(w)?`${names[w]}赢了！`:({team:'一起过关啦！',miss:'一起努力过啦',tie:'平分秋色'})[w];
  function go(page) {
    view=page;confirmLeave=false;focusTable=true;showNotice('');render();
  }
  const companionTable=mountCalicoMarket({token,area,sound,active:()=>view==='practice',
    enter:()=>go('practice'),back:()=>go('lobby'),render:()=>render()});
  function openGame(kind) {
    selectedKind=kind;
    if(kind==='market'){
      const boards=Arcade.matches(s).filter(g=>g.kind==='market');
      selectedWorld=(boards.find(g=>!g.result)||boards[0])?.world??'island';
      selectedMode=Arcade.modes.market[0];plus=false;go('intro');return;
    }
    const g=selectedGame(s);
    if(!g || g.result) {
      selectedMode=Arcade.modes[kind][0];
      plus=!!Advanced.info[kind];
      go('intro');
    } else resume(g);
  }
  function resume(g) {
    selectedKind=g.kind;
    if(g.kind==='market')selectedWorld=g.world??'island';
    if(g.kind==='mine')mineWorld=g.world??'valley';
    if(offline){
      // Shared-phone views must be rebuilt for this game's next player.
      s=localView();
      handoff=!g.result && (g.kind==='sketch' && g.phase!=='swap' || g.turn===null && g.ready.some(Boolean));
    }
    go('table');
  }
  function art(kind) {
    if(kind==='truth')return TruthView.icon();
    if(kind==='mine'){
      const team=el('span','a-icon mn-team');team.append(MineView.miner(0),MineView.miner(1));return team;
    }
    if(Advanced.info[kind])return Advanced.art(kind);
    const n=el('i','a-icon');n.setAttribute('aria-hidden','true');
    const i=Object.keys(catalog).indexOf(kind);
    n.style.backgroundPosition=`${i%4*100/3}% ${Math.floor(i/4)*100/3}%`;return n;
  }
  function controls(labels,selected,fn) {
    const wrap=el('div','a-filter');
    for(const t of labels) {
      const b=button(t,()=>fn(t));b.setAttribute('aria-pressed',String(t===selected));wrap.append(b);
    }
    return wrap;
  }
  function calicoLabel(){
    const invite=pair.chat?.calico?.invite;
    if(!invite)return '开局 ›';
    return invited()?'待加入 ›':'三人桌 ›';
  }
  function lobby() {
    const g=s.game,count=s.cards.filter(c=>!resolved(c)).length;
    const ongoing=new Set(Arcade.matches(s).filter(game=>!game.result).map(game=>game.kind));
    const top=el('div','a-bar'),headline=el('div');
    headline.append(el('h2','','今天玩什么？'),el('small','',`${Object.keys(catalog).length} 款双人游戏 · ${offline?'同屏轮流':'双人同步'}`));
    top.append(headline,button(`约定簿${count?' · '+count:''}`,()=>{cardSection='约定';go('book');},'a-book'));
    area.append(top);
    const buddy=button('',()=>companionTable.open(),'cc-lobby');
    const cat=new Image();cat.src='light/cat-game.webp';cat.alt='';
    const copy=el('div');copy.append(el('strong','',`爪印商街 · ${calicoName(pair)}陪玩`),el('small','','1+1 单挑  ·  2+1 三人赛'));
    buddy.append(cat,copy,el('b','cc-lobby-action',calicoLabel()));area.append(buddy);
    if(g) {
      const shortcut=button('',()=>resume(g),'a-resume');shortcut.append(art(g.kind));
      const body=el('div');body.append(el('small','',g.result?'上一局 · '+outcome(g.result.winner):turnText(g)),el('strong','',g.kind==='market'?Market.forGame(g).world.name:catalog[g.kind][0]));
      shortcut.append(body,el('b','',g.result?'看结果 ›':'继续玩 ›'));area.append(shortcut);
    }
    area.append(controls(['全部','经营','棋盘','益智','合作'],category,t=>{category=t;render();}));
    const grid=el('div','a-library');
    const order=['market','truth','mine',...Object.keys(catalog).filter(k=>!['market','mine','truth'].includes(k))];
    for(const kind of order) {
      const [title,cat,tag,time]=catalog[kind];
      if(category!=='全部'&&category!==cat)continue;
      const b=button('',()=>openGame(kind),`a-tile tile-${kind}`);
      b.setAttribute('aria-label',title);
      const graphic=el('div','a-illustration');
      graphic.append(art(kind));
      if(kind==='market')graphic.append(pet(0),pet(1));
      const text=el('div','a-tile-caption');
      const active=ongoing.has(kind);
      text.append(el('strong','',title),el('span','',Advanced.info[kind]?.[0]||tag),el('small',active?'a-continue':'',kind==='market'?'世界地图 ›':active?'继续玩 ›':`${cat} · ${time} 分钟`));
      b.append(graphic,text);grid.append(b);
    }
    area.append(grid);
  }
  function back(title) {
    const bar=el('div','a-bar');bar.append(button('‹ 游乐场',()=>go('lobby'),'a-plain'),el('h3','',title));return bar;
  }
  function modeHint(kind,n) {
    if(kind==='mine'&&n>200)return `两人同时出钩，${n%100} 秒内不限次数，拉回才得分。轻物快、重物慢。抢到同一件宝物时，先到服务器的钩爪拿走它。闪电汽水让剩余回收时间缩短 65%，还能解冻；冰雪汽水冻住对手的回收 1.8 秒。每钩各限一次，场内可补充。`;
    if(kind==='mine')return n>100?'共用一片矿脉，挖完全部层数比总分。心晶让自己下一钩翻倍。':'每层合计达标才能继续。心晶把下一钩的双倍分送给搭档。';
    if(kind==='market')return `${n} 天 · 每人 ${n} 回合，可随时回到大厅，稍后续玩。`;
    if(kind==='cafe')return `经营 ${n} 天 · 每店 60 枚起步 · 每晚自动结账`;
    if(kind==='snacks' && n===3)return '每次只能从一个盘里拿，吃光全部盘子的人输。';
    if(kind==='memory')return `共 ${PastryRules.dimensions(n).reduce((x,y)=>x*y)/2} 对点心`;
    if(kind==='code')return `本局最多 ${n*4} 次`;
    if(kind==='puzzle')return `共 ${{3:40,4:100,5:180}[n]} 步`;
    return '';
  }
  const inviteDialog=document.getElementById('game-invite'),inviteNote=document.getElementById('invite-note');
  const chatInvite=document.getElementById('chat-invite');
  let inviteKey='',dismissed='',wantInvite=location.hash==='#invite';
  function modeLabel(kind,n){
    if(kind==='truth')return Truth.modeName(n);
    if(kind==='mine'&&n>200)return `限时抢挖 · ${n%100} 秒`;
    if(kind==='mine')return `${n>100?'竞赛':'合作'} · ${n%100} 层`;
    return kind==='memory'?PastryRules.dimensions(n).join('×'):`${n} ${modeUnit(kind)}`;
  }
  function modeUnit(kind){
    return {market:'天',sketch:'幅',gomoku:'路',reversi:'路',memory:'列',boxes:'列',puzzle:'阶',code:'位',cafe:'天',snacks:'盘',four:'列'}[kind]||'轮';
  }
  function enterMatch(card){
    const match=Arcade.matches(s).find(g=>g.id===card.match);
    if(!match)return;
    inviteDialog.close();
    document.getElementById('chat').close();
    dismissed=inviteKey;inviteNote.hidden=chatInvite.hidden=true;
    tab.click();resume(match);
  }
  const inviteName=card=>catalog[card.kind][0]+(card.kind==='market'?' · '+Market.forGame(card).world.name:card.kind==='mine'?' · '+Mine.world(card,1).name:'');
  function showInvite(card){
    const role=Number(pair.me==='dog'),mine=card.from===role;
    const {kind,mode,plus,status}=card,name=inviteName(card);
    const duration=kind==='market'&&card.match?Arcade.matches(s).find(m=>m.id===card.match)?.days??mode:mode;
    const titles={draft:`邀请${names[1-role]}一起玩`,pending:mine?`等${names[1-role]}回应…`:`${names[card.from]}邀请你`,
      accepted:'约好啦，一起玩吧！',declined:'这次先不玩啦',cancelled:'邀请已取消'};
    const title=el('h3','',titles[status]);title.id='invite-title';
    const band=el('div','invite-band');band.append(pet(card.from),el('span','','♥'),pet(1-card.from));
    const detail=el('div','invite-game');
    detail.append(el('strong','',name),line(`${card.match&&status!=='accepted'?'继续本局 · ':''}${plus?'进阶':'经典'} · ${modeLabel(kind,duration)} · 约 ${catalog[kind][3]} 分钟`));
    inviteDialog.replaceChildren(band,title,detail);
    const hint=el('p','invite-hint');hint.setAttribute('role','status');inviteDialog.append(hint);
    const action=(title,op,value,primary=false)=>button(title,async()=>{
      if(pending)return;
      const b=inviteDialog.querySelectorAll('button');b.forEach(n=>n.disabled=true);
      const ok=await act(op,value,role);
      b.forEach(n=>n.disabled=false);
      if(!ok){hint.textContent=notice.textContent||'邀请有变化，请再试一次。';return;}
      if(op==='accept')enterMatch(s.invite);
      if(op==='decline'||op==='cancelInvite')inviteDialog.close();
    },primary?'yes':'');
    const close=button(status==='pending'?'稍后再看':'关闭',()=>inviteDialog.close());
    if(status==='draft'){
      if(s.invite?.status==='pending')hint.textContent='发送后会替换上一份邀请。';
      inviteDialog.append(action('发送邀请','invite',card.world?[kind,mode,plus,card.world]:[kind,mode,plus],true),close);
    }else if(status==='pending'){
      if(offline)hint.textContent='本机体验：关闭后切换视角即可回应。';
      if(mine)inviteDialog.append(close,action('取消邀请','cancelInvite',card.id));
      else inviteDialog.append(action('接受并进入','accept',card.id,true),action('这次不玩','decline',card.id),close);
    }else{
      if(status==='accepted')inviteDialog.append(button('进入对局',()=>enterMatch(card),'yes'));
      close.onclick=()=>{dismissed=inviteKey;inviteNote.hidden=chatInvite.hidden=true;inviteDialog.close();};
      inviteDialog.append(close);
    }
    if(!inviteDialog.open)inviteDialog.showModal();
  }
  function offer(kind,mode,plus,match=null){
    const from=Number(pair.me==='dog'),card=s.invite,world=kind==='market'?selectedWorld:kind==='mine'?mineWorld:undefined;
    if(card?.status==='pending'&&(card.from!==from||card.kind===kind&&card.mode===mode&&card.plus===plus&&(!world||card.world===world)))showInvite(card);
    else showInvite({kind,mode,plus,world,from,match,status:'draft'});
  }
  function updateInvite(){
    if(!s||!pair)return;
    const card=s.invite,role=Number(pair.me==='dog'),mine=card?.from===role;
    const key=card?`${card.id}:${card.status}:${role}`:'';
    const changed=key!==inviteKey;inviteKey=key;
    const visible=card&&dismissed!==key&&(card.status==='pending'||mine&&['declined','accepted'].includes(card.status));
    inviteNote.hidden=chatInvite.hidden=!visible;
    if(!card){if(changed&&inviteDialog.open)inviteDialog.close();return;}
    const text={pending:mine?'等待回应':`${names[card.from]}邀你玩`,declined:'对方这次先不玩',accepted:'邀请已接受',cancelled:'邀请已取消'};
    inviteNote.textContent=chatInvite.textContent=`${text[card.status]} · ${inviteName(card)}  ›`;
    inviteNote.onclick=chatInvite.onclick=()=>showInvite(card);
    const received=card.status==='pending'&&!mine;
    if((changed&&inviteDialog.open)||((changed&&received||wantInvite)&&visible&&!document.querySelector('dialog[open]'))){
      showInvite(card);
    }
    if(wantInvite){
      if(location.hash==='#invite')history.replaceState(null,'',location.pathname+location.search);
      wantInvite=false;
    }
  }
  navigator.serviceWorker?.addEventListener('message',event=>{
    if(event.data==='open-invite'){wantInvite=true;sync().then(updateInvite);}
  });
  function intro() {
    const kind=selectedKind;
    if(!kind){view='lobby';lobby();return;}
    const [name,cat,tag,time,rule]=catalog[kind];
    if(kind==='truth'){
      const match=selectedGame(s);
      area.append(back('真心话'),TruthView.setup({mode:selectedMode,pair,offline,match,
        select:mode=>{selectedMode=mode;},resume:()=>resume(match),
        invite:()=>offer(kind,selectedMode,false),
        begin:()=>act('start',[kind,selectedMode],offline?Number(pair.me==='dog'):me)}));return;
    }
    if(kind==='market'){
      area.append(back('商街 · 世界地图'),button(`${calicoName(pair)}陪玩 · 1+1 / 2+1`,()=>companionTable.open(selectedWorld),'a-choice cc-open-market'),marketAtlas({matches:Arcade.matches(s),selected:selectedWorld,names,mode:selectedMode,
        choose:id=>{selectedWorld=id;},
        setMode:n=>{selectedMode=n;},resume,controls,rules:rule,
        invite:()=>offer(kind,selectedMode,false),
        begin:()=>act('start',[kind,selectedMode,false,selectedWorld],offline?Number(pair.me==='dog'):me)}));return;
    }
    const pane=el('div','a-pad a-intro');
    pane.append(art(kind),el('h2','',name),line(kind==='mine'?`双人探险 · 合作或竞赛 · ✦ ${Arcade.bonuses[kind]} 星星`:`${cat} · ${time} 分钟 · ✦ ${Arcade.bonuses[kind]} 星星`));
    if(Advanced.info[kind])pane.append(controls(['经典','进阶'],plus?'进阶':'经典',value=>{plus=value==='进阶';render();}));
    const rush=kind==='mine'&&selectedMode>200;
    if(kind!=='mine')pane.append(el('p','',plus?Advanced.info[kind][1]:rule));
    if(plus)pane.append(challenge(kind));
    const match=selectedGame(s);
    if(match && !match.result) {
      pane.append(line('这局已经开始啦。'),button('继续玩',()=>resume(match),'a-primary'));
      area.append(back('玩法'),pane);return;
    }
    const modes=[...Arcade.modes[kind]].sort((a,b)=>a-b);
    if(kind==='mine'){
      const race=selectedMode>100,types=['合作闯关','淘金竞赛'];
      if(!offline)types.push('限时抢挖');
      const type=rush?2:race?1:0;
      pane.append(controls(types,types[type],v=>{
        const i=types.indexOf(v);
        if(i!==type){selectedMode=i===2?260:(rush?3:selectedMode%100)+100*i;render();}
      }));
      const routes=el('div','mn-routes');
      for(const w of Mine.worlds){
        const b=button('',()=>{mineWorld=w.id;render();});b.dataset.zone=w.id;
        b.setAttribute('aria-pressed',String(w.id===mineWorld));
        b.append(MineView.badge(w),el('strong','',w.name));routes.append(b);
      }
      pane.append(el('strong','',rush?'选择赛场 · 双人实时竞速':'选择起点 · 每层换一个世界'),routes,
        line(rush&&mineWorld==='valley'?'追金翼虫，或赌一把重宝箱，汽水抓回来就能用。':Mine.world({world:mineWorld},1).hint));
      const unit=rush?' 秒':' 层';
      pane.append(controls(modes.filter(n=>Math.floor(n/100)===type).map(n=>n%100+unit),selectedMode%100+unit,
        v=>{selectedMode=parseInt(v)+100*type;render();}));
      if(offline)pane.append(line('两台手机联网后还能玩限时抢挖。'));
    }else {
      const labels=modes.map(n=>modeLabel(kind,n));
      pane.append(controls(labels,modeLabel(kind,selectedMode),label=>{selectedMode=modes[labels.indexOf(label)];render();}));
    }
    const hint=plus&&!['memory','cafe','code'].includes(kind)?Advanced.info[kind][0]:modeHint(kind,selectedMode);if(hint)pane.append(line(hint));
    pane.append(button('邀请一起玩',()=>offer(kind,selectedMode,plus),'a-primary'));
    pane.append(button(offline?'同屏开一局':'直接开局',()=>act('start',kind==='mine'?[kind,selectedMode,plus,mineWorld]:[kind,selectedMode,plus],offline?Number(pair.me==='dog'):me),'a-plain'));
    if(kind==='mine'&&!rush){
      const more=el('details','a-rules');more.append(el('summary','','每层各 10 钩 · 玩法说明'),el('p','',rule));pane.append(more);
    }
    if(match)pane.append(button('查看上一局',()=>resume(match),'a-plain'));
    pane.append(line(cat==='合作'&&!(kind==='mine'&&selectedMode>100)?'成功抽双人约定。没过关也有 2 颗鼓励星。':'赢家抽奖励，另一位抽趣味惩罚。平局抽双人约定。'));
    area.append(back('玩法'),pane);
  }
  function challenge(kind){
    const [title,detail]=ArcadePlus.goals[kind],badge=s.life?.honors?.[kind];
    const wrap=el('div','a-challenge');
    wrap.append(el('strong','',`${badge?'★':'☆'} ${title} · ${badge?'已达成 '+badge.times+' 次':'首次 +3 星'}`),line(detail));
    return wrap;
  }
  function turnText(g) {
    if(g.result)return outcome(g.result.winner);
    if(g.kind==='truth'){
      const who=offline?names[g.ready[g.first]?1-g.first:g.first]:'';
      if(!offline&&g.ready[me])return {consent:'等对方确认',answer:'等另一封信',reveal:'等对方读完'}[g.phase];
      return who+({consent:'确认题包',answer:'写一封信',reveal:'一起拆信'})[g.phase];
    }
    if(g.sprint)return g.phase==='ready'?(g.ready[me]?'已准备，等搭档':'准备好再开赛'):'限时抢挖 · '+(me?'蓝钩':'橙钩')+'是你';
    if(g.turn===null){
      if(offline)return `请${names[g.ready[g.first]?1-g.first:g.first]}秘密选择`;
      return g.ready[me]?'已锁定，等对方选好':'请锁定你的选择';
    }
    return offline?`轮到${names[g.turn]}啦`:g.turn===me?'轮到你啦':`等${names[g.turn]}行动`;
  }
  function meeting(g) {
    const panel=el('div','a-score');panel.dataset.kind=g.kind;
    for(const p of [0,1]) {
      const side=el('div',`a-side p${p}`),copy=el('div');
      let detail=`${g.score[p]} 分`;
      if(['gomoku','reversi'].includes(g.kind))detail=(g.first===p?'黑子':'白子')+(g.kind==='reversi'?` · ${g.score[p]} 枚`:'');
      if(g.kind==='cafe')detail=`净赚 ${g.score[p]} 枚`;
      if(g.kind==='four')detail=p?'薄荷棋':'杏桃棋';
      if(g.kind==='snacks')detail=g.boost[p]?'可拿 4 块':'已用加量';
      if(g.kind==='market')detail=`现金 ${g.cash[p]}\n净值 ${g.score[p]}${g.surge?.[p]?' · 租+50%':''}`;
      if(g.sprint)detail=g.phase==='ready'?(g.ready[p]?'已准备':'未准备'):detail;
      else if(g.kind==='mine')detail=`${g.score[p]} 分 · ${g.phase==='dig'?`余 ${g.left[p]} 钩${g.double[p]?(g.round===6?' ×3':' ×2'):''}`:`${g.coins[p]} 币`}`;
      if(g.kind==='sketch')detail=g.drawer===p?'画手':'猜手';
      if(g.kind==='quiz')detail=`默契 ${g.score[0]} / ${g.count}`;
      if(g.kind==='puzzle'||g.kind==='code')detail=g.first===p?'先手':'后手';
      if(!g.sprint&&g.turn===null && !g.result)detail+=' · '+(g.ready[p]?'已选':'思考中');
      copy.append(el('strong','',names[p]+(!offline&&p===me?' · 我':'')),el('small','',detail));
      side.append(g.kind==='mine'?MineView.miner(p):pet(p),copy);panel.append(side);
      if(!g.result && (g.turn===p || g.turn===null&&!g.ready[p]))side.classList.add('active');
    }
    return panel;
  }
  const draftKey=g=>`${g.id}/${me}/${g.round||0}/${g.phase||''}/${g.turn}/${g.tries?.length||0}/${g.guesses?.length||0}/${g.ticket??0}`;
  function table(previous,lead) {
    const g=selectedGame(s);
    if(!g){view='lobby';lobby();return;}
    const [title,,,,rules]=catalog[g.kind];
    const header=back(title);area.append(header);
    if(g.kind==='market'){
      const world=Market.forGame(g).world;
      header.querySelector('h3').replaceChildren(button(`${world.name} · 地图 ▾`,()=>{selectedMode=Market.baseDays(g.mode);go('intro');},'mw-switch'),
        el('small','m-day',`第 ${Math.ceil(g.step/2)} / ${g.days} 天`));
    }
    const nextMode=g.kind==='market'?Market.baseDays(g.mode):g.mode;
    if(!g.result)header.append(button('邀请',()=>offer(g.kind,nextMode,!!g.plus,g.id),'a-plain'));
    if(!g.result)header.append(button('结束',()=>{confirmLeave=!confirmLeave;render();},'a-plain'));
    if(confirmLeave&&!g.result) {
      const alert=el('div','a-warning');alert.append(line('结束后双方都无法继续本局，不结算奖惩。回游乐场可以保留进度。'),
        row(button('继续玩',()=>{confirmLeave=false;render();},'a-plain'),button('确认结束',()=>act('leave',g.id),'a-primary')));
      area.append(alert);return;
    }
    const rule=el('details','a-rules');rule.append(el('summary','',g.plus?'进阶规则':'玩法说明'),el('p','',g.plus?Advanced.info[g.kind][1]:[rules,modeHint(g.kind,g.days??g.mode)].join(' ')));
    if(g.sprint)rule.querySelector('p').textContent=modeHint('mine',g.mode);
    if(g.kind==='cafe'&&!g.bakery)rule.querySelector('p').textContent=g.plus?
      '旧版对局：每天选一种菜单、产量、售价与投资，熟客与热卖客优先。升级后次日起每份多赚 1 枚。':
      '旧版对局：每份成本 2 枚，每天报价 3～5 枚。散客先买低价，同价轮流。当天剩货清空，累计净利润高者胜。';
    if(g.plus)rule.append(challenge(g.kind));
    if(g.kind==='market')rule.querySelector('summary').after(el('p','',Market.forGame(g).world.feature));
    const casting=g.kind==='mine' && MineView.animating(g,previous);
    const touring=g.kind==='market' && MarketFX.animating(g,previous);
    const score=g.kind==='truth'?null:meeting(casting||touring?previous:g);
    if(score)area.append(score);
    if(offline && handoff && !g.result) {
      const shield=el('div','a-pad a-intro');shield.append(pet(me),el('h3','',`请把手机交给${names[me]}`),line('别偷看哦，上一位的选择已藏好。'),
        button(`我是${names[me]}，继续`,()=>{handoff=false;render();},'a-primary'));area.append(shield);return;
    }
    const status=el('strong','',casting?`${names[g.last.p]}正在收钩…`:touring?`${names[previous.turn]}的行动 · 结算中`:turnText(g));
    if(g.result && !casting && !touring) {
      const result=el('div','a-finish');
      const market=g.kind==='market',renew=market&&Market.forGame(g).canExtend(g);
      const prize=g.result.continuation?'续营排名 · 首次奖励已发':`小窝 +${g.result.stars} ✦`+(g.result.coins?` · 惊喜币 +${g.result.coins}`:'');
      result.append(el('small','',`第 ${g.id} 局 · ${prize}`),el('h2','',outcome(g.result.winner)),el('div','',g.result.why));
      if(renew)result.append(marketContinuation(g,names,n=>act('extend',n)));
      const again=row(button(renew?'重新开局（覆盖本局）':'再来一局',()=>act('start',market||g.kind==='mine'?[g.kind,nextMode,false,g.world??(market?'island':'valley')]:[g.kind,g.mode,!!g.plus]),'a-plain'));
      if(!g.result.continuation)again.append(button('去拆奖惩卡',()=>{cardSection='约定';go('book');},'a-primary'));
      result.append(again);
      if(g.result.supply!=null)result.prepend(el('strong','',`宠物背包 · ${Companions.goods[g.result.supply][0]} +1`));
      if(g.result.honor)result.prepend(el('strong','',`★ ${g.result.honor}${g.result.firstBonus?' · 首次达成，含 3 颗奖励星':''}`));
      area.append(result);
    } else {
      const turn=row(status,rule);turn.classList.add('a-turn');area.append(turn);
    }
    const pad=el('div','a-pad');pad.dataset.kind=g.kind;pad.dataset.first=g.first;
    const playable=!g.result && (g.turn===null?!g.ready[me]:me===g.turn);
    const key=draftKey(g);
    if(drafts[g.kind]?.key!==key)drafts[g.kind]={key};
    const context={g,previous,pad,scorePanel:score,move:v=>act('move',v),playable,me,names,draft:drafts[g.kind],sound,offline};
    if(g.kind==='truth')context.pair=pair;
    if(g.kind==='mine'){
      context.lead=lead;
      context.now=()=>Date.now()+mineOffset;
      context.peerAngle=()=>pair.mineAim?.id===g.id&&pair.mineAim.casts===g.casts?pair.mineAim.angle:null;
      if(!offline&&playable)context.shareAngle=angle=>shareAim(g,angle);
    }
    if(casting||touring)context.onLand=()=>{
      if(g.result){render();return;}
      score.replaceWith(meeting(g));status.textContent=turnText(g);
    };
    drawGame(context);
    if(g.result && g.record)review(context);
    area.append(pad);
  }
  function review({g,pad,names}) {
    const total=g.record.length;
    const meter=el('input','a-slider');meter.type='range';meter.min=0;meter.max=total;meter.value=total;
    meter.setAttribute('aria-label','复盘进度');
    const label=el('strong'),prev=button('上一步',()=>seek(Number(meter.value)-1),'a-choice');
    const next=button('下一步',()=>seek(Number(meter.value)+1),'a-choice');
    const controls=row(prev,label,next);
    const stage=el('div','a-replay');
    function seek(n){
      const frame=Arcade.replay(g,n);meter.value=n;prev.disabled=n===0;next.disabled=n===total;
      label.textContent=`第 ${n} / ${total} 手`;
      stage.replaceChildren();drawGame({g:frame,pad:stage,names,playable:false});
      if(['boxes','reversi'].includes(g.kind))stage.append(line(`${names[0]} ${frame.score[0]}　·　${names[1]} ${frame.score[1]}`));
    }
    meter.oninput=()=>seek(Number(meter.value));
    stage.append(...pad.childNodes);label.textContent=`第 ${total} / ${total} 手`;next.disabled=true;
    pad.append(el('b','','本局复盘'),stage,meter,controls);
  }
  function promiseCard(c) {
    const box=el('div',`a-promise ${c.type}`);
    const title=c.owner===null?'两个人':names[c.owner];
    box.append(el('small','',c.kind==='station'?'惊喜站 · 约会券':`第 ${c.match} 局 · ${catalog[c.kind][0]} · ${title}`),el('h3','',types[c.type]));
    const closed=c.status==='sealed';
    if(c.text)box.append(el('p','',c.text));
    if(resolved(c)) {box.append(line(c.status==='done'?'两个人都确认了 ✓':'已跳过，不扣星星'));return box;}
    const person=offline?(c.done.length?1-c.done[0]:c.owner??Number(pair.me==='dog')):me;
    const permitted=c.owner===null||person===c.owner;
    const action=op=>act('card',[c.id,op],person);
    const actions=row();
    if(closed) {
      if(permitted)actions.append(button('揭开盲卡',()=>action('open'),'a-primary'));
      else box.append(line(`等${title}来拆卡。`));
    } else if(c.done.length) {
      if(c.done.includes(person))box.append(line('已记下，等对方确认。'));
      else actions.append(button(`${names[person]}确认完成`,()=>action('done'),'a-primary'));
    } else if(permitted) {
      if(c.status==='later')box.append(line('已经留到改天啦。'));
      actions.append(button('我完成了',()=>action('done'),'a-primary'));
      if(!c.swapped)actions.append(button('换一次',()=>action('swap'),'a-plain'));
      if(c.status!=='later')actions.append(button('改天',()=>action('later'),'a-plain'));
    } else box.append(line(`等${title}完成，再由你确认。`));
    actions.append(button('跳过',()=>action('skip'),'a-plain'));box.append(actions);
    return box;
  }
  function book() {
    area.append(back('我们的约定簿'),controls(['约定','战绩','卡池'],cardSection,t=>{cardSection=t;render();}));
    if(cardSection==='约定') {
      const todo=s.cards.filter(c=>!resolved(c));
      area.append(line('卡片随时可以跳过，不扣星星。完成后请另一位确认。'));
      if(!todo.length)area.append(el('div','a-pad','没有待完成的卡。一起玩一局，拆一份惊喜吧。'));
      for(const c of todo)area.append(promiseCard(c));
      const past=el('details','a-rules');past.append(el('summary','','已经收好的卡片'));
      for(const c of s.cards.filter(resolved))past.append(promiseCard(c));
      if(past.children.length>1)area.append(past);
    } else if(cardSection==='战绩') {
      const [cat,dog,tie,team,miss]=s.stats;
      const tally=el('div','a-pad');
      tally.append(el('h3','',`一起玩过 ${cat+dog+tie+team+miss} 局`),line(`${names[0]} ${cat} 胜 · ${names[1]} ${dog} 胜 · 平局 ${tie}`),line(`合作通关 ${team} 次 · 挑战未过 ${miss} 次`));area.append(tally);
      for(const h of s.history) {
        const copy=el('div');copy.append(el('b','',catalog[h.kind][0]),el('small','',`${outcome(h.winner)} · ${h.why}`));
        const entry=row(art(h.kind),copy,el('strong','',`+${h.stars} ✦`));entry.classList.add('a-history');area.append(entry);
      }
    } else {
      area.append(line('两人都能添加约定，新内容从下一局开始参与随机抽取。'));
      for(const [type,title] of Object.entries(types)) {
        const list=el('div','a-pad');list.append(el('h3','',title));
        const details=el('details','a-rules');details.append(el('summary','',`查看 ${Arcade.pools[type].length} 条默认卡`));
        Arcade.pools[type].forEach(t=>details.append(el('p','',t)));list.append(details);
        s.custom[type].forEach((t,i)=>list.append(row(el('span','',t),button('移除',()=>act('custom',[type,i]),'a-plain'))));
        const f=el('form','a-row'),input=el('input','a-field');input.placeholder='写一条你们的约定';input.maxLength=48;input.required=true;
        input.setAttribute('aria-label','添加'+title);input.name=type;
        const add=button('加入',null,'a-primary');add.type='submit';f.append(input,add);
        f.onsubmit=e=>{e.preventDefault();act('custom',[type,input.value]);};list.append(f);area.append(list);
      }
    }
  }
  function render(previous,lead=0) {
    if(area.hidden)return;
    sound.select(view==='practice'?'market':view==='table'||view==='intro'?selectedKind:'lobby');
    const old=area.querySelector('input:focus');
    const field=old && {label:old.getAttribute('aria-label'),value:old.value,key:area.dataset.match};
    area.replaceChildren();
    if(!s) {area.append(button('重新连接游乐场',sync,'a-primary'));return;}
    const match=selectedGame(s);
    area.dataset.match=`${match?.id}/${match?.tries?.length}/${match?.guesses?.length}`;
    ({lobby,book,table,intro,practice:companionTable.draw})[view](previous,lead);
    root.classList.toggle('at-table',view==='table'||view==='practice');
    if(field && field.key===area.dataset.match) {
      const input=[...area.querySelectorAll('input')].find(n=>n.getAttribute('aria-label')===field.label);
      if(input){input.value=field.value;input.focus({preventScroll:true});}
    }
    if(focusTable){focusTable=false;window.scrollTo({top:0,behavior:'instant'});}
  }
  function setPair(next) {
    const first=!pair,rename=pair && (names[0]!==next.cat.name || names[1]!==next.dog.name || calicoName(pair)!==calicoName(next));
    names=[next.cat.name,next.dog.name];pair=next;
    MineView.syncCrew(area,pair);companionTable.sync(next);
    if(s&&area.hidden)tab.classList.toggle('has-turn',hasTurn());
    const action=area.querySelector('.cc-lobby-action');
    if(action&&action.textContent!==calicoLabel())action.textContent=calicoLabel();
    if(offline) {
      if(first||lastRole!==pair.me||rename) {
        receive(localView(),true);
      }
      lastRole=pair.me;
    } else {
      me=Number(pair.me==='dog');
      // An in-flight action already returns the full state. Only re-read
      // when the notification describes a newer commit than that response.
      if(!pending&&!reading&&(first||!s||next.playRev>s.rev))sync();
      if(rename && s)render();
    }
  }
  window.addEventListener('storage',e=>{
    if(offline && e.key===storeKey && pair) {raw=restore();receive(localView(),true);}
  });
  if(!offline) {
    window.addEventListener('mine-frame',event=>{
      const {game,rev}=event.detail;
      if(view!=='table'||area.hidden||selectedKind!=='mine'||s?.game?.id!==game.id||s.game.result)return;
      if(rev===s.rev){event.preventDefault();return;}
      if(rev!==s.rev+1)return;
      if(pending){
        // The POST response owns this confirmation. A competing write is
        // covered by its response or by the normal full refresh on failure.
        if(game.sprint?game.seq[me]>s.game.seq[me]:s.game.turn===me)event.preventDefault();
        return;
      }
      receive({...s,rev,game});
      event.preventDefault();
    });
    setInterval(()=>{if(!area.hidden && s && Arcade.matches(s).some(g=>!g.result))sync();},15000);
    document.addEventListener('visibilitychange',sync);
  }
  return {setPair,act,sound,openGame,revision:()=>s?.rev,now:()=>Date.now()+mineOffset,book(){cardSection='约定';go('book');},page(){
    root.classList.toggle('at-table',!area.hidden&&(view==='table'||view==='practice'));
    if(!area.hidden){tab.classList.remove('has-turn');render();sync();if(view==='practice')companionTable.refresh();}
    else {
      const station=!document.getElementById('pw-box').hidden;
      sound.select(station?'station':null);
      if(station)sync();
      if(s)tab.classList.toggle('has-turn',hasTurn());
    }
  }};
}
