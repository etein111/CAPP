// Sprite indices correspond to the source sheets in design/paw-market.
(()=>{
  'use strict';
  const {el,button,pet,line,row}=Tables;
  const {map,districts,industries,title,colors,due:rent,owned,open,letters,district,upgrade,locked,refund,redeem}=Market;
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  Tables.travelDuration=count=>Math.min(2600,175*count);
  const at=i=>i<11?[i,0]:i<21?[10,i-10]:i<31?[30-i,10]:[0,40-i];
  const pct=n=>`${(n+.5)*100/11}%`;
  const point=i=>({left:pct(at(i)[0]),top:pct(at(i)[1])});
  function sprite(sheet,id){
    const art=el('span',`m-sprite m-${sheet}`),cols=sheet==='shops'||sheet.startsWith('rank')?5:4;
    art.style.backgroundPosition=`${id%cols*100/(cols-1)}% ${Math.floor(id/cols)*100/(cols-1)}%`;
    art.setAttribute('aria-hidden','true');return art;
  }
  function model(t,level){
    const wrap=el('span','m-model');
    if(t.kind==='shop'){
      wrap.append(sprite(level && level!==2?`rank${level}`:'shops',t.art));
    }else if(t.kind==='home')wrap.append(sprite('shops',24));
    else wrap.append(sprite('tokens',{card:Market.eventType(t.i),train:2,fair:3,gift:t.i===17?7:4,tax:t.i===7?5:6}[t.kind]));
    return wrap;
  }
  function nextEvent(pos,type){
    for(let n=1;n<=map.length;n++){
      const t=map[(pos+n)%map.length];
      if(t.kind==='card' && Market.eventType(t.i)===type)return {t,n};
    }
  }
  function payoff(g,t,p){
    if(t.kind==='card')return Market.benefit(g,p,'arts')?`抽卡 +${Market.benefit(g,p,'arts')}`:'停下抽卡';
    if(t.kind==='shop'){
      if(g.owner[t.i]===-1)return `售价 ${t.price}`;
      if(g.lien[t.i]||g.shield[p]&&g.owner[t.i]!==p)return '免租';
      if(g.owner[t.i]===p){const n=t.industry==='food'?Market.benefit(g,p,'food'):0;return n?`招牌菜 +${n}`:'免租';}
      return `付租 ${rent(g,t.i)}`;
    }
    const bonus=k=>Market.benefit(g,p,k);
    return {home:`补给 +${200+bonus('voyage')}`,gift:'免租券 +1',fair:`收入 ${100+15*open(g,p).length+bonus('garden')}`,train:bonus('resort')?`接待费 +${bonus('resort')}`:'车站补给',tax:`支出 ${t.i===7?75:95}`}[t.kind];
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
    if(fresh){ui.focus=here;ui.panel=g.phase==='debt'?'assets':'map';}
    Object.assign(ui,{trip:g.trip,roll:g.rollNo,step:g.step,phase:g.phase});
    const canManage=playable&&['roll','buy','rest','debt'].includes(g.phase);
    const event=g.phase==='draw'||g.phase==='letter';
    if(event)ui.zoom=false;
    const area=el('div','m-window'),island=el('div','m-island'),park=el('div','m-park');
    const inspect=button('',()=>{select(ui.focus);revealPanel();},'m-preview'),caption=el('span','m-caption');
    const dice=el('div',`m-dice${rolling?' rolling':''}`);
    if(g.phase==='walk')for(const number of g.dice)dice.append(die(number));
    const set=el('div','m-display');
    for(let j=0;j<5;j++){const glint=el('span',`m-shine shine${j}`,'✦');glint.setAttribute('aria-hidden','true');park.append(glint);}
    const mascots=el('span','m-mascots');mascots.append(pet(0),pet(1));
    inspect.hidden=g.phase==='walk';inspect.append(set,mascots,caption);park.append(inspect,dice);island.append(park);area.append(island);
    const panel=el('div','m-panel'),actions=el('div','m-actions');
    const act=(title,v,cls='a-primary',blocked=false)=>button(title,()=>move(v),cls,!playable||blocked);
    const alt=(title,v,blocked)=>act(title,v,'a-choice',blocked);
    const zoom=button(ui.zoom?'全景':'放大地图',()=>{ui.zoom=!ui.zoom;setZoom();},'a-plain',event);
    function revealPanel(){
      requestAnimationFrame(()=>panel.scrollIntoView({behavior:reduce()?'instant':'smooth',block:'nearest'}));
    }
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
      set.replaceChildren(model(t,lv));
      inspect.setAttribute('aria-label',`查看${title(t,lv)}详情`);
      const status=t.kind==='shop'?`${districts[t.d]} · ${g.lien[i]?'抵押中':lv?lv+' 级 · 租 '+rent(g,i):'待售 '+t.price}`:payoff(g,t,p);
      caption.replaceChildren(el('strong','',title(t,lv)+' ›'),el('small','',status));
      if(!detail)return;
      ui.panel='detail';panel.replaceChildren();
      const head=row(el('strong','',`${i+1} · ${t.name}`),button('收起',()=>{ui.panel='map';panel.replaceChildren();select(here,false);},'a-plain'));
      panel.append(head);
      if(t.kind!=='shop'){panel.append(line(t.desc));return;}
      const models=el('div','m-tiers'),display=el('div','m-showroom'),industry=industries[t.industry];
      const exhibit=shopModel(t,lv),lighting=button('看夜景',()=>{
        const dark=display.classList.toggle('dusk');exhibit.lights(dark);lighting.textContent=dark?'看白天':'看夜景';
      },'a-plain');
      const summary=el('strong'),perk=el('div','m-perk');
      display.append(exhibit.canvas,summary,lighting,el('span','','左右拖动旋转展台'));
      function switchLevel(l){
        set.replaceChildren(model(t,l));exhibit.setLevel(l);
        summary.textContent=`${l} 级 · ${title(t,l)}`;
        caption.replaceChildren(el('strong','',title(t,l)),el('small','',`${l} 级预览 · 租 ${rent({...g,lien:[]},i,l)}`));
        Array.from(models.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===l-1)));
      }
      for(let l=1;l<=5;l++){
        const preview=button('',()=>switchLevel(l));
        preview.setAttribute('aria-pressed',String(l===(lv||1)));
        preview.setAttribute('aria-label',`预览${l}级${title(t,l)}，租金${rent({...g,lien:[]},i,l)}`);
        preview.append(el('small','',`${l} 级`),model(t,l),el('span','',title(t,l)),el('b','',rent({...g,lien:[]},i,l)));models.append(preview);
      }
      summary.textContent=`${lv||1} 级 · ${title(t,lv||1)}`;
      perk.append(el('b','',industry.name),el('span','',`${industry.benefit}。三级起 ${industry.rate} 枚，五级 ${industry.rate*2} 枚。${t.industry==='craft'?'折后价至少比降级收入多 1 枚。':''}`));
      const partner=owner===-1?null:Market.partners(g,i)[0];
      panel.append(line(`${districts[t.d]} · ${owner===-1?'待售':names[owner]+'经营'} · 原价 ${t.price} · 每级 ${t.build}`),
        models,line('点选等级看外观 · 数字为营业时的租金'),display,perk);
      if(lv<5)panel.append(line(partner?`五级搭档：${title(partner,g.level[partner.i])}`:`升到${title(t,5)}，需再有一家同街区或同行业的店营业。`));
      if(owner===-1)return;
      panel.append(line(g.lien[i]?`抵押停业中 · 赎回价 ${redeem(i)}`:`同区营业 ${district(g,i)}/3 家 · 租金加成 ${[0,0,25,60][district(g,i)]}%`));
      if(!canManage||owner!==me)return;
      const ops=row(),debt=g.phase==='debt';
      if(g.lien[i])ops.append(act(`赎回 −${redeem(i)}`,['redeem',i],'a-primary',debt||g.cash[me]<redeem(i)));
      else{
        const cost=upgrade(g,me,i);
        if(!debt && lv<5)ops.append(act(`升至${title(t,lv+1)} −${cost}`,['build',i],'a-primary',g.built||locked(g,i)||g.cash[me]<cost));
        ops.append(lv>1?alt(`降级 +${refund(i)}`,['sell',i]):alt(`抵押 +${t.loan}`,['loan',i]));
        if(g.built)panel.append(line('本回合已建设，下回合可再升一级。'));
      }
      panel.insertBefore(ops,display);
    }

    const routes=g.phase==='walk'?[g.dice[0]+g.dice[1],...new Set(g.ticket[p]?g.dice:[])]:[];
    for(const t of map){
      const {i}=t,[x,y]=at(i),owner=g.owner[i],lv=g.level[i];
      const b=button('',()=>{select(i);if(ui.zoom||g.phase==='walk')revealPanel();},`m-tile p${owner} ${t.kind}`);
      if(event)b.disabled=true;
      if(t.kind==='card')b.classList.add(Market.eventType(i)?'star':'wind');
      b.style.gridArea=`${y+1}/${x+1}`;b.style.setProperty('--district',colors[t.d]||'#f6c779');
      b.setAttribute('aria-label',`${i+1} 号 ${t.name} ${lv?names[owner]+' · '+title(t,lv):t.kind==='shop'?'待售':''}`);
      b.append(model(t,lv),el('span','m-zoom-name',t.name));
      if(lv)b.append(el('b','m-level',g.lien[i]?'押':lv));
      if(g.lien[i])b.classList.add('closed');
      const steps=routes.find(n=>(here+n)%40===i);
      if(steps){b.classList.add('route');b.append(el('span','m-steps',steps));}
      island.append(b);buttons.push(b);
    }
    for(const side of [0,1]){
      const pawn=el('div',`m-pawn p${side}`),actor=pet(side);
      actor.className='m-sprite';
      pawn.append(actor);Object.assign(pawn.style,point(g.pos[side]));
      if(g.pos[0]===g.pos[1])pawn.classList.add('paired');
      if(at(g.pos[side])[0]===10)pawn.classList.add('right');
      if(g.turn===side)pawn.classList.add('active');island.append(pawn);
      if(traveling && g.travel.p===side){
        const {from,steps}=g.travel,count=Math.abs(steps),keys=[];
        for(let k=0;k<=count;k++)keys.push(point((from+k*Math.sign(steps)+40)%40));
        const duration=Tables.travelDuration(count);
        // While the piece walks, do not show an event or accept the next move.
        if(ui.zoom){ui.zoom=false;setZoom();}
        pawn.style.zIndex=6;pad.classList.add('m-busy','m-walking');actions.inert=park.inert=true;
        pawn.animate(keys,{duration,easing:'linear'}).finished.then(()=>{
          pawn.style.zIndex='';pad.classList.remove('m-busy','m-walking');actions.inert=park.inert=false;center(g.pos[side]);
        });
        actor.animate([{transform:'translateY(0)'},{transform:'translateY(-32%) rotate(-9deg)'},{transform:'translateY(0)'}],{iterations:count,duration:duration/count});
      }
    }
    function directory(){
      ui.panel='directory';panel.replaceChildren(el('strong','','商街图鉴 · 6 个行业 / 24 家店'));
      const picker=el('div','m-categories'),grid=el('div','m-catalogue');
      const info=el('div','m-perk');
      function list(kind){
        ui.category=kind;
        const industry=industries[kind];
        for(const b of picker.children)b.setAttribute('aria-pressed',String(b.textContent===industry.name));
        info.replaceChildren(el('b','',`我的加成 ${Market.benefit(g,me,kind)}`),el('span','',`${industry.benefit}。三级起 ${industry.rate} 枚，五级翻倍。`));
        grid.replaceChildren();
        for(const t of map.filter(t=>t.industry===kind)){
          const lv=g.level[t.i],b=button('',()=>{select(t.i);center(t.i);revealPanel();},'a-choice');
          const copy=el('span');copy.append(el('small','',`${t.i+1} 号 · ${districts[t.d]}`),el('b','',title(t,lv)),
            el('small','',`${lv?names[g.owner[t.i]]+' · '+(g.lien[t.i]?'抵押中':lv+' 级'):'待售 '+t.price}`),el('small','',`满级 · ${title(t,5)}`));
          b.append(model(t,lv||1),copy);grid.append(b);
        }
      }
      for(const [kind,industry] of Object.entries(industries))picker.append(button(industry.name,()=>list(kind),'a-choice'));
      panel.append(picker,info,grid);list(ui.category||map[ui.focus]?.industry||'food');
    }
    function assets(){
      ui.panel='assets';panel.replaceChildren();
      for(const side of [me,1-me]){
        const shops=owned(g,side);
        panel.append(el('b','',`${names[side]} · ${shops.length} 家店`),line(`慢行券 ${g.ticket[side]}　免租券 ${g.shield[side]}　建设券 ${g.coupon[side]}　重掷券 ${g.reroll[side]}${g.surge[side]?' · 下次收租 +50%':''}`));
        const list=el('div','m-list');
        for(const t of shops){
          const b=button('',()=>{select(t.i);center(t.i);},'a-choice');
          b.append(model(t,g.level[t.i]),el('span','',title(t,g.level[t.i])),el('small','',g.lien[t.i]?'抵押中':`${g.level[t.i]} 级 · 租 ${rent(g,t.i)}`));list.append(b);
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
        for(const t of open(g,side))node.append(new Option(`${title} · ${Market.title(t,g.level[t.i])} ${g.level[t.i]} 级（${Market.value(g,t.i)}）`,t.i));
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
    function showEvent(){
      const type=Market.eventType(here),stage=el('div',`m-event ${type?'star':'wind'}`);
      stage.setAttribute('aria-live','polite');
      const title=el('div','m-ribbon',`${here+1} 号 · ${shop.name}`);
      if(g.phase==='draw'){
        const fan=el('div','m-fan');
        for(let k=0;k<g.fan;k++){
          const back=act('', ['draw',k], 'm-back');
          back.setAttribute('aria-label',`翻开第 ${k+1} 张${shop.name}事件卡`);
          back.style.setProperty('--tilt',`${(k-(g.fan-1)/2)*10}deg`);
          back.style.setProperty('--delay',`${k*80}ms`);
          back.append(el('span','m-foil','✦'),sprite('tokens',type),el('span','m-foil','✧'));
          fan.append(back);
        }
        stage.append(title,fan,el('b','m-instruction',playable?'点一张牌，翻开奇遇':`等${names[p]}翻牌`));
        actions.append(el('strong','',`${names[p]}停在${shop.name}`),line(type?'星邮卡 · 双人奇遇、经营奖励与星夜巴士':'风来信 · 路线变化、街区生意与意外开销'));
      }else{
        const [name,text]=letters[g.card],face=el('div','m-face');
        face.append(sprite('postcards',g.card%16),el('strong','',name));stage.append(title,face);
        if(Market.asksPartner(g.card))actions.append(el('b','m-ask',`这张卡由${names[g.turn]}决定`));
        actions.append(el('div','m-question',text));
        const choices=Market.options(g),r=el('div','m-decisions');
        choices.forEach(({label},n)=>r.append(act(label,['resolve',n],n?'a-choice':'a-primary')));
        actions.append(r);
      }
      park.append(stage);inspect.hidden=true;
    }
    function album(){
      ui.panel='album';panel.replaceChildren(el('strong','',`岛上奇遇 · 本局已结算 ${g.album.length} 张`));
      if(!g.album.length)panel.append(line('棋子停在金色问号或蓝色星月格，就会翻开一次奇遇。经过时不抽卡。'));
      for(const {id,p,by,i,day,label} of g.album){
        const item=el('div','m-entry'),copy=el('div');
        copy.append(el('small','',`第 ${day} 天 · ${map[i].name} · ${names[p]}${by===p?'':' / '+names[by]+'选'}`),el('strong','',letters[id][0]),line(label));
        item.append(sprite('postcards',id%16),copy);panel.append(item);
      }
    }
    function toggle(fn){
      if(panel.childElementCount && ui.panel===fn.name){ui.panel='map';panel.replaceChildren();}
      else{fn();revealPanel();}
    }
    const tabs=row(button('资产交易',()=>toggle(assets),'a-plain'),button('行业图鉴',()=>toggle(directory),'a-plain'),zoom,button(`奇遇簿 ${g.album.length}`,()=>toggle(album),'a-plain'),button('手账',()=>toggle(ledger),'a-plain'));
    tabs.classList.add('m-tabs');
    const shop=map[here];
    const heading=title=>actions.append(el('strong','',title));
    switch(g.phase){
      case 'roll':{
        const tag=el('div','m-location');tag.append(el('b','',`${here+1} 号 · ${title(shop,g.level[here])}`),el('small','',`慢行券 ${g.ticket[p]} · 重掷券 ${g.reroll[p]}`));
        const roll=act('掷骰子','roll','a-primary m-roll');roll.prepend(die(5));roll.setAttribute('aria-label','掷骰子');
        actions.append(row(tag,roll));
        const ahead=el('div','m-ahead');
        ahead.append(el('span','','停下抽卡'));
        for(const type of [0,1]){
          const {t,n}=nextEvent(here,type);
          const link=button(`${t.name} · ${n} 步`,()=>{select(t.i);center(t.i);},'m-guide');
          link.prepend(sprite('tokens',type));ahead.append(link);
        }
        actions.append(ahead);break;
      }
      case 'walk':{
        const r=row();routes.forEach((n,k)=>{
          const destination=map[(here+n)%40],b=act(`${n} 步 · ${destination.name}`,n,k?'a-choice':'a-primary');
          b.append(el('small','',payoff(g,destination,p)),el('small','',k?'用慢行券 ×1':'正常前进'));r.append(b);
        });actions.append(r);
        if(g.reroll[p])actions.append(alt(`重掷两颗骰子 · 剩 ${g.reroll[p]} 张`,'reroll'));break;
      }
      case 'rest':heading(`${title(shop,g.level[here])} · 本次免租`);actions.append(act('结束回合','end'));break;
      case 'buy':
        heading(`${industries[shop.industry].name} · ${title(shop,1)}　底租 ${rent(g,here,1)}`);
        actions.append(row(act(`买下 −${shop.price}`,'buy','a-primary',g.cash[p]<shop.price),alt('交给对方起拍','auction')));break;
      case 'auction':{
        const min=g.bid.price+10;
        heading(`${shop.name} · ${g.bid.leader===null?'底价 '+min:names[g.bid.leader]+' 已出 '+g.bid.price}`);
        actions.append(row(act(`出 ${min}`,['bid',min],'a-primary',g.cash[g.turn]<min),alt(`出 ${min+40}`,['bid',min+40],g.cash[g.turn]<min+40),alt('弃拍','pass')));break;
      }
      case 'station':heading(`抵达${shop.name}`);actions.append(row(alt('慢行券 −60','ticket',g.ticket[p]===3||g.cash[p]<60),act('领旅费 +40','cash')));break;
      case 'draw':case 'letter':showEvent();break;
      case 'debt':{
        const {amount,reason}=g.debt,max=Market.liquid(g,p);
        heading(`${reason} · 待付 ${amount}　现金 ${g.cash[p]}`);
        if(max<amount)actions.append(line(`降级并抵押全部店铺也只有 ${max} 枚。`),act('清算并结束本局','bankrupt'));
        else if(g.cash[p]>=amount)actions.append(act(`支付 ${amount} 枚`,'pay'));
        else actions.append(line(`还差 ${amount-g.cash[p]} 枚，点资产里的店铺降级或抵押。`));break;
      }
      case 'offer':{
        const {give,take,extra}=g.trade,describe=i=>i===null?'无店铺':`${title(map[i],g.level[i])}（${g.level[i]} 级）`;
        heading(`${names[p]} 提出交易`);
        actions.append(line(`${names[p]} 给出：${describe(give)}${extra>0?' + '+extra+' 枚':''}`),line(`希望换回：${describe(take)}${extra<0?' + '+(-extra)+' 枚':''}`),row(alt('婉拒','no'),act('接受交易','yes')));break;
      }
    }
    pad.append(area,actions,tabs,panel);
    if(!g.result && g.notes.length)pad.append(el('div','m-log',g.notes.slice(0,2).join('　·　')));

    const detail=ui.panel==='detail';select(ui.focus??target,detail);
    if(ui.panel==='assets')assets();else if(ui.panel==='directory')directory();else if(ui.panel==='ledger')ledger();else if(ui.panel==='album')album();else if(ui.panel==='offer'&&g.phase==='roll'&&playable)offer();
    if(rolling){pad.classList.add('m-busy');actions.inert=true;setTimeout(()=>{pad.classList.remove('m-busy');actions.inert=false;},620);}
    requestAnimationFrame(setZoom);
  };
})();
