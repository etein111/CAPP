const MineView=(()=>{
  'use strict';
  const {el,button,pet,line}=Tables,{ores,layers,shop,limit,origin}=Mine;
  const [ox,oy]=origin;
  const manualKey='capp.mine.manual';
  function icon(k,cls=''){
    const n=el('i','mn-icon '+cls);n.setAttribute('aria-hidden','true');
    n.style.backgroundPosition=`${k%4*100/3}% ${Math.floor(k/4)*100/3}%`;return n;
  }
  function place(n,x,y){n.style.left=x/4+'%';n.style.top=y/5+'%';}
  function ore(r,featured){
    const n=icon(r.k,'mn-ore ore-'+r.k+(featured?' mn-rich':''));
    n.style.width=ores[r.k][2]*.56+'%';place(n,r.x,r.y);return n;
  }
  function rig(scene){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 400 500');svg.classList.add('mn-rig');
    svg.innerHTML=`<g transform="translate(${ox} ${oy})"><g stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#fff2b2" stroke-dasharray="2 7" stroke-width="2.5" opacity=".8"/>
      <g stroke-width="6"><path stroke="#542f26"/><path stroke="#ffcc76" stroke-width="3"/></g>
      <g stroke="#4e2726" stroke-width="2.6" fill="#ffb94b">
        <path d="M-3 -8 L-17 0 -17 10 -9 16 -12 4 1 -2Z"/>
        <path d="M3 -8 L17 0 17 10 9 16 12 4 -1 -2Z"/>
        <rect x="-8" y="-14" width="16" height="12" rx="4"/><circle cy="-8" r="2.6" fill="#fff6c4" stroke-width="1"/>
      </g></g></g>`;
    const arm=svg.firstChild.firstChild,[guide,rope,claw]=arm.children;
    const winch=icon(12,'mn-winch');scene.append(svg,winch);
    return (angle,len,reach,closed,tool)=>{
      arm.setAttribute('transform',`rotate(${-angle})`);
      guide.setAttribute('d',reach?`M0 ${len+11}V${reach}`:'');
      claw.setAttribute('transform',`translate(0 ${len})`);
      claw.setAttribute('fill',['#56edb0','#5edcef'][tool]||'#ffb94b');
      for(const path of rope.children)path.setAttribute('d',`M0 0V${len-10}`);
      for(const i of [0,1])claw.children[i].setAttribute('transform',`rotate(${(i?1:-1)*(closed?22:-8)} 0 -8)`);
    };
  }
  function report(last,names){
    const what=last.taken.map(r=>ores[r.k][0]).join(' + ');
    return `${names[last.p]} · ${last.locked?'宝箱上锁，先捞钥匙':what?`${what} +${last.points} 分`:'空钩啦'}${last.events.length?' · '+last.events.join(' · '):''}`;
  }
  function journal(){
    const details=el('details','mn-guide');details.append(el('summary','','矿物图鉴 · 连击规则'));
    for(const [k,[name,value,,desc]] of ores.entries()){
      const r=el('div');r.append(icon(k),el('strong','',name+' '+value),el('span','',desc));details.append(r);
    }
    details.append(line('同一人连续捞到珍宝，第 2、3、4 钩起分别多 20、40、60 分。空钩、撞锁或只带回顽石会中断连击。每件珍宝得 1 矿币，顽石除外。道具一出钩就消耗。'));
    return details;
  }
  function summary(g){
    const box=el('div','mn-log');
    for(const [i,{total,goal,gain}] of g.log.entries()){
      const entry=el('div');entry.append(el('b','',`${i+1} · ${layers[i][0]}`),el('span','',gain.join(' + ')),el('b','',g.race?total:`${total} / ${goal}`));box.append(entry);
    }
    return box;
  }
  function shopView({g,pad,move,playable,names}){
    const p=g.turn,bag=g.gear[p],next=layers[g.round];
    const camp=el('section','mn-camp'),head=el('div','mn-banner');
    head.append(icon(15),el('strong','',`${layers[g.round-1][0]} · ${g.gain[0]+g.gain[1]} 分`),el('span','','每人补贴 2 矿币'));
    camp.append(head,el('b','',`下一层 · ${next[0]}　${ores[next[2]][0]} +${next[3]} 分`),line(Mine.traits[g.round]),line(`${names[p]}的背包 · 余 ${g.coins[p]} 矿币 · 未花的币可带到下一层`));
    shop.forEach(([name,sprite,price,max,desc],i)=>{
      const full=bag[i]===max;
      const buy=button('',()=>move(i),'mn-buy',!playable||full||g.coins[p]<price);
      const label=el('div');label.append(el('strong','',`${name}　${bag[i]}/${max}`),line(desc));
      buy.append(icon(sprite),label,el('b','',full?'已满':price+' 币'));camp.append(buy);
    });
    camp.append(button(playable?(g.readyCamp[1-p]?'准备好，进入下一层':'买好了，换搭档补给'):`等${names[p]}补给`,()=>move('ready'),'a-primary mn-ready',!playable));pad.append(camp);
  }
  function animating(g,previous){
    return !!(g.last && previous && g.last.id!==previous.casts && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function draw(ctx){
    const {g,previous,pad,move,playable,names}=ctx;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const last=g.last,replay=animating(g,previous);
    const [title,goal,featured,extra]=layers[g.round-1];
    const info=el('div','mn-head'),bar=el('div','mn-track'),progress=el('i');
    const readout=el('b');
    info.append(el('strong','',`${g.round}/${g.depth} · ${title}`),readout);
    function update(state){
      const total=state.gain[0]+state.gain[1];
      progress.style.width=(g.race?state.step/(state.step+state.left[0]+state.left[1]):Math.min(1,total/goal))*100+'%';
      readout.textContent=g.race?`本层 ${state.gain.join(' : ')}`:`${total>=goal?'✓ ':''}${total} / ${goal} 分`;
    }
    update(replay && previous.round===g.round?previous:g);
    bar.append(progress);pad.append(info,bar);
    const feedback=el('div','mn-feedback',last?report(last,names):'看准方向，点矿洞或下方按钮出钩');
    feedback.setAttribute('role','status');
    function finish(){
      pad.replaceChildren(feedback);
      if(g.result)pad.append(el('h3','','淘金手记'),summary(g));else shopView(ctx);
    }
    if(!replay && g.phase!=='dig'){finish();return;}
    const board=el('div','mn-board');board.dataset.layer=g.round;
    const scene=button('',fire,'mn-scene',!playable||g.phase!=='dig');
    scene.setAttribute('aria-label','矿谷 · 按当前角度出钩');
    for(const p of [0,1]){
      const miner=el('span','mn-miner miner-'+p);miner.append(pet(p),icon(13));scene.append(miner);
    }
    for(const r of g.rocks){
      const changing=replay&&last.changed.includes(r.id);
      const n=ore(changing?{...r,k:2}:r,r.k===featured&&!changing);
      if(changing){n.classList.add('mn-transform');n.dataset.id=r.id;}
      scene.append(n);
    }
    const rigAt=rig(scene),perks=el('div','mn-perks');
    perks.append(icon(featured),el('b','',`+${extra}`));scene.append(perks);
    const key=el('div','mn-key'),lock=el('b','',(replay?previous:g).key?'已解锁':'找钥匙');
    key.append(icon(7),lock);scene.append(key);
    board.append(scene);pad.append(board);
    const bag=g.gear[g.turn],tools=el('div','mn-tools'),buttons=[];
    let angle=0,tool=-1,busy=!!replay,manual=reduce,start=0;
    try{manual ||= localStorage.getItem(manualKey)==='1';}catch{}
    const slider=el('input','mn-aim');slider.type='range';slider.min=-limit;slider.max=limit;slider.value=0;
    slider.setAttribute('aria-label','瞄准角度');slider.disabled=!playable;
    const toggle=button('',()=>{
      manual=!manual;slider.value=angle;start=0;syncMode();
      try{localStorage.setItem(manualKey,manual?'1':'0');}catch{}
    },'mn-toggle',!playable||reduce);
    function syncMode(){slider.hidden=!manual||!playable;toggle.textContent=manual?'手动':'摆动';toggle.setAttribute('aria-pressed',String(manual));}
    syncMode();
    function display(){
      const reach=bag[3]?Mine.trace(g.rocks,angle,tool).length:85;
      rigAt(angle,40,reach,false,tool);
    }
    slider.oninput=()=>{angle=Number(slider.value);display();};
    function swing(t){
      if(!pad.isConnected||busy||manual||!playable||pad.closest('[hidden]'))return;
      if(!start)start=t-Math.asin(angle/limit)*(760-22*g.round);
      angle=Math.round(limit*Math.sin((t-start)/(760-22*g.round)));display();requestAnimationFrame(swing);
    }
    function aim(){
      busy=false;board.classList.remove('mn-moving');pad.inert=false;board.dataset.player=g.turn;
      display();if(!manual&&playable)requestAnimationFrame(swing);
    }
    async function fire(){
      if(!playable||busy||g.phase!=='dig')return;
      busy=true;pad.inert=true;
      if(!await move([angle,tool]) && pad.isConnected)aim();
    }
    for(const i of [0,1]){
      const b=button('',()=>{
        tool=tool===i?-1:i;buttons.forEach((node,j)=>node.setAttribute('aria-pressed',String(j===tool)));display();
        feedback.textContent=tool===-1?'普通抓钩':shop[tool][4]+' · 本钩生效';
      },'mn-tool',!playable||!bag[i]);
      b.setAttribute('aria-label',shop[i][0]+'，剩余 '+bag[i]);b.setAttribute('aria-pressed','false');
      b.append(icon(shop[i][1]),el('span','',`${i?'穿岩':'磁力'}${bag[i]}`));buttons.push(b);tools.append(b);
    }
    const launch=button(playable?'出钩':'等待中',fire,'mn-cast',!playable);
    toggle.addEventListener('click',()=>{if(!manual)requestAnimationFrame(swing);});
    tools.append(launch,toggle);pad.append(slider,tools,feedback);
    if(g.round>1)pad.append(line(Mine.traits[g.round-1]));
    pad.append(line(`背包 · ${g.coins[g.turn]} 矿币　卷扬机 Lv.${bag[2]}　${bag[3]?'已装瞄准镜':'普通瞄准'}${g.chain[g.turn]?`　${g.chain[g.turn]} 连击`:''}`),journal());
    if(!replay){aim();return;}
    // Reconstruct the trip from the confirmed receipt, including the removed sprites.
    pad.inert=true;board.dataset.player=last.p;board.classList.add('mn-moving');
    const cargo=last.taken.map(r=>{const n=ore(r,false);scene.append(n);return n;});
    const {down,up,total:duration}=Mine.timing(last);
    const dx=(last.x-ox)/last.length,dy=(last.y-oy)/last.length;
    feedback.textContent=`${names[last.p]}正在出钩…`;
    const started=performance.now();
    function animate(now){
      if(!pad.isConnected)return;
      const t=Math.max(0,now-started),pull=Math.min(1,Math.max(0,(t-down-120)/up));
      const len=40+(last.length-40)*(Math.min(1,t/down)-pull);
      rigAt(last.angle,len,0,t>=down,last.tool);
      if(t>=down)last.taken.forEach((r,i)=>{
        const gather=Math.min(1,(t-down)/160),offset=i?12:0;
        place(cargo[i],r.x+(ox+dx*(len+10)+offset-r.x)*gather,r.y+(oy+dy*(len+10)+offset-r.y)*gather);
        cargo[i].style.transform=`translate(-50%,-50%) scale(${1-.4*pull})`;
      });
      if(t<duration){requestAnimationFrame(animate);return;}
      update(g);ctx.onLand();lock.textContent=g.key?'已解锁':'找钥匙';
      cargo.forEach(n=>n.remove());feedback.textContent=report(last,names);
      const popup=el('span','mn-flash',last.points?`+${last.points}`:last.locked?'还没钥匙':'空钩');scene.append(popup);
      for(const n of scene.querySelectorAll('.mn-transform')){
        n.replaceWith(ore(g.rocks.find(r=>r.id===Number(n.dataset.id)),true));
      }
      if(g.phase==='dig')aim();else setTimeout(()=>{finish();pad.inert=false;},550);
    }
    requestAnimationFrame(animate);
  }
  return {draw,icon,animating};
})();
Tables.draw.mine=MineView.draw;
