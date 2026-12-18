// Sprite indices correspond to the source sheets in design/paw-market.
function marketSprite(sheet,id){
  if(sheet==='postcards')id%=16;
  const art=Tables.el('span',`m-sprite m-${sheet}`),cols=sheet==='world-shops'||sheet==='shops'||sheet.startsWith('rank')?5:4;
  if(cols===5){
    const image=shopSheet(sheet);
    const show=()=>{art.textContent='';art.style.lineHeight='';art.style.backgroundImage=`url("${image.src}")`;};
    if(image.complete&&image.naturalWidth)show();
    else {art.textContent='🏠';art.style.lineHeight='1.4';image.addEventListener('load',show,{once:true});}
  }
  art.style.backgroundPosition=`${id%cols*100/(cols-1)}% ${Math.floor(id/cols)*100/(cols-1)}%`;
  art.setAttribute('aria-hidden','true');return art;
}
function marketModel(t,level){
  const wrap=Tables.el('span','m-model'),sprite=marketSprite;
  if(t.building!=null){wrap.append(worldBuilding(t,level));return wrap;}
  if(t.world&&t.world!=='island'&&['home','train','fair'].includes(t.kind)){
    const ids={sea:[24,4,6],space:[24,12,8],grove:[24,23,17]};
    wrap.append(sprite('world-shops',ids[t.world][{home:0,train:1,fair:2}[t.kind]]));return wrap;
  }
  if(t.kind==='shop'){
    wrap.append(sprite(level && level!==2?`rank${level}`:'shops',t.art));
  }else if(t.kind==='home')wrap.append(sprite('shops',24));
  else wrap.append(sprite('tokens',{card:Market.eventType(t.i),train:2,fair:3,gift:t.i===17?7:4,tax:t.i===7?5:6}[t.kind]));
  return wrap;
}

function marketContinuation(g,names,submit){
  const {el,row,button}=Tables,block=el('section','m-extend');
  const last=g.seasons?.[0];
  if(last)block.append(el('small','',`比第 ${last.day} 天：`+names.map((name,p)=>{
    const diff=g.score[p]-last.score[p];return name+' '+(diff>=0?'+':'')+diff;
  }).join(' · ')));
  block.append(el('b','','原局续营 · 从第 '+(g.days+1)+' 天继续'),
    row(...Market.extraDays.map(n=>button(`+${n} 天`,()=>submit(n),'a-choice'))),
    el('small','',g.players?'保留店铺、现金和背包，历次净值见手账。':'保留店铺、现金和背包。续营只比排名，不重复发奖惩。'));
  return block;
}

