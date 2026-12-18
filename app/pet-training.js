// One session stays local until the complete daily pattern can be checked by both engines.
function petTraining(ui,ctx){
  const {el,box,button,art,act,sound,now,select}=ui,{id,pet,content}=ctx;
  const {skills,drill,talents}=PetLife;
  const titles=['朝它所在的方向抛飞盘','碰一碰闪动的绒球','依次打泡、冲洗、吹干','按顺序梳完四处毛发','记住冻干藏在哪只杯子下','及时跳到亮起的安全踏板','记住口令，按原顺序重复','按食谱把材料放进小碗','左右交替拉绳，别让绳子滑走','记住它躲进了哪一处'];
  const labels=[['左边','中间','右边'],Array(6).fill('草丛'),['打泡泡','冲水','吹干'],['耳后','脖颈','背部','尾巴'],Array(6).fill('杯子'),['①','②','③','④'],['坐好','抬爪','趴下','转圈'],['鸡肉','南瓜','胡萝卜','鱼肉','燕麦','牛奶'],['左拉','右拉'],['纸箱','树丛','抱枕','窗帘','花盆']];
  const portrait=box('practice',CompanionArt.animal(id,true));
  const arena=box('workshop',portrait),list=box('courses');content.append(arena,list);
  const completed=pet.practice?.day===Living.day(now())?pet.practice.done:[];
  arena.append(el('strong','',pet.name+'的训练场'),el('p','cp-tip','每天每项首次完成提升能力和熟练度。练习 3 天，挑战加长。'));
  skills.forEach(([name,trick,attr,anim],k)=>{
    const b=button(name,()=>start(k));b.prepend(art(CompanionArt.icon(anim)));
    b.append(el('small','',`${completed.includes(k)?'今日 ✓':talents[attr]+' +2'} · ${pet.skills[k]?'Lv.'+pet.skills[k]:'未学会'}`));
    const card=box('course',b);if(pet.skills[k])card.append(button('表演 · '+trick,()=>act('perform',id,k),'link'));
    list.append(card);
  });
  function start(k){
    const [name,,attr,anim]=skills[k],pattern=drill(pet,k,now()),done=[],options=labels[k];
    const board=box('board'),hint=el('strong'),progress=el('progress'),line=el('div','cp-sequence'),bar=el('i','cp-time');
    progress.max=pattern.length;progress.value=0;board.style.setProperty('--cols',options.length===4?2:options.length===2?2:3);
    list.remove();arena.replaceChildren(box('row',button('‹ 课程',()=>select(id,3),'link'),el('b','',name),el('small','',talents[attr]+' +2')),portrait,progress,hint,line,bar,board);
    arena.classList.add('cp-session');arena.dataset.game=k;hint.textContent=titles[k];
    let timer,active=false,seq=0,swipe;
    function after(ms,fn){clearTimeout(timer);timer=setTimeout(()=>{if(board.isConnected)fn()},ms)}
    function fail(text){
      active=false;clearTimeout(timer);sound('miss');navigator.vibrate?.(35);bar.classList.remove('running');
      hint.textContent=text;line.textContent='再试一次，今天的奖励还在。';board.replaceChildren(button('重新挑战',()=>start(k),'primary'));
    }
    async function hit(i){
      if(!active)return;
      if(i!==pattern[done.length])return fail('差一点，'+pet.name+'在等你');
      active=false;clearTimeout(timer);done.push(i);sound('coin');progress.value=done.length;bar.classList.remove('running');
      portrait.dataset.action=anim;board.children[i].classList.add('cp-target');
      if(done.length===pattern.length){
        hint.textContent='完成啦！';line.textContent='正在收好爪印…';
        if(!await act('train',id,k,done)&&arena.isConnected)fail('同步中断，请重试');return;
      }
      after(k===8?70:280,turn);
    }
    function turn(){
      delete portrait.dataset.action;const step=done.length,target=pattern[step];
      active=true;line.textContent=(step+1)+' / '+pattern.length;
      board.replaceChildren(...options.map((text,i)=>{
        const b=button(text,()=>hit(i));b.dataset.choice=i;
        if(k===1||k===4)b.textContent='第 '+(i+1)+' 处';
        if(k===3)b.onpointermove=e=>{if(e.buttons===1&&Math.abs(e.movementX)+Math.abs(e.movementY)>2&&target===i)hit(i)};
        return b;
      }));
      const goal=board.children[target];
      if(k===4||k===9){
        active=false;goal.prepend(k===9?CompanionArt.animal(id):art(CompanionArt.icon('fish')));goal.classList.add('cp-target');
        after(980,()=>{goal.firstChild.remove();goal.classList.remove('cp-target');active=true;line.textContent='藏好啦，找找看！'});
      }else if(k===6){
        if(!step){
          active=false;
          const cue=()=>{
            for(const b of board.children)b.classList.remove('cp-target');
            if(seq===pattern.length){active=true;line.textContent='轮到你了';return}
            board.children[pattern[seq++]].classList.add('cp-target');line.textContent='记住 · '+seq;after(780,cue);
          };cue();
        }
      }else if(k===7){line.textContent=pattern.map((n,i)=>(i<step?'✓ ':'')+options[n]).join(' → ')}
      else{
        goal.classList.add('cp-target');
        if(k===0)goal.prepend(CompanionArt.animal(id));
        if(k===1)goal.replaceChildren(art(CompanionArt.icon('play')));
        if(k===8)portrait.style.transform=`translateX(${(step%2?1:-1)*(10-step)}%)`;
        if(k===5||k===8){
          const speed=k===5?2200:1600;bar.style.setProperty('--speed',speed+'ms');void bar.offsetWidth;bar.classList.add('running');
          after(speed,()=>fail(k===5?'踩空了一步':'绳子滑走啦'));
        }
      }
    }
    if(k===0){portrait.onpointerdown=e=>{swipe=e.clientX;portrait.setPointerCapture(e.pointerId)};
      portrait.onpointerup=e=>{const dx=e.clientX-swipe;hit(Math.abs(dx)<16?1:dx<0?0:2)};}
    turn();
  }
}
