// Effects consume the last confirmed action only. Reopening a table or catching
// up across multiple moves must never play a payment against the wrong balance.
const MarketFX=(()=>{
  const {el}=Tables;
  function pet(g,p){
    const role=g.players?.[p];
    if(role!=='bot')return Tables.pet(role?Number(role==='dog'):p);
    const img=el('img','a-pet cc-cat');img.alt='';img.src='light/cat-game.webp';return img;
  }
  const signed=n=>n>0?'+'+n:'−'+Math.abs(n);
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function fresh(g,previous){
    return previous?.id===g.id && g.motion?.id===(previous.motion?.id||0)+1;
  }
  function animating(g,previous){
    if(!fresh(g,previous)||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
    const {event,items,entries,trade,flip}=g.motion;
    // A confirmed roll already has legal routes. The dice animate in CSS
    // independently, so a visible route can be taken on the very first tap.
    return !!(g.trip!==previous.trip||g.receipt||event||items?.length||entries.length||trade||flip!=null);
  }
  function owner(g,i,names){
    const p=g.owner[i],tag=el('span','ms-owner');
    tag.dataset.owner=p;
    if(p===-1)tag.append(el('b','','待售 · '+Market.forGame(g).price(g,i)));
    else{
      tag.append(pet(g,p),el('b','',names[p]));
      if(g.lien[i])tag.classList.add('mortgaged');
    }
    return tag;
  }
  // Shared visual vocabulary for the 48 event cards. A choice can change
  // the outcome (e.g. a bus pass or cash), so use the resolved operation too.
  function theme(id,op){
    if(op==='travel')return 'rail';
    if([7,8,23,24,35,47].includes(id))return 'rain';
    if([5,21,41,46].includes(id))return 'photo';
    if([11,15,22,31].includes(id))return 'concert';
    if([4,12,28].includes(id))return 'picnic';
    if([14,20,30,40,42].includes(id))return 'gift';
    if([9,10,19,25,32,33,34,45].includes(id))return 'ticket';
    if([6,17,26,37,38,43].includes(id))return 'work';
    return 'fair';
  }
  function particles(box,style){
    const glyph={rain:'',concert:'♫♪✦',photo:'♥✦',picnic:'♥✧',work:'✦',rail:'✦',ticket:'✧',fair:'✿✦',gift:'✦★'}[style];
    const group=el('div','mx-particles '+style);group.setAttribute('aria-hidden','true');
    for(let i=0;i<(style==='rain'?25:12);i++){
      const n=el('i','',glyph?glyph[i%glyph.length]:'');
      n.style.left=(i*37+3)%99+'%';n.style.top=(i*23+7)%91+'%';
      n.style.animationDelay=-(i*131%910)+'ms';group.append(n);
    }
    box.append(group);
  }
  function flip(stage,face,g,previous,sprite){
    if(!fresh(g,previous)||g.motion.flip==null)return;
    const type=Market.eventType(g.pos[g.actor]);
    const back=el('div','mx-picked');back.append(sprite('tokens',type));
    const x=g.motion.flip-(previous.fan-1)/2;
    back.style.setProperty('--pick',x*28+'cqw');back.style.setProperty('--tilt',x*10+'deg');
    face.classList.add('mx-unfold');stage.append(back);
    particles(stage,theme(g.card,Market.forGame(g).letters[g.card][2]));
  }
  function mount({g,previous,pad,area,scorePanel,names,sprite,sound}){
    const action=g.motion,entries=action.entries;
    const sides=Array.from(scorePanel.children),amounts=previous.cash.slice();
    const fields=sides.map(side=>side.querySelector('small'));
    function display(p,value,worth=previous.score[p]){fields[p].textContent=`现金 ${value}\n净值 ${worth}`;}
    if(entries.length)amounts.forEach((value,p)=>display(p,value));
    function status(text){pad.querySelector('.m-actions').dataset.busy=text;}
    function coins(p,amount,transfer){
      const x=i=>i/(g.cash.length-1);
      const start=transfer?x(transfer.from):(amount>0?0.5:x(p)),end=amount>0?x(p):0.5;
      for(let j=0;j<6;j++){
        const coin=el('span','mx-coin','★');coin.setAttribute('aria-hidden','true');area.append(coin);
        const from=23+54*start,to=23+54*end,lift=amount>0?1:-1;
        coin.animate([
          {left:from+'%',top:transfer?'29%':amount>0?'61%':'15%',transform:'scale(.3)',opacity:0},
          {opacity:1,offset:.17},
          {left:((from+to)/2+(j-2.5)*4)+'%',top:transfer?9+j+'%':30-lift*10+'%',transform:'scaleX(.5) rotate(35deg)'},
          {opacity:1,offset:.76},
          {left:to+'%',top:transfer?'29%':amount>0?'6%':'63%',transform:'scale(.55)',opacity:0}
        ],{duration:560,delay:j*54,easing:'ease-in-out',fill:'both'}).finished.then(()=>coin.remove());
      }
    }
    async function cash(list,embedded=false){
      if(!list.length||!pad.isConnected)return;
      const sums=amounts.map((_,p)=>list.reduce((v,e)=>v+e.delta[p],0));
      const title=list.map(e=>e.label).join(' · ');
      const from=sums.findIndex(n=>n<0);
      const transfer=from>=0&&sums.some(n=>n>0)?{from}:null;
      const panel=el('div','mx-bill');panel.setAttribute('role','status');
      panel.append(el('b','',title));
      const rows=el('div');panel.append(rows);
      const chips=[];
      for(const p of amounts.keys()){
        const n=sums[p];if(!n)continue;
        const cls=n>0?'income':'expense';
        const chip=el('b','mx-delta '+cls,signed(n));sides[p].append(chip);chips.push(chip);
        sides[p].classList.add(cls);
        const row=el('span',cls);row.append(pet(g,p),el('b','',names[p]),el('strong','',signed(n)));rows.append(row);
        if(!embedded && (!transfer||n>0))coins(p,n,transfer);
      }
      if(!embedded){area.append(panel);status(title);}
      sound.effect(sums.some(n=>n<0)?'debit':'coin');
      if(transfer)sound.effect('coin',.28);
      const begin=performance.now();
      await new Promise(done=>{
        function tick(now){
          if(!pad.isConnected){done();return;}
          const t=Math.min(1,Math.max(0,(now-begin)/595));
          const ratio=1-(1-t)**3;
          for(const p of amounts.keys()){
            const before=previous.score[p]+amounts[p]-previous.cash[p];
            const after=list.at(-1)===entries.at(-1)?g.score[p]:before+sums[p];
            display(p,amounts[p]+Math.round(sums[p]*ratio),before+Math.round((after-before)*ratio));
          }
          if(t<1)requestAnimationFrame(tick);else done();
        }
        requestAnimationFrame(tick);
      });
      amounts.forEach((a,p)=>amounts[p]=a+sums[p]);
      await wait(embedded?275:455);
      chips.forEach(n=>n.remove());sides.forEach(n=>n.classList.remove('income','expense'));panel.remove();
    }
    async function scene(){
      const record=g.album[0];
      const style=theme(record.id,action.event);
      const name=Market.forGame(g).letters[record.id][0];
      const text=g.debt&&action.event!=='travel'?`待付 ${g.debt.amount} 枚 · 还没扣款`:record.label;
      const stage=el('div','mx-event '+style);stage.setAttribute('role','status');
      const art=el('div','mx-art');
      if(style==='photo'||style==='picnic')art.append(...g.cash.map((_,p)=>pet(g,p)));
      else if(style==='gift'||style==='rail'||style==='fair')art.append(sprite('tokens',{gift:4,rail:2,fair:3}[style]));
      else art.append(sprite('postcards',record.id));
      particles(stage,style);
      stage.append(art,el('b','',name),el('strong','',text));area.append(stage);
      status(name);sound.effect(style==='concert'?'festival':style==='rail'?'whistle':style==='photo'?'shutter':style==='rain'?'drizzle':'reveal');
      await wait(1180);stage.remove();
    }
    async function changeOwner(){
      if(!action.trade)return;
      const panel=el('div','mx-transfer');panel.append(el('strong','','交易成交 · 新店主'));
      for(const i of action.trade){
        const row=el('div');
        row.append(marketModel(Market.forGame(g).map[i],g.level[i]),el('b','',Market.forGame(g).map[i].name),pet(g,previous.owner[i]),el('span','','→'),owner(g,i,names));panel.append(row);
      }
      area.append(panel);status('店铺过户');sound.effect('lock');await wait(1280);panel.remove();
    }
    return {scene,changeOwner,home:()=>cash(entries.slice(0,action.home||0)),balance:embedded=>cash(entries.slice(action.home||0),embedded)};
  }
  return {mount,owner,flip,fresh,animating,pet};
})();
