// Browsing is local. Only opening a new board writes to the shared game state.
function marketAtlas({matches,selected,choose,names,mode,setMode,begin,invite,resume,controls,rules}){
  const {el,button,line}=Tables;
  const pane=el('div','mw-atlas'),chart=el('div','mw-chart');
  chart.setAttribute('role','group');chart.setAttribute('aria-label','商街世界地图');
  const find=id=>matches.find(g=>g.kind==='market'&&(g.world??'island')===id);
  for(const world of Market.worlds){
    const saved=find(world.id),active=saved&&!saved.result;
    const pin=button('',()=>{
      if(selected===world.id)return;
      selected=world.id;choose(selected);
      for(const b of chart.children)b.setAttribute('aria-pressed',String(b.dataset.world===selected));
      guide();
    },'mw-pin');pin.dataset.world=world.id;
    pin.setAttribute('aria-pressed',String(world.id===selected));
    pin.setAttribute('aria-label',world.name+(active?` · 第 ${Math.ceil(saved.step/2)} 天，轮到${names[saved.turn]}`:''));
    pin.append(el('b','',world.name));
    if(active)pin.append(el('small','',`第 ${Math.ceil(saved.step/2)} 天`));
    chart.append(pin);
  }
  const info=el('section','mw-guide');
  function guide(){
    const board=Market.forGame({world:selected}),world=board.world,match=find(selected);
    info.dataset.world=selected;info.replaceChildren();
    const heading=el('div','mw-title');heading.append(el('strong','',world.name),el('b','',world.tag));
    const sample=el('div','mw-sample');sample.setAttribute('aria-hidden','true');
    if(selected!=='island')marketScenery(sample,selected);
    for(const t of board.map.filter(t=>t.kind==='shop').slice(0,3)){
      const building=el('div');building.append(marketModel(t,2),el('span','',t.name));sample.append(building);
    }
    info.append(heading,el('p','',world.brief),sample,el('p','mw-tip',world.feature));
    if(match&&!match.result){
      info.append(button(`继续第 ${Math.ceil(match.step/2)} / ${match.days} 天 · 轮到${names[match.turn]} ›`,()=>resume(match),'a-primary'));
    }else{
      const days=controls([...Arcade.modes.market].sort((a,b)=>a-b).map(n=>n+' 天'),mode+' 天',v=>{
        mode=parseInt(v);setMode(mode);
        for(const b of days.children)b.setAttribute('aria-pressed',String(b.textContent===v));
      });
      const depart=button(`出发去${world.name} ›`,async()=>{
        if(pane.inert)return;
        pane.inert=true;depart.textContent='正在开局…';
        try{await begin();}finally{pane.inert=false;depart.textContent=`出发去${world.name} ›`;}
      },'a-primary');
      info.append(days,depart,button('邀请一起玩',invite,'a-plain'));
      if(match)info.append(button(Market.forGame(match).canExtend(match)?'查看上局 · 原进度续营':'查看上一局',()=>resume(match),'a-plain'));
    }
  }
  guide();
  const help=el('details','mw-help');help.append(el('summary','','玩法与奖惩'),el('p','',rules),line('完成一局获得 10 颗星。赢家抽奖励，另一位抽趣味惩罚，平局抽双人约定。'));
  pane.append(chart,info,line('每张地图单独保存进度，切换不会结束对局。'),help);return pane;
}
