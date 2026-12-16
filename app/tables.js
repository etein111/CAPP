// Each table receives only the current player's public view. All moves are
// sent back through the same reducer, including on a single shared phone.
const Tables = (() => {
  const catalog={
    market:['爪印商街','经营','逛海岛、海底、太空和秘境，开店抽奇遇。','15–50','两人各带 1200 枚出发，每天各走一次。投两颗骰子，按总点数走，或用慢行券只走一颗。经过小窝领 200 和一张券。停在金色问号或蓝色星月格才可抽卡，路过不抽。两种牌各 16 张，抽完重新洗牌。部分事件由对方选择，移动卡会继续结算终点。重掷券可在选路线前重投两颗骰子。买下空铺或让对方起拍，竞价每次至少加 10，弃权即成交。每回合可在掷骰前、买地时或自家店停留时升级一家店；抵押、降级不限次。两家同区营业店租金加 25%，三家加 60%。六类店各有五级外观，三级解锁行业收益，五级翻倍。升五级需另一家同区或同行业店铺营业。缺钱可按六折降级，再抵押一级店换半价现金，赎回另付一成，抵押期免租。清算仍不够付账才会破产。到期比现金加原价及建设成本，减赎回款。'],
    sketch:['你画我猜','合作','画一笔，猜猜我的心思','3–5','两人轮流当画手，每幅可以换一次题。画好后交给对方，只提示类别与字数，每幅最多猜三次。猜中至少一半就一起过关！'],
    gomoku:['五子棋','棋盘','执子落盘，五颗成线','5–10','先手执黑，轮流点棋盘交叉处落子。横、竖、斜方向先连成五子或更多就赢，无禁手。下一局换人先手。'],
    cafe:['甜品小铺','经营','比比谁是甜品掌柜','3–5','每天开店前，双方秘密定产量和售价。每份成本 2，客人优先买低价，同价轮流分配；一家售罄后去另一家。当天剩货不留到明天，累计净利润高者获胜。'],
    quiz:['心有灵犀','合作','交换答案，看默契','2–4','分别选出最想要的答案，两人都选好才揭晓。超过一半的问题心意相通就过关。答案没有对错。'],
    four:['四子落落','棋盘','从上面投入彩色棋子','2–5','点任意一列，棋子会落到最低的空位。横、竖或斜线先连四子获胜，填满未连成则平局。'],
    auction:['暗拍市集','经营','秘密投标，舍小争大','3–4','各有 1 点至总轮数的出价牌，每张只能用一次。出价高者拿走本轮藏品分数。同价则分数滚入下一轮，末轮同价流拍。最后比总分。'],
    memory:['点心翻翻乐','益智','找到两份一样的点心','3–6','每次翻两张，相同就收下并继续翻。不同则记住位置，点「盖回去」后换人。找到全部配对后比谁配得多。'],
    reversi:['黑白棋','棋盘','夹住棋子，翻转局势','4–8','在小圆点处落子，夹在新子和己方棋子之间的对方棋子会翻面，八个方向均有效。无处可下时自动让行，双方都不能走时棋多者赢。'],
    code:['密码小锁','益智','看线索，破解数字密码','3–6','轮流猜一组不重复的数字，可用 0 开头。A 代表数字和位置都对，B 代表数字对而位置错。参考双方线索，先猜中者赢，位数每增加一位多四次机会。'],
    puzzle:['小窝拼图','合作','一人一步，拼好合照','3–6','点空位上下左右相邻的拼片将它移入空位，轮流移动。在限定步数内还原小窝全景即可，最后一块会自动补上。可对照原图和角标。'],
    boxes:['围个小院','棋盘','画一条边，多圈一格','3–5','点相邻两点间的虚线添一条边。谁补上第四条边，谁就占下小院并再走一步。所有院子围好后比总数。'],
    snacks:['最后一块','益智','留一块饼干给对方','1–2','轮流拿 1～3 块饼干，每人另有一次拿 4 块的机会。拿到最后一块就输，记得把洗盘子的活儿留给对方。'],
    rps:['猫狗猜拳','益智','猜猜谁更懂谁','1–2','石头赢剪刀，剪刀赢布，布赢石头。各自锁定后一起揭晓，赢一回合得一分，平手都不得分。所有回合后比总分。'],
    mine:['爪爪淘金队','合作','看准时机下钩，一起挖宝或比拼身手','4–15','看准摆钩方向，轻点矿洞或「出钩」，也可切到手动瞄准。两人轮流，每层各有 5 钩，等人不扣次数。连续捞到珍宝有加分，捞钥匙或买开锁器能开宝箱。轮到你就能进补给铺买道具，购物不扣钩。每层集齐委托里的两种矿物，合作各得 2 币，竞赛独得 3 币。']
  };
  function el(tag,cls='',text='') {
    const n=document.createElement(tag);if(cls)n.className=cls;if(text!=='')n.textContent=text;return n;
  }
  function button(text,action,cls='',disabled=false) {
    const b=el('button',cls,text);b.type='button';b.disabled=disabled;b.onclick=action;return b;
  }
  function pet(p) {
    const img=petAvatar(p?'dog':'cat');img.className='a-pet';return img;
  }
  const many=n=>Array.from({length:n},(_,i)=>i);
  const line=t=>el('div','a-tip',t);
  const row=(...children)=>{const r=el('div','a-row');r.append(...children);return r;};
  const label=(n,t)=>{n.setAttribute('aria-label',t);return n;};
  const hands=['✊','✋','✌️'];
  const tiles=['🍓','🍮','🍰','🍪','🍋','🍩','🍙','🍑','🍒','🥞','🧁','🍭','🥨','🍊','🍇','🥐','🍫','🍉'];
  function boards({g,move,pad,playable,names}) {
    const game=g.kind, width=g.mode;
    const grid=el('div',`a-grid a-${game}`);grid.style.setProperty('--cols',width);
    if(game==='puzzle') {
      const ref=el('img','a-reference');ref.src='apartment.webp';ref.alt='小窝拼图原图';
      const reference=el('details','a-reference-wrap');reference.append(el('summary','','查看原图'),ref);
      pad.append(row(line(`还可以移动 ${g.left} 步`),reference));
    }
    if(game==='four') for(const col of many(width)) {
      grid.append(label(button('↓',()=>move(col),'a-drop',!playable||g.board[col]!==-1),`投入第 ${col+1} 列`));
    }
    // A second tap or explicit confirmation avoids accidental moves on 15/19 lines.
    let aim=-1;
    if(game==='gomoku' && width>13 && playable){
      const confirm=button('确认落子',()=>move(aim),'a-primary',true),where=line('点棋盘选位置');
      grid.addEventListener('click',e=>{
        const cell=e.target.closest('button');if(!cell||cell.disabled)return;
        const index=Array.from(grid.children).indexOf(cell);
        if(index===aim){move(aim);return;}
        if(aim>=0)grid.children[aim].classList.remove('aim');
        aim=index;cell.classList.add('aim');confirm.disabled=false;
        where.textContent=`第 ${Math.floor(aim/width)+1} 行 ${aim%width+1} 列`;
      });
      pad.append(row(where,confirm));
    }
    let entries=g.board;
    if(game==='puzzle' && g.result?.winner==='team')entries=many(g.board.length);
    entries.forEach((v,i)=>{
      const pos=`第 ${Math.floor(i/width)+1} 行 ${i%width+1} 列`;
      const b=button('',()=>move(i),'a-cell',!playable);
      if(game==='gomoku' && width>13)b.onclick=null;
      if(game==='puzzle') {
        if(v===g.board.length-1 && !g.result) b.classList.add('hole');
        else {
          b.style.backgroundPosition=`${v%width*100/(width-1)}% ${Math.floor(v/width)*100/(width-1)}%`;
          if(!g.result)b.append(el('span','',v+1));
        }
        b.disabled ||= !Arcade.neighbors(g.board.indexOf(g.board.length-1),width).includes(i);
        label(b,v===g.board.length-1?'空位':`移动第 ${v+1} 块`);
      } else if(game==='memory') {
        const shown=g.tiles[i]!==null;
        b.textContent=shown?tiles[g.tiles[i]]:'✿';
        b.classList.add(shown?'up':'back',`p${v}`);
        b.disabled ||= shown||g.open.length===2;
        label(b,shown?`${pos} ${b.textContent}`:`翻开第 ${i+1} 张`);
      } else {
        b.disabled ||= game==='four'?g.board[i%width]!==-1:v!==-1;
        if(game==='four') {b.onclick=()=>move(i%width);b.tabIndex=-1;}
        if(game==='reversi') {
          b.disabled ||= !g.legal.includes(i);
          if(!b.disabled)b.classList.add('legal');
        }
        label(b,`${pos}${v===-1?'':` · ${names[v]}`}`);
        if(game==='gomoku' && [3,width-4].includes(i%width) && [3,width-4].includes(Math.floor(i/width)) || game==='gomoku' && i===Math.floor(width*width/2)) b.classList.add('star-point');
        if(v!==-1)b.append(el('i',`a-stone p${v}`));
        if(g.line?.includes(i))b.classList.add('win');
      }
      if(g.last===i)b.classList.add('last');
      if(g.flipped?.includes(i))b.classList.add('turned');
      b.style.setProperty('--drop',-(Math.floor(i/width)+1)*116+'%');
      grid.append(b);
    });
    pad.append(grid);
    if(game==='reversi' && g.pass && !g.result)pad.append(line('对方无处可落，继续下。'));
    if(game==='memory' && g.open.length===2)pad.append(button('盖回去，换对方翻',()=>move('cover'),'a-primary',!playable));
  }
  function boxes({g,move,pad,playable,names}) {
    const w=g.mode,n=2*w+1,grid=el('div','a-dots');
    grid.style.gridTemplateColumns=grid.style.gridTemplateRows=`repeat(${w}, ${38/w}% 1fr) ${38/w}%`;
    for(const i of many(n*n)) {
      const r=Math.floor(i/n),c=i%n;
      if(r%2 && c%2) {
        const p=g.board[Math.floor(r/2)*w+Math.floor(c/2)], plot=el('div',`a-yard p${p}`);
        if(p!==-1)plot.append(pet(p));
        else if(g.weights)plot.append(el('b','',g.weights[Math.floor(r/2)*w+Math.floor(c/2)]+'✿'));
        grid.append(plot);
      } else if(r%2 || c%2) {
        const j=r%2?w*(w+1)+Math.floor(r/2)*(w+1)+c/2:r/2*w+Math.floor(c/2);
        const p=g.edges[j];
        grid.append(label(button('',()=>move(j),`a-edge ${r%2?'vertical':''} p${p}`,!playable||p!==-1),`${r%2?'竖':'横'}边 ${j+1}${p===-1?'':names[p]}`));
      } else grid.append(el('i','a-dot'));
    }
    pad.append(grid,line('点虚线围小院，封口后可以再画一条。'));
  }
  function snacks({g,move,pad,playable}) {
    pad.append(el('h3','',`一共还剩 ${g.left} 块`));
    g.piles.forEach((count,j)=>{
      const pile=el('div','a-pile',count?'🍪'.repeat(count):'空盘子');pad.append(pile);
      if(!g.result && count)pad.append(row(...[1,2,3,4].map(n=>button(n===4?'加量 4':`拿 ${n}`,()=>move(g.mode===1?n:[j,n]),'a-choice',!playable||n>count||n===4&&!g.boost[g.turn]))));
    });
    pad.append(line(`${g.took?`上一次拿了 ${g.took} 块。`:''}吃到最后一块就输！`));
  }
  function guessForm(move,code) {
    const f=el('form','a-row'),input=el('input','a-field');
    input.placeholder=code?`输入 ${code} 位数字`:'写下你的答案';input.maxLength=code||20;input.autocomplete='off';input.required=true;
    if(code) {input.inputMode='numeric';input.pattern=`[0-9]{${code}}`;}
    label(input,code?`${code} 位密码`:'猜画答案');
    const send=button('猜一猜',null,'a-primary');send.type='submit';f.append(input,send);
    f.onsubmit=e=>{e.preventDefault();move(input.value);};return f;
  }
  function code({g,move,pad,names,playable}) {
    pad.append(el('h3','',`🔒  ${g.tries.length} / ${g.limit} 次`),line(`${g.mode} 位不重复数字 · A 数字位置全对，B 数字对位置错。`));
    if(playable)pad.append(guessForm(move,g.mode));
    for(const t of [...g.tries].reverse())pad.append(row(el('small','',names[t.p]),el('b','a-digits',t.value),el('strong','',`${t.a} A　${t.b} B`)));
  }
  function scene(g){
    const stage=el('div',`a-scene scene-${g.kind}`),art=el('i','a-icon');
    const i=Object.keys(catalog).indexOf(g.kind);
    art.style.backgroundPosition=`${i%4*100/3}% ${Math.floor(i/4)*100/3}%`;
    stage.append(pet(0),art,pet(1));
    if(g.kind==='cafe'){
      const shelf=el('div','a-shelf');
      for(let i=0;i<g.offer;i++)shelf.append(el('i','a-pastry'));
      stage.append(shelf);
    }
    return stage;
  }
  function sealed({g,me,move,pad,playable,draft,names}) {
    const title={rps:'这次出什么？',auction:`本轮藏品值 ${(g.offer||0)+g.carry} 分`,quiz:g.offer?.[0],cafe:`今天有 ${g.offer} 位客人`};
    if(!g.result) {
      pad.append(scene(g),el('div','a-round',`第 ${g.round} / ${g.count} ${g.kind==='cafe'?'天':'轮'}`),el('h3','',title[g.kind]));
      if(!playable) pad.append(line('选择已锁定，双方都选好后自动揭晓。'));
      else if(g.kind==='rps') {
        pad.append(row(...hands.map((symbol,i)=>{
          const b=button(Arcade.hands[i],()=>move(i),'a-choice');b.prepend(el('span','a-hand',symbol));return b;
        })));
      } else if(g.kind==='quiz') {
        for(const [i,ans] of g.offer.slice(1).entries())pad.append(button(ans,()=>move(i),'a-choice a-wide'));
      } else if(g.kind==='auction') {
        pad.append(line('出过的牌不能再用。同价时，藏品分数滚到下一轮。'));
        pad.append(row(...g.hands[me].map(n=>button(n,()=>move(n),'a-choice a-bid'))));
      } else {
        const long=g.count===8,order=draft.order ||=(long?[4,4,0]:[4,4]);
        if(long)pad.append(line(`你的熟客 ${g.fans[me]} 位 · 对方 ${g.fans[1-me]} 位`));
        pad.append(line('成本每份 2 枚，先买低价，同价平分。剩货也要付成本。'));
        const profit=line('');
        const estimate=()=>{
          const cost=order[0]*2+[0,4,6][order[2]||0];
          profit.textContent=`花费 ${cost} 枚 · 售罄净赚 ${order[0]*order[1]-cost} 枚`;
        };
        for(const [j,opts] of (long?[[2,4,6,8,10],[3,4,5],[0,1,2]]:[[2,4,6],[3,4,5]]).entries()) {
          const r=row(el('b','',['备货','定价','推广'][j]));
          for(const n of opts) {
            const b=button(j===2?['不投','广告','试吃'][n]:n+(j?' 枚':' 份'),()=>{
              order[j]=n;
              for(const item of r.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item===b));
              estimate();
            },'a-choice');
            b.setAttribute('aria-pressed',String(n===order[j]));r.append(b);
          }
          pad.append(r);
        }
        estimate();pad.append(profit,button('锁定今天的计划',()=>move(order),'a-primary'));
      }
    }
    if(g.reveals.length) {
      const recap=el('div','a-recap');recap.append(el('b','',`回合记录 · ${names[0]} / ${names[1]}`));
      for(const r of g.reveals) {
        if(g.kind==='cafe')recap.append(el('div','',r.picks.map(([n,price,k])=>`${n} 份 × ${price} 枚${['',' 广告',' 试吃'][k]||''}`).join(' / ')));
        recap.append(el('div','',r.text));
      }
      pad.append(recap);
    }
  }
  const inks=['#56382e','#dc5b51','#ed9c2a','#49885d','#457cb2','#fffdf6'];
  function sketch({g,pad,move,playable,draft,sound}) {
    const drawing=g.phase==='draw' && playable;
    pad.append(line(`第 ${Math.min(g.rounds.length+(g.phase==='swap'?0:1),g.mode)} / ${g.mode} 幅 · ${g.category} · ${g.length} 个字`));
    if(g.phase==='draw' && !drawing) {pad.append(el('h3','','画手正在创作，画好就能看啦。'));return;}
    if(drawing){const prompt=row(el('h3','',`请画：${g.word}`));
      if(g.reroll && !draft.strokes?.length)prompt.append(button('换个题目',()=>move('reroll'),'a-plain a-reroll'));
      pad.append(prompt);
    }
    const canvas=label(el('canvas','a-paper'),'你画我猜画布');canvas.width=canvas.height=600;
    const ctx=canvas.getContext('2d');
    const strokes=drawing?(draft.strokes ||= []):g.strokes;
    function paint(limit=strokes.length) {
      ctx.fillStyle=inks[5];ctx.fillRect(0,0,600,600);ctx.lineJoin=ctx.lineCap='round';
      for(const [ink,size,x,y,...points] of strokes.slice(0,limit)) {
        ctx.strokeStyle=inks[ink];ctx.lineWidth=[5,11,24][size];
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+.1,y);
        for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
        ctx.stroke();
      }
    }
    paint();pad.append(canvas);
    if(!drawing && strokes.length>1){
      const replay=button('回放画笔',()=>{
        const start=performance.now();replay.disabled=true;
        function frame(now){
          if(!canvas.isConnected)return;
          const count=Math.ceil((now-start)/Math.min(380,4500/strokes.length));
          paint(count);
          if(count<strokes.length)requestAnimationFrame(frame);else replay.disabled=false;
        }
        requestAnimationFrame(frame);
      },'a-plain');pad.append(replay);
    }
    if(drawing) {
      let ink=0,size=1,active=null;const redo=[];
      const submit=button('画好了，交给对方',()=>move(strokes),'a-primary',!strokes.length);
      const counter=line('');
      function update() {
        const reroll=pad.querySelector('.a-reroll');if(reroll)reroll.hidden=!!strokes.length;
        submit.disabled=!strokes.length;counter.textContent=strokes.length>=100?'画满 100 笔啦，可以撤销或提交。':`${strokes.length} / 100 笔`;paint();
      }
      const point=e=>{
        const rect=canvas.getBoundingClientRect();
        return [e.clientX-rect.left,e.clientY-rect.top].map(n=>Math.min(600,Math.max(0,Math.round(n*600/rect.width))));
      };
      canvas.classList.add('drawing');
      canvas.onpointerdown=e=>{
        if(active!==null||strokes.length>=100)return;
        canvas.setPointerCapture(e.pointerId);active=e.pointerId;
        sound?.effect('brush');
        redo.length=0;strokes.push([ink,size,...point(e)]);update();
      };
      canvas.onpointermove=e=>{
        if(active!==e.pointerId)return;
        const path=strokes[strokes.length-1],xy=point(e);
        if(path.length>=402) {if(strokes.length>=100)return;strokes.push([ink,size,...path.slice(-2),...xy]);update();}
        else {path.push(...xy);paint();}
      };
      canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{active=null;};
      const palette=row();
      for(const [i,color] of inks.entries()) {
        const b=label(button(i===5?'擦':'',()=>{
          ink=i;for(const b2 of palette.children)b2.setAttribute('aria-pressed',String(b2===b));
        },'a-ink'),['棕色','红色','橙色','绿色','蓝色','橡皮擦'][i]);
        b.style.setProperty('--ink',color);b.setAttribute('aria-pressed',String(!i));palette.append(b);
      }
      const pen=button('中笔',()=>{size=(size+1)%3;pen.textContent=['细笔','中笔','粗笔'][size];},'a-plain');
      pad.append(palette,row(pen,button('撤销',()=>{if(strokes.length)redo.push(strokes.pop());update();},'a-plain'),button('重做',()=>{if(redo.length)strokes.push(redo.pop());update();},'a-plain'),counter),submit);update();
    } else if(g.phase==='guess') {
      pad.append(line(`已经猜了 ${g.guesses.length} / 3 次　${g.guesses.join('、')}`));
      if(playable)pad.append(guessForm(move,false));else pad.append(line('等对方猜一猜…'));
    } else {
      pad.append(line(`答案是「${g.word}」· ${g.rounds.at(-1).hit?'猜中啦！':'差一点点'}`));
      if(playable)pad.append(button('交换角色，换我画',()=>move('next'),'a-primary'));
    }
  }
  const draw={gomoku:boards,four:boards,reversi:boards,puzzle:boards,memory:boards,
    sketch,boxes,code,snacks,rps:sealed,quiz:sealed,auction:sealed,cafe:sealed};
  return {catalog,draw,el,button,row,line,pet,tiles};
})();
