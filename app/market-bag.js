// A shared view of public inventory. Only the rules module can award or spend it.
function marketBag({g,previous,pad,area,names,me,sound}){
  const {el,button}=Tables,pet=p=>MarketFX.pet(g,p),next=p=>(p+1)%g.cash.length;
  const catalogue={
    compass:['定步骰','#7362ad','选路线时指定前进 1～6 格，直接到想去的店。',
      '<circle cx="20" cy="20" r="15"/><path d="m28 12-5 11-11 5 5-11zM17 17l6 6"/>'],
    reverse:['倒车票','#3e86aa','按骰子总点数后退。倒着经过小窝不领补给。',
      '<path d="M15 8 5 17l10 9v-6h6q10 0 11 11 6-19-17-18Z"/>'],
    policy:['保单','#528569','自动抵扣一次天气或市场损失、税费或维修等账单，最高 160。不能抵租。',
      '<rect x="9" y="5" width="22" height="30" rx="5"/><path d="M15 13h10m-10 6h5m-4 7 3 3 6-6"/>'],
    permit:['地契券','#be783d','直购空地时可减免当日售价的 45%，最多省 120。竞拍不可用。',
      '<path d="M4 13 15 6l9 5 12-5v22l-12 6-9-5-11 5zM15 6v23m9-18v23"/>'],
    express:['快递单','#c45e68','下次顺行经过或抵达小窝自动交件，额外收入 160。',
      '<path d="m6 13 14-7 14 7v15l-14 7-14-7zM6 13l14 7 14-7M20 20v15M13 10l14 7v6"/>'],
    crane:['工程队','#b0782f','本回合建设后，可再选一家店加盖一次，仍需付建设费。',
      '<path d="M4 29h32v4H4zM7 29Q7 12 20 12t13 17M16 20V9h8v11"/>'],
    shield:['免租券','#3587bd','落在对方营业店铺时自动用 1 张，全额免租。',
      '<path d="M20 6 32 11V19Q32 28 20 35Q8 28 8 19V11Z"/><path d="m14 20 4 4 8-9"/>'],
    ticket:['慢行券','#338869','掷骰后，选一颗骰子的步数用 1 张。最多 3 张，经过小窝补 1 张。',
      '<path d="M12 6H28M12 34H28M13 7Q12 16 20 20Q28 24 27 33M27 7Q28 16 20 20Q12 24 13 33"/><path d="M16 13H24L20 17Z M15 31H25L20 26Z" fill="currentColor"/>'],
    reroll:['重掷券','#8062b8','选路线之前用 1 张，重新掷两颗骰子。',
      '<rect x="8" y="8" width="24" height="24" rx="6"/><path d="M14 14h.1M26 26h.1M20 20h.1M26 14h.1M14 26h.1" stroke-width="4"/>'],
    coupon:['建设券','#bd6e2e','数字是剩余抵扣金额。升级店铺自动抵扣，最多存 100 枚。',
      '<path d="M6 19 20 7 34 19M10 17V32H30V17M17 32V23H23V32"/>'],
    surge:['收租加成','#c4506d','下次向对方收取租金时加收 50%，不能叠加。免租时保留。',
      '<path d="M6 29 16 18 21 23 33 10M22 10H33V21" stroke-width="4"/>']
  };
  const keys=['shield','ticket','reroll','coupon','surge',...Object.keys(Market.tools)],reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items=previous&&!reduce?g.motion.items||[]:[];
  function icon(key){
    const n=el('i','mb-icon');n.style.setProperty('--ink',catalogue[key][1]);
    n.innerHTML=`<svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${catalogue[key][3]}</svg>`;
    return n;
  }
  const bar=el('div','mb-bar'),tab=button('',()=>{detail=null;show(next(owner));},'mb-switch'),hint=el('div','mb-info');
  const cells={},balances=[];
  for(const p of g.cash.keys())balances.push(Object.fromEntries(keys.map(k=>[k,Number(g[k][p])])));
  for(const {key,p,amount} of items)balances[p][key]-=amount;
  let owner=me,detail=null;
  bar.setAttribute('role','group');bar.setAttribute('aria-label','商街道具栏');bar.append(tab);
  for(const key of keys){
    const b=button('',()=>{detail=detail===key?null:key;show(owner);},'mb-cell');b.dataset.item=key;
    b.append(icon(key),el('span','',key==='surge'?'收租':catalogue[key][0]),el('b'));cells[key]=b;bar.append(b);
  }
  function show(p){
    owner=p;tab.replaceChildren(pet(p),el('span','',names[p]+' ⇄'));
    tab.setAttribute('aria-label',`${names[p]}的道具，点击查看${names[next(p)]}的道具`);
    for(const key of keys){
      const b=cells[key],n=balances[p][key],value=key==='surge'?(n?'+50%':'0'):String(n);
      b.lastChild.textContent=value;b.classList.toggle('empty',!n);
      b.setAttribute('aria-pressed',String(detail===key));b.setAttribute('aria-label',`${names[p]} · ${catalogue[key][0]} ${value}`);
    }
    hint.textContent=detail?`${names[p]} · ${catalogue[detail][0]}｜${catalogue[detail][2]}`:'';
  }
  show(items[0]?.p??me);
  if(reduce&&previous&&g.motion.items?.length){
    hint.textContent=g.motion.items.map(({key,p,amount})=>`${names[p]} · ${catalogue[key][0]}${amount?key==='surge'?' +50%':' +'+amount:'已满'}`).join('　');
  }
  async function collect(home){
    const batch=items.filter(i=>i.home===home);
    if(!batch.length||!pad.isConnected)return;
    for(const key of new Set(batch.map(i=>i.key))){
      if(!pad.isConnected)return;
      await awardItem(home,key,batch.filter(i=>i.key===key));
    }
  }
  async function awardItem(home,key,batch){
    const {p}=batch.find(i=>i.amount&&i.p===me)??batch.find(i=>i.amount)??batch[0];show(p);
    const [name,color]=catalogue[key],cell=cells[key];
    const label=i=>!i.amount?'已满':key==='surge'?'+50%':'+'+i.amount;
    const award=el('div','mb-award');award.setAttribute('role','status');award.style.setProperty('--ink',color);
    const card=el('div','mb-card');card.append(icon(key),el('strong','',name));
    const owners=el('div','mb-gains');
    for(const item of batch){
      const entry=el('b');entry.append(pet(item.p),el('span','',names[item.p]),el('strong','',label(item)));owners.append(entry);
    }
    const source=home?'小窝补给':g.motion.source?g.motion.source:g.motion.event&&g.motion.event!=='travel'?Market.forGame(g).letters[g.album[0].id][0]:key==='shield'?'街角惊喜':'车站补给';
    award.append(el('small','',source),card,owners);area.append(award);
    pad.querySelector('.m-actions').dataset.busy=source+' · '+name;
    const earned=batch.some(i=>i.amount);
    sound.effect(earned?'draw':'paper');
    await new Promise(resolve=>setTimeout(resolve,800));
    if(!pad.isConnected)return;
    if(earned){
      const to=cell.getBoundingClientRect(),from=award.getBoundingClientRect();
      const x=to.left+to.width/2-from.left-from.width/2,y=to.top+to.height/2-from.top-from.height/2;
      await award.animate([{transform:'scale(1)'},{transform:`translate(${x}px,${y}px) scale(.16)`,opacity:.35}],{duration:320,easing:'ease-in',fill:'forwards'}).finished;
      sound.effect('lock');
    }
    award.remove();
    for(const i of batch)balances[i.p][i.key]+=i.amount;
    show(p);
    if(earned)cell.animate([{transform:'scale(.84)'},{transform:'scale(1.16)'},{transform:'none'}],{duration:360});
  }
  return {bar,hint,icon,collect,finish:()=>show(me)};
}
