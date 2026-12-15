const Advanced=(()=>{
  const {el,row,button,line,tiles}=Tables;
  const {collections,recipes,boosts}=ArcadePlus;
  const info={
    sketch:['邮票画室 · 三选一','轮流从三组题目中挑一张画，猜手有三次机会。首次命中得 3 枚邮戳，每猜错一次少 1 枚。猜错后可看首字，少得 1 枚（猜中至少 1 枚），全局共享两次。攒到和画作数相同的邮戳就通关。'],
    cafe:['四季食谱 · 扩建厨房','每天选菜单、产量、售价和投资。熟客、广告客和两位热卖客先买，再按散客比价分配。热卖菜比价时低 2 枚，同价轮流。升级厨房从明天起每售一份额外赚 1 枚。剩货清空，累计利润高者胜。'],
    quiz:['双向读心 · 猜你的答案','先选自己的答案，再猜对方会怎么选。选得相同、你猜中了、对方猜中了，三项中达成两项就得一颗心。超过半数题目得心通关。'],
    four:['抽底反转 · 双重重力','点列落子，先连四子获胜。每人另有两次抽底机会，抽走自己最底下一颗，整列下落。可能帮对方连线，同时连四算抽底方赢。满盘无连线即平。'],
    auction:['典藏竞拍 · 限量预算','各有 30 枚金币，暗标价高者付款并收藏。印章提高 2 点竞价，未拍到也消耗。平手则积分顺延，最后同分流拍。重复系列 +4，集齐三类 +7，稀有 +3。剩余每 3 金币再加 1 分。'],
    memory:['甜点订单 · 连击加分','找到相同点心得 1 分并继续翻。连续配对额外加 1、2 分，最多加 2。配对当期订单再加 2。每人可在第一翻前单独试吃，偷看最多三张，盖回后继续翻。'],
    reversi:['金角花园 · 护盾落子','八向夹子翻面，落在角上值 5 分，四个内角值 3 分，其余 1 分。各一次守护，下一手对方不能走会翻掉守护子的格。无合法落子则让行，结束比地块积分。'],
    code:['线索实验室 · 轮流侦查','不重复数字，首位可以是 0。A 是数字与位置全对，B 是数字对位置错。每人有两次扫描机会，可花一回合查某位奇偶或某数字是否存在。线索公开，不消耗猜测次数。先猜中者胜。'],
    puzzle:['三站旅行 · 连推与回溯','轮流移动空位旁的拼片，连过三关。可点同一行列远处的拼片，整排一起推。初始有 4 次连推，过关加 2 次。共享三次撤步，退还步数但不退连推。过关剩余步数最多携带下关预算的四分之一。'],
    boxes:['连片花田 · 双格丰收','点虚线围院，收下格中标出的花朵。每条和己方已有花田相连的边再加 1，同一手围住两格也计算共用边。封口可继续画。花朵总数多者胜。'],
    snacks:['饼干陷阱 · 交换盘子','每手从一盘取 1～3 块，拿最后一块输。每人一次加量拿 4 块，一次陷阱拿 1～2 块并限制对手只能拿 1。三盘局另有一次双盘机会：从这一盘和下一盘各拿 1 块，末盘接第一盘。'],
    rps:['手势卡组 · 读心反击','每回合暗选手势和策略。获胜拿当轮分，连胜额外 +1。加倍使基础分翻倍；守护挡住对方的胜利分；读心猜中手势独得 2 分，不受守护影响。三张特殊牌各只能出一次。']
  };
  function art(kind){
    const i=Object.keys(info).indexOf(kind),img=el('i','a-icon tea');
    img.setAttribute('aria-hidden','true');
    img.style.backgroundPosition=`${i%4*100/3}% ${Math.floor(i/4)*50}%`;return img;
  }
  function draw(ctx){
    const {g,me,pad,names,playable,move,draft={}}=ctx,kind=g.kind;
    const classic=extras=>Tables.draw[kind]({...ctx,...extras});
    const menu=el('div','tea-menu');pad.append(menu);
    const note=t=>menu.append(line(t));
    const btn=(s,v,off=false)=>button(s,()=>move(v),'a-choice',!playable||off);
    const commit=(s,v)=>menu.append(button(s,()=>move(v),'a-primary',!playable));
    function choose(title,key,options,disabled=()=>false){
      menu.append(el('b','',title));
      const items=row();
      draft[key]??=0;
      options.forEach((s,i)=>{
        const b=button(s,()=>{draft[key]=i;menu.replaceChildren();settings();},'a-choice',disabled(i));
        b.setAttribute('aria-pressed',String(i===draft[key]));items.append(b);
      });
      menu.append(items);
    }
    function settings(){
      if(kind==='quiz'){
        choose('我会选','answer',g.offer.slice(1));
        choose('我猜对方选','prediction',g.offer.slice(1));
        commit('封好信封',[draft.answer,draft.prediction]);
      }else if(kind==='rps'){
        note(`本轮 ${g.offer} 分 · 连胜 ${g.streak.join(' / ')}`);
        choose('出拳','hand',['✊ 石头','✋ 布','✌️ 剪刀']);
        choose('本轮策略','card',boosts,i=>i&&!g.cards[me][i-1]);
        if(draft.card===3)choose('猜对方的手势','guess',Arcade.hands);
        commit('锁定手势',[draft.hand,draft.card,draft.guess||0]);
      }else if(kind==='auction'){
        const lot=g.offer;
        note(`藏品 · ${collections[lot.set]} ${lot.value} 分${lot.rare?' ＋稀有 3':''} · 顺延 ${g.carry}`);
        note(`余额 ${g.fund[me]} · 对方 ${g.fund[1-me]} · 印章 ${g.stamps[me]}`);
        const price=el('input','a-slider');price.type='range';price.min=0;price.max=g.fund[me];
        price.value=draft.bid??Math.min(g.fund[me],3);price.setAttribute('aria-label','出价');
        const stamp=button('使用印章 +2',()=>{draft.stamp=!draft.stamp;update();},'a-choice');
        const send=button('',()=>move([Number(price.value),Number(!!draft.stamp)]),'a-primary');
        function update(){
          draft.bid=Number(price.value);stamp.disabled=!g.stamps[me]||!draft.bid;
          if(stamp.disabled)draft.stamp=false;
          stamp.setAttribute('aria-pressed',String(!!draft.stamp));
          send.textContent=draft.bid?`出价 ${draft.bid} 枚 · 竞价 ${draft.bid+(draft.stamp?2:0)}`:'本轮不出价';
        }
        price.oninput=update;update();menu.append(price,stamp,send);
      }else if(kind==='cafe'){
        const {day,crowd,recipe}=g.offer;
        note(`${day} · 散客 ${crowd} 位 · ${recipes[recipe]}热卖`);
        choose('菜单','dish',recipes);
        choose('备货','qty',[2,4,6,8,10,12].map(n=>`${n} 份`));
        choose('售价','price',['3 枚','4 枚','5 枚','6 枚']);
        choose('投资','ad',['不投','广告 5','试吃 6','升级 9'],i=>i===3&&g.level[me]>=2);
        note(['今天节省成本','今天加 3 位客人','明天起加 2 位熟客，最多 4 位','明天起每件多赚 1 枚，最多两级'][draft.ad]);
        const n=(draft.qty+1)*2,price=draft.price+3,cost=n*(draft.dish?3:2)+[0,5,6,9][draft.ad];
        note(`成本 ${cost} 枚 · 售罄净赚 ${n*(price+g.level[me])-cost} 枚`);
        commit('锁定开店计划',[n,price,draft.ad,draft.dish]);
      }
    }
    if(g.reveals){
      const head=row(art(kind),el('strong','',g.result?'回合结算':`第 ${g.round} / ${g.count} 轮`));
      pad.prepend(head);
      if(kind==='quiz')head.append(line(`同选 ${g.same} · 猜中 ${g.reads.join('/')}`));
      if(kind==='auction')head.append(line(collections.map((s,j)=>`${s} ${g.shelf[0][j]}:${g.shelf[1][j]}`).join('　')));
      if(kind==='cafe')head.append(line(`熟客 ${g.fans.join('/')} · 厨房 Lv.${g.level.join('/')}`));
      if(kind==='quiz'&&!g.result)pad.insertBefore(el('h3','',g.offer[0]),menu);
      if(playable)settings();else if(!g.result)note('已锁定，等对方选好再揭晓。');else menu.remove();
      if(g.reveals.length){
        const log=el('div','a-recap');log.append(el('b','',`左 ${names[0]} · 右 ${names[1]}`));
        for(const r of g.reveals){
          if(kind==='cafe')log.append(el('small','',r.picks.map(([n,price,k,d])=>`${recipes[d]} ${n}×${price} ${['','广告','试吃','升级'][k]}`).join(' / ')));
          log.append(el('div',r===g.reveals[0]?'tea-reveal':'',r.text));
        }
        pad.append(log);
      }
      return;
    }
    if(kind==='sketch'){
      note(`邮戳 ${g.stamps} / ${g.mode} · 共享提示 ${g.hints} 次`);
      if(g.phase==='choose'){
        if(!playable)return note('对方正在挑选要画的题目…');
        g.candidates.forEach(([title,word],i)=>menu.append(btn(`${title} · ${word}`,i)));return;
      }
      if(g.hint)note(`第一个字是「${g.hint}」`);
      if(playable&&g.phase==='guess'&&g.guesses.length&&!g.hint&&g.hints)menu.append(btn('看首字 · 少一枚邮戳',['hint']));
      if(g.phase==='swap')note(g.rounds.map(r=>`${r.word} +${r.stamps}`).join(' · '));
      return classic();
    }
    if(kind==='code'){
      note(`剩余扫描 ${g.scans.join(' / ')} · 扫描会换手`);
      for(const c of g.clues)note(`${names[c.p]}：`+(c.op==='odd'?`第 ${c.i+1} 位是${c.answer?'奇':'偶'}数`:`${c.answer?'包含':'没有'}数字 ${c.i}`));
      classic();
      if(playable&&g.scans[me])for(const [op,n] of [['odd',g.mode],['digit',10]]){
        note(op==='odd'?'查位置的奇偶':'查是否有这个数字');
        menu.append(row(...Array.from({length:n},(_,i)=>btn(op==='odd'?`第${i+1}位`:i,[op,i],g.clues.some(c=>c.op===op&&c.i===i)))));
      }
      return;
    }
    if(kind==='snacks'){
      note(`剩 ${g.left} 块 · ${g.cap===1?'陷阱！只能拿一块':'拿最后一块会输'}`);
      if(g.takeFrom!==undefined)note(`${names[1-g.turn]}从第 ${g.takeFrom+1} 盘${g.lastAction==='split'?'和下一盘各取 1 块':`取了 ${g.took} 块`}`);
      g.piles.forEach((count,j)=>{
        const tray=el('div','tea-menu');pad.append(tray);
        tray.append(el('div','a-pile',count?'🍪'.repeat(count):'空盘子'));
        if(!playable||!count)return;
        const n=Math.min(g.cap,count,g.boost[me]?4:3);
        tray.append(row(...Array.from({length:n},(_,i)=>btn(`取 ${i+1}`,[j,i+1,'take']))));
        const options=row();
        if(g.traps[me])for(let i=1;i<=Math.min(2,n);i++)options.append(btn(`陷阱 · ${i}`,[j,i,'trap']));
        if(g.trays[me]&&g.mode===3&&g.cap>1&&g.piles[(j+1)%3])options.append(btn('双盘',[j,1,'split']));
        if(options.children.length)tray.append(options);
      });
      return;
    }
    if(kind==='memory'){
      if(g.target!==null)note(`订单 ${tiles[g.target]} +2　·　连中 ${g.combo} 对`);
      if(playable&&!g.open.length&&g.tea[me])menu.append(btn('试吃 · 偷看三张','taste'));
      if(g.peek)menu.append(btn('记住啦，盖回去','close'));
      classic({playable:playable&&!g.peek});
      return;
    }
    if(kind==='boxes'){
      note(g.bloom?.length?`这次收获 +${g.bloom.join('、+')} 朵花`:'相邻的花田，每条共用边多一朵花');
      classic();
      pad.querySelectorAll('.a-yard').forEach((yard,i)=>{
        if(g.picked?.includes(i))yard.classList.add('tea-bloom');
      });
      return;
    }
    if(kind==='four'){
      note(`剩余抽底 ${g.pops.join(' / ')}${g.popped?' · 整列下落了':''}`);
      if(playable&&g.pops[me]){
        const opts=row();
        for(let j=0;j<g.mode;j++)if(g.board[g.board.length-g.mode+j]===me)opts.append(btn(`抽第 ${j+1} 列`,['pop',j]));
        if(opts.children.length)menu.append(opts);
      }
      classic();
      if(g.popped)pad.querySelectorAll('.a-cell').forEach((cell,i)=>{
        if(i%g.mode===g.last%g.mode)cell.classList.add('tea-tumble');
      });
      return;
    }
    if(kind==='reversi'){
      note(`花园积分 ${g.points.join(' : ')} · 剩余护盾 ${g.shields.join(' / ')}`);
      let guard=false;
      if(playable&&g.shields[me]){
        const b=button('守护下一子',()=>{guard=!guard;b.setAttribute('aria-pressed',String(guard));},'a-choice');
        menu.append(b);
      }
      classic({move:i=>move(guard?['ward',i]:i)});
      pad.querySelectorAll('.a-cell').forEach((cell,i)=>{
        if(g.weights[i]>1)cell.append(el('b','tea-value',g.weights[i]));
        if(g.ward===i)cell.classList.add('ward');
      });
      return;
    }
    if(kind==='puzzle'){
      const w=g.mode,h=g.board.indexOf(w*w-1),index=g.albums[Math.min(2,g.stage)];
      const src=['apartment.webp','icon-512.png','market-art/island.webp'][index];
      note(`第 ${Math.min(3,g.stage+1)} 站 · ${['甜蜜小窝','两只的合影','商街环岛'][index]} · 已用 ${g.used} 步`);
      note(`隔格点按可连推 · 还剩 ${g.train} 次`);
      if(playable)menu.append(btn(`回溯一步 · ${g.rewind} 次`,'undo',!g.rewind||!g.steps.length));
      classic();
      pad.querySelector('.a-reference').src=src;
      pad.querySelectorAll('.a-cell').forEach((b,i)=>{
        if(b.classList.contains('hole'))return;
        b.style.backgroundImage=`url(${src})`;
        if(g.shifted?.includes(i)){
          const dx=Math.sign(h%w-i%w),dy=Math.sign(Math.floor(h/w)-Math.floor(i/w));
          b.style.setProperty('--from',`translate(${dx*101}%,${dy*101}%)`);
          b.classList.add('tea-slide');
        }
        if(g.board[i]===i)b.classList.add('correct');
        if(playable&&g.train&&b.disabled&&(i%w===h%w||Math.floor(i/w)===Math.floor(h/w))){
          b.disabled=false;b.onclick=()=>move(['train',i]);
          b.setAttribute('aria-label',`连推到第 ${g.board[i]+1} 块`);
        }
      });
    }
  }
  return {info,art,draw};
})();
