const CafeView=(()=>{
  'use strict';
  const {el,button}=Tables;
  const R=CafeRules;
  const coin=n=>n>0?`+${n}`:`${n}`;
  function group(cls,...items){const node=el('div',cls);node.append(...items);return node;}
  const text=(t,cls='')=>el('span',cls,t);
  const hint=t=>el('small','',t);
  const strong=(t,cls='')=>el('strong',cls,t);
  function toggle(label,fn,cls,on){const b=button(label,fn,cls);b.setAttribute('aria-pressed',String(on));return b;}
  function swatch(i){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 76 72');svg.setAttribute('aria-hidden','true');
    const shape=(d,fill,w=2.5)=>{
      const e=document.createElementNS(ns,'path');e.setAttribute('d',d);e.setAttribute('fill',fill);
      e.setAttribute('stroke','#714632');e.setAttribute('stroke-width',w);e.setAttribute('stroke-linejoin','round');e.setAttribute('stroke-linecap','round');svg.append(e);
    };
    const pink='#ef9383',cream='#fff9e3',gold='#ffd06c',mint='#9ed8ba';
    if(i===0){
      shape('M5 45Q4 41 13 39L43 25L71 39Q75 44 66 50L40 63Q34 66 26 61L8 51Q5 49 5 45Z',cream);
      shape('M13 29L44 16L64 26V44L34 56L13 45Z',gold);
      shape('M13 29L44 16L64 26L34 39Z','#ffe991');
      shape('M34 39V55M23 31L50 20M29 35L57 24','none',1.8);
      shape('M38 23Q28 15 36 10Q40 9 41 14Q48 6 50 13Q53 18 38 23Z',pink);
    }else if(i===1){
      shape('M14 29V52H62V29ZM5 17Q10 11 18 11H58Q68 11 71 17L68 22H8Z',cream);
      shape('M7 17H69L72 26Q69 34 60 28Q54 36 46 28Q38 36 30 28Q23 36 16 28Q7 35 4 26Z',pink);
      shape('M9 42H67L63 55H13ZM18 60A5 5 0 1 0 28 60A5 5 0 1 0 18 60M48 60A5 5 0 1 0 58 60A5 5 0 1 0 48 60',mint);
      shape('M22 42Q17 33 25 33Q30 32 31 40Q36 26 43 33Q47 39 43 42Z',gold);
    }else if(i===2){
      shape('M14 17Q13 7 21 7Q31 8 26 22L22 28L30 58Q29 64 24 63L17 30Q12 28 14 17Z',gold);
      shape('M46 7L47 19L52 18L53 7M60 10L58 25L52 31L47 61Q40 65 39 58L46 29L42 22L44 9',mint);
      shape('M39 20L46 33L60 35L50 45L52 59L39 52L26 59L28 45L18 35L32 33Z',gold);
    }else{
      shape('M10 31L36 38L65 30V53L36 63L10 55Z',pink);
      shape('M10 31L38 21L66 30L36 41Z',cream);
      shape('M21 18L42 8L56 24L35 34Z',mint);
      shape('M26 21L38 16M30 25L43 19M35 42V63','none');
      shape('M44 44L62 38V46L44 52Z',gold,1.8);
    }
    return svg;
  }
  function forecast(g,p){
    const day=g.offer,rank=day.cost.map((_,i)=>i).filter(i=>i<R.limits(g).dishes)
      .sort((a,b)=>Number(b===day.hot)-Number(a===day.hot)||demand(day,b)-demand(day,a)||day.cost[a]-day.cost[b]);
    let money=R.available(g,p);const menu=[];
    for(const dish of rank.slice(0,2)){
      const qty=Math.min(menu.length?3:4,Math.floor(money/day.cost[dish]));
      if(qty)menu.push([dish,qty,Math.max(5,day.cost[dish]+3)]);
      money-=qty*day.cost[dish];
    }
    return [menu,0,0];
  }
  const demand=(day,d)=>day.guests.filter(x=>x.dish===d).length;
  function render(ctx){
    const {g,pad,me,names,move,playable,sound,draft={}}=ctx;
    if(!g.bakery)return g.plus?Advanced.draw(ctx):Tables.draw.cafe(ctx);
    const fx=id=>sound?.effect(id);
    const root=group('cf');pad.append(root);
    const {dishes,slots}=R.limits(g),day=g.offer;
    const money=R.available(g,me),capacity=R.capacity(g,me);
    if(g.result){if(!g.reveals[draft.book])draft.book=0;}
    else if(!playable){draft.order=g.mine;draft.book??=-1;}
    else {
      draft.order??=forecast(g,me);
      // One household replay per day on a shared screen. After handing
      // over the phone the second shopkeeper can go straight to planning.
      draft.book??=g.reveals.length&&!(ctx.offline&&g.ready[1-me])?0:-1;
      draft.selected??=draft.order[0][0][0];
      draft.tab??=0;
    }
    function action(t,fn,cls='cf-link',off=false){return button(t,fn,cls,off);}
    function scrollTop(){if(root.getBoundingClientRect().top<62)root.scrollIntoView({block:'start'});}
    function openBook(i){draft.book=i;fx('tick');paint();scrollTop();}
    function guestCard(x){
      const head=strong(R.guests[x.type]);
      const bill=x.source?['','熟客','广告客','团购客'][x.source]+' · 优先按标价购买':`预算 ${R.budget[x.type]} 枚 · ${R.tastes[x.type]}`;
      const detail=group('cf-grow',head,hint(bill));
      const line=x.shop>=0?`${names[x.shop]} · ${R.food[x.dish]} ${x.price} 枚`:x.want===undefined?`想吃${R.food[x.dish]}`:`没买到 · 想吃${R.food[x.want]}`;
      detail.append(text(line,'cf-caption'));
      if(x.shop>=0&&x.want!==x.dish)detail.append(hint('原本想吃'+R.food[x.want]));
      if(x.reason&&(!x.source||x.shop<0))detail.append(hint(x.reason));
      return group('cf-guest',CafeScene.guest(x.type),detail,CafeScene.dish(x.dish));
    }
    function paint(){
      root.replaceChildren();
      const r=g.reveals[draft.book];
      const behind=r||day,visitors=r?r.queue.map(R.unpack):day.guests;
      const bar=group('cf-line',strong(`第 ${r?r.day:g.round} / ${g.count} 天`),text(R.weather[behind.weather],'cf-weather'));
      if(g.reveals.length)bar.append(action(r?'重播营业':'查看账本',()=>{if(r){fx('cook');scene();}else openBook(0);}));
      const stage=group('cf-stage'),popover=group('cf-pop');
      let updateMenu;
      function scene(){
        stage.replaceChildren();popover.replaceChildren();
        updateMenu=CafeScene.render(stage,{g,me,names,sound,day:r?r.day:g.round,weather:behind.weather,
          ownMenu:!r&&playable?draft.order[0]:null,
          levels:r?r.levels:g.level,fans:r?r.fans:g.fans,guests:visitors,menus:r?r.accounts.map(a=>a.menu):null,
          replay:!!r,lot:behind.lot,lotWinner:r?.lotWinner??-1,
          onGuest:i=>{
            if(!visitors[i])return;
            fx('tick');popover.replaceChildren(guestCard(visitors[i]),action('收起',()=>popover.replaceChildren()));
          },
          onBack:()=>popover.replaceChildren(),
          onShop:p=>{
            fx('tick');
            const level=(r?r.levels:g.level)[p],fans=(r?r.fans:g.fans)[p];
            popover.replaceChildren(group('cf-grow',strong(`${names[p]} 的小铺`),hint(`厨房 Lv.${level} · 日产 ${10+2*level} 份 · ${fans} 位熟客`)),action('收起',()=>popover.replaceChildren()));
          }});
      }
      root.append(bar,stage,el('small','cf-hint','点店铺进店 · 点客人看口味'),popover);scene();
      if(r){receipt(r,visitors);return;}
      if(!playable){
        root.append(group('cf-wait',strong('开店单已密封'),hint(`等${names[1-me]}也锁定后，一起揭晓今天的营业情况。`)));
        if(g.mine)root.append(slip(g.mine));
        return;
      }
      root.append(group('cf-head',CafeScene.dish(day.hot),group('cf-grow',strong(`${R.food[day.hot]}热卖`),hint(`${day.guests.length} 位散客 · ${g.fans[me]} 位熟客`)),group('cf-wallet',hint('可用预算'),strong(`${money} 枚`))));
      if(money>R.initial+g.score[me])root.append(hint('小店已开启周转额度，可备货 10 枚，欠款仍计入总利润。'));
      plan(updateMenu);
    }
    function slip([menu,ad,bid]){
      const list=group('cf-slip');
      menu.forEach(([d,n,price])=>list.append(group('cf-line',CafeScene.dish(d),strong(R.food[d],'cf-grow'),text(`${n} 份 × ${price} 枚`))));
      list.append(group('cf-line',text(R.plans[ad]),text(`${R.lots[day.lot]} · ${bid?`出价 ${bid}`:'不竞拍'}`)));
      return list;
    }
    function plan(updateMenu){
      const nav=group('cf-tabs'),page=group('cf-page'),footer=group('cf-footer');
      root.append(nav,page,footer);
      function refresh(){
        const focus=document.activeElement?.dataset?.cf;
        const [menu,ad,bid]=draft.order;
        const {qty,stock,fee,total,full}=R.terms(g,me,day,draft.order);
        const maxBid=Math.max(0,Math.min(15,money-stock-fee));
        nav.replaceChildren();page.replaceChildren();footer.replaceChildren();
        ['菜单','竞价','经营','客人'].forEach((t,i)=>nav.append(toggle(t,()=>{draft.tab=i;fx('tick');refresh();},'cf-tab',i===draft.tab)));
        function update(change,snd='dial'){
          const before=JSON.stringify(menu);
          change();fx(snd);refresh();
          if(before!==JSON.stringify(draft.order[0]))updateMenu?.(draft.order[0]);
        }
        function step(label,n,min,max,set){
          const wrap=group('cf-step');
          for(const k of [-1,1]){
            const name=(k<0?'减少':'增加')+label;
            const btn=action(k<0?'−':'＋',()=>update(()=>set(n+k)),'cf-key',k<0?n<=min:n>=max);
            btn.setAttribute('aria-label',name);btn.dataset.cf=name;
            if(k>0)wrap.append(strong(n));wrap.append(btn);
          }
          return wrap;
        }
        const title=(t,n)=>page.append(group('cf-line',strong(t),hint(n)));
        if(draft.tab===0){
          title(`今日菜单 ${menu.length}/${slots} 款`,`备货 ${qty}/${capacity} 份`);
          const choices=group('cf-choices');
          for(let d=0;d<dishes;d++){
            const item=menu.find(x=>x[0]===d);
            const selected=d===draft.selected;
            const b=toggle('',()=>update(()=>{draft.selected=d;},'tick'),'cf-cake',selected);
            b.append(CafeScene.dish(d),strong(R.food[d]),hint(item?`${item[1]}份 × ${item[2]}枚`:`成本 ${day.cost[d]} 枚`));
            if(d===day.hot||d===day.sale)b.append(text(d===day.hot?'热':'省','cf-flag'));
            if(item)b.classList.add('cf-stocked');
            choices.append(b);
          }
          const d=draft.selected,entry=menu.find(x=>x[0]===d);
          const edit=group('cf-edit');
          edit.append(group('cf-line',strong(R.food[d]),hint(`成本 ${day.cost[d]} · ${demand(day,d)} 人想吃`)));
          if(entry){
            const q=group('cf-control',text('备货 / 份'),step('备货',entry[1],1,capacity-qty+entry[1],v=>entry[1]=v));
            const sell=group('cf-control',text('售价 / 枚'),step('售价',entry[2],3,10,v=>entry[2]=v));
            edit.append(group('cf-split',q,sell));
            const net=entry[2]+g.level[me]-day.cost[d];
            const reach=day.guests.filter(x=>R.budget[x.type]>=entry[2]&&(x.type!==4||x.dish===d)).length;
            const remove=action('下架',()=>update(()=>{menu.splice(menu.indexOf(entry),1);draft.selected=menu[0][0];},'tick'),'cf-link',menu.length<2);
            edit.append(group('cf-line',hint(`单份毛利 ${coin(net)} · ${reach} 位散客买得起`),remove));
          }else{
            const make=n=>[d,n,Math.max(5,day.cost[d]+3)];
            if(menu.length<slots&&qty<capacity)edit.append(action('＋ 上架一份',()=>update(()=>menu.push(make(1)),'cook'),'cf-light'));
            else{
              edit.append(hint('菜单或产量已满，选一款替换并沿用份数。'));
              const alternatives=group('cf-split');
              menu.forEach(([i,n],j)=>alternatives.append(action('替换'+R.food[i],()=>update(()=>menu[j]=make(n),'cook'),'cf-light')));
              edit.append(alternatives);
            }
          }
          page.append(choices,edit,group('cf-line',hint(day.sale<0?'热卖甜点的散客偏好 +2':`「省」为进货特价，成本已减 1`),action('按客流配餐',()=>update(()=>{draft.order[0]=forecast(g,me)[0];draft.selected=draft.order[0][0][0];},'magic'))));
        }else if(draft.tab===1){
          title('今日暗拍','最高出价 15 枚');
          page.append(group('cf-lot',swatch(day.lot),group('cf-grow',strong(R.lots[day.lot]),hint(R.perks[day.lot]))));
          const row=group('cf-line',strong(bid?`出价 ${bid} 枚`:'不参与竞拍'),step('出价',bid,0,maxBid,v=>draft.order[2]=v));
          page.append(row);
          const quick=group('cf-split');
          for(const n of [0,3,6,9,12,15]){
            const b=toggle(n||'弃',()=>update(()=>draft.order[2]=n,'coin'),'cf-light',n===bid);b.disabled=n>maxBid;quick.append(b);
          }
          const priority=g.fans[me]+(ad===1?R.bonus(g,me)[1]:0);
          const value=[`按当前备货，可省 ${Math.min(8,qty)} 枚。`,
            '花车只影响散客，比价时相当于多 2 分偏好。',
            `售罄时多收 ${qty} 枚小费，没卖完按实际销量算。`,
            `熟客与广告客优先。当前备货最多能再接 ${Math.min(4,Math.max(0,qty-priority))} 单团购。`][day.lot];
          page.append(quick,hint('两人一起开标。高价者付款，平价流拍，没拍到不扣钱。'),group('cf-note',strong('这件拍品值多少？'),text(value)));
          if(g.reveals.length){
            const previous=g.reveals.find(r=>r.lot===day.lot);
            const recent=g.reveals.slice(0,3).reverse().map(r=>r.accounts[1-me].bid);
            page.append(group('cf-note',strong(`${names[1-me]}近 ${recent.length} 天出价`),text(recent.join(' → ')+' 枚'),
              hint(previous?`上次竞拍${R.lots[day.lot]}时，对方出价 ${previous.accounts[1-me].bid} 枚。`:'这件拍品首次上场。')));
          }
        }else if(draft.tab===2){
          title(`厨房 Lv.${g.level[me]}`,`每份小费 ${g.level[me]} 枚 · 熟客 ${g.fans[me]}/${R.fanCap(g)}`);
          const plans=group('cf-grid');
          const values=R.bonus(g,me),fees=R.fees(g,me);
          const notes=['今天不额外花钱',`今天多 ${values[1]} 位专属客人`,`明天起多 ${values[2]} 位熟客`,'明天起产量 +2、每份小费 +1'];
          R.plans.forEach((label,i)=>{
            const blocked=i===2&&!values[i]?'熟客已满':i===3&&g.level[me]>=2?'扩建完成':i>=2&&g.round===g.count?'今天是最后一天':'';
            const b=toggle('',()=>update(()=>draft.order[1]=i,'cook'),'cf-plan',ad===i);b.disabled=!!blocked;
            b.append(swatch([0,1,3,2][i]),group('cf-grow',strong(`${label} · ${fees[i]}`),hint(blocked||notes[i])));plans.append(b);
          });
          page.append(plans,hint('熟客、广告客和团购客优先按标价购买；店里有货才成交。余货当晚清空。'));
        }else{
          title('散客名册',`${day.guests.length} 位来逛街`);
          const cards=group('cf-grid');
          R.guests.forEach((t,i)=>{
            const wants=day.guests.filter(x=>x.type===i);
            cards.append(group('cf-guest',CafeScene.guest(i),group('cf-grow',strong(`${t} ×${wants.length}`),hint(`预算 ${R.budget[i]} 枚 · ${R.tastes[i]}`),text(wants.map(x=>R.food[x.dish]).join('、'),'cf-wishes'))));
          });
          const guide=el('details','cf-note');guide.append(el('summary','','客人怎么选店？'),hint('按入场顺序，各买一份预算内的现货。心愿甜点 +4，热卖 +2，橱窗花车 +2，再减售价。学生多减一次售价，白领加熟客数（最多 2），博主买热卖再 +2，情侣每多一款菜单 +1，小朋友只买心愿，美食家再加原始成本减 2。两店同分交替优先，每日轮换先手。'));
          page.append(cards,guide);
        }
        const row=group('cf-line',text(`备货 ${stock} · ${R.plans[ad]} ${fee} · 暗标 ${bid}`),strong(`${total}/${money}`));
        const go=action('密封开店单',()=>move(draft.order),'cf-commit',total>money);
        const summary=group('cf-summary',strong(total>money?`超预算 ${total-money} 枚`:`售罄 ${coin(full-stock-fee)} 枚`),hint(total>money?'减少备货、投资或出价':'未计拍卖 · 天黑清空余货'));
        footer.append(row,group('cf-line',summary,go));
        if(focus)root.querySelector(`[data-cf="${focus}"]`)?.focus({preventScroll:true});
      }
      refresh();
    }
    function receipt(r,visitors){
      const won=r.lotWinner;
      const ticket=group('cf-ticket',strong(`${R.lots[r.lot]} · ${won<0?'流拍':`${names[won]}拍得`}`));
      ticket.append(hint(r.accounts.map((a,p)=>`${names[p]} 出 ${a.bid}`).join(' ／ ')));
      const split=group('cf-split');
      for(const [p,a] of r.accounts.entries()){
        const col=group('cf-column',strong(names[p]),strong(`${coin(a.net)} 枚`,'cf-profit'),hint(`卖出 ${a.sold} 份 · 剩 ${a.unsold} 份`));
        if(a.net<0)col.classList.add('cf-loss');
        split.append(col);
      }
      ticket.append(split);
      const pages=group('cf-line',action('‹ 前一天',()=>openBook(draft.book+1),'cf-link',draft.book===g.reveals.length-1),strong(`第 ${r.day} 天账单`),action('后一天 ›',()=>openBook(draft.book-1),'cf-link',!draft.book));
      root.append(pages,ticket);
      if(!g.result)root.append(action(playable?`筹备第 ${g.round} 天`:'回到今日小铺',()=>openBook(-1),'cf-commit'));
      const sold=visitors.filter(x=>x.shop===me);
      const regular=sold.filter(x=>x.source).length;
      const leftover=r.accounts[me].menu.filter(x=>x.qty>x.sold);
      const review=leftover.length?`余货：${leftover.map(x=>`${R.food[x.dish]} ${x.qty-x.sold} 份`).join('、')}。`:'本店甜点全部售罄。';
      root.append(group('cf-note',strong(`${names[me]}的小铺 · ${regular} 单优先客，${sold.length-regular} 单散客`),hint(review)));
      const line=group('cf-ledger');
      const row=(label,f)=>line.append(group('cf-amount',text(label),...r.accounts.map((a,p)=>strong(f(a,p)))));
      row('收支明细',(_,p)=>names[p]);row('销售额',a=>a.sales);row('小费',a=>coin(a.tips));
      row('备货成本',a=>coin(-a.stock));row('经营投入',a=>coin(-a.fee));row('竞拍支出',a=>coin(-a.paid));
      if(r.lot===0)row('黄油减免',a=>coin(a.discount));
      row('当天净利',a=>coin(a.net));row('累计净利',(a,p)=>coin(r.before[p]+a.net));
      root.append(line);
      const dishes=group('cf-grid');
      for(const [p,a] of r.accounts.entries()){
        const card=group('cf-note',strong(`${names[p]} · ${R.plans[a.ad]}`));
        for(const m of a.menu)card.append(group('cf-item',CafeScene.dish(m.dish),text(R.food[m.dish]),strong(`${m.price} 枚`),text(`售 ${m.sold}/${m.qty}`)));
        dishes.append(card);
      }
      root.append(dishes);
      const miss=visitors.filter(v=>v.shop<0).length;
      const list=el('details','cf-note');list.append(el('summary','',`客人小票 · ${visitors.length} 人到店，${miss} 人空手而归`));
      list.ontoggle=()=>{if(list.open&&list.children.length===1)for(const v of visitors)list.append(guestCard(v));};
      root.append(list);
      if(g.reveals.length>1){
        const graph=group('cf-note',strong('累计利润走势'));
        const records=g.reveals.slice().reverse(),values=records.map(r=>r.accounts.map((a,p)=>a.net+r.before[p]));
        const min=Math.min(0,...values.flat()),max=Math.max(1,...values.flat());
        const chart=group('cf-chart');
        for(const [i,amounts] of values.entries()){
          const b=action('',()=>openBook(records.length-1-i),'cf-bars');
          b.setAttribute('aria-label',`第 ${i+1} 天，累计净利润 ${amounts.join(' 比 ')}`);
          amounts.forEach((n,p)=>{
            const bar=el('i',`cf-bar${p}`);
            bar.style.bottom=`${100*(Math.min(n,0)-min)/(max-min)}%`;
            bar.style.height=`${100*Math.abs(n)/(max-min)}%`;b.append(bar);
          });
          b.append(text(i+1));chart.append(b);
        }
        chart.style.setProperty('--cf-zero',`${100*(max/(max-min))}%`);
        graph.append(chart,hint(`第几天 · ${names[0]}（珊瑚）／ ${names[1]}（薄荷）`));
        root.append(graph);
      }
    }
    paint();
    if(ctx.previous && !g.result && ctx.previous.round!==g.round){
      requestAnimationFrame(()=>{if(root.isConnected)scrollTop();});
    }
  }
  return {render};
})();
