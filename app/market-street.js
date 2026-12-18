// Unroll a small part of the circular route around the camera. Positions are
// measured in plots, not pixels, so 39 -> 0 and reverse cards stay continuous.
function marketStreet({g,previous,pad,names,model,describe,select,routes,rolling,die,sprite,sound,scorePanel}){
  const {el,button}=Tables,pet=p=>MarketFX.pet(g,p),{map,title,districts,colors,world}=Market.forGame(g);
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wrap=n=>(n%map.length+map.length)%map.length;
  const delta=(a,b)=>wrap(a-b+20)-20;
  const here=g.pos[g.actor],receipt=previous&&g.receipt,build=receipt?.kind==='build';
  // A reconnect may skip directly from a roll to a renovation on another street.
  // A build always has its own camera; never replay a stale walk underneath it.
  const trip=!build&&previous&&previous.trip!==g.trip?g.travel:null;
  const moving=trip&&!still;
  const action=previous&&g.motion;
  const traded=action?.trade?.[0];
  const area=el('div','m-window'),park=el('div','m-park');
  const bay=el('div','ms-bay'),street=el('div','ms-street'),garden=el('div','ms-garden');
  const track=el('div','ms-track'),badge=el('span','ms-district');
  const actors=g.pos.map((_,p)=>{
    const pawn=el('div',`m-pawn p${p}`);pawn.append(pet(p));pawn.setAttribute('aria-label',names[p]);return pawn;
  });
  const caption=button('',()=>select(focus),'ms-caption');
  const back=button('‹',()=>look(focus-1),'ms-arrow prev'),next=button('›',()=>look(focus+1),'ms-arrow next');
  back.setAttribute('aria-label','上一格');next.setAttribute('aria-label','下一格');
  function nextPawn(){
    const positions=[...new Set(g.pos)];
    return positions[(positions.indexOf(focus)+1)%positions.length]??here;
  }
  const locate=button('',()=>look(nextPawn()),'ms-locate');
  if(world.id!=='island')marketScenery(area,world.id,bay,street,garden);
  area.append(bay,street,garden,track,...actors,badge,locate,back,caption,next,park);
  if(g.phase==='walk'){
    const dice=el('div',`m-dice${rolling?' rolling':''}`);
    for(const n of g.dice)dice.append(die(n));area.append(dice);
  }
  let focus,frame,camera=moving?trip.from:still?here:receipt?.i??traded??here,walk=moving?trip.from:null;
  const visible=new Map(),landings=new Map(routes.map(n=>[wrap(here+n),n]));
  function lot(i){
    const t=map[i],lv=g.level[i],owner=g.owner[i],steps=landings.get(i);
    const b=button('',()=>select(i),`ms-lot ${t.kind} p${owner}`);
    const name=title(t,lv),status=g.lien[i]?'抵押':lv?`${lv}级`:t.kind==='shop'?`待售 ${Market.forGame(g).price(g,i)}枚`:'';
    b.setAttribute('aria-label',`${steps?`可选 ${steps} 步 · `:''}${i+1} 号 ${name} ${lv?'店主 '+names[owner]:''} ${status}`);
    b.style.setProperty('--district',colors[t.d]||'#ecad56');
    b.dataset.plot=i;
    const stand=el('span','ms-stand'),base=el('span','ms-base');
    const structure=model(t,lv);structure.style.width=(t.kind==='shop'?(lv?72+lv*5:81):t.kind==='home'?88:64)+'%';
    stand.append(base,structure);
    if(g.lien[i])stand.classList.add('closed');
    const sign=el('span','ms-sign',t.name);
    if(lv)sign.append(el('b','',status));
    const marker=el('span','ms-marker',`${i+1}`);
    if(steps){
      marker.classList.add('route');marker.textContent=`${steps} 步`;
      if(t.kind==='shop'){
        const shopkeeper=el('b','ms-shopkeeper',owner===-1?'待售':names[owner]);
        shopkeeper.dataset.owner=owner;marker.append(shopkeeper);
      }
    }
    if(t.kind==='shop'){
      const tag=MarketFX.owner(g,i,names);
      if(!still&&previous&&previous.owner[i]!==owner&&owner>=0)tag.classList.add('mx-new-owner');
      b.append(stand,sign,tag);
    }else b.append(stand,sign);
    b.append(marker);track.append(b);visible.set(i,b);return b;
  }
  function label(i){
    focus=i;const t=map[i],lv=g.level[i];
    const d=t.d??map[wrap(i+1)].d??map[wrap(i-1)].d;
    badge.textContent=districts[d]||world.name;badge.style.setProperty('--district',colors[d]||'#ffda85');
    caption.replaceChildren(el('strong','',`${i+1} 号 · ${title(t,lv)} ›`),el('small','',describe(i)));
    const next=g.pos.indexOf(nextPawn());
    locate.hidden=i===here&&g.pos.every(x=>x===here);
    locate.replaceChildren(pet(next),el('span','',next===g.actor?'回棋子':'看'+names[next]));
  }
  function paint(x){
    camera=x;
    // Only a few nearby plots are mounted. Shift the seascape more slowly than
    // the road; both foreground layers loop an integer number of times per lap.
    bay.style.transform=`translateX(${-16.66-15*Math.sin(x*Math.PI/20)}%)`;
    street.style.backgroundPositionX=`${-x*37.5}cqw`;
    garden.style.backgroundPositionX=`${-x*45}cqw`;
    const positions=g.pos.map((v,p)=>walk!==null&&p===trip.p?walk:v);
    for(const [i,b] of visible)if(Math.abs(delta(i,x))>2.6){b.remove();visible.delete(i);}
    for(let n=Math.round(x)-2;n<=Math.round(x)+2;n++){
      const i=wrap(n),b=visible.get(i)||lot(i),dx=n-x,depth=Math.min(1,Math.abs(dx));
      b.style.transform=`translateX(${dx*100}%)`;
      b.firstChild.style.transform=`perspective(100cqw) rotateY(${-dx*10}deg) scale(${1-depth*.09})`;
      b.classList.toggle('center',Math.round(x)===n);
      b.lastChild.classList.toggle('occupied',positions.some(v=>Math.abs(delta(v,i))<.42));
      b.tabIndex=Math.abs(dx)<1.38?0:-1;
    }
    actors.forEach((pawn,p)=>{
      const dx=delta(positions[p],x),onRoute=landings.has(positions[p]);
      let offset=0,overlap=0;
      positions.forEach((position,k)=>{
        if(k===p)return;
        const weight=Math.max(0,1-Math.abs(delta(positions[p],position))*2);
        offset+=Math.sign(p-k)*weight*8.7;overlap+=weight;
      });
      pawn.hidden=Math.abs(dx)>1.9;
      pawn.classList.toggle('on-route',onRoute);
      pawn.style.transform=`translateX(${dx*37.5+offset}cqw) scale(${onRoute ? .5 : 1-overlap*.12})`;
    });
  }
  function tween(duration,update){
    return new Promise(resolve=>{
      let start;
      function tick(now){
        if(!pad.isConnected){resolve();return;}
        start??=now;const t=Math.min(1,(now-start)/duration);update(t);
        if(t<1)frame=requestAnimationFrame(tick);else resolve();
      }
      frame=requestAnimationFrame(tick);
    });
  }
  // The walk and manual camera share a frame. Never cancel a walk's awaited
  // tween: show the requested panel now and follow the last selection on landing.
  let touring=MarketFX.animating(g,previous),requested;
  function look(to){
    if(touring){requested=to;return;}
    cancelAnimationFrame(frame);const i=wrap(to),from=camera,d=delta(i,from);label(i);
    if(still||Math.abs(d)<.001||Math.abs(d)>4){
      paint(i);
      if(!still&&Math.abs(d)>4)track.animate([{opacity:.15},{opacity:1}],{duration:290});
      return;
    }
    return tween(290+70*Math.abs(d),t=>paint(from+d*t*t*(3-2*t)));
  }
  let drag,swiped=false;
  track.onpointerdown=e=>{if(e.isPrimary){swiped=false;drag={x:e.clientX,y:e.clientY};}};
  track.onpointercancel=()=>{drag=null;};
  track.onpointerup=e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null;
    if(Math.abs(dx)<32||Math.abs(dx)<Math.abs(dy))return;
    swiped=true;
    look(focus-Math.sign(dx));
  };
  track.addEventListener('click',e=>{if(swiped&&e.detail)e.stopPropagation();swiped=false;},true);
  const wait=ms=>new Promise(done=>setTimeout(done,ms));
  function construction(i){
    const plot=visible.get(i),stand=plot.firstChild,finished=stand.lastChild;
    const badge=plot.querySelector('.ms-sign b');
    if(badge)badge.textContent='施工';
    const prior=receipt.before?model(map[i],receipt.before):el('span','ms-frame');
    prior.classList.add('ms-prior');
    const hammer=el('span','ms-hammer');hammer.setAttribute('aria-hidden','true');
    hammer.innerHTML=`<svg viewBox="0 0 90 96" fill="none" stroke="#743c27" stroke-width="4" stroke-linejoin="round">
      <rect x="36" y="22" width="17" height="70" rx="7" fill="#f0a44a"/><path d="M41 46v34" stroke="#ffdc86"/>
      <rect x="9" y="7" width="71" height="34" rx="8" fill="#af6543"/><path d="M19 14h48" stroke="#ffd283" stroke-linecap="round"/>
      <rect x="5" y="4" width="15" height="40" rx="5" fill="#ffbf66"/><rect x="66" y="4" width="15" height="40" rx="5" fill="#ffbf66"/></svg>`;
    stand.append(prior,hammer);finished.classList.add('ms-new');
    for(let k=0;k<12;k++){
      const puff=el('i','ms-puff');puff.style.setProperty('--dx',`${(k%2?1:-1)*(7+k%5*2.2)}cqw`);
      puff.style.setProperty('--dy',`${-4-k%3*3}cqw`);puff.style.animationDelay=`${235+Math.floor(k/4)*270+k%4*24}ms`;
      stand.append(puff);
    }
  }
  async function playReceipt(){
    const {kind,i,p,amount,to,cost}=receipt;
    const status=pad.querySelector('.m-actions');
    status.dataset.busy=build?'施工中 · '+map[i].name:kind==='shield'?'免租券已使用':map[i].name+' · 租金结算';
    const banner=el('div',`ms-notice ${kind}`);banner.setAttribute('role','status');area.append(banner);
    const text=msg=>banner.replaceChildren(pet(to??p),el('strong','',msg));
    if(build){
      construction(i);text(receipt.before?'正在加盖…':'正在开店…');await wait(940);
      visible.get(i).querySelector('.ms-sign b').textContent=g.level[i]+'级';
      text(`${names[p]} · ${title(map[i],g.level[i])} · ${cost?'−'+cost:'免费翻新'}`);await wait(730);
    }else if(kind==='rent'){
      text(`${names[to]} 收租 +${amount}`);
      const paid=el('b','ms-paid',`${names[p]} 付租 −${amount}`);area.append(paid);
      for(let k=0;k<7;k++){
        const coin=el('span','ms-coin','★');coin.style.animationDelay=`${k*75}ms`;area.append(coin);
      }
      await wait(1450);paid.remove();
    }else{text(`免租券抵扣 ${amount}`);await wait(950);}
    banner.remove();
    area.querySelectorAll('.ms-coin,.ms-prior,.ms-puff,.ms-hammer').forEach(n=>n.remove());
    area.querySelector('.ms-new')?.classList.remove('ms-new');
  }
  label(wrap(camera));paint(camera);
  async function play(bag){
    if(park.childElementCount){for(const node of [back,next,locate,caption,track])node.inert=true;}
    if(!touring)return;
    const fx=MarketFX.mount({g,previous,pad,area,scorePanel,names,sprite,sound});
    cancelAnimationFrame(frame);
    pad.classList.add('m-busy');
    for(const b of pad.querySelectorAll('.m-command'))b.inert=true;
    const actions=pad.querySelector('.m-actions');
    actions.inert=park.inert=true;
    if(action.flip==null)pad.classList.add('m-walking');
    try{
      if(action.event&&(action.event==='travel'||!action.items?.length))await fx.scene();
      if(!pad.isConnected)return;
      if(moving){
        const {p,from,steps}=trip,count=Math.abs(steps),duration=Tables.travelDuration(count);
        const progress=el('div','ms-progress'),bar=el('i'),status=pad.querySelector('.m-actions');
        progress.append(bar);area.append(progress);
        // Stop at the home square for the stipend, then continue to the
        // destination. Otherwise a reward can appear above the landlord's shop.
        async function segment(start,end){
          if(end<=start)return;
          actors[p].firstChild.animate([{translate:'0 0'},{translate:'0 -23%',rotate:'-7deg'},{translate:'0 0'}],{duration:duration/count,iterations:end-start});
          await tween(duration*(end-start)/count,t=>{
            const progress=start+(end-start)*t;
            walk=from+Math.sign(steps)*progress;paint(walk);
            bar.style.transform='scaleX('+progress/count+')';
            const passed=Math.floor(progress);
            if(status.dataset.step!==String(passed)){
              status.dataset.step=passed;
              status.dataset.busy=names[p]+(steps>0?' 前进 ':' 后退 ')+passed+' / '+count+' 格';
            }
            const i=wrap(Math.round(walk));if(focus!==i)label(i);
          });
        }
        const stop=action.home?map.length-from:count;
        await segment(0,stop);
        if(action.home&&pad.isConnected){
          await Promise.all([fx.home(),bag.collect(true)]);
          if(!pad.isConnected)return;
          delete status.dataset.step;
          await segment(stop,count);
        }
        walk=null;progress.remove();
        if(!pad.isConnected)return;
      }
      const collecting=action.items?.some(item=>!item.home);
      if(collecting){
        pad.querySelector('.m-actions').dataset.busy='道具补给';
        await Promise.all([bag.collect(false),fx.balance(false)]);
      }
      if(!pad.isConnected)return;
      if(receipt)await Promise.all([playReceipt(),fx.balance(true)]);
      else if(action.trade)await Promise.all([fx.changeOwner(),fx.balance(false)]);
      else if(action.flip!=null)await Promise.all([wait(630),fx.balance(true)]);
      else if(action.entries.length&&!collecting)await fx.balance(false);
      else if(moving&&focus!==here)await wait(380);
      bag.finish();
    }finally{
      touring=false;
      pad.classList.remove('m-busy','m-walking');
      actions.inert=park.inert=false;
      for(const b of pad.querySelectorAll('.m-command[inert]'))b.inert=false;
      if(pad.isConnected)look(requested??here);
    }
  }
  return {area,park,look,play};
}
