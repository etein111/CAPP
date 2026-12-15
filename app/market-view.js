// Painted vector models are assembled from the plot's district, type and level.
// Geometry is reused for the map miniatures and the rotatable close-up.
(()=>{
  'use strict';
  const {el,button,pet,line,row}=Tables;
  const {map,districts,levels,colors,rent,owned,open,letters,district,upgrade,locked,refund,redeem}=Market;
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const at=i=>i<11?[i,0]:i<21?[10,i-10]:i<31?[30-i,10]:[0,40-i];
  const pct=n=>`${(n+.5)*100/11}%`;
  const point=i=>({left:pct(at(i)[0]),top:pct(at(i)[1])});
  const venues={
    card:'<rect x="25" y="43" width="70" height="51" rx="9" fill="#fff2c9"/><path d="M26 49l34 27 34-27M31 89l21-20m17 0 20 20" fill="none"/><path d="M60 64c-15-17-30 4 0 18 30-14 15-35 0-18" fill="#ec826a"/>',
    train:'<path d="M26 106l22-26m44 26L71 80m-39 20h56"/><rect x="29" y="22" width="62" height="69" rx="14" fill="#83c1b7"/><rect x="36" y="34" width="48" height="28" rx="5" fill="#f7fbdf"/><path d="M60 35v27m-7-45h14"/><circle cx="43" cy="76" r="6" fill="#ffce66"/><circle cx="76" cy="76" r="6" fill="#ffce66"/>',
    fair:'<path d="M24 95l4-47h64l5 47Z" fill="#f3b66e"/><path d="M47 95l13-44 13 44M14 54L60 22l46 32Q59 65 14 54" fill="#ffedcb"/><path d="M36 56l24-34 24 34Z" fill="#e87965"/><path d="M60 23V6l22 6-22 7" fill="#d88968"/>',
    gift:'<rect x="25" y="46" width="70" height="51" rx="7" fill="#ffdda5"/><rect x="19" y="40" width="82" height="18" rx="5" fill="#f1967f"/><path d="M54 97V39h12v58Z M60 39C14 39 29-3 60 39 91-3 106 39 60 39" fill="#df6856"/>',
    tax:'<path d="M34 94V41m52 53V41M21 94h78M15 40l44-24 46 24Z" fill="#ef9e7f"/><path d="M48 90V45h24v45Z" fill="#b0cfd9"/><circle cx="60" cy="29" r="6" fill="#fbd264"/>',
    home:'<path d="M24 94V53l36-35 37 35v41Z" fill="#fff1cf"/><path d="M13 54l47-46 47 46-9 9-38-38-39 38Z" fill="#dc7862"/><path d="M48 94V75a12 12 0 0 1 24 0v19" fill="#77b4ac"/><path d="M60 45c-11-12-23 4 0 15 23-11 11-27 0-15" fill="#e98479"/>'
  };
  function model(t,level,large=false){
    const wrap=el('span','m-model'),color=colors[t.d]||'#eda167';
    const size=large?2.3:4.4;
    let body=venues[t.kind]||'';
    if(t.kind==='shop'){
      // An isometric plinth, repeated bays, coloured sunblind and district roof.
      const h=level===0?0:[0,0,11,22,36,49][level];
      const roof=61-h;
      const awning=`<g transform="translate(0 ${-h})"><path d="M21 61l49 16 30-17-51-14Z" fill="${color}"/><path d="M21 61l-7 12 52 17 4-13Z" fill="${color}"/><path d="M70 77l-4 13 39-20-5-10Z" fill="${color}"/><path d="M26 77l5-12 9 3-5 12m13 4 4-12 9 3-5 12m23-4 3-12 9-5-2 12" fill="#fff3d8" stroke="none"/></g>`;
      body=`<path d="M20 93l49 17 32-17V${roof}L51 ${roof-14} 20 ${roof}Z" fill="#fff1cb"/><path d="M69 110l32-17V${roof}L69 ${roof+16}Z" fill="#e7b478"/>
        <path d="M27 95V78l16 6v17m10 3V88l10 4v15m14-6V87l15-8v14Z" fill="#80b8bd"/><path d="M34 81v12m48-9v8" stroke="#fff4dc"/>`;
      for(let dy=0;dy<h-5;dy+=12)body+=`<path d="M26 ${66-dy}l37 12v7L26 ${73-dy}Z M74 ${79-dy}l21-12v7L74 ${86-dy}Z" fill="#9bd3cb"/><path d="M38 ${71-dy}v6m12-2v6m34-7v5"/>`;
      if(level>1)body+=`<g transform="translate(0 ${-h})"><path d="M15 59l17-19 49 13-12 25Z" fill="${color}"/><path d="M32 40l30-11 46 13-27 11Z" fill="#ffe9ba"/><path d="M69 78l12-25 27-11-5 19Z" fill="${color}"/><path d="M28 54l7-8 36 10" fill="none" stroke="#ffffff" opacity=".55"/></g>`;
      else body+=awning;
      if(level===0)body+=`<path d="M43 49V24h33v26Z" fill="#fff7df"/><path d="M52 36h15m-7-7v15" stroke="#799955"/>`;
      if(level===1)body+=`<ellipse cx="58" cy="44" rx="20" ry="14" fill="#fff8d9"/><path d="M53 46l6-6 6 6" fill="none"/>`;
      if(level===3)body+='<path d="M44 22V6l16 5-16 7" fill="#df725a"/>';
      if(level===5)body+='<path d="M61-46l6 13 15 2-11 10 2 14-12-7-13 7 2-14-11-10 15-2Z" fill="#ffd456"/>';
    }
    // Only bundled geometric constants and numeric level data enter this SVG.
    const top=level>=4?level===5?-51:-14:0;
    wrap.innerHTML=`<svg aria-hidden="true" viewBox="-2 ${top} 124 ${120-top}" xmlns="http://www.w3.org/2000/svg"><g stroke="#79523d" stroke-width="${size}" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="60" cy="98" rx="53" ry="16" fill="#75563a" opacity=".2" stroke="none"/>${body}</g></svg>`;
    return wrap;
  }
  function die(n){
    const die=el('span','m-die');die.setAttribute('aria-label',`${n} 点`);
    for(const slot of [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n-1]){
      const dot=el('i');dot.style.gridArea=`${1+Math.floor(slot/3)}/${1+slot%3}`;die.append(dot);
    }
    return die;
  }
  let ui={};
  Tables.draw.market=({g,move,pad,names,playable,me})=>{
    const p=g.actor,here=g.pos[p],target=g.pos[g.turn];
    if(ui.id!==g.id)ui={id:g.id,trip:g.trip,roll:g.rollNo};
    const traveling=ui.trip!==g.trip&&!reduce();
    const rolling=ui.roll!==g.rollNo&&!reduce();
    const fresh=ui.step!==g.step||ui.phase!==g.phase||ui.trip!==g.trip;
    if(fresh){ui.focus=g.phase==='roll' && g.travel?g.pos[g.travel.p]:here;ui.panel=g.phase==='debt'?'assets':'map';}
    Object.assign(ui,{trip:g.trip,roll:g.rollNo,step:g.step,phase:g.phase});
    const canManage=playable&&['roll','buy','rest','debt'].includes(g.phase);
    const area=el('div','m-window'),island=el('div','m-island'),park=el('div','m-park');
    const date=el('b','m-day',`第 ${Math.ceil(g.step/2)} / ${g.days} 天`);
    const inspect=el('div','m-preview'),caption=el('div','m-caption');
    const dice=el('div',`m-dice${rolling?' rolling':''}`);
    for(const number of g.dice.length?g.dice:[1,6])dice.append(die(number));
    park.append(date,inspect,caption,dice);island.append(park);area.append(island);
    const panel=el('div','m-panel'),actions=el('div','m-actions');
    const act=(title,v,cls='a-primary',blocked=false)=>button(title,()=>move(v),cls,!playable||blocked);
    const alt=(title,v,blocked)=>act(title,v,'a-choice',blocked);
    const zoom=button(ui.zoom?'全景':'放大地图',()=>{ui.zoom=!ui.zoom;setZoom();},'a-plain');
    function center(i){
      if(!ui.zoom)return;
      const [x,y]=at(i);
      area.scrollLeft=(x+.5)*island.offsetWidth/11-area.clientWidth/2;
      area.scrollTop=(y+.5)*island.offsetHeight/11-area.clientHeight/2;
    }
    function setZoom(){area.classList.toggle('zoom',!!ui.zoom);zoom.textContent=ui.zoom?'全景':'放大地图';center(ui.focus);}
    const buttons=[];
    function select(i,detail=true){
      const t=map[i],owner=g.owner[i],lv=g.level[i];ui.focus=i;
      buttons.forEach((b,j)=>b.classList.toggle('selected',i===j));
      const previewModel=t.kind==='shop'?shopModel(t,lv):null;
      inspect.replaceChildren(previewModel?.canvas||model(t,lv,true));
      caption.replaceChildren(el('strong','',t.name),el('small','',t.kind==='shop'?`${districts[t.d]} · ${g.lien[i]?'抵押中':levels[lv]} · ${lv?'租 '+rent(g,i):'价 '+t.price}`:'沿岛漫游 · '+(i+1)+' 号'));
      if(!detail)return;
      ui.panel='detail';panel.replaceChildren();
      const head=row(el('strong','',`${i+1} · ${t.name}`),button('收起',()=>{ui.panel='map';panel.replaceChildren();},'a-plain'));
      panel.append(head);
      if(t.kind!=='shop'){panel.append(line(t.desc));return;}
      const models=el('div','m-tiers'),display=el('div','m-showroom');
      const exhibit=shopModel(t,lv,true),lighting=button('看夜景',()=>{
        const dark=display.classList.toggle('dusk');exhibit.lights(dark);lighting.textContent=dark?'看白天':'看夜景';
      },'a-plain');
      const summary=el('strong','',levels[lv]+' · '+t.name);
      display.append(exhibit.canvas,summary,lighting,el('span','','左右拖动旋转'));
      function switchLevel(l){
        previewModel.setLevel(l);exhibit.setLevel(l);summary.textContent=levels[l]+' · '+t.name;
        caption.textContent=`${t.name} · ${levels[l]}预览`;
        Array.from(models.children).forEach((b,j)=>b.classList.toggle('live',j===l-1));
      }
      for(let l=1;l<=5;l++){
        const preview=button('',()=>switchLevel(l),l===lv?'live':'');
        preview.append(model(t,l,true),el('small','',levels[l]),el('b','',rent({...g,lien:[]},i,l)));models.append(preview);
      }
      panel.append(line(`${districts[t.d]} · ${owner===-1?'待售':names[owner]+'经营'} · 原价 ${t.price} · 每级 ${t.build}`),models,line('点建筑预览 · 下方是含当前街区加成的营业租金'));
      if(owner===-1){panel.append(display);return;}
      panel.append(line(g.lien[i]?`抵押停业中 · 赎回价 ${redeem(i)}`:`同区营业 ${district(g,i)}/3 家 · 租金加成 ${[0,0,25,60][district(g,i)]}%`));
      if(!canManage||owner!==me){panel.append(display);return;}
      const ops=row(),debt=g.phase==='debt';
      if(g.lien[i])ops.append(act(`赎回 −${redeem(i)}`,['redeem',i],'a-primary',debt||g.cash[me]<redeem(i)));
      else{
        const cost=upgrade(g,me,i);
        if(!debt && lv<5)ops.append(act(`升级 −${cost}`,['build',i],'a-primary',g.built||locked(g,i)||g.cash[me]<cost));
        ops.append(lv>1?alt(`降级 +${refund(i)}`,['sell',i]):alt(`抵押 +${t.loan}`,['loan',i]));
        if(locked(g,i))panel.append(line('地标需要同区至少两家店同时营业。'));
        if(g.built)panel.append(line('本回合已建设，下回合可再升一级。'));
      }
      panel.append(ops,display);
    }

    const routes=g.phase==='walk'?[g.dice[0]+g.dice[1],...new Set(g.ticket[p]?g.dice:[])]:[];
    for(const t of map){
      const {i}=t,[x,y]=at(i),owner=g.owner[i],lv=g.level[i];
      const b=button('',()=>select(i),`m-tile p${owner}`);
      b.style.gridArea=`${y+1}/${x+1}`;b.style.setProperty('--district',colors[t.d]||'#f6c779');
      b.setAttribute('aria-label',`${i+1} 号 ${t.name} ${lv?names[owner]+levels[lv]:t.kind==='shop'?'待售':''}`);
      b.append(model(t,lv),el('span','m-zoom-name',t.name));
      if(lv)b.append(el('b','m-level',g.lien[i]?'押':lv));
      if(g.lien[i])b.classList.add('closed');
      if(routes.some(n=>(here+n)%40===i))b.classList.add('route');
      island.append(b);buttons.push(b);
    }
    for(const side of [0,1]){
      const pawn=el('div',`m-pawn p${side}`),actor=pet(side);
      pawn.append(actor);Object.assign(pawn.style,point(g.pos[side]));
      if(g.pos[0]===g.pos[1])pawn.classList.add('paired');
      if(at(g.pos[side])[0]===10)pawn.classList.add('right');
      if(g.turn===side)pawn.classList.add('active');island.append(pawn);
      if(traveling && g.travel.p===side){
        const {from,steps}=g.travel,count=Math.abs(steps),keys=[];
        for(let k=0;k<=count;k++)keys.push(point((from+k*Math.sign(steps)+40)%40));
        const duration=160*count;
        pawn.style.zIndex=6;pad.classList.add('m-busy');
        pawn.animate(keys,{duration,easing:'linear'}).finished.then(()=>{
          pawn.style.zIndex='';pad.classList.remove('m-busy');center(g.pos[side]);
        });
        actor.animate([{transform:'translateY(0)'},{transform:'translateY(-32%) rotate(-9deg)'},{transform:'translateY(0)'}],{iterations:count,duration:160});
      }
    }
    function assets(){
      ui.panel='assets';panel.replaceChildren();
      for(const side of [me,1-me]){
        const shops=owned(g,side);
        panel.append(el('b','',`${names[side]} · ${shops.length} 家店`),line(`慢行券 ${g.ticket[side]}　免租券 ${g.shield[side]}　建设券 ${g.coupon[side]}`));
        const list=el('div','m-list');
        for(const t of shops){
          const b=button('',()=>{select(t.i);center(t.i);},'a-choice');
          b.append(model(t,g.level[t.i]),el('span','',t.name),el('small','',g.lien[t.i]?'抵押中':`${levels[g.level[t.i]]} · 租 ${rent(g,t.i)}`));list.append(b);
        }
        panel.append(list);
      }
      if(playable && g.phase==='roll' && !g.traded && (open(g,0).length||open(g,1).length))panel.append(button('提出交易',offer,'a-primary'));
      else if(!g.result)panel.append(line('掷骰前可提一次交易。点自家店铺管理资产。'));
    }
    function offer(){
      ui.panel='offer';panel.replaceChildren(el('b','','和对方换店或买卖'));
      function menu(side,title){
        const node=el('select','a-field');node.setAttribute('aria-label',title);node.append(new Option(`${title} · 不含店铺`,''));
        for(const t of open(g,side))node.append(new Option(`${title} · ${t.name} ${levels[g.level[t.i]]}（${Market.value(g,t.i)}）`,t.i));
        panel.append(node);return node;
      }
      const give=menu(me,'送出'),take=menu(1-me,'换回');
      const cash=el('input','a-field');cash.type='range';cash.min=-g.cash[1-me];cash.max=g.cash[me];cash.step=1;cash.value=0;cash.setAttribute('aria-label','补差价');
      const amount=line(''),plot=node=>node.value===''?null:Number(node.value);
      const send=button('提交给对方',()=>move(['trade',plot(give),plot(take),+cash.value]),'a-primary');
      const update=()=>{amount.textContent=+cash.value===0?'不补差价':`${+cash.value>0?'我付':'对方付'} ${Math.abs(+cash.value)} 枚`;send.disabled=!(give.value||take.value);};
      cash.oninput=give.onchange=take.onchange=update;update();
      panel.append(line('滑动选择差价：左边对方付，右边我付。'),cash,amount,row(button('取消',assets,'a-plain'),send));
    }
    function ledger(){
      ui.panel='ledger';panel.replaceChildren(el('b','','商街手账 · 最近 40 条'));
      for(const entry of g.notes)panel.append(line(entry));
      if(!g.notes.length)panel.append(line('还没有交易，先出发吧。'));
    }
    function toggle(fn){if(panel.childElementCount && ui.panel===fn.name){ui.panel='map';panel.replaceChildren();}else fn();}
    const tabs=row(button('资产与交易',()=>toggle(assets),'a-plain'),zoom,button('手账',()=>toggle(ledger),'a-plain'));
    tabs.classList.add('m-tabs');
    const shop=map[here];
    const heading=title=>actions.append(el('strong','',title));
    switch(g.phase){
      case 'roll':
        actions.append(row(el('strong','',`${map[here].name} · 慢行券 ${g.ticket[p]}`),act('掷骰子','roll')));break;
      case 'walk':{
        heading(`掷出 ${g.dice.join(' + ')} · 选落脚点`);
        const r=row();routes.forEach((n,k)=>{
          const destination=map[(here+n)%40],b=act(`${n} 步 · ${destination.name}`,n,k?'a-choice':'a-primary');
          b.append(el('small','',k?'慢行券 −1':'正常前进'));r.append(b);
        });actions.append(r);break;
      }
      case 'rest':heading(`${shop.name} · 本次免租`);actions.append(act('结束回合','end'));break;
      case 'buy':
        heading(`${districts[shop.d]} · ${shop.name}　底租 ${rent(g,here,1)}`);
        actions.append(row(act(`买下 −${shop.price}`,'buy','a-primary',g.cash[p]<shop.price),alt('交给对方起拍','auction')));break;
      case 'auction':{
        const min=g.bid.price+10;
        heading(`${shop.name} · ${g.bid.leader===null?'底价 '+min:names[g.bid.leader]+' 已出 '+g.bid.price}`);
        actions.append(row(act(`出 ${min}`,['bid',min],'a-primary',g.cash[g.turn]<min),alt(`出 ${min+40}`,['bid',min+40],g.cash[g.turn]<min+40),alt('弃拍','pass')));break;
      }
      case 'station':heading(`抵达${shop.name}`);actions.append(row(alt('慢行券 −60','ticket',g.ticket[p]===3||g.cash[p]<60),act('领旅费 +40','cash')));break;
      case 'draw':actions.append(act('抽一封岛上来信','draw','a-primary m-back'));break;
      case 'letter':{
        const [name,text]=letters[g.card],mail=el('div','m-mail');
        mail.append(el('h3','',name),el('div','',text),act('收下并结算','resolve'));actions.append(mail);break;
      }
      case 'debt':{
        const {amount,reason}=g.debt,max=Market.liquid(g,p);
        heading(`${reason} · 待付 ${amount}　现金 ${g.cash[p]}`);
        if(max<amount)actions.append(line(`降级并抵押全部店铺也只有 ${max} 枚。`),act('清算并结束本局','bankrupt'));
        else if(g.cash[p]>=amount)actions.append(act(`支付 ${amount} 枚`,'pay'));
        else actions.append(line(`还差 ${amount-g.cash[p]} 枚，点资产里的店铺降级或抵押。`));break;
      }
      case 'offer':{
        const {give,take,extra}=g.trade,describe=i=>i===null?'无店铺':`${map[i].name}（${levels[g.level[i]]}）`;
        heading(`${names[p]} 提出交易`);
        actions.append(line(`${names[p]} 给出：${describe(give)}${extra>0?' + '+extra+' 枚':''}`),line(`希望换回：${describe(take)}${extra<0?' + '+(-extra)+' 枚':''}`),row(alt('婉拒','no'),act('接受交易','yes')));break;
      }
    }
    pad.append(area,actions,tabs,panel);
    if(!g.result && g.notes.length)pad.append(el('div','m-log',g.notes.slice(0,2).join('　·　')));
    pad.append(line('杏桃是猫，薄荷是狗 · 点地块查看详情'));
    const detail=ui.panel==='detail';select(ui.focus??target,detail);
    if(ui.panel==='assets')assets();else if(ui.panel==='ledger')ledger();else if(ui.panel==='offer'&&g.phase==='roll'&&playable)offer();
    if(rolling){pad.classList.add('m-busy');setTimeout(()=>pad.classList.remove('m-busy'),620);}
    requestAnimationFrame(setZoom);
  };
})();
