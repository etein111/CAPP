// Moonlight post office. Only local artwork is parsed as SVG; letters use textContent.
const TruthView=(()=>{
  const {el,button,row}=Tables;
  const R=Truth;
  const star='<path d="M0 -12 Q2 -2 10 0 Q2 2 0 12 Q-2 2 -10 0 Q-2 -2 0 -12" fill="#fff7b3"/>';
  const heart='<path d="M0 10C-28 -6 -8 -20 0 -8C9 -20 28 -6 0 10Z" fill="#fff4cd"/>';
  const letter=`<g stroke="#924b49" stroke-width="3" stroke-linejoin="round">
    <rect x="-44" y="-26" width="88" height="59" rx="8" fill="#dd9677"/>
    <rect x="-44" y="-30" width="88" height="59" rx="8" fill="#ffebb5"/>
    <path d="M-41 26L-8 1Q0 -6 8 1L41 26" fill="#fff4cf" stroke="#e4a370"/>
    <path d="M-43 -23Q-43 -30 -36 -30H36Q43 -30 43 -23L7 6Q0 11 -7 6Z" fill="#fffbdd"/>
    <circle cy="5" r="13" fill="#e15958"/><g transform="translate(0 6) scale(.62)" stroke="none">${heart}</g></g>`;
  const box=`<g stroke="#71394b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="0" cy="75" rx="85" ry="12" fill="#633850" opacity=".32" stroke="none"/>
    <rect x="-12" y="15" width="25" height="57" rx="6" fill="#a35640"/><path d="M-6 33V67" stroke="#efaa6d"/>
    <rect x="-35" y="60" width="72" height="14" rx="7" fill="#e69358"/>
    <path d="M-66 32V-22Q-66 -72 -21 -72H18Q66 -72 66 -22V24Q66 32 58 32Z" fill="#ba4854"/>
    <path d="M-54 -56Q-43 -72 -24 -72H20Q51 -72 60 -47L55 -43L-53 -45Z" fill="#ff927b" stroke="none"/>
    <path d="M-66 31V-24C-66 -86 30 -86 30 -24V31Z" fill="#ff786e"/>
    <path d="M-57 20V-24C-57 -75 21 -75 21 -24V20Z" fill="#f45659" stroke="#ffd197" stroke-width="3"/>
    <path d="M-46 -44Q-34 -59 -17 -59" stroke="#ffe2ad" stroke-width="6"/>
    <rect x="-49" y="-35" width="62" height="15" rx="7" fill="#5e3851" stroke="#ffba82"/>
    <path d="M-44 -22H9" stroke="#ffaf83"/>
    <g transform="translate(-18 1)" stroke="none">${heart}</g>
    <path d="M-68 26H67Q76 26 76 34Q76 42 65 42H-68Q-78 42 -78 34Q-78 26 -68 26Z" fill="#ffc476"/>
    <path d="M-60 31H29" stroke="#fff4c6"/>
    <g class="tl-flag"><path d="M48 -13V-84H85L76 -70L85 -56H48" fill="#ffd06f"/><circle cx="48" cy="-13" r="10" fill="#ffc363"/></g>
    </g>`;
  function svg(view,body){
    const shell=el('div');shell.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" aria-hidden="true">${body}</svg>`;
    return shell.firstChild;
  }
  function icon(){
    const n=el('span','a-icon tl-icon');
    n.append(svg('-110 -108 220 208',`<g transform="rotate(-7)">${box}</g><g transform="translate(49 44) rotate(16) scale(1.1)">${letter}</g><g transform="translate(-75 -70) scale(1.5)">${star}</g>`));return n;
  }
  const pine=`<path d="M0 -115Q-8 -117 -32 -59L-23 -61Q-53 -23 -35 -26L-28 -27L-51 6H51L28 -27Q57 -13 23 -61L32 -59Q9 -117 0 -115"/>`;
  const cottage=`<g fill="#845674" stroke="#67507a" stroke-width="3"><rect x="-30" y="-55" width="60" height="53" rx="6"/><path d="M-42 -44L-8 -82Q0 -90 8 -82L42 -44Z" fill="#dc7880"/><path d="M-38 -44L-3 -79Q0 -82 4 -79L37 -44" stroke="#ffc9a0" stroke-width="6" fill="none"/><rect x="-12" y="-41" width="24" height="25" rx="6" fill="#ffe093"/><path d="M0 -40V-16M-11 -28H12"/></g>`;
  function panorama(){
    const group=(x,y,body,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
    const scatter=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
    return svg('0 0 720 306',`
      <defs><linearGradient id="tl-evening" x2="0" y2="1"><stop stop-color="var(--sky)"/><stop offset=".46" stop-color="var(--dusk)"/><stop offset=".8" stop-color="#ffb38e"/></linearGradient>
      <radialGradient id="tl-halo"><stop stop-color="#ffeb89" stop-opacity=".68"/><stop offset="1" stop-color="#ffdc81" stop-opacity="0"/></radialGradient></defs>
      <rect width="720" height="306" fill="url(#tl-evening)"/>
      ${scatter(45,i=>group(i*137%720,i*73%138,`<circle r="${i%3+1}" fill="#fff4e1" opacity=".7"/>`))}
      <g class="tl-twinkle">${scatter(10,i=>group(37+i*71,i*47%93+16,star,.5+i%3*.22))}</g>
      <g transform="translate(540 56)"><circle r="82" fill="url(#tl-halo)"/><path d="M-9 -38A40 40 0 1 0 38 12Q-15 21 -9 -38" fill="#ffdf88" stroke="#fff3bb" stroke-width="5"/><path d="M-24 0q5 7 10 0" stroke="#964e55" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="-24" cy="10" rx="7" ry="4" fill="#ffa28f"/>${group(16,-15,star,1.3)}</g>
      <g fill="#ffd2c4" opacity=".72">${[[-18,109],[350,115],[654,79],[209,67]].map(([x,y])=>group(x,y,'<path d="M-63 0Q-69 -24 -34 -20Q-4 -67 25 -21Q51 -25 53 -11Q78 -9 73 0Z"/>')).join('')}</g>
      <path fill="#996992" d="M0 122Q80 90 202 166Q330 90 471 156Q636 87 720 129V246H0Z"/>
      <path fill="#715882" d="M0 180Q143 100 380 180Q544 125 720 155V237H0Z"/>
      ${group(251,192,cottage,.84)}${group(448,190,cottage,.66)}${group(603,180,cottage,1.12)}
      <g fill="#524875">${scatter(14,i=>group(53*i,214,pine,.45+i*7%5*.15))}</g>
      <g fill="#353e67">${[[-10,1.8],[52,1.33],[685,1.32],[724,1.91]].map(([x,k])=>group(x,209,pine,k)).join('')}</g>
      <g stroke="#683c54" stroke-width="5" fill="#b36259">${scatter(12,i=>`<rect x="${i*63}" y="180" width="25" height="56" rx="7"/>`)}<rect x="-4" y="180" width="730" height="18" rx="7" fill="#e79772"/></g>
      <path d="M0 182H720" stroke="#ffd490" stroke-width="5"/>
      <path d="M0 223H720V306H0Z" fill="#cf7762"/>
      <path d="M0 228H720M0 263H720M0 297H720" stroke="#f8ae77" stroke-width="7"/>
      <path d="M0 222H720M0 257H720M0 291H720M48 222L-5 306M195 222L157 306M320 222L312 306M456 222L471 306M605 222L645 306" stroke="#94495c" stroke-width="4"/>
      ${[155,565].map(x=>group(x,238,'<ellipse rx="103" ry="18" fill="#753856" opacity=".4"/>')).join('')}
      ${group(360,174,box,1.15)}
      ${[0,1].map(p=>`<g transform="translate(${720*p} 0) scale(${p?-1:1} 1)">
      <path d="M-5 5Q75 82 182 -4" stroke="#533f63" stroke-width="4" fill="none"/>
      ${[[20,29],[68,44],[121,39],[164,20]].map(([x,y])=>group(x,y,'<path d="M0 -10V1" stroke="#5d465a" stroke-width="4"/><circle r="24" fill="url(#tl-halo)"/><ellipse rx="6" ry="9" fill="#fff2b5"/>')).join('')}
      <path d="M0 310V189Q43 185 37 236Q79 193 75 259Q116 235 116 289Q179 271 170 310" fill="#446966" stroke="#354862" stroke-width="5"/>
      ${scatter(6,i=>group(11+i*23,216+i*15+i%2*12,`<path d="M0 25V0" stroke="#9bc382" stroke-width="5"/><g fill="${i%2?'#ffa89f':'#ffe7b9'}">${scatter(5,j=>`<ellipse cy="-8" rx="6" ry="8" transform="rotate(${72*j})"/>`)}</g><circle r="5" fill="#f09b44"/>`,.75+i%3*.2))}</g>`).join('')}
      <g class="tl-mail"><g transform="translate(341 99) rotate(-9)">${letter}</g></g>
      <g class="tl-comet">${group(438,42,star,1.1)}<path d="M439 42L588 -16L450 45" fill="#fff6b6"/></g>`);
  }
  function scene(pair,night=false){
    const stage=el('div','tl-scene');stage.setAttribute('aria-hidden','true');stage.dataset.night=night;
    stage.append(panorama());
    for(const [p,role] of ['cat','dog'].entries()){
      const actor=el('div','tl-actor tl-side'+p);
      const img=petAvatar(role);actor.append(img);stage.append(actor);
      const pet=pair[role].pose.split('-')[0];
      Wardrobe.duet(pet,p,true).then(sprite=>{if(stage.isConnected)img.replaceWith(sprite.canvas);}).catch(()=>{});
    }
    return stage;
  }
  function setup({mode,pair,offline,match,select,resume,begin,invite}){
    const pane=el('div','a-pad tl-setup'),sky=scene(pair);
    const title=el('div','tl-title');title.append(el('h2','','月光邮局'),el('small','','两人寄出，一起拆信'));
    sky.append(title);pane.append(sky);
    if(match&&!match.result){pane.append(el('strong','',R.modeName(match.mode)),button('继续玩',resume,'tl-primary'));return pane;}
    let t=R.theme(mode),count=mode%10;
    const options=el('div','tl-options'),duration=el('div','tl-duration'),tabs=el('div','tl-tabs');
    const note=el('small','tl-note');
    const inviteBtn=button('邀请一起玩',invite,'tl-primary'),startBtn=button(offline?'同屏开一局':'直接开局',begin,'tl-secondary');
    function update(){
      const dark=t>=R.night;
      select(10*t+count);sky.dataset.night=dark;
      tabs.childNodes.forEach((b,i)=>b.setAttribute('aria-pressed',String(Boolean(i)===dark)));
      duration.childNodes.forEach((b,i)=>b.setAttribute('aria-pressed',String(R.lengths[i]===count)));
      for(const b of options.children){
        b.hidden=(Number(b.value)>=R.night)!==dark;
        b.setAttribute('aria-pressed',String(Number(b.value)===t));
      }
      note.textContent=dark?'暧昧、亲吻与亲密偏好 · 双方确认才抽题，可随时换题。':'从轻松聊到走心，可以换题。读完翻页，信里写的话就会清除。';
    }
    tabs.append(button(`日常来信 · ${R.questions.filter(q=>q.theme<R.night).length}`,()=>{t=0;update();}),button(`深夜来信 · ${R.questions.filter(q=>q.theme>R.night).length}`,()=>{t=R.night;update();}));
    R.themes.forEach((name,i)=>{
      const b=button(i===0?'随机漫游':name,()=>{t=i;update();});b.value=i;options.append(b);
    });
    for(const n of R.lengths)duration.append(button(`${n} 题`,()=>{count=n;update();}));
    update();pane.append(tabs,options,note,duration,row(inviteBtn,startBtn),el('small','',`一起完成 · ${Arcade.bonuses.truth} 颗星星、惊喜币和双人约定`));
    if(match)pane.append(button('查看上一局',resume,'a-plain'));
    return pane;
  }
  function render({g,pad,pair,names,me,move,playable,draft,offline}){
    const night=R.theme(g.mode)>=R.night,sky=scene(pair,night);
    pad.classList.add('tl-play');pad.dataset.phase=g.phase;
    const progress=el('div','tl-progress');progress.append(el('b','',`${g.round} / ${g.total}`));
    for(let i=0;i<g.total;i++){
      const light=svg('-11 -13 22 26',star);light.classList.toggle('lit',i<g.round-1||i===g.round-1&&['reveal','complete'].includes(g.phase));progress.append(light);
    }
    sky.append(progress);pad.append(sky);
    if(g.result){sky.append(el('div','tl-end','每一封信都送到啦'));return;}
    const badges=names.map((name,p)=>{
      const badge=el('span','tl-badge tl-side'+p);sky.append(badge);return badge;
    });
    const send=(op,...args)=>move([op,g.ticket,...args]);
    const card=el('div','tl-card');pad.append(card);
    const q=R.questions[g.card];
    const decals=[];
    const refresh=state=>{
      if(!sky.isConnected&&state!==g)return false;
      for(let p=0;p<2;p++){
        const done=state.ready[p],phase=g.phase;
        const caption=phase==='answer'?done?'已寄出':'写信中':phase==='consent'?done?'愿意':'考虑中':done?'已读':'读信中';
        badges[p].textContent=names[p]+' · '+caption;
        badges[p].classList.toggle('sent',done);
        sky.querySelector('.tl-actor.tl-side'+p).classList.toggle('tl-bounce',done);
        if(decals[p]){
          const stamp=state.stamps[1-p];
          if(stamp!==null&&decals[p].textContent!==R.stamps[stamp]){
            decals[p].textContent=R.stamps[stamp];decals[p].hidden=false;
            if(!matchMedia('(prefers-reduced-motion: reduce)').matches)decals[p].animate([{transform:'scale(1.8) rotate(-16deg)',opacity:0},{transform:'scale(1) rotate(-9deg)',opacity:1}],{duration:260});
          }
        }
      }
      if(state.stamps)pad.querySelectorAll('.tl-reactions button').forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(state.stamps[me]===i));
      });
      const sender=state.ready.findIndex(Boolean);
      if(g.phase==='answer'&&sender!==-1){sky.dataset.sender=sender;}
      return true;
    };
    draft.refresh=refresh;
    if(g.phase==='consent'){
      card.append(el('span','tl-label','只寄给彼此'),el('h3','','今晚想拆深夜来信吗？'),el('p','',`${R.modeName(g.mode)}。会聊到暧昧、身体吸引或性偏好。两人都愿意才会开始，不想回答可换题。`));
      pad.append(playable?button('我愿意，拆深夜来信',()=>send('yes'),'tl-primary'):el('strong','','等另一只确认中…'),button('今晚聊日常吧',()=>send('day'),'tl-secondary'));
    }else{
      const head=el('div','tl-label',`${q.category}  ·  ${['暖场','走心','深聊'][q.depth]}`);
      card.append(head,el('h3','',q.text));
      if(g.phase==='answer'){
        if(playable){
          const input=el('textarea','tl-input');input.rows=3;input.placeholder=`给${names[1-me]}写几句…`;input.maxLength=R.limit;
          input.setAttribute('aria-label','我的真心话');input.value=draft.text||'';
          const submit=button('封好寄出',()=>send('answer',input.value),'tl-primary');
          const length=el('small','tl-count');
          function cache(){draft.text=input.value;length.textContent=`${input.value.length} / ${R.limit}`;submit.disabled=!input.value.trim();}
          input.oninput=cache;cache();
          card.append(input,length);
          pad.append(row(button('换一题',()=>send('skip'),'tl-secondary'),submit));
        }else{
          const sealed=el('div','tl-sealed');sealed.append(svg('-54 -38 108 80',letter),el('b','','信已封好，等另一只寄出'));
          pad.append(sealed,button('换一题，撤回这封信',()=>send('skip'),'tl-secondary'));
        }
        pad.append(el('small','','换题不扣星，双方本题的信都会清除。'));
      }else{
        const letters=el('div','tl-letters');
        for(const p of [1-me,me]){
          const note=el('div','tl-letter');decals[p]=el('span','tl-decal');decals[p].hidden=true;
          note.append(el('b','',names[p]+(offline?'':p===me?' · 我':'')),decals[p],el('div','',g.answers[p]));letters.append(note);
        }
        pad.append(letters);
        if(playable){
          const reactions=el('div','tl-reactions');
          R.stamps.forEach((text,i)=>reactions.append(button(text,()=>send('stamp',i))));
          pad.append(el('small','','给对方的信盖个章'),reactions);
        }
        pad.append(el('div','tl-follow','再聊一句 · '+q.followup),playable?button(g.round<g.total?'读完了，下一题':'读完了，点亮星空',()=>send('read'),'tl-primary'):el('strong','','等另一只读完…'));
      }
    }
    refresh(g);
  }
  return {render,icon,setup};
})();
