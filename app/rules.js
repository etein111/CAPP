// Pure game rules. The server executes this file on private state; the offline
// demo calls the same functions. Only view() may cross the network.
const Arcade = (() => {
  'use strict';
  const range = n => Array.from({length:n}, (_, i) => i);
  const random = n => Math.floor(Math.random() * n);
  function shuffle(items) {
    items = items.slice();
    for (let i=items.length-1; i>0; --i) {
      const j = random(i+1);
      [items[i],items[j]] = [items[j],items[i]];
    }
    return items;
  }
  const pick = list => list[random(list.length)];
  const clone = data => JSON.parse(JSON.stringify(data));
  function check(ok, message='这一步走不了，再想一想。') { if (!ok) throw new Error(message); }
  const index = (n, size) => Number.isInteger(n) && n >= 0 && n < size;
  const empty = n => Array(n).fill(-1);
  const next = g => { g.turn = 1-g.turn; };
  const finish = (g,winner,why) => { g.result={winner,why}; };
  function compare(g, unit) {
    const [a,b]=g.score;
    finish(g,a===b?'tie':a>b?0:1,`${unit} ${a} : ${b}`);
  }
  const games = {};
  const directions = [[0,1],[1,0],[1,1],[1,-1]];
  function ray(board,w,i,dr,dc,color) {
    const cells=[];
    let r=Math.floor(i/w)+dr,c=i%w+dc;
    while (index(c,w) && index(r,board.length/w) && board[r*w+c]===color) {
      cells.push(r*w+c);r+=dr;c+=dc;
    }
    return cells;
  }
  function lineGame(need,gravity) {
    return {
      init(g) { g.board=empty(g.mode*(gravity?g.mode-1:g.mode)); },
      move(g,p,i) {
        const w=g.mode,h=g.board.length/w;
        check(index(i,gravity?w:g.board.length));
        if (gravity) while (i+w<w*h && g.board[i+w]===-1) i+=w;
        check(g.board[i]===-1,'这里已经满啦。');
        g.board[i]=p; g.last=i;
        for (const [r,c] of directions) {
          const line=[i,...ray(g.board,w,i,r,c,p),...ray(g.board,w,i,-r,-c,p)];
          if (line.length>=need) {
            g.line=line; finish(g,p,`${line.length} 子连成一线`);return;
          }
        }
        if (!g.board.includes(-1)) finish(g,'tie','棋盘满了，势均力敌。');
        else next(g);
      }
    };
  }
  games.gomoku=lineGame(5,false);
  games.four=lineGame(4,true);
  function flips(board,p,i) {
    if (board[i]!==-1) return [];
    const result=[];
    for (const [dr,dc] of directions) for (const sign of [-1,1]) {
      const path=ray(board,Math.sqrt(board.length),i,dr*sign,dc*sign,1-p);
      if (path.length && ray(board,Math.sqrt(board.length),path[path.length-1],dr*sign,dc*sign,p).length) result.push(...path);
    }
    return result;
  }
  const legal = g => range(g.board.length).filter(i=>flips(g.board,g.turn,i).length);
  games.reversi={
    init(g) {
      const w=g.mode,i=(w/2-1)*(w+1);
      g.board=empty(w*w);g.board[i]=g.board[i+w+1]=1;g.board[i+1]=g.board[i+w]=0;
      g.score=[2,2];g.legal=legal(g);
    },
    move(g,p,i) {
      check(g.legal.includes(i));
      const taken=flips(g.board,p,i);
      for (const cell of [i,...taken]) g.board[cell]=p;
      g.last=i;g.flipped=taken;g.score[p]+=taken.length+1;g.score[1-p]-=taken.length;
      next(g);g.legal=legal(g);g.pass=!g.legal.length;
      if (g.pass) {next(g);g.legal=legal(g);}
      if (!g.legal.length) compare(g,'棋子');
    }
  };
  // Horizontal edges precede vertical edges.
  const borders = (i,w) => {
    const top=i, left=w*(w+1)+Math.floor(i/w)*(w+1)+i%w;
    return [top,top+w,left,left+1];
  };
  games.boxes={
    init(g) {g.edges=empty(2*g.mode*(g.mode+1));g.board=empty(g.mode**2);},
    move(g,p,i) {
      check(index(i,g.edges.length) && g.edges[i]===-1);g.edges[i]=p;g.last=i;
      const won=range(g.board.length).filter(j=>g.board[j]===-1 && borders(j,g.mode).every(n=>g.edges[n]!==-1));
      won.forEach(j=>{g.board[j]=p;});g.score[p]+=won.length;
      if (!g.board.includes(-1)) compare(g,'小院');
      else if (!won.length) next(g);
    }
  };
  games.snacks={
    init(g) {g.piles=g.mode===1?[18+random(6)]:[4+random(3),6+random(3),8+random(3)];
      g.left=g.piles.reduce((a,b)=>a+b);g.boost=[true,true];},
    move(g,p,n) {
      let pile=0;
      if(g.mode>1){check(Array.isArray(n));[pile,n]=n;}
      check(index(pile,g.mode) && index(n,5) && n>0 && n<=g.piles[pile] && (n!==4 || g.boost[p]));
      if (n===4) g.boost[p]=false;
      g.piles[pile]-=n;g.left-=n;g.score[p]+=n;g.took=n;next(g);
      if (!g.left) finish(g,1-p,'吃掉最后一块的那只，要负责洗盘子！');
    }
  };
  games.code={
    init(g) {g.secret=shuffle(range(10)).slice(0,g.mode).join('');g.tries=[];g.limit=g.mode*4;},
    move(g,p,value) {
      check(typeof value==='string' && /^\d+$/.test(value) && value.length===g.mode && new Set(value).size===g.mode,`请输入 ${g.mode} 个不同的数字。`);
      check(!g.tries.some(row=>row.value===value),'试过这个组合啦，换一个吧。');
      const digits=[...value];
      const a=digits.filter((v,i)=>g.secret[i]===v).length;
      const b=digits.filter(v=>g.secret.includes(v)).length-a;
      g.tries.push({p,value,a,b});
      if (a===g.mode) finish(g,p,`第 ${g.tries.length} 次猜中密码 ${g.secret}`);
      else if (g.tries.length===g.limit) finish(g,'tie',`没人打开，密码是 ${g.secret}`);
      else next(g);
    },
    hide(g) {delete g.secret;}
  };
  const neighbors = (i,w) => range(w*w).filter(j=>Math.abs(i%w-j%w)+Math.abs(Math.floor(i/w)-Math.floor(j/w))===1);
  function slide(g,i) {
    const last=g.board.length-1,hole=g.board.indexOf(last);
    check(neighbors(hole,g.mode).includes(i));
    [g.board[hole],g.board[i]]=[g.board[i],last];
    return hole;
  }
  const solved = g => g.board.every((tile,i)=>tile===i);
  games.puzzle={
    team:true,
    init(g) {
      g.left=g.limit=({3:40,4:100,5:180})[g.mode];
      // A random legal walk guarantees solvability. Never undo the preceding slide.
      do {
        g.board=range(g.mode**2); let back=-1;
        for (let k=0;k<({3:12,4:36,5:70})[g.mode];k++) back=slide(g,pick(neighbors(g.board.indexOf(g.board.length-1),g.mode).filter(i=>i!==back)));
      } while (g.board.filter((v,i)=>v!==i).length<5);
    },
    move(g,p,i) {
      g.last=slide(g,i);g.left--;next(g);
      if (solved(g)) finish(g,'team',`只用了 ${g.limit-g.left} 步，合照拼好啦！`);
      else if (!g.left) finish(g,'miss','步数用完了，下次一起再试试。');
    }
  };
  const words={
    小动物:'金鱼 兔子 长颈鹿 企鹅 小猫 萨摩耶 刺猬 乌龟 蝴蝶 熊猫 小猪 大象 海豚 螃蟹 松鼠',
    好吃的:'西瓜 奶茶 草莓 鸡蛋 冰淇淋 小蛋糕 饺子 汉堡 胡萝卜 甜甜圈 葡萄 棒棒糖 披萨 寿司',
    约会日:'摩天轮 电影院 牵手 烟花 雪人 玫瑰花 戒指 生日蛋糕 雨伞 爱心 帐篷 热气球 日落',
    小窝里:'电脑 书桌 沙发 铅笔 毛笔 书包 闹钟 台灯 拖鞋 水桶 抱枕 耳机 花瓶 拖把'
  };
  function drawRound(g) {
    const category=pick(Object.keys(words));
    const word=pick(words[category].split(' ').filter(v=>g.word!==v&&!g.rounds.some(r=>r.word===v)));
    Object.assign(g,{word,category,length:word.length,strokes:[],guesses:[],drawer:g.turn,phase:'draw'});
  }
  games.sketch={
    team:true,
    init(g) {g.rounds=[];g.reroll=true;drawRound(g);},
    move(g,p,v) {
      if (g.phase==='draw') {
        if(v==='reroll'){check(g.reroll);g.reroll=false;drawRound(g);return;}
        check(Array.isArray(v) && v.length>0 && v.length<=100,'请先画一笔。');
        for (const line of v) {
          check(Array.isArray(line) && index(line[0],6) && index(line[1],3) && line.length>=4 && line.length<=402 && line.length%2===0 && line.slice(2).every(x=>index(x,601)));
        }
        g.strokes=v;g.phase='guess';next(g);return;
      }
      if (g.phase==='swap') {check(v==='next');g.reroll=true;drawRound(g);return;}
      check(typeof v==='string' && v.trim() && v.length<=20,'写下你的猜想吧。');
      v=v.trim();check(!g.guesses.includes(v),'猜过啦，换个答案。');g.guesses.push(v);
      const hit=v===g.word;
      if (hit || g.guesses.length===3) {
        if (hit) g.score[p]++;
        g.rounds.push({word:g.word,hit});g.phase='swap';
        if (g.rounds.length===g.mode) {
          const total=g.score[0]+g.score[1];
          finish(g,total>=g.mode/2?'team':'miss',`${g.mode} 幅画猜中了 ${total} 幅 · ${g.rounds.map(r=>r.word).join('、')}`);
        }
      }
    },
    hide(g,p) {if (p!==g.drawer && g.phase!=='swap') delete g.word;}
  };
  const questions=[
    ['明天突然放假，咱们去哪儿？','海边等日落','钻进山间小屋','逛吃老街','窝着看电影'],
    ['如果小窝能添一件东西？','双人懒人沙发','超大投影','迷你咖啡吧','能看星星的天窗'],
    ['今天最想收到什么？','一句我想你','一段语音','随手拍的天空','一通视频电话'],
    ['我们两个像哪种天气？','晴朗的秋日','有风的夏夜','淅沥的小雨','安静的雪天'],
    ['下次见面第一件事？','抱紧对方','给对方拍照','一起去吃饭','牵手散步'],
    ['两只宠物一起闯祸，谁先认错？','左边那只','右边那只','抢着认错','一起装睡'],
    ['如果合开一家店，想卖什么？','鲜花','甜品','二手书','宠物玩具'],
    ['睡前留十分钟做什么？','聊聊今天','一起听歌','讲个故事','安静地陪着'],
    ['周末的约会，谁来安排？','左边那只安排','右边那只安排','一起做攻略','交给随机抽签'],
    ['旅行更想带回哪种纪念品？','明信片','一卷照片','冰箱贴','当地小吃'],
    ['突然有了超能力，你选哪一个？','瞬间移动','听懂宠物说话','暂停时间','共享一个梦'],
    ['吵架后最希望怎么和好？','先来个拥抱','写一封小信','听彼此说完','一起去散步'],
    ['给对方准备一份早餐？','热粥小菜','咖啡吐司','热汤面','再睡一会儿']
  ];
  // One choice per player, one public reveal. No future cards or bids in view().
  function sealed(count,init,valid,resolve,team=false) {
    return {team,sealed:true,
      init(g) {g.turn=null;g.moves=[null,null];g.round=1;g.count=g.mode||count;g.reveals=[];init(g);},
      move(g,p,v) {
        check(g.moves[p]===null,'已经锁定，等对方选好。');check(valid(g,p,v));g.moves[p]=v;
        if (g.moves.includes(null)) return;
        const text=resolve(g,...g.moves);
        g.reveals.unshift({text,picks:g.moves});g.moves=[null,null];
        if (g.round<g.count) g.round++;
        else if (team) finish(g,g.score[0]>g.count/2?'team':'miss',`默契 ${g.score[0]} / ${g.count} · ${g.score[0]>g.count/2?'心有灵犀！':'又多了解了彼此一点。'}`);
        else compare(g,'得分');
      },
      hide(g,p) {
        g.ready=g.moves.map(x=>x!==null);g.mine=g.moves[p];delete g.moves;
        if (g.deck) {g.offer=g.deck[g.round-1];delete g.deck;}
      }
    };
  }
  const hands=['石头','布','剪刀'];
  games.rps=sealed(3,()=>{},(g,p,v)=>index(v,3),(g,a,b)=>{
    if (a!==b) g.score[(a-b+3)%3===1?0:1]++;
    return `${hands[a]}  对  ${hands[b]}${a===b?' · 平手':''}`;
  });
  games.quiz=sealed(5,g=>{g.deck=shuffle(questions).slice(0,g.count);},(g,p,v)=>index(v,4),(g,a,b)=>{
    const q=g.deck[g.round-1];
    if (a===b) g.score[0]++;
    return `${q[0]} ${q[a+1]} / ${q[b+1]}${a===b?' · 默契 +1':''}`;
  },true);
  games.auction=sealed(6,g=>{
    g.deck=shuffle([2,3,4,5,7,9,6,10,12].slice(0,g.count));g.hands=[0,1].map(()=>range(g.count).map(n=>n+1));g.carry=0;
  },(g,p,v)=>g.hands[p].includes(v),(g,a,b)=>{
    const lot=g.deck[g.round-1]+g.carry;
    for (const p of [0,1]) g.hands[p]=g.hands[p].filter(x=>x!==g.moves[p]);
    if (a!==b) g.score[a>b?0:1]+=lot;
    g.carry=a===b?lot:0;
    return `${lot} 分藏品 · 出价 ${a} / ${b}${a===b?(g.round===g.count?' · 流拍':' · 顺延'):''}`;
  });
  // First serve the cheaper stall; split ties evenly, redirecting spare demand.
  games.cafe=sealed(5,g=>{
    g.deck=shuffle(g.count===5?[4,6,6,8,10]:[6,8,8,10,10,12,14,16]);g.fans=[0,0];
  },
    (g,p,v)=>Array.isArray(v) && (g.count===5?v.length===2:v.length===3&&index(v[2],3)) &&
      (g.count===5?[2,4,6]:[2,4,6,8,10]).includes(v[0]) && [3,4,5].includes(v[1]),
    (g,a,b)=>{
      const demand=g.deck[g.round-1], orders=[a,b],sold=[0,0];
      // Regulars shop first. Advertising attracts two walk-ins, a tasting
      // event adds a returning guest for each remaining day (cap three).
      for (const p of [0,1]) sold[p]=Math.min(orders[p][0],g.fans[p]+(orders[p][2]===1?2:0));
      for (let i=0;i<demand;i++) {
        let p=a[1]===b[1]?i%2:Number(a[1]>b[1]);
        if (sold[p]===orders[p][0]) p=1-p;
        if (sold[p]<orders[p][0]) sold[p]++;
      }
      const profit=orders.map(([qty,price,plan=0],p)=>sold[p]*price-qty*2-[0,4,6][plan]);
      for(const p of [0,1])if(orders[p][2]===2)g.fans[p]=Math.min(3,g.fans[p]+1);
      profit.forEach((n,p)=>g.score[p]+=n);
      return `客人 ${demand} 位 · 售出 ${sold.join(' / ')} · 净赚 ${profit.join(' / ')}`;
    });
  games.market=Market.game;
  games.mine=Mine.game(check);
  const advanced=ArcadePlus.build({games,range,shuffle,pick,check,index,next,finish,compare,ray,
    directions,flips,legal,sealed,questions,hands,borders,neighbors,slide,solved});
  const gameTools={games,plus:advanced,check,range,shuffle,empty,next,finish,compare,index,pick,random,sealed,clone};
  PastryRules.install(gameTools);
  CafeRules.install(gameTools);
  Truth.install(gameTools);
  function engine(g){return g.kind==='market'?Market.forGame(g).game:g.plus?advanced[g.kind]:games[g.kind];}
  const modes={mine:[3,5,8,103,105,108,245,260,290],market:Market.startDays,gomoku:[13,15,19],reversi:[6,8],memory:[4,5,6,7,8],boxes:[3,4,5],
    puzzle:[3,4,5],sketch:[2,4,6],code:[3,4,5],quiz:[5,9,11],rps:[3,5,9],cafe:[5,8,12],snacks:[1,3],auction:[6,9],four:[7,9],truth:Truth.modes};
  const pools={
    prize:['今晚一起看的电影由你挑。','点播一首对方哼的歌。','下次见面的第一份甜点由你选。','收一条只夸你的语音。','给下一次视频约会选个主题。','获得一张睡前故事点播券。'],
    dare:['用自家宠物的口吻说晚安。','模仿对方宠物，发一张表情照。','给两只编一个 20 秒的故事。','用三个小细节夸夸对方。','画一幅 30 秒小肖像送给对方。','给对方录一段清晨叫醒铃声。'],
    together:['互发一张今天看到的天空。','一起选出下次约会的第一站。','各分享一首最近循环的歌。','交换一个还没告诉对方的小愿望。','各用三个词形容第一次见面。']
  };
  const bonuses={mine:12,market:10,sketch:8,gomoku:8,reversi:8,cafe:8,boxes:8,auction:6,quiz:6,memory:6,code:6,four:6,puzzle:8,snacks:4,rps:4,truth:10};
  function fresh() {
    return {rev:0,stars:15,fed:false,collection:[],draws:0,lastGift:-1,boxNote:'',game:null,serial:0,
      cards:[],history:[],stats:[0,0,0,0,0],custom:{prize:[],dare:[],together:[]}};
  }
  function gift(s) {
    check(s.stars>=5,'还差一点星星，再玩一局吧。');s.stars-=5;s.draws++;
    const missing=range(4).filter(i=>!s.collection.includes(i));
    const guarantee=s.draws%5===0 && missing.length;
    s.lastGift=pick(guarantee?missing:range(6));
    const repeat=s.collection.includes(s.lastGift);
    if (!repeat) s.collection.push(s.lastGift);else s.stars+=2;
    s.boxNote=guarantee?'第五抽保底！一件新的装饰。':repeat?'重复礼物，返还 2 颗星星。':'一件新收藏，留在我们的小世界里。';
  }
  function options(s,key) {return pools[key].concat(s.custom[key]);}
  function settle(s,g) {
    // Continuations keep the original match ID, award cards and recorded win.
    if(g.kind==='market'&&g.seasons?.length){
      g.result.stars=0;g.result.continuation=true;return;
    }
    const w=g.result.winner;
    const extra=g.plus?ArcadePlus.award(s,g):0;
    if(extra)g.result.firstBonus=extra;
    const stars=(w==='miss'?2:bonuses[g.kind])+extra;
    s.stars+=stars;g.result.stars=stars;
    g.result.supply=Companions.drop(s,'游戏结算',pick);
    Station.game(s,g);
    Living.progress(s,w==='miss'?1:g.plus?4:3,g.kind);
    s.stats[[0,1,'tie','team','miss'].indexOf(w)]++;
    s.history.unshift({id:g.id,kind:g.kind,winner:w,at:Date.now(),stars,why:g.kind==='market'?Market.forGame(g).world.name+' · '+g.result.why:g.result.why});
    s.history=s.history.slice(0,20);
    const issue=(type,owner)=>{
      const text=pick(options(s,type));
      s.cards.unshift({id:`${g.id}-${type}`,match:g.id,kind:g.kind,type,owner,text,status:'sealed',swapped:false,done:[]});
    };
    if (w===0 || w===1) {issue('dare',1-w);issue('prize',w);}
    else issue('together',null);
    // Retain every pending promise. Bound only the archive of resolved cards.
    let saved=0;
    s.cards=s.cards.filter(c=>!['done','skip'].includes(c.status) || ++saved<=24);
  }
  function cardAction(s,p,v) {
    check(Array.isArray(v) && v.length===2);
    const [id,action]=v, c=s.cards.find(x=>x.id===id);
    check(c && !['done','skip'].includes(c.status),'这张卡已经收好啦。');
    check(c.owner===null || c.owner===p || action==='skip' || (action==='done' && c.done.includes(c.owner)),'等持卡人先来操作。');
    if (action==='skip') {c.status='skip';return;}
    if (c.status==='sealed') {check(action==='open');c.status='open';return;}
    if (action==='swap') {
      check(!c.swapped && !c.done.length);c.swapped=true;
      c.text=pick(options(s,c.type).filter(x=>x!==c.text));
    } else if (action==='done') {
      check(!c.done.includes(p));c.done.push(p);
      c.status=c.done.length===2?'done':'confirm';
    } else if (action==='later') {check(!c.done.length);c.status='later';}
    else check(false);
  }
  // Record decisions, not snapshots. Replay runs only for deterministic boards.
  const replayable=['gomoku','reversi','boxes','four'];
  function replay(game,n) {
    check(replayable.includes(game.kind) && index(n,game.record.length+1));
    const g={kind:game.kind,first:game.first,mode:game.mode,plus:game.plus,turn:game.first,score:[0,0],result:null};
    const rules=engine(g);rules.init(g);
    for(const v of game.record.slice(0,n))rules.move(g,g.turn,v);
    return g;
  }
  // Keep the last played game in the original slot, including for pre-multi-game saves.
  // Other titles each retain their own live match or most recent replay.
  function matches(s) {
    return [s.game,...Object.values(s.saved||{})].filter(Boolean);
  }
  // Each destination keeps a separate board. Keep the original key for legacy games.
  function slot(g){return g.kind==='market' && g.world && g.world!=='island'?'market:'+g.world:g.kind;}
  function foreground(s,g) {
    if(s.game===g)return;
    s.saved ||= {};
    if(s.game && slot(s.game)!==slot(g))s.saved[slot(s.game)]=s.game;
    delete s.saved[slot(g)];
    s.game=g;
  }
  function choiceFor(choice) {
    const [kind,mode,plus=false,world]=Array.isArray(choice)?choice:[choice];
    check(typeof plus==='boolean'&&(!plus||Object.hasOwn(advanced,kind)));
    check(typeof kind==='string' && Object.prototype.hasOwnProperty.call(games,kind));
    check(mode===undefined || modes[kind].includes(mode));
    check(world===undefined || (kind==='market' && Market.worlds.some(w=>w.id===world)) || (kind==='mine' && Mine.worlds.some(w=>w.id===world)),'地图不存在。');
    return [kind,mode??modes[kind][0],plus,kind==='market'?(world??'island'):kind==='mine'?(world??'valley'):undefined];
  }
  function start(s,p,choice) {
    const [kind,mode,plus,world]=choiceFor(choice);
    const previous=matches(s).find(game=>slot(game)===slot({kind,world}));
    check(!previous || previous.result,'这款游戏已有进行中的对局，请直接继续。');
    const first=previous?1-previous.first:p;
    const g={id:++s.serial,kind,mode:mode??modes[kind][0],first,turn:first,notes:[],score:[0,0],result:null};
    if(world)g.world=world;
    if(replayable.includes(kind))g.record=[];
    if(plus)g.plus=true;
    engine(g).init(g,s);foreground(s,g);
  }
  function change(s,p,cmd,talk) {
    check(index(p,2) && cmd && typeof cmd==='object');
    const {op,v,rev}=cmd,g=matches(s).find(game=>game.id===cmd.id);
    // Simultaneous submissions may cross in flight. Only merge the other
    // player's still-empty slot in the very same sealed round and match.
    const merge=op==='move' && g && g===s.game && !g.result && g.moves?.[p]===null && g.moves[1-p]!==null &&
      cmd.id===g.id && cmd.round===g.round && rev===s.rev-1;
    // On the same open letter, a stamp from the other reader can arrive
    // while I am stamping or marking it read. Never apply it to another card.
    const reading=op==='move'&&g?.kind==='truth'&&g.phase==='reveal'&&rev===s.rev-1&&
      cmd.round===g.round&&Array.isArray(v)&&v[1]===g.ticket&&['stamp','read'].includes(v[0])&&
      g.stamps[1-p]!==null&&g.moves[p]===null;
    // Reels have independent sequence numbers. Only a still-current action
    // for this player can cross the opponent's update in the same sprint.
    const racing=op==='move'&&g?.sprint&&!g.result&&cmd.round===g.round&&rev<s.rev&&
      (g.phase==='ready'?v==='ready'&&!g.ready[p]:Array.isArray(v)&&v[1]===g.seq[p]);
    if(op==='world'&&cmd.receipt!=null){
      check(typeof cmd.receipt==='string'&&/^[a-z0-9-]{8,48}$/.test(cmd.receipt));
      const recent=(s.worldReceipts??=[[],[]])[p];
      if(recent.includes(cmd.receipt))return s;
      recent.unshift(cmd.receipt);recent.length=Math.min(24,recent.length);
    }
    check(rev===s.rev || merge || reading || racing,'局面刚更新，请确认后再试。');
    switch (op) {
      case 'invite': {
        const [kind,mode,plus,world]=choiceFor(v),match=matches(s).find(m=>slot(m)===slot({kind,world})&&!m.result);
        check(!match||(kind==='market'?Market.baseDays(match.mode):match.mode)===mode&&!!match.plus===plus,'请从正在玩的对局邀请对方。');
        check(s.invite?.status!=='pending'||s.invite.from===p,'先回应对方的邀请吧。');
        s.invite={id:s.rev+1,from:p,kind,mode,plus,world,match:match?.id||null,status:'pending'};
        break;
      }
      case 'accept':case 'decline':case 'cancelInvite': {
        const card=s.invite;
        check(card?.status==='pending'&&v===card.id,'邀请已更新。');
        check((op==='cancelInvite')===(card.from===p));
        if(op==='accept'){
          if(card.match){
            const target=matches(s).find(m=>m.id===card.match&&!m.result);
            check(target,'这局已经结束了。');foreground(s,target);
          }else start(s,card.from,[card.kind,card.mode,card.plus,card.world]);
          card.match=s.game.id;card.status='accepted';
        }else card.status=op==='decline'?'declined':'cancelled';
        break;
      }
      case 'start': start(s,p,v);break;
      case 'extend':
        check(g?.kind==='market','找不到这局商街。');
        Market.forGame(g).extend(g,v);foreground(s,g);break;
      case 'move':
        check(g && !g.result && cmd.id===g.id,'这局已经结束了。');
        check(g.turn===null || g.turn===p,'轮到对方啦。');
        engine(g).move(g,p,v,s);
        if(g.record)g.record.push(v);
        if (g.result) settle(s,g);
        foreground(s,g);
        break;
      case 'leave': {
        check(g && !g.result && v===g.id);
        if(g!==s.game)delete s.saved[slot(g)];
        else {
          s.game=null;
          const remaining=matches(s).reverse();
          const resume=remaining.find(game=>!game.result)||remaining[0];
          if(resume)foreground(s,resume);
        }
        break;
      }
      case 'companion': Companions.action(s,p,v,check,pick);break;
      case 'world': Homestead.change(s,p,v,check);break;
      case 'life': Living.action(s,p,v,check);break;
      case 'station': Station.action(s,p,v,check,pick,talk);break;
      case 'card':
        cardAction(s,p,v);
        if(s.cards.find(c=>c.id===v[0])?.status==='done')Living.progress(s,2);
        break;
      case 'custom': {
        check(Array.isArray(v) && v.length===2 && Object.keys(pools).includes(v[0]));
        const pool=s.custom[v[0]];
        if (typeof v[1]==='string') {
          const t=v[1].trim();check(t && t.length<=48 && !options(s,v[0]).includes(t) && pool.length<12,'请换一条不重复的约定，每类最多 12 条。');pool.push(t);
        } else {check(index(v[1],pool.length));pool.splice(v[1],1);}
        break;
      }
      case 'feed': check(!s.fed);s.fed=true;s.stars+=5;break;
      case 'gift': gift(s);break;
      default: check(false);
    }
    const card=s.invite;
    if(card&&['pending','accepted'].includes(card.status)){
      const active=matches(s).find(m=>slot(m)===slot(card)&&!m.result);
      if(card.match?active?.id!==card.match:active)delete s.invite;
    }
    s.rev++;return s;
  }
  function view(state,p) {
    const s=clone(state);
    Station.hide(s);
    delete s.truthRecent;
    if(s.worldReceipts)s.receipts=s.worldReceipts[p];
    delete s.worldReceipts;
    if(s.world)Homestead.hide(s,p);
    for(const letter of Companions.get(s).post)if(!letter.open&&letter.from!==p){
      delete letter.text;delete letter.media;delete letter.gift;
    }
    for(const g of matches(s)) {
      if(!g.result || g.kind==='market' || g.kind==='truth')engine(g).hide?.(g,p);
    }
    for (const c of s.cards) if (c.status==='sealed') delete c.text;
    return s;
  }
  return {fresh,change,view,matches,bonuses,modes,replay,neighbors,pools,hands};
})();
