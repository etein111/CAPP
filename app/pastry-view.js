const PastryView=(()=>{
  'use strict';
  // Small hand-drawn sweets. IDs 0–17 keep their old meanings in saved orders.
  const berry='#fc6874',red='#db424a',gold='#ffc54d',bun='#e89746',milk='#fff6dd',choc='#97533f',green='#91c660',mint='#88d4b4',pink='#ffa6be',plum='#ac86d3';
  const path=(d,fill='none',w=2.2,stroke='#6d4236')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const line=(d,color,w=2)=>path(d,'none',w,color);
  const dot=(x,y,r,color,w=0)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#6d4236" stroke-width="${w}"/>`;
  const shine=(x,y)=>dot(x,y,2.1,'#fff7de');
  const leaf=path('M24 12Q24 0 38 5Q35 15 24 12',green);
  const pair=(shape)=>shape+`<g transform="translate(48 0) scale(-1 1)">${shape}</g>`;
  const faces=[
    ['草莓',path('M8 23C4 4 44 3 40 23Q34 43 24 44Q13 41 8 23Z',berry)+path('M23 10Q14 4 10 12L18 14L13 20L24 16L34 20L31 14L39 12Q33 5 26 10L26 4H22Z',green)+line('M15 24l1 2M24 22v2M33 24l-1 2M20 31v2M28 31v2',milk,2.7)],
    ['布丁',path('M13 11Q24 6 35 11L42 36Q24 46 6 36Z',gold)+path('M12 12Q24 5 36 12L38 20Q33 16 30 21T23 21Q18 16 10 20Z',choc)+line('M16 24l-2 8',milk,3)],
    ['奶油蛋糕',path('M5 21L30 10L43 17V39L5 39Z',gold)+line('M6 31H42',berry,5)+path('M5 19L31 9L43 16L43 23Q39 28 34 22H19Q14 31 11 23H5Z',milk)+dot(26,11,6,red,2)+shine(24,9)],
    ['曲奇',path('M41 24A18 18 0 1 1 24 6Q24 15 32 15Q32 24 41 24Z','#f5b058')+[[17,15],[13,26],[26,24],[29,34],[20,35]].map(([x,y])=>dot(x,y,3,'#804233')).join('')],
    ['柠檬',path('M8 35Q2 21 18 11Q26 6 35 10Q43 6 40 16Q45 31 29 38Q21 42 14 39Q5 43 8 35Z','#ffdf40')+line('M14 24Q17 17 24 16',milk,4)+leaf],
    ['甜甜圈',dot(24,26,19,bun,2)+path('M5 26C6 0 42 0 43 26Q42 32 37 28Q34 37 28 34Q23 43 16 32Q9 35 10 28Z',pink)+dot(24,23,6,milk,2)+line('M12 22l3 -3M23 12l4 1M34 20l2 3M21 32l-2 -1',milk,3)],
    ['饭团',path('M17 9Q24 2 31 9L43 30Q47 39 36 41H12Q1 39 5 30Z',milk)+path('M16 41V26H32V41Z','#46615a')+path('M13 24l3 -4M22 16l3 2M30 21l2 1','none',2,'#e7c4a6')],
    ['水蜜桃',leaf+path('M23 15C3 2 -4 31 24 43C55 29 43 5 23 15Z',pink)+line('M23 15Q31 21 26 30','#cd5a72',2.6)+line('M12 22l3 -3',milk,4)],
    ['樱桃',path('M13 31L26 7Q36 16 36 30')+path('M26 9Q19 0 8 11Q18 18 26 9Z',green)+dot(14,32,10,red,2)+dot(34,30,10,berry,2)+shine(11,29)+shine(31,27)],
    ['松饼',[32,25,18].map(y=>path(`M6 ${y}a18 8 0 1 1 36 0v3a18 8 0 0 1 -36 0Z`,y===18?gold:bun)).join('')+path('M8 20Q15 15 24 18T40 20L34 24Q31 40 27 25L16 24Q11 33 10 22Z','#bd6733',0)+path('M15 13L25 8L33 13L24 18Z',milk,1.7)],
    ['纸杯蛋糕',path('M8 23L13 41H35L40 23Z',mint)+line('M17 27l2 10M25 28v10M33 27l-2 10',milk)+path('M7 25Q1 19 12 15Q9 9 22 8Q32 3 34 13Q47 17 40 25Z',pink)+dot(22,7,4,red,2)],
    ['棒棒糖',line('M21 25L39 42',choc,6)+line('M21 25L39 42',milk,2.5)+dot(20,19,16,berry,2)+line('M17 34Q4 23 15 13C27 4 37 23 24 26Q15 28 19 19',milk,3)],
    ['蝴蝶结饼', ['#6d4236','#dd8837'].map((c,i)=>line('M10 35C37 22 36 8 24 23C13 7 4 10 7 24C11 43 36 42 41 24C44 10 34 7 24 23Q18 29 36 35',c,i?5:9)).join('')+line('M7 18v2M41 21v2M23 38h2',milk,2.6)],
    ['橘子',dot(24,26,18,'#ff972f',2)+leaf+line('M12 25Q12 19 17 17',milk,3)+dot(30,33,2,'#d86b21')+dot(34,29,1.5,'#d86b21')],
    ['葡萄',leaf+[[23,37],[17,27],[31,27],[11,17],[24,16],[37,16]].map(([x,y])=>dot(x,y,7,plum,2)+shine(x-2,y-2)).join('')],
    ['牛角包',pair(path('M18 14Q5 12 5 36Q13 38 24 24Z',gold)+path('M17 10Q9 10 9 17L17 30L24 25Z',bun))+path('M14 9Q24 5 34 9L30 26Q24 23 18 26Z',gold)+line('M20 12h7',milk,3)],
    ['巧克力','<g transform="rotate(20 24 24)">'+path('M11 5H37V43H11Z',choc)+line('M24 5V25M12 15H37','#65382d',2.5)+path('M11 27L37 17V43H11Z',red)+line('M12 28L36 19',milk,3)+dot(24,33,4,gold)+'</g>'],
    ['西瓜',path('M24 5L45 34Q24 50 3 34Z',green)+path('M24 5L41 29Q24 42 7 29Z',berry)+path('M18 24v2M24 16v2M29 27v2','none',3)],
    ['冰淇淋',path('M11 21L23 44L36 21Z',bun)+line('M15 24l11 11M32 25l-10 9',gold)+dot(18,18,10,mint,2)+dot(31,19,9,pink,2)+dot(25,10,8,milk,2)+dot(22,7,2,berry)],
    ['奇异果',dot(24,24,19,'#b3d754',3.2)+dot(24,24,7,milk)+Array.from({length:10},(_,i)=>dot(24+11*Math.sin(.628*i),24+11*Math.cos(.628*i),1.5,'#574134')).join('')],
    ['苹果',leaf+line('M19 4L24 16','#704331',3)+path('M24 14C1 3 3 38 16 42Q23 40 30 42C45 42 49 3 24 14Z','#f0533f')+line('M13 23l2 -4',milk,3.5)],
    ['三色团子',line('M7 41L41 7','#6d4236',4)+dot(14,34,9,green,2)+dot(25,23,9,milk,2)+dot(35,13,9,pink,2)+shine(33,10)],
    ['菠萝',path('M18 17L11 7L20 10L23 3L28 10L37 6L31 18Z',green)+path('M10 31Q11 13 24 14Q37 13 38 31Q40 44 24 44Q8 44 10 31Z',gold)+line('M16 23l9 14M24 18l9 13M24 37l9 -14M15 31l10 -13','#ce7538')],
    ['芭菲杯',path('M20 27V41H13V44H35V41H28V27Z',mint)+dot(16,14,10,plum,2)+dot(31,13,9,milk,2)+dot(21,10,5,red,2)+path('M5 17H43Q40 34 24 34Q8 34 5 17Z',pink)+line('M12 22H36',milk,3)],
    ['香蕉',path('M32 10L33 4H39V12Q47 41 11 39Q0 36 7 31Q33 28 32 10Z',gold)+line('M16 34Q33 30 35 22',milk,2.5)],
    ['马卡龙','<g transform="rotate(-24 24 24)">'+path('M6 22Q7 8 24 8Q41 8 42 22V26Q41 40 24 40Q7 40 6 26Z',mint)+path('M5 21H43V27H5Z',milk)+line('M15 16l6 -3',milk,3)+'</g>'],
    ['蓝莓',leaf+dot(19,19,12,'#6576b9',2)+dot(32,29,12,'#7a94d7',2)+dot(14,32,10,'#95abe9',2)+path('M28 26L36 32M30 33L35 25M10 30l7 4M11 35l5 -7')+shine(15,15)],
    ['珍珠奶茶',path('M20 22L30 3H36L25 26Z',berry)+path('M9 14H39L35 43H13Z','#f4bd89')+path('M7 13H41V19H7Z',milk)+[[17,34],[25,37],[31,32],[23,28]].map(([x,y])=>dot(x,y,3,'#644034')).join('')],
    ['雪梨',leaf+path('M24 10C12 10 20 19 11 25C-5 48 53 48 37 25C29 19 36 10 24 10Z','#c3da67')+line('M15 31l3 -4',milk,4)],
    ['苹果派',path('M4 23H44L37 38H11Z',bun)+path('M4 23Q7 9 24 9Q41 9 44 23Z',gold)+line('M14 18l4 -5M23 18l3 -5M32 18l2 -3',choc,3)+line('M8 25H40',milk,3)],
    ['冰棒',path('M20 30H28V40Q24 48 20 40Z',gold)+path('M11 33V16Q12 4 24 4Q36 4 37 16V33Z','#85bfea')+path('M11 24V16Q12 4 24 4Q36 4 37 16V20Q33 29 28 20Q21 12 18 22Q15 28 11 24Z',berry)+shine(18,12)],
    ['糖果','<g transform="rotate(-22 24 24)">'+pair(path('M16 24L4 13V35Z',gold))+dot(24,24,12,plum,2)+line('M18 16l7 17M26 14l6 14',milk,3)+'</g>']
  ];
  const paw=path('M12 32Q13 28 19 23Q24 19 29 23Q36 29 36 33Q36 38 30 37Q24 34 18 37Q11 39 12 32','#fff3d6',0)+pair(dot(11,20,4.2,'#fff3d6')+dot(19,13,4,'#fff3d6'));
  const tools={
    taste:['试吃','翻牌前，自己先看三张，记好位置再盖回。',path('M5 15H37Q37 36 21 36Q5 36 5 15Z',mint)+path('M37 17Q52 19 35 29M3 38H39M17 11Q12 7 18 3M25 11Q20 7 26 3')+dot(21,23,5,milk)],
    scent:['寻香','翻开第一张后，圈出含另一半的两三张牌。只有你能看见提示。',line('M29 29L42 42','#724537',9)+line('M29 29L42 42',bun,4)+dot(19,19,14,'#bce1ee',3)+line('M12 17Q12 13 17 12',milk,3)],
    retry:['续杯','两张不同时，保留第一张，再选一次。',path('M15 13Q39 -1 41 24Q39 45 14 40Q6 36 5 26L12 24Q16 37 29 32Q41 20 25 17L20 18L24 24L6 22L9 5Z',gold)],
    sugar:['双糖','翻牌前押这一对。配对成功额外加 2 分，失配给对手 1 分。',faces[31][1]]
  };
  function icon(shape){
    const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
    node.setAttribute('viewBox','0 0 48 48');node.setAttribute('aria-hidden','true');
    node.innerHTML=shape;return node;
  }
  function render({g,pad,move,playable,me,names,previous,sound,offline}){
    const {el,button}=Tables,[cols]=PastryRules.dimensions(g.mode);
    const missing=g.board.filter(v=>v===-1).length/2,total=g.board.length/2;
    const same=previous?.id===g.id,won=same&&g.board.some((v,i)=>v!==-1&&previous.board[i]===-1);
    const missed=g.open.length===2,shake=missed&&same&&previous.open.length!==2;
    const privatePeek=!!g.peek,player=g.result?me:g.turn;
    if(shake&&playable)navigator.vibrate?.([45,36,65]);
    if(same&&g.used&&g.used!==previous.used)sound?.effect('magic');
    const tray=el('section','ps-tray');pad.append(tray);
    const top=el('div','ps-top');
    const progress=el('strong','ps-count',`${total-missing} / ${total} 对`);
    top.append(progress);
    if(g.plus&&g.target!=null){
      const order=el('span','ps-order','订单');order.append(icon(faces[g.target][1]),' +2');
      order.setAttribute('aria-label',`订单：${faces[g.target][0]}，加 2 分`);top.append(order);
    }
    top.append(el('span','ps-combo',g.result?`最佳连中 ${g.bestCombo||0}`:g.combo?`连中 ${g.combo} 对`:`还差 ${missing} 对`));
    const meter=el('div','ps-track'),fill=el('div');fill.style.width=`${100*(1-missing/total)}%`;meter.append(fill);
    const board=el('div','ps-grid');board.style.setProperty('--ps-w',cols);board.dataset.cols=cols;
    tray.append(top,meter,board);
    g.board.forEach((owner,i)=>{
      const visible=g.tiles[i]!=null,face=visible?faces[g.tiles[i]]:null;
      const hinted=g.hints?.includes(i),claimed=owner!==-1;
      const blocked=!playable||visible||privatePeek||missed||(g.hints&&!hinted);
      const cell=button('',()=>move(i),'ps-card',!!blocked);
      cell.dataset.cell=i;
      const pos=`第 ${Math.floor(i/cols)+1} 行 ${i%cols+1} 列`;
      cell.setAttribute('aria-label',`${pos}，${face?face[0]:hinted?'寻香候选':'未翻开'}${claimed?'，'+names[owner]+' 已收下':''}`);
      const body=el('span','ps-face');body.append(icon(visible?face[1]:paw));cell.append(body);
      if(visible)cell.classList.add('ps-up');
      if(claimed)cell.classList.add('ps-owned','ps-p'+owner);
      if(hinted)cell.classList.add('ps-hint');
      if(g.peek?.includes(i))cell.classList.add('ps-peek');
      if(visible&&same&&previous.tiles[i]==null)body.classList.add('ps-turn');
      if(!visible&&same&&previous.tiles[i]!=null)body.classList.add('ps-shut');
      if(won&&claimed&&previous.board[i]===-1){
        cell.classList.add('ps-win');
        cell.append(el('span','ps-stars','✦ ✧ ✦'));
      }
      if(missed&&g.open.includes(i))cell.classList.add('ps-miss',...(shake?['ps-shake']:[]));
      if(g.hints&&!hinted&&!visible)cell.classList.add('ps-dim');
      board.append(cell);
    });
    const tip=el('div','ps-tip');tip.setAttribute('role','status');tray.append(tip);
    if(g.result){tip.textContent='点心全部收齐啦！';return;}
    const actions=el('div','ps-actions');
    if(privatePeek){
      tip.textContent='试吃时间 · 记住亮起的三张';
      actions.append(button('记住啦，盖回去',()=>move('close'),'ps-go'));
    }else if(missed){
      tip.classList.add('ps-oops');tip.textContent=g.used==='sugar'?'双糖失配 · 对手 +1 分':'味道不同，记住它们的位置吧';
      if(playable){
        if(PastryRules.available(g,me,'retry'))actions.append(button(`续杯 · 重翻第二张 ×${PastryRules.stock(g)[me].retry}`,()=>move('retry'),'ps-again'));
        actions.append(button('盖回去，换人',()=>move('cover'),'ps-go'));
      }
    }else if(won){
      tip.textContent=`配对成功 +${1+g.bonus} ${g.plus?'分':'对'} · 继续翻！`;tip.classList.add('ps-yum');
    }else if(g.hints)tip.textContent='跟着香气，从亮起的牌中选一张';
    else if(g.used==='sugar')tip.textContent='双糖挑战中 · 成功额外 +2，失配对手 +1';
    else if(g.used==='retry')tip.textContent='续杯成功 · 再选一张配对';
    else if(!playable)tip.textContent=`${names[player]}${g.used?'使用了'+tools[g.used][0]:'正在翻牌'}`;
    else tip.textContent=g.open.length?'找找另一份相同的点心':'选一张点心牌 · 每对最多用一件道具';
    if(actions.childElementCount)tray.append(actions);
    if(privatePeek||missed)return;
    const shelf=el('div','ps-shelf'),info=el('div','ps-info');info.hidden=true;
    const stock=PastryRules.stock(g)[me];
    for(const [key,[name,desc,shape]] of Object.entries(tools)){
      if(key==='sugar'&&!g.plus)continue;
      const ready=playable&&PastryRules.available(g,me,key);
      const b=button('',()=>{
        const old=b.getAttribute('aria-pressed')==='true';
        for(const item of shelf.children)item.setAttribute('aria-pressed','false');
        info.hidden=old;if(old)return;
        b.setAttribute('aria-pressed','true');
        const note=el('div','',desc+(!stock[key]?' 次数已用完。':g.used?' 本对已用过道具。':''));
        info.replaceChildren(note);
        if(ready){
          const secret=offline&&['taste','scent'].includes(key);
          info.append(button(secret?'请对方回避后使用':'使用'+name,()=>move(key),'ps-use'));
        }
      },`ps-tool${ready?' ps-ready':''}`);
      b.dataset.tool=key;b.setAttribute('aria-pressed','false');
      b.setAttribute('aria-label',`${name}，还剩 ${stock[key]} 次，${ready?'可用':'查看说明'}`);
      b.append(icon(shape),el('span','',name),el('b','',`×${stock[key]}`));shelf.append(b);
    }
    tray.append(shelf,info);
  }
  return {render};
})();
