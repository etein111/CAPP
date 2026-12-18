// One mixer per phone. Only the public, confirmed board drives game sounds.
function mountArcadeAudio(area) {
  'use strict';
  const open=document.getElementById('sound-open'),panel=document.getElementById('arcade-sound');
  const titles={afternoon:'午后爪印',window:'窗边对弈',market:'商街散步'};
  const themes={'经营':'market','棋盘':'window','益智':'window','合作':'afternoon'};
  const key='capp.arcade.sound.v1',channels={},buffers=new Map(),sources=new Set();
  const Context=window.AudioContext||window.webkitAudioContext;
  const file=location.protocol==='file:';
  let ctx,fx,noise,theme,scene,playing,loading,failed,away=false;
  let retryTimer, attempts=0;
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(key))||{};}catch{}
  const visible=()=>!!theme&&!document.hidden&&!away;
  const volume=name=>channels[name].on?channels[name].level/100:0;
  function display() {
    const muted=!volume('music')&&!volume('effects');
    open.classList.toggle('muted',muted);
    open.setAttribute('aria-label',muted?'声音，已静音':'声音');
    const status=!volume('music')?'音乐已关':failed?'音乐暂时不可用':
      playing&&(file||ctx?.state==='running')?'正在播放':loading?'准备中':visible()?'轻点恢复':'已暂停';
    panel.querySelector('[data-track]').textContent=`♫　${titles[theme]||'游乐场'} · ${status}`;
  }
  open.onclick=()=>{activate();panel.showModal();};
  panel.querySelector('[data-close]').onclick=()=>panel.close();
  for(const row of panel.querySelectorAll('[data-channel]')) {
    const name=row.dataset.channel,toggle=row.querySelector('button'),slider=row.querySelector('input');
    const fallback=Number(slider.value),level=saved[name]?.level;
    const channel=channels[name]={on:saved[name]?.on!==false,level:Number.isInteger(level)&&level>=0&&level<=100?level:fallback};
    function paint() {
      toggle.setAttribute('aria-checked',String(channel.on));
      slider.value=channel.level;
      row.querySelector('output').textContent=channel.on?channel.level+'%':'已关闭';
    }
    function applySettings() {
      paint();
      try{localStorage.setItem(key,JSON.stringify(channels));}catch{}
      activate();
      if(fx)fx.gain.setTargetAtTime(volume('effects'),ctx.currentTime,.01);
      if(!volume('effects'))stopEffects();
      if(playing) {
        if(file)playing.volume=volume('music');
        else playing.gain.gain.setTargetAtTime(volume('music'),ctx.currentTime,.03);
      }
    }
    const preview=()=>{if(name==='effects')effect('coin');};
    toggle.onclick=()=>{
      channel.on=!channel.on;
      if(channel.on&&!channel.level)channel.level=fallback;
      applySettings();preview();
    };
    slider.oninput=()=>{channel.level=Number(slider.value);channel.on=channel.level>0;applySettings();};
    slider.onchange=preview;
    paint();
  }

  // iOS requires creation/resume inside the tap, before the first network await.
  const inNursery=()=>!!document.getElementById('cp-home')?.open&&!document.hidden&&!away;
  function activate() {
    if(!visible()&&!inNursery())return;
    if(Context&&(volume('effects')||volume('music'))) {
      try {
        if(ctx?.state==='closed'){
          ctx.onstatechange=null;ctx=null;playing=null;loading=null;sources.clear();
        }
        if(!ctx) {
          ctx=new Context();
          ctx.onstatechange=()=>{
            display();
            if(visible() && ctx.state==='interrupted')ctx.resume().catch(()=>{});
          };
          fx=ctx.createGain();fx.gain.value=volume('effects');fx.connect(ctx.destination);
          noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.25),ctx.sampleRate);
          const data=noise.getChannelData(0);
          for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        }
        if(ctx.state!=='running')ctx.resume().catch(()=>{});
      } catch { /* Games remain usable without an audio output. */ }
    }
    updateMusic();
  }
  function stopEffects() {
    for(const src of sources)src.stop();
    sources.clear();
  }
  function stopMusic() {
    clearTimeout(retryTimer);attempts=0;
    loading=null;
    if(!playing)return;
    if(file)playing.pause();
    else {
      const {src,gain}=playing;
      gain.gain.setTargetAtTime(0,ctx.currentTime,.025);
      src.stop(ctx.currentTime+.14);
    }
    playing=null;
  }
  async function load(url) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    try {
      const res=await fetch(url,{priority:'low',signal:controller.signal,cache:attempts?'reload':'default'});
      if(!res.ok)throw Error('Music unavailable');
      return await ctx.decodeAudioData(await res.arrayBuffer());
    } finally {clearTimeout(timeout);}
  }
  async function updateMusic() {
    if(!visible()||!volume('music')){stopMusic();display();return;}
    if(playing||loading){display();return;}
    clearTimeout(retryTimer);
    const url=`music/${theme}.m4a`,request=loading={};
    failed=false;display();
    try {
      if(file) {
        // Directly opened index.html cannot fetch file: resources.
        const audio=playing=new Audio(url);
        audio.volume=volume('music');audio.loop=true;
        await audio.play();
      } else {
        if(!ctx)throw Error('No audio context');
        if(!buffers.has(url))buffers.set(url,load(url).catch(e=>{buffers.delete(url);throw e;}));
        const buffer=await buffers.get(url);
        if(loading!==request)return;
        const src=ctx.createBufferSource(),gain=ctx.createGain();
        src.buffer=buffer;src.loop=true;
        gain.gain.value=0;gain.gain.setTargetAtTime(volume('music'),ctx.currentTime,.12);
        src.connect(gain);gain.connect(ctx.destination);src.start();
        playing={src,gain};attempts=0;
        src.onended=()=>{
          if(playing?.src!==src)return;
          playing=null;
          if(visible())activate();
        };
      }
    } catch {
      if(loading!==request)return;
      playing=null;failed=true;
      if(!file&&ctx&&visible()&&attempts<3){
        retryTimer=setTimeout(()=>{if(visible()&&volume('music'))activate();},[700,2000,5000][attempts++]);
      }
    }
    if(loading===request){loading=null;display();}
  }
  function visibility() {
    if(!visible()){stopEffects();stopMusic();display();}
    else activate();
  }
  function select(next) {
    if(next===scene)return;
    scene=next;stopEffects();
    const target=next===null?null:themes[Tables.catalog[next]?.[1]]||'afternoon';
    open.hidden=!target;
    if(target!==theme){stopMusic();theme=target;}
    visibility();
  }
  function recover(){
    if(inNursery()&&ctx?.state!=='running'){activate();return}
    if(visible()&&(ctx?.state!=='running'||failed||(!playing&&!loading)))activate();
  }
  document.addEventListener('click',recover,true);
  window.addEventListener('online',recover);
  window.addEventListener('focus',recover);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',()=>{away=true;visibility();});
  window.addEventListener('pageshow',()=>{away=false;visibility();});

  // Short pitched transients plus filtered noise for physical contact and paper.
  function effect(type,delay=0,count=1) {
    if(!(visible()||inNursery())||!volume('effects')||ctx?.state!=='running'||!fx)return;
    const t=ctx.currentTime+delay;
    function sound(src,node,offset,length,level) {
      const gain=ctx.createGain(),start=t+offset;
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(level,start+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,start+length);
      node.connect(gain);gain.connect(fx);
      sources.add(src);src.onended=()=>sources.delete(src);
      src.start(start);src.stop(start+length);
    }
    function tone(offset,hz,length,level,end=hz) {
      const src=ctx.createOscillator();
      src.frequency.setValueAtTime(hz,t+offset);
      src.frequency.exponentialRampToValueAtTime(end,t+offset+length);
      sound(src,src,offset,length,level);
    }
    function rustle(offset,hz,length,level) {
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      src.buffer=noise;filter.type='bandpass';filter.frequency.value=hz;src.connect(filter);
      sound(src,filter,offset,length,level);
    }
    function tap(offset,hz,level) {
      tone(offset,hz,.118,level,hz*.86);
      tone(offset,hz*2.63,.055,level*.52);
      rustle(offset,2400,.052,level*.85);
    }
    function bells(notes,spacing=.095) {
      notes.forEach((hz,i)=>{
        tone(i*spacing,hz,.53,.17);
        tone(i*spacing,hz*2.01,.24,.035);
      });
    }
    switch(type) {
      case 'start':bells([392,523,659]);break;
      case 'win':bells([523,659,784,1047,1319,1047],.115);break;
      case 'tie':bells([523,587,784],.16);break;
      case 'encourage':bells([659,587,523,784],.16);break;
      case 'black':tap(0,482,.32);break;
      case 'white':tap(0,635,.3);break;
      case 'drop':tap(0,352,.29);tap(.13,435,.13);break;
      case 'flip':for(let i=0;i<Math.min(6,count);i++)tap(.044*i,550+i*54,.15);break;
      case 'brush':rustle(0,1650,.22,.12);break;
      case 'slide':rustle(0,940,.18,.35);tap(.08,414,.19);break;
      case 'snack':for(let i=0;i<count;i++){rustle(i*.079,2100,.1,.32);tap(i*.079,520+i*105,.14);}break;
      case 'paper':rustle(0,1300,.21,.34);rustle(.04,2400,.14,.17);break;
      case 'draw':rustle(0,1700,.23,.4);bells([659,988,1319]);break;
      case 'tick':tap(0,697,.11);break;
      case 'dial':tap(0,280,.18);rustle(.022,2250,.052,.16);tap(.04,610,.12);break;
      case 'magic':bells([784,988,1175,1568],.055);break;
      case 'haul':tap(0,550,.28);bells([784,1175,1568],.07);break;
      case 'splash':tone(0,340,.18,.24,1080);tone(.09,630,.16,.19,1570);bells([880,1319],.12);break;
      case 'orbit':tone(0,415,.26,.21,1661);bells([659,988,1319,1976],.065);break;
      case 'empty':rustle(0,310,.13,.4);tone(0,320,.19,.28,128);tone(.13,190,.23,.21,84);break;
      case 'miss':tone(0,390,.15,.13,285);tone(.13,294,.16,.11,196);break;
      case 'scan':tone(0,440,.27,.09,1175);tone(.27,1175,.16,.08,880);break;
      case 'cook':rustle(0,1300,.22,.16);tap(.15,444,.14);bells([659,988],.19);break;
      case 'lock':tap(0,342,.18);tap(.052,656,.22);break;
      case 'pair':bells([659,784,1047]);break;
      case 'reveal':bells([494,740]);break;
      case 'debit':bells([784,523],.09);break;
      case 'whistle':tone(0,466,.38,.13,660);tone(.17,587,.36,.1,784);break;
      case 'festival':bells([523,659,784,1047,988,784],.105);break;
      case 'drizzle':rustle(0,2300,.48,.23);tone(.1,740,.16,.1,540);tone(.33,880,.22,.1,660);break;
      case 'shutter':tap(.32,440,.23);rustle(.34,4400,.12,.36);tap(.41,335,.2);break;
      case 'coin':bells([988,1319],.075);break;
      case 'build':for(const t of [.23,.50,.77])tap(t,260,.27);tone(.93,659,.24,.15);tone(1.05,988,.42,.15);break;
      case 'dice':[0,.047,.105,.18,.24,.346,.48,.56].forEach((at,i)=>tap(at,i%2?650:410,.19));break;
      case 'step':tap(0,count%2?285:352,.16);break;
    }
  }
  function market(prev,g,reduce) {
    const motion=g.motion;
    if(!motion||motion.id!==(prev.motion?.id||0)+1)return 0;
    const count=prev.trip!==g.trip?Math.abs(g.travel.steps):0;
    const lead=!reduce&&motion.event&&(motion.event==='travel'||!motion.items?.length)?1.18:0;
    const duration=reduce?0:Tables.travelDuration(count)/1000;
    const pause=!reduce&&motion.home?1.12:0,landing=lead+duration+pause;
    if(prev.rollNo!==g.rollNo)effect('dice');
    if(duration)for(let i=1;i<=count;i++)effect('step',lead+duration*i/count+(g.travel.from+i>Market.map.length?pause:0),i);
    if(g.phase==='letter'&&prev.phase!=='letter')effect('draw');
    else if(g.phase==='draw'&&count)effect('reveal',landing);
    else if(g.receipt?.kind==='build')effect(reduce?'lock':'build',landing);
    else if(g.receipt?.kind==='shield')effect('reveal',landing);
    else if(reduce&&motion.entries.length)effect('coin');
    else if(!count&&prev.rollNo===g.rollNo&&!motion.event&&!motion.entries.length)effect('lock');
    return landing;
  }
  function change(prev,g,player,lead=0) {
    if(prev?.id!==g.id){effect('start');return;}
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scored=g.score.some((n,i)=>n>prev.score[i]);
    let delay=0;
    switch(g.kind) {
      case 'gomoku':case 'reversi':
        effect(g.board[g.last]===g.first?'black':'white');
        if(g.flipped)effect('flip',.085,g.flipped.length);
        break;
      case 'four':delay=reduce?0:.375;effect('drop',delay);break;
      case 'boxes':effect('brush');if(scored)effect('pair',.07);break;
      case 'market':delay=market(prev,g,reduce);break;
      case 'mine':
        if(g.sprint){if(g.phase==='rush'&&prev.phase==='ready')effect('start');break;}
        if(g.last && prev.casts!==g.casts){
          const {down,total}=Mine.timing(g.last);
          delay=reduce?0:(total-lead)/1000;
          const k=g.last.taken[0]?.k;
          if(!reduce&&!lead)effect('slide');
          effect(k==null?'empty':k>=20?'haul':k>=15?'orbit':k>=12?'splash':'haul',reduce?0:Math.max(0,down-lead)/1000);
          if(g.last.points)effect(g.last.points>=250?'pair':'coin',reduce ? .28 : delay);
        }else effect(g.phase!==prev.phase?'start':g.turn===prev.turn?'coin':'lock');
        break;
      case 'memory':
        effect('paper');
        if(g.board.some((v,i)=>v>=0&&prev.board[i]===-1))effect('pair',.15);
        else if(g.open.length===2&&prev.open.length!==2)effect('miss',.12);
        break;
      case 'snacks':effect('snack',0,g.took);break;
      case 'puzzle':effect('slide');break;
      case 'code':
        if(g.clues?.length>prev.clues?.length)effect('scan');
        else {effect('lock');if(!g.result)effect(g.tries.at(-1).a?'reveal':'tick',.23);}
        break;
      case 'truth':
        if(g.phase==='reveal'&&prev.phase!=='reveal'){effect('paper');effect('pair',.26);}
        else if(g.ticket!==prev.ticket)effect('draw');
        else if(g.stamps?.some((stamp,p)=>stamp!==prev.stamps?.[p]))effect('pair');
        else effect('lock');
        break;
      case 'sketch':effect(scored?'pair':g.phase==='guess'&&prev.phase==='guess'?'lock':'paper');break;
      case 'auction':case 'cafe':case 'rps':case 'quiz':
        if(g.reveals.length===prev.reveals.length)effect('lock');
        else if(g.kind==='cafe'){
          effect('cook');
          if(g.reveals[0].lotWinner>=0)effect('coin',.42);
        }
        else if(g.kind==='auction')effect('coin');
        else effect(g.kind==='quiz'&&scored?'pair':'reveal');
        break;
    }
    if(g.result&&!prev.result) {
      const w=g.result.winner;
      const won=w==='team'||Number.isInteger(w)&&(player===null||w===player);
      effect(won?'win':w==='tie'?'tie':'encourage',delay+.42);
    }
  }
  return {select,effect,change};
}