(()=>{
  'use strict';
  const {el,button,pet,line,row}=Tables;
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  Tables.travelDuration=count=>Math.min(3800,260*count);
  function nextEvent(map,pos,type){
    for(let n=1;n<=map.length;n++){
      const t=map[(pos+n)%map.length];
      if(t.kind==='card' && Market.eventType(t.i)===type)return {t,n};
    }
  }
  function die(n){
    const die=el('span','m-die');die.setAttribute('aria-label',`${n} 点`);
    for(const slot of [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n-1]){
      const dot=el('i');dot.style.gridArea=`${1+Math.floor(slot/3)}/${1+slot%3}`;die.append(dot);
    }
    return die;
  }
  let ui={};
  Tables.draw.market=({g,previous,move,pad,names,playable,me,scorePanel,sound,onLand})=>{
    const board=Market.forGame(g),model=marketModel;
    pad.dataset.world=board.world.id;
    const {map,districts,industries,title,colors,due:rent,owned,open,letters,district,upgrade,locked,refund,redeem}=board;
    const sprite=(sheet,id)=>{
      const art=sheet==='postcards'&&board.world.id!=='island'?worldCard(board.world.id,id):marketSprite(sheet,id);
      if(sheet==='postcards'&&id>=32)art.dataset.stamp=['➶','↶','⌂','☂','♧','⚒','$','➜','✉','♡','✦','☾','✎','⇄','⚑','☀'][id-32];
      return art;
    };
    function payoff(g,t,p,steps=0){
      if(t.kind==='card')return board.benefit(g,p,'arts')?`抽卡 +${board.benefit(g,p,'arts')}`:'停下抽卡';
      if(t.kind==='shop'){
        if(g.owner[t.i]===-1)return g.permit[p]?`券后 ${board.bargain(g,t.i)}`:`售价 ${board.price(g,t.i)}`;
        if(g.lien[t.i])return '抵押免租';
        if(g.shield[p]&&g.owner[t.i]!==p)return '用券免租';
        if(g.owner[t.i]===p){const n=t.industry==='food'?board.benefit(g,p,'food'):0;return n?`招牌菜 +${n}`:'自家免租';}
        return `付租 ${board.payable(g,p,t.i,steps)}`;
      }
      const bonus=k=>board.benefit(g,p,k);
      return {home:steps<0?'倒退无补给':`补给 +${board.homePay(g,p)+bonus('voyage')}`,gift:'免租券 +1',fair:`收入 ${board.fairPay(g,p)+bonus('garden')}`,train:bonus('resort')?`接待费 +${bonus('resort')}`:'车站补给',tax:g.policy[p]?'保单全抵':`支出 ${t.i===7?75:95}`}[t.kind];
    }
    if(!MarketFX.fresh(g,previous))previous=null;
    const p=g.actor,here=g.pos[p];
    const rolling=previous&&previous.rollNo!==g.rollNo&&!reduce();
    const keepPreview=ui.id===g.id&&ui.browsing&&['detail','assets','directory','ledger','album'].includes(ui.panel)&&!g.result&&!['debt','draw','letter'].includes(g.phase);
    if(!keepPreview&&(ui.id!==g.id||previous||ui.step!==g.step||ui.phase!==g.phase||g.phase==='draw'||g.phase==='letter')){
      ui={id:g.id,step:g.step,phase:g.phase,focus:here,panel:g.phase==='debt'?'assets':'map'};
    }
    ui.browsing=false;ui.step=g.step;ui.phase=g.phase;
    const canManage=playable&&['roll','buy','rest','debt'].includes(g.phase);
    const event=g.phase==='draw'||g.phase==='letter';
    const routes=g.phase==='walk'?[g.dice[0]+g.dice[1],...new Set(g.ticket[p]?g.dice:[])]:[];
    function describe(i){
      const t=map[i],lv=g.level[i];
      return lv?'店主 '+names[g.owner[i]]+' · '+(g.lien[i]?'抵押停业':lv+' 级 · 租 '+rent(g,i)):payoff(g,t,p);
    }
    const {area,park,look,play}=marketStreet({g,previous,pad,names,model,describe,routes,rolling,die,sprite,sound,scorePanel,
      select:i=>{select(i);revealPanel();}});
    if(board.world.id!=='island')pad.style.setProperty('--panorama',area.style.getPropertyValue('--panorama'));
    const bag=marketBag({g,previous,pad,area,names,me,sound});
    const panel=el('div','m-panel'),actions=el('div','m-actions');
    function command(title,value,cls,blocked=false){
      const b=button(title,async()=>{
        if(pad.classList.contains('m-busy')||pad.closest('[aria-busy=true]'))return;
        ui.browsing=false;
        b.setAttribute('aria-busy','true');
        try{await move(value());}finally{b.removeAttribute('aria-busy');}
      },cls+' m-command',!playable||blocked);
      b.inert=pad.classList.contains('m-busy');
      return b;
    }
    const act=(title,v,cls='a-primary',blocked=false)=>command(title,()=>v,cls,blocked);
    const alt=(title,v,blocked)=>act(title,v,'a-choice',blocked);
    const locate=button('回棋子',()=>{select(here,false);area.scrollIntoView({block:'nearest'});},'a-plain',event);
    const overtime=g.built&&!g.extraBuild&&g.crane[me]>0;
    function buildButton(i){
      const t=map[i],lv=g.level[i],cost=upgrade(g,me,i);
      return act(`${overtime?'工程队再盖':'加盖'} · ${title(t,lv+1)} −${cost}`,[overtime?'extraBuild':'build',i],'a-primary',(g.built&&!overtime)||locked(g,i)||g.cash[me]<cost);
    }
    let revealFrame;
    function revealPanel(){
      cancelAnimationFrame(revealFrame);
      revealFrame=requestAnimationFrame(()=>{
        if(panel.isConnected&&panel.childElementCount)panel.scrollIntoView({behavior:'instant',block:'nearest'});
      });
    }
    function select(i,detail=true){
      const t=map[i],owner=g.owner[i],lv=g.level[i];
      if(ui.panel!=='detail'||ui.focus!==i||!detail)ui.level=null;
      ui.focus=i;look(i);
      if(!detail){setPanel('map');panel.replaceChildren();return;}
      setPanel('detail');panel.replaceChildren();
      const head=row(el('strong','',`${i+1} · ${t.name}`),button('收起',()=>select(here,false),'a-plain'));
      panel.append(head);
      if(t.kind!=='shop'){panel.append(line(t.desc));return;}
      const models=el('div','m-tiers'),display=el('div','m-showroom'),industry=industries[t.industry];
      const level=ui.level||lv||1;
      const exhibit=shopModel(t,level),lighting=button('看夜景',()=>{
        const dark=display.classList.toggle('dusk');exhibit.lights(dark);lighting.textContent=dark?'看白天':'看夜景';
      },'a-plain');
      const summary=el('strong'),perk=el('div','m-perk');
      display.append(exhibit.canvas,summary,lighting,el('span','','左右拖动旋转展台'));
      function switchLevel(l){
        ui.level=l;
        summary.textContent=`${l} 级 · ${title(t,l)}`;
        Array.from(models.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===l-1)));
        exhibit.setLevel(l);
      }
      for(let l=1;l<=5;l++){
        const preview=button('',()=>switchLevel(l));
        preview.setAttribute('aria-pressed',String(l===level));
        preview.setAttribute('aria-label',`预览${l}级${title(t,l)}，租金${rent({...g,lien:[]},i,l)}`);
        preview.append(el('small','',`${l} 级`),model(t,l),el('span','',title(t,l)),el('b','',rent({...g,lien:[]},i,l)));models.append(preview);
      }
      summary.textContent=`${level} 级 · ${title(t,level)}`;
      perk.append(el('b','',industry.name),el('span','',`${industry.benefit}。三级起 ${industry.rate} 枚，五级 ${industry.rate*2} 枚。${t.industry==='craft'?'折后价至少比降级收入多 1 枚。':''}`));
      const partner=owner===-1?null:board.partners(g,i)[0];
      panel.append(line(`${districts[t.d]} · ${owner===-1?'待售':'店主 '+names[owner]} · 原价 ${t.price} · 每级 ${t.build}`),
        models,line('点选等级看外观 · 数字为营业时的租金'),display,perk);
      if(lv<5)panel.append(line(partner?`五级搭档：${title(partner,g.level[partner.i])}`:`升到${title(t,5)}，需再有一家同街区或同行业的店营业。`));
      if(owner===-1)return;
      panel.append(line(g.lien[i]?`抵押停业中 · 赎回价 ${redeem(i)}`:`同区营业 ${district(g,i)}/3 家 · 租金加成 ${[0,0,25,60][district(g,i)]}%`));
      if(!canManage||owner!==me)return;
      const ops=row(),debt=g.phase==='debt';
      if(g.lien[i])ops.append(act(`赎回 −${redeem(i)}`,['redeem',i],'a-primary',debt||g.cash[me]<redeem(i)));
      else{
        if(!debt && lv<5)ops.append(buildButton(i));
        ops.append(lv>1?alt(`降级 +${refund(i)}`,['sell',i]):alt(`抵押 +${t.loan}`,['loan',i]));
        if(g.built&&!overtime)panel.append(line('本回合已建设，下回合可再升一级。'));
      }
      panel.insertBefore(ops,display);
    }

    function directory(){
      setPanel('directory');panel.replaceChildren(el('strong','','商街图鉴 · 6 个行业 / 24 家店'));
      const picker=el('div','m-categories'),grid=el('div','m-catalogue');
      const info=el('div','m-perk');
      function list(kind){
        ui.category=kind;
        const industry=industries[kind];
        for(const b of picker.children)b.setAttribute('aria-pressed',String(b.textContent===industry.name));
        info.replaceChildren(el('b','',`我的加成 ${board.benefit(g,me,kind)}`),el('span','',`${industry.benefit}。三级起 ${industry.rate} 枚，五级翻倍。`));
        grid.replaceChildren();
        for(const t of map.filter(t=>t.industry===kind)){
          const lv=g.level[t.i],b=button('',()=>{select(t.i);revealPanel();},'a-choice');
          const copy=el('span');copy.append(el('small','',`${t.i+1} 号 · ${districts[t.d]}`),el('b','',title(t,lv)),
            el('small','',`${lv?names[g.owner[t.i]]+' · '+(g.lien[t.i]?'抵押中':lv+' 级'):'待售 '+board.price(g,t.i)}`),el('small','',`满级 · ${title(t,5)}`));
          b.append(model(t,lv||1),copy);grid.append(b);
        }
      }
      for(const [kind,industry] of Object.entries(industries))picker.append(button(industry.name,()=>list(kind),'a-choice'));
      panel.append(picker,info,grid);list(ui.category||map[ui.focus]?.industry||'food');
    }
    function assets(){
      setPanel('assets');panel.replaceChildren();
      for(const side of [me,...g.cash.map((_,i)=>i).filter(i=>i!==me)]){
        const shops=owned(g,side);
        panel.append(el('b','',`${names[side]} · ${shops.length} 家店`),line(`慢行券 ${g.ticket[side]}　免租券 ${g.shield[side]}　建设券 ${g.coupon[side]}　重掷券 ${g.reroll[side]}${g.surge[side]?' · 下次收租 +50%':''}`));
        const list=el('div','m-list');
        for(const t of shops){
          const b=button('',()=>{select(t.i);revealPanel();},'a-choice');
          b.append(model(t,g.level[t.i]),el('span','',title(t,g.level[t.i])),el('small','',g.lien[t.i]?'抵押中':`${g.level[t.i]} 级 · 租 ${rent(g,t.i)}`));list.append(b);
        }
        panel.append(list);
      }
      if(playable && g.phase==='roll' && !g.traded && g.cash.some((_,k)=>open(g,k).length))panel.append(button('提出交易',offer,'a-primary'));
      else if(!g.result)panel.append(line('掷骰前可提一次交易。点自家店铺管理资产。'));
    }
    function offer(target=(me+1)%g.cash.length){
      if(typeof target!=='number')target=(me+1)%g.cash.length;
      setPanel('offer');panel.replaceChildren(el('b','',`和${names[target]}换店或买卖`));
      if(g.cash.length>2){
        const choices=row();
        names.forEach((name,k)=>{if(k!==me)choices.append(button(name,()=>offer(k),k===target?'a-primary':'a-choice'));});
        panel.append(choices);
      }
      function menu(side,title){
        const node=el('select','a-field');node.setAttribute('aria-label',title);node.append(new Option(`${title} · 不含店铺`,''));
        for(const t of open(g,side))node.append(new Option(`${title} · ${board.title(t,g.level[t.i])} ${g.level[t.i]} 级（${board.value(g,t.i)}）`,t.i));
        panel.append(node);return node;
      }
      const give=menu(me,'送出'),take=menu(target,'换回');
      const cash=el('input','a-field');cash.type='range';cash.min=-g.cash[target];cash.max=g.cash[me];cash.step=1;cash.value=0;cash.setAttribute('aria-label','补差价');
      const amount=line(''),plot=node=>node.value===''?null:Number(node.value);
      const send=command('提交给对方',()=>['trade',plot(give),plot(take),+cash.value,target],'a-primary');
      const update=()=>{amount.textContent=+cash.value===0?'不补差价':`${+cash.value>0?'我付':'对方付'} ${Math.abs(+cash.value)} 枚`;send.disabled=!(give.value||take.value);};
      cash.oninput=give.onchange=take.onchange=update;update();
      panel.append(line('滑动选择差价：左边对方付，右边我付。'),cash,amount,row(button('取消',assets,'a-plain'),send));
    }
    function ledger(){
      setPanel('ledger');panel.replaceChildren(el('b','','商街手账 · 最近 40 条'));
      for(const {day,score} of g.seasons)panel.append(line(`第 ${day} 天打烊 · `+score.map((n,p)=>names[p]+' '+n).join(' / ')));
      for(const {start,until,key,changes} of g.bulletins)panel.append(line(`第 ${start}～${until} 天 · ${board.shocks[key][0]}　`+changes.map((n,p)=>names[p]+' −'+n).join(' / ')));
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
        actions.append(el('strong','',`${names[p]}停在${shop.name}`),line(shop.name+(type?' · 双人奇遇、经营奖励与旅行':' · 路线变化、街区生意与意外开销')));
      }else{
        const [name,text]=letters[g.card],face=el('div','m-face');
        face.append(sprite('postcards',g.card),el('strong','',name));stage.append(title,face);
        if(!reduce())MarketFX.flip(stage,face,g,previous,sprite);
        if(board.asksPartner(g.card))actions.append(el('b','m-ask',`这张卡由${names[g.turn]}决定`));
        actions.append(el('div','m-question',text));
        const choices=board.options(g),r=el('div','m-decisions');
        choices.forEach(({label},n)=>r.append(act(label,['resolve',n],n?'a-choice':'a-primary')));
        actions.append(r);
      }
      park.append(stage);
    }
    function album(){
      setPanel('album');panel.replaceChildren(el('strong','',`${board.world.name}奇遇 · 已抽 ${g.drawn} 张，最近结算 ${g.album.length} 张`));
      if(!g.album.length)panel.append(line('棋子停在金色问号或蓝色星月格，就会翻开一次奇遇。经过时不抽卡。'));
      for(const {id,p,by,i,day,label} of g.album){
        const item=el('div','m-entry'),copy=el('div');
        copy.append(el('small','',`第 ${day} 天 · ${map[i].name} · ${names[p]}${by===p?'':' / '+names[by]+'选'}`),el('strong','',letters[id][0]),line(label));
        item.append(sprite('postcards',id),copy);panel.append(item);
      }
    }
    function setPanel(name){
      ui.panel=name;
      for(const [index,key] of ['assets','directory','map','album','ledger'].entries()){
        if(key!=='map')tabs.children[index].setAttribute('aria-pressed',String(name===key||key==='assets'&&name==='offer'));
      }
    }
    function toggle(fn){
      if(panel.childElementCount && ui.panel===fn.name){setPanel('map');panel.replaceChildren();}
      else{fn();revealPanel();}
    }
    const tabs=row(button('资产交易',()=>toggle(assets),'a-plain'),button('行业图鉴',()=>toggle(directory),'a-plain'),locate,button(`奇遇簿 ${g.album.length}`,()=>toggle(album),'a-plain'),button('手账',()=>toggle(ledger),'a-plain'));
    tabs.classList.add('m-tabs');setPanel(ui.panel);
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
          const {t,n}=nextEvent(map,here,type);
          const link=button(`${t.name} · ${n} 步`,()=>{select(t.i);revealPanel();},'m-guide');
          link.prepend(sprite('tokens',type));ahead.append(link);
        }
        actions.append(ahead);
        const aid=board.aid(g,p);
        if(aid.length){
          const help=el('div','m-aid');
          help.append(el('b','','追赶补给 · 免费选一件'),row(...aid.map(([key,label])=>alt(label,['aid',key]))));actions.append(help);
        }
        if(!g.shopped){
          const supply=el('details','m-stock'),items=row();
          supply.append(el('summary','','今日补给铺 · 掷骰前可买一件'),items);
          for(const key of board.stock(g)){
            const [name,cost]=board.tools[key],full=g[key][p]>=2;
            const b=alt(name,['stock',key],full||g.cash[p]<cost);
            b.prepend(bag.icon(key));b.append(el('small','',full?'已满':`−${cost}`));items.append(b);
          }
          actions.append(supply);
        }
        break;
      }
      case 'walk':{
        const r=row();routes.forEach((n,k)=>{
          const destination=map[(here+n)%40],b=act(`${n} 步 · ${destination.name}`,n,k?'a-choice':'a-primary');
          if(destination.kind==='shop'){
            const owner=g.owner[destination.i];
            const tag=el('small','ms-destination',owner===-1?'待售':`店主 ${names[owner]}`);
            tag.dataset.owner=owner;b.append(tag);
          }
          b.append(el('small','',payoff(g,destination,p,n)),el('small','',k?'用慢行券 ×1':'正常前进'));r.append(b);
        });actions.append(r);
        if(g.reverse[p]){
          const n=-routes[0],dest=map[(here+n+40)%40];
          actions.append(alt(`倒车票 · 退 ${-n} 步到${dest.name} · ${payoff(g,dest,p,n)}`,'reverse'));
        }
        if(g.compass[p]){
          const pick=el('details','m-stock'),grid=el('div','m-steps');
          pick.append(el('summary','','定步骰 · 自选前进 1～6 步'),grid);
          for(let n=1;n<=6;n++){
            const dest=map[(here+n)%40],b=alt(`${n} 步 · ${dest.name}`,['compass',n]);
            b.append(el('small','',payoff(g,dest,p,n)));grid.append(b);
          }
          actions.append(pick);
        }
        if(g.reroll[p])actions.append(alt(`重掷两颗骰子 · 剩 ${g.reroll[p]} 张`,'reroll'));break;
      }
      case 'rest':heading(`${title(shop,g.level[here])} · 本次免租`);actions.append(act('结束回合','end'));break;
      case 'buy':
        heading(`${industries[shop.industry].name} · ${title(shop,1)}　底租 ${rent(g,here,1)}`);
        if(g.permit[p])actions.append(alt(`地契券买下 −${board.bargain(g,here)} · 省 ${board.price(g,here)-board.bargain(g,here)}`,'discount',g.cash[p]<board.bargain(g,here)));
        actions.append(row(act(`买下 −${board.price(g,here)}`,'buy','a-primary',g.cash[p]<board.price(g,here)),alt(g.cash.length>2?'公开竞拍':'交给对方起拍','auction')));break;
      case 'auction':{
        const min=g.bid.price+10;
        heading(`${shop.name} · ${g.bid.leader===null?'底价 '+min:names[g.bid.leader]+' 已出 '+g.bid.price}`);
        actions.append(row(act(`出 ${min}`,['bid',min],'a-primary',g.cash[g.turn]<min),alt(`出 ${min+40}`,['bid',min+40],g.cash[g.turn]<min+40),alt('弃拍','pass')));break;
      }
      case 'station':{
        heading(`抵达${shop.name}`);
        const special=board.station(g);
        if(special)actions.append(line(board.world.feature),act(special.label+(special.steps?'':` +${special.n}`),'special','a-primary',special.n===0));
        actions.append(row(alt('慢行券 −60','ticket',g.ticket[p]===3||g.cash[p]<60),act('领旅费 +40','cash')));break;
      }
      case 'draw':case 'letter':showEvent();break;
      case 'debt':{
        const {amount,reason}=g.debt,max=board.liquid(g,p);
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
    if(playable&&['roll','rest'].includes(g.phase)&&g.owner[here]===me&&!g.lien[here]&&g.level[here]<5&&(!g.built||overtime)&&!locked(g,here)){
      actions.append(buildButton(here));
    }
    pad.append(area);
    if(g.shock){
      const {key,start,until,changes}=g.shock,[name,desc,,icon]=board.shocks[key];
      const strip=el('aside','m-shock'),copy=el('div');strip.setAttribute('role','status');
      if(previous?.shock?.start!==start)strip.classList.add('breaking');
      copy.append(el('b','',`黑天鹅 · ${name}　还剩 ${until-board.day(g)+1} 天`),el('span','',desc));
      if(changes.some(Boolean))copy.append(el('small','','首日实扣：'+changes.map((n,k)=>names[k]+' −'+n).join(' / ')));
      strip.append(el('i','',icon),copy);pad.append(strip);
    }
    pad.append(bag.bar,bag.hint,actions);
    if(!g.result){
      if(board.chasing(g,p))pad.append(el('div','m-contract',`${names[p]}追赶中 · 租金超过 220 的部分减半`+(g.relief[p]>board.day(g)?` · 第 ${g.relief[p]} 天可再领补给`:'')));
      g.funds.forEach((f,k)=>{if(f)pad.append(el('div','m-contract',`${names[k]}的众筹 · 第 ${f.due} 天到账 ${f.pay}`));});
    }
    pad.append(tabs,panel);
    pad.addEventListener('click',e=>{
      if(pad.closest('[aria-busy=true]')&&!e.target.closest('.m-command'))ui.browsing=true;
    },true);
    if(!g.result && g.notes.length)pad.append(el('div','m-log',g.notes.slice(0,2).join('　·　')));

    if(ui.panel==='detail')select(ui.focus);
    if(ui.panel==='assets')assets();else if(ui.panel==='directory')directory();else if(ui.panel==='ledger')ledger();else if(ui.panel==='album')album();else if(ui.panel==='offer'&&g.phase==='roll'&&playable)offer();
    if(!keepPreview&&previous && (previous.trip!==g.trip||g.receipt||g.motion.trade||g.motion.event||g.motion.items?.length||g.motion.entries.length)){
      requestAnimationFrame(()=>{if(pad.isConnected)area.scrollIntoView({block:'nearest',behavior:'instant'});});
    }
    // The arcade appends the pad immediately after draw() returns.
    queueMicrotask(async()=>{
      if(!pad.isConnected)return;
      try{await play(bag);}finally{if(pad.isConnected)onLand?.();}
    });
  };
})();
