// Optional rulebooks. No DOM or wall clock: identical in QuickJS and Safari.
const ArcadePlus=(()=>{
  const collections=['花园','星空','海湾'];
  const recipes=['布丁','草莓塔','柠檬茶'];
  const boosts=['普通','加倍','守护','读心'];
  // Cooperative household trophies. A decisive move by either player counts.
  const goals={
    sketch:['神笔搭档','每幅画都猜中且不看提示',g=>g.hints===2&&g.rounds.every(r=>r.hit)],
    cafe:['甜品主厨','一人完成两次厨房升级且最终盈利',g=>g.level.some((v,p)=>v===2&&g.score[p]>0)],
    quiz:['心心相印','双方都猜对至少半数题目',g=>g.reads.every(n=>n*2>=g.count)],
    four:['重力魔术','抽底的这一手直接获胜',g=>g.popped&&g.turn===g.result.winner],
    auction:['环岛藏家','一人集齐花园、星空和海湾',g=>g.shelf.some(s=>s.every(Boolean))],
    memory:['甜点大师','连续翻对三对点心',g=>g.bestCombo>=3],
    reversi:['金角园丁','一人拿下至少三个角',g=>[0,1].some(p=>g.board.filter((v,i)=>v===p&&g.weights[i]===5).length>=3)],
    code:['精密侦探','扫描后，在密码位数那么多次猜测内解锁',g=>g.clues.length>0&&g.tries.length<=g.mode&&Number.isInteger(g.result.winner)],
    puzzle:['单程旅行','三站都拼好且没有回溯',g=>g.stage===3&&g.rewind===3],
    boxes:['花开两朵','一条边同时收下两块花田',g=>g.double],
    snacks:['饼干奇兵','同一位用过陷阱和加量后获胜',g=>!g.traps[g.result.winner]&&!g.boost[g.result.winner]],
    rps:['预言家','用读心牌猜中一次对方的手势',g=>g.reveals.some(({picks})=>
      picks.some(([,c,n],p)=>c===3&&n===picks[1-p][0]))]
  };
  function award(s,g){
    const [name,,test]=goals[g.kind];
    const honors=Living.get(s).honors??={};
    if(!test(g))return 0;
    const badge=honors[g.kind]??={first:g.id,times:0};
    badge.times++;
    g.result.honor=name;
    return badge.times===1?3:0;
  }
  const themes={
    异地见面:'高铁站 行李箱 接站 车票 倒计时 拥抱 摩天轮 游乐园 看日落 拍立得 电影票 许愿池 明信片 生日蛋糕 热气球 海边散步 视频通话 放风筝 手写信 打雪仗',
    两只的日常:'猫爬架 狗粮 毛笔字 打游戏 晒太阳 遛狗 铲猫砂 泡泡浴 蝴蝶结 猫罐头 肉垫 奶茶 逗猫棒 吹风机 睡懒觉 小鱼干 煮面条 吸尘器 抢被子',
    甜品旅行:'冰淇淋 提拉米苏 蝴蝶酥 草莓蛋糕 棉花糖 巧克力 煎饼 甜甜圈 马卡龙 柠檬茶 烤红薯 糖葫芦 爆米花 芒果布丁 蓝莓派 牛角包 饼干 奶油泡芙 奶黄包'
  };
  function build({games,range,shuffle,pick,check,index,next,finish,compare,ray,
    directions,flips,legal,sealed,questions,hands,borders,neighbors,slide,solved}){
    const plus={};
    plus.four={
      init(g){games.four.init(g);g.pops=[2,2];},
      move(g,p,v){
        const w=g.mode;
        if(!Array.isArray(v)){games.four.move(g,p,v);g.popped=false;return;}
        const [op,col]=v,bottom=g.board.length-w+col;
        check(v.length===2&&op==='pop'&&index(col,w)&&g.pops[p]&&g.board[bottom]===p,'只能抽走自己最底层的棋子。');
        for(let i=bottom;i>=w;i-=w)g.board[i]=g.board[i-w];
        g.board[col]=-1;g.pops[p]--;g.last=bottom;g.popped=true;
        // Moving a whole column may create an opponent's line. Mover wins ties.
        for(const color of [p,1-p])for(let i=col;i<=bottom;i+=w){
          if(g.board[i]!==color)continue;
          for(const [r,c] of directions){
            const cells=[i,...ray(g.board,w,i,r,c,color),...ray(g.board,w,i,-r,-c,color)];
            if(cells.length>=4){g.line=cells;finish(g,color,'抽底后连成四子');return;}
          }
        }
        next(g);
      }
    };
    plus.reversi={
      init(g){
        games.reversi.init(g);g.points=[2,2];g.shields=[1,1];g.ward=-1;
        g.weights=range(g.board.length).map(i=>{
          const x=i%g.mode,y=Math.floor(i/g.mode);
          return [0,g.mode-1].includes(x)&&[0,g.mode-1].includes(y)?5:
            [1,g.mode-2].includes(x)&&[1,g.mode-2].includes(y)?3:1;
        });
      },
      move(g,p,v){
        const guard=Array.isArray(v),i=guard?v[1]:v;
        check(g.legal.includes(i)&&(!guard||v.length===2&&v[0]==='ward'&&g.shields[p]));
        const taken=flips(g.board,p,i);
        for(const j of [i,...taken])g.board[j]=p;
        g.last=i;g.flipped=taken;g.ward=guard?i:-1;
        if(guard)g.shields[p]--;
        g.score=[0,0];g.points=[0,0];
        g.board.forEach((c,j)=>{if(c>=0){g.score[c]++;g.points[c]+=g.weights[j];}});
        next(g);g.legal=legal(g).filter(j=>!flips(g.board,g.turn,j).includes(g.ward));
        g.pass=!g.legal.length;
        if(g.pass){g.ward=-1;next(g);g.legal=legal(g);}
        if(!g.legal.length){
          next(g);g.legal=legal(g);
          if(!g.legal.length) {
            const [a,b]=g.points;
            finish(g,a===b?'tie':Number(a<b),`花园积分 ${a} : ${b}`);
          }else g.pass=false;
        }
      }
    };
    plus.boxes={
      init(g){
        games.boxes.init(g);
        g.weights=range(g.mode**2).map(i=>{
          const x=i%g.mode,y=Math.floor(i/g.mode);
          return x===y||x+y===g.mode-1?3:(x+y)%2?1:2;
        });
      },
      move(g,p,i){
        check(index(i,g.edges.length)&&g.edges[i]===-1);
        g.edges[i]=p;g.last=i;g.bloom=[];g.picked=[];
        for(const j of range(g.board.length)){
          if(g.board[j]===-1&&borders(j,g.mode).every(k=>g.edges[k]!==-1)){
            const gain=g.weights[j]+neighbors(j,g.mode).filter(n=>g.board[n]===p).length;
            g.score[p]+=gain;g.board[j]=p;g.bloom.push(gain);g.picked.push(j);
          }
        }
        if(g.bloom.length===2)g.double=true;
        if(!g.board.includes(-1))compare(g,'花朵');
        else if(!g.bloom.length)next(g);
      }
    };
    plus.memory={
      init(g){
        games.memory.init(g);
        g.target=pick(g.tiles);g.combo=0;g.tea=[1,1];g.bonus=0;
      },
      move(g,p,i){
        if(i==='taste'){
          check(!g.open.length&&g.tea[p]);g.tea[p]--;
          const hidden=range(g.tiles.length).filter(j=>g.board[j]===-1);
          g.peek=shuffle(hidden).slice(0,Math.min(3,hidden.length));return;
        }
        if(g.peek){check(i==='close');delete g.peek;return;}
        if(i==='cover'){g.combo=0;g.bonus=0;}
        const before=g.score[p];
        games.memory.move(g,p,i);
        if(g.score[p]>before){
          const order=g.tiles[i]===g.target;
          g.bonus=Math.min(2,g.combo++)+(order?2:0);
          g.bestCombo=Math.max(g.bestCombo||0,g.combo);
          g.score[p]+=g.bonus;
          if(order)g.target=pick(g.tiles.filter((_,j)=>g.board[j]===-1))??null;
          if(g.result)compare(g,'甜度');
        }
      },
      hide(g,p){
        const show=g.turn===p&&g.peek||[];
        g.tiles=g.tiles.map((n,i)=>show.includes(i)||g.open.includes(i)||g.board[i]!==-1?n:null);
        if(g.turn!==p)delete g.peek;
      }
    };
    plus.snacks={
      init(g){games.snacks.init(g);g.traps=[1,1];g.cap=4;g.trays=[1,1];},
      move(g,p,v){
        check(Array.isArray(v)&&v.length===3);
        const [pile,n,op]=v;
        check(op==='take'||op==='trap'&&g.traps[p]||op==='split'&&g.trays[p]&&g.mode===3);
        check(index(pile,g.mode)&&index(n,5)&&n>0&&n<=g.cap);
        if(op==='split'){
          const j=(pile+1)%3;
          check(n===1&&g.cap>=2&&g.piles[j]>0&&g.piles[pile]>0);
          g.trays[p]--;g.piles[j]--;g.left--;g.score[p]++;
        }
        if(op==='trap'){check(n<=2);g.traps[p]--;}
        games.snacks.move(g,p,g.mode===1?n:[pile,n]);
        g.lastAction=op;g.takeFrom=pile;g.cap=op==='trap'?1:4;
      }
    };
    plus.code={
      init(g){games.code.init(g);g.scans=[2,2];g.clues=[];},
      move(g,p,v){
        if(!Array.isArray(v))return games.code.move(g,p,v);
        const [op,i]=v;
        check(g.scans[p]>0&&(op==='odd'&&index(i,g.mode)||op==='digit'&&index(i,10)));
        check(!g.clues.some(c=>c.op===op&&c.i===i),'这个线索已经公开。');
        g.scans[p]--;
        g.clues.push({p,op,i,answer:op==='odd'?Number(g.secret[i])%2===1:g.secret.includes(String(i))});
        next(g);
      },
      hide:games.code.hide
    };
    plus.rps=sealed(3,g=>{
      g.cards=[[1,1,1],[1,1,1]];g.streak=[0,0];
      g.deck=shuffle(range(g.count).map(i=>i%3===1?2:1));
    },(g,p,v)=>Array.isArray(v)&&v.length===3&&index(v[0],3)&&index(v[1],4)
      &&(!v[1]||g.cards[p][v[1]-1])&&index(v[2],3),
    (g,a,b)=>{
      const plays=[a,b],base=g.deck[g.round-1],delta=[0,0];
      for(const p of [0,1]){
        const [hand,card,prediction]=plays[p],[other,shield]=plays[1-p];
        if(card)g.cards[p][card-1]--;
        const win=(hand-other+3)%3===1;
        g.streak[p]=win?g.streak[p]+1:0;
        if(win&&shield!==2)delta[p]=base*(card===1?2:1)+Number(g.streak[p]>=2);
        if(card===3&&prediction===other)delta[p]+=2;
        g.score[p]+=delta[p];
      }
      return plays.map(([h,c,n],p)=>`${hands[h]}·${boosts[c]}${c===3?hands[n]:''} +${delta[p]}`).join(' / ');
    });
    plus.auction=sealed(6,g=>{
      g.deck=shuffle(range(g.count).map(i=>({set:i%3,value:[4,7,10][Math.floor(i/3)],rare:i%4===0})));
      g.fund=[30,30];g.shelf=[[0,0,0],[0,0,0]];g.carry=0;g.stamps=[2,2];
    },(g,p,v)=>Array.isArray(v)&&v.length===2&&index(v[0],g.fund[p]+1)&&index(v[1],2)
      &&(!v[1]||g.stamps[p]&&v[0]>0),
    (g,a,b)=>{
      const {set,value,rare}=g.deck[g.round-1],pot=g.carry+value+(rare?3:0);
      const bid=g.moves.map(([v,stamp],p)=>{g.stamps[p]-=stamp;return v+stamp*2;});
      let text=`${collections[set]} ${pot} 分 · ${bid.join(' / ')}`;
      if(bid[0]===bid[1]){g.carry=pot;text+=g.round===g.count?' · 流拍':' · 积分顺延';}
      else{
        const p=Number(bid[1]>bid[0]);g.fund[p]-=g.moves[p][0];g.carry=0;
        const count=++g.shelf[p][set];
        const bonus=(count>1?4:0)+(count===1&&g.shelf[p].every(Boolean)?7:0);
        g.score[p]+=pot+bonus;text+=` · ${p?'萨摩耶':'三花'}收藏 +${pot+bonus}`;
      }
      if(g.round===g.count){
        const rebate=g.fund.map(n=>Math.floor(n/3));
        rebate.forEach((n,p)=>g.score[p]+=n);text+=` · 余款 +${rebate.join(' / ')}`;
      }
      return text;
    });
    plus.cafe=sealed(5,g=>{
      g.deck=shuffle(range(g.count).map(i=>({crowd:[8,12,10,14][i%4],recipe:i%3,
        day:['暖阳','阵雨','花市','周末'][i%4]})));
      g.fans=[0,0];g.level=[0,0];
    },(g,p,v)=>Array.isArray(v)&&v.length===4&&[2,4,6,8,10,12].includes(v[0])
      &&[3,4,5,6].includes(v[1])&&index(v[2],4)&&index(v[3],3)&&!(v[2]===3&&g.level[p]>=2),
    (g,a,b)=>{
      const {recipe,crowd,day}=g.deck[g.round-1],plans=[a,b];
      const appeal=plans.map(([,price,,dish])=>price-(dish===recipe?2:0));
      const sold=plans.map(([n,,ad,d],p)=>Math.min(n,g.fans[p]+(ad===1?3:0)+(d===recipe?2:0)));
      for(let i=0;i<crowd;i++){
        let p=appeal[0]===appeal[1]?i%2:Number(appeal[0]>appeal[1]);
        if(sold[p]===plans[p][0])p=1-p;
        if(sold[p]<plans[p][0])sold[p]++;
      }
      const net=plans.map(([qty,price,ad,dish],p)=>{
        const expense=qty*(dish===0?2:3)+[0,5,6,9][ad];
        const profit=sold[p]*(price+g.level[p])-expense;
        if(ad===2)g.fans[p]=Math.min(4,g.fans[p]+2);
        if(ad===3)g.level[p]++;
        g.score[p]+=profit;return profit;
      });
      return `${day} · 热卖${recipes[recipe]} · 售 ${sold.join('/')} · 利润 ${net.join('/')}`;
    });
    const more=[
      ['第一次见面更在意什么？','声音','笑容','穿搭','说的第一句话'],
      ['在高铁站接你，最想看到？','鲜花','奶茶','一张傻乎乎的牌子','一个大大的拥抱'],
      ['最适合我们的小窝主题？','海边木屋','云朵阁楼','山谷小院','星球飞船'],
      ['下次一起做什么菜？','番茄炒蛋','糖醋小排','火锅','咖喱饭'],
      ['最想把家安在哪儿？','海岛','山脚','有地铁的城市','离爸妈近的地方'],
      ['对方忙的时候更想收到？','一张照片','摸摸头','不用回复的便签','忙完再聊'],
      ['最想一起养什么植物？','薄荷','多肉','向日葵','小番茄'],
      ['希望下次约会有什么仪式感？','交换手写信','合照一张','带一件小礼物','一起定下一次日期'],
      ['有什么想一起学的？','烘焙','乐器','书法','摄影'],
      ['如果能给未来寄一样东西？','现在的合照','一封信','一段语音','一张车票'],
      ['一起看电影最怕遇到？','剧透','没字幕','忘买零食','对方睡着'],
      ['突然多出一天假期？','坐最早一班车见面','连麦打游戏','一起睡懒觉','给对方准备惊喜']
    ];
    plus.quiz=sealed(5,g=>{
      g.deck=shuffle([...questions,...more]).slice(0,g.count);g.reads=[0,0];g.same=0;
    },(g,p,v)=>Array.isArray(v)&&v.length===2&&v.every(i=>index(i,4)),
    (g,a,b)=>{
      const q=g.deck[g.round-1];
      const success=[a[1]===b[0],b[1]===a[0]];
      success.forEach((hit,p)=>g.reads[p]+=Number(hit));
      const same=a[0]===b[0];if(same)g.same++;
      const hit=Number(same)+success.filter(Boolean).length>=2;
      if(hit)g.score[0]++;
      return `${q[0]} ${[a,b].map(([answer,prediction],p)=>`${q[answer+1]}（猜${q[prediction+1]}${success[p]?' ✓':''}）`).join(' / ')}${hit?' · 默契 +1':''}`;
    },true);
    function offer(g){
      g.candidates=Object.entries(themes).map(([category,list])=>{
        const available=list.split(' ').filter(w=>!g.rounds.some(r=>r.word===w));
        return [category,pick(available)];
      });
      g.phase='choose';g.drawer=g.turn;g.hint='';g.reroll=false;
      delete g.word;delete g.category;
    }
    plus.sketch={
      team:true,
      init(g){g.rounds=[];g.guesses=[];g.strokes=[];g.hints=2;g.stamps=0;offer(g);},
      move(g,p,v){
        if(g.phase==='choose'){
          check(index(v,g.candidates.length));
          [g.category,g.word]=g.candidates[v];g.length=g.word.length;g.phase='draw';delete g.candidates;
          return;
        }
        if(g.phase==='guess'&&Array.isArray(v)){
          check(v.length===1&&v[0]==='hint'&&g.hints&&!g.hint&&g.guesses.length);
          g.hint=g.word[0];g.hints--;return;
        }
        if(g.phase==='swap'){
          check(v==='next');g.guesses=[];g.strokes=[];offer(g);return;
        }
        games.sketch.move(g,p,v);
        if(g.phase==='swap'){
          const round=g.rounds.at(-1);
          round.stamps=round.hit?Math.max(1,4-g.guesses.length-Number(!!g.hint)):0;
          g.stamps+=round.stamps;
          if(g.result)finish(g,g.stamps>=g.mode?'team':'miss',`收集了 ${g.stamps} / ${g.mode} 枚邮戳 · ${g.rounds.map(r=>r.word).join('、')}`);
        }
      },
      hide(g,p){games.sketch.hide(g,p);if(p!==g.drawer)delete g.candidates;}
    };
    plus.puzzle={
      team:true,
      init(g){
        games.puzzle.init(g);g.rewind=3;g.train=4;g.steps=[];g.albums=shuffle([0,1,2]);
        g.stage=0;g.used=0;g.budget=g.limit;
      },
      move(g,p,v){
        if(v==='undo'){
          check(g.rewind&&g.steps.length);
          g.rewind--;const last=g.steps.pop();
          for(const i of last.reverse())slide(g,i);
          g.left++;g.used--;g.shifted=[];next(g);return;
        }
        const path=[];
        if(Array.isArray(v)){
          const [op,i]=v,h=g.board.indexOf(g.board.length-1),w=g.mode;
          check(v.length===2&&op==='train'&&g.train&&index(i,g.board.length)&&i!==h);
          const step=i%w===h%w?w:Math.floor(i/w)===Math.floor(h/w)?1:0;
          check(step&&Math.abs(i-h)>step);
          g.train--;
          for(let j=h;j!==i;){j+=Math.sign(i-h)*step;path.push(slide(g,j));}
        }else path.push(slide(g,v));
        g.shifted=path.slice();
        g.steps.push(path);g.steps=g.steps.slice(-3);
        g.left--;g.used++;next(g);
        if(solved(g)){
          if(++g.stage===3)return finish(g,'team',`合力拼好三张照片，共 ${g.used} 步`);
          const carry=Math.min(g.left,Math.ceil(g.budget/4));
          games.puzzle.init(g);g.left+=carry;g.steps=[];g.train+=2;g.shifted=[];
        }else if(!g.left)finish(g,'miss',`已收集 ${g.stage} 张照片，下一站再出发。`);
      }
    };
    return plus;
  }
  return {build,collections,recipes,boosts,goals,award};
})();
