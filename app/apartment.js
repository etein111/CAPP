function mountApartment(root,art){
  const {places,catalog,layout,own,fits}=Living;
  const q=s=>root.querySelector(s),stage=q('.home-diorama'),rail=q('.room-rail'),copy=q('.room-copy');
  const map=q('.room-map'),title=q('.room-title'),signs=q('.room-signs'),furniture=q('#lf-furniture');
  const actors=[q('.kitty'),q('.pup')],roles=['cat','dog'];
  const activity={work:0,game:0,calligraphy:0,idle:0,sleep:1,cook:2,eat:2,school:3,bath:4,toilet:4};
  const desks={work:'work-desk',game:'game-desk',calligraphy:'ink-desk'};
  // IDs retain the order of the original four furniture slots. The bathroom is off the hall.
  const atlas=[1,4,2,0,3],doors=[[[3,'← 玄关']],[[2,'↓ 厨房'],[4,'↘ 卫生间']],
    [[3,'↘ 玄关'],[4,'↑ 卫生间'],[1,'↑ 卧室']],[[2,'↖ 开放厨房'],[0,'客厅 →']],[[2,'↓ 厨房'],[1,'↑ 卧室']]];
  const actions=[['work','game','calligraphy'],['sleep'],['cook','eat'],['school'],['bath','toilet']];
  const labels=Object.fromEntries(petActivities.map(([a,n])=>[a,n]));
  let pair,store,current=3,me=0,state,save,shop,draft,baseline,selected,tab,drag,busy=false,saving=false;
  let stopped=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.round(n)));
  const note=text=>copy.textContent=text;
  function el(tag,cls,text){const node=document.createElement(tag);node.className=cls;if(text)node.textContent=text;return node}
  function button(text,fn,cls=''){
    const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;
  }
  function itemArt(i){
    const pic=el('i','room-item');pic.dataset.item=i;
    pic.style.backgroundPosition=`${i%4*100/3}% ${Math.floor(i/4)*50}%`;
    return pic;
  }
  function address(p){
    const {pose,position}=pair[roles[p]],act=pose.split('-')[1],r=activity[act];
    if(act==='idle'&&position&&places[position[0]])return position;
    if(act==='sleep')return [r,p?64:36,56];
    return [r,p?69:31,act==='idle'?81:77];
  }
  const occupied=(items,r,x,y)=>items.some((pt,i)=>pt&&i!==8&&pt[0]===r&&Math.abs(x-pt[1])<18&&Math.abs(y-pt[2])<12);
  function nearest(r,x,y,other){
    const items=state?layout(state.life).items:[];
    const free=(u,v)=>!occupied(items,r,u,v)&&(!other||other[0]!==r||Math.abs(u-other[1])>=25||Math.abs(v-other[2])>=21);
    x=clamp(x,14,86);y=clamp(y,62,92);
    if(free(x,y))return [r,x,y];
    let best,dist=Infinity;
    for(let u=14;u<=86;u+=2)for(let v=62;v<=92;v+=2){
      const d=(x-u)**2+(y-v)**2;
      if(d<dist&&free(u,v)){best=[r,u,v];dist=d}
    }
    return best;
  }
  function actor(p,point){
    const node=actors[p],pose=pair[roles[p]].pose,act=pose.split('-')[1],desk=desks[act];
    const [room,x,y]=point,visible=room===current&&!draft;
    const moving=visible&&!node.hidden&&node.style.left&&(node.style.left!==x+'%'||node.style.top!==y+'%');
    node.hidden=!visible;node.dataset.pose=pose;
    node.style.setProperty('--love-y',act==='sleep'?'27%':'11%');
    Object.assign(node.style,{left:x+'%',top:y+'%',width:(act==='sleep'?41:desk?40:34+(y-62)*.18)+'%',zIndex:y*2+1});
    for(const [sel,src] of [['.desk',desk&&art.prop(desk)],['.pet-sprite',art.resident(pose,stopped)],['.front',act==='game'&&art.prop('game-computer')]]){
      const img=node.querySelector(sel);img.hidden=!src;
      if(src&&img.getAttribute('src')!==src)img.src=src;
    }
    if(moving&&!stopped)node.animate([{translate:'0 0'},{translate:'0 -6%'},{translate:'0 0'}],{duration:180,iterations:3});
  }
  function showMap(open){
    map.hidden=!open;title.setAttribute('aria-expanded',String(open));
    if(!open)return;
    map.replaceChildren();
    for(const i of [1,4,2,3,0]){
      const who=roles.map((r,p)=>address(p)[0]===i?(p===me?'我':pair[r].name):'').filter(Boolean);
      const b=button(places[i],()=>go(i),'map-'+i);
      b.append(el('small','',who.join(' · ')));b.setAttribute('aria-current',String(current===i));map.append(b);
    }
    map.append(el('span','map-guide','点房间前往'));
  }
  title.onclick=()=>showMap(map.hidden);
  async function move(act,position){
    if(busy||draft||!pair)return;
    const pet=pair[pair.me],data={name:pet.name,pose:pet.pose.split('-')[0]+'-'+act};
    if(position)data.position=position;
    busy=true;
    const destination=position?.[0]??activity[act],sessionRole=pair.me;
    const leaving=destination!==current&&!stopped;
    const direction=destination===0?1:current===0?-1:destination===3?1:-1;
    const step=leaving?actors[me].animate([
      {translate:'0 0'},{translate:`${direction*28}% -10%`,opacity:.85},
      {translate:`${direction*55}% 0`,opacity:0}
    ],{duration:240,fill:'forwards'}):null;
    try{
      if(step)await step.finished;
      if(pair.me!==sessionRole)return;
      await store.save(sessionRole,data);
      if(leaving&&!stopped)actors[me].animate([
        {translate:`${-direction*55}% 0`,opacity:0},{translate:`${-direction*24}% -10%`},{translate:'0 0',opacity:1}
      ],{duration:310});
    }catch{note('没能到达，请稍后再试。')}finally{step?.cancel();busy=false}
  }
  function walk(r,x,y){
    const next=nearest(r,x,y,address(1-me));
    if(next)move('idle',next);else note('这里有些挤，先收起一件家具吧。');
  }
  function go(r){
    showMap(false);
    if(draft){current=r;selected=null;paint();return}
    if(r!==current)walk(r,me?65:35,81);
  }
  function controls(){
    title.textContent=places[current]+' ⌄';
    signs.replaceChildren();rail.replaceChildren();
    if(draft){editor();return}
    for(const [r,label] of doors[current])signs.append(button(label,()=>go(r)));
    const pet=pair[pair.me],other=pair[roles[1-me]],there=address(1-me)[0];
    for(const act of actions[current]){
      if(validPetPose(pair.me,pet.pose.split('-')[0]+'-'+act)){
        const b=button(labels[act],()=>move(act));b.setAttribute('aria-pressed',String(pet.pose.endsWith('-'+act)));rail.append(b);
      }
    }
    if(there!==current)rail.append(button('去找对方',()=>go(there)));
    const edit=button('装修',()=>decorate(),'edit-home');edit.disabled=!state;rail.append(edit);
    note((there===current?'你们都在'+places[current]:other.name+'在'+places[there])+' · 点地面走动，点左上角看路线');
  }
  function positionItem(pic,[,x,y,flip],i){
    Object.assign(pic.style,{left:x+'%',top:y+'%',zIndex:i===8?1:y*2,width:[21,30,23,24,24,30,31,23,34,15,32,22][i]+'%',
      transform:`translate(-50%,-91%) scaleX(${flip?-1:1})`});
  }
  function display(){
    if(!state)return;
    const {items,styles}=draft||layout(state.life),[floor,rug,light]=styles[current];
    Object.assign(stage.dataset,{floor,rug,light});
    furniture.replaceChildren();
    items.forEach((point,i)=>{
      if(!point||point[0]!==current)return;
      const pic=itemArt(i);positionItem(pic,point,i);pic.classList.toggle('picked',draft&&i===selected);furniture.append(pic);
    });
  }
  function paint(){
    if(!pair)return;
    if(!draft)current=address(me)[0];
    const index=atlas[current],changed=stage.dataset.room!==String(current);
    stage.dataset.room=current;root.classList.toggle('renovating',!!draft);
    root.classList.toggle('is-still',stopped);
    q('.floorplan').style.backgroundPosition=`${index%3*50}% ${index<3?0:100}%`;
    if(changed&&!stopped)stage.animate([{opacity:.45,transform:'scale(1.04)'},{opacity:1,transform:'none'}],{duration:340});
    const points=[address(0),address(1)];
    // Keep both avatars visible even if simultaneous taps or new furniture occupy the same point.
    if(!draft){
      for(const p of [0,1]){
        const [room,x,y]=points[p];
        if(y>=62)points[p]=nearest(room,x,y,p?points[0]:null)||points[p];
      }
    }
    actor(0,points[0]);actor(1,points[1]);
    display();controls();Wardrobe.refresh();
    if(!map.hidden)showMap(true);
  }
  function point(e){
    const rect=stage.getBoundingClientRect();
    return [(e.clientX-rect.left)*100/rect.width,(e.clientY-rect.top)*100/rect.height];
  }
  stage.onclick=e=>{
    if(!map.hidden){showMap(false);return}
    if(draft||busy)return;
    const [x,y]=point(e);
    if(y>=50)walk(current,x,y);
    else if(current===1)move('sleep');
    else if(current===2)move(x<46?'eat':'cook');
    else if(current===4)move('bath');
    else if(current===3)document.querySelector('.lf-tools button:nth-child(2)').click();
    else walk(current,x,64);
  };
  function decorate(item=null){
    if(!state||busy||saving)return;
    if(draft&&item!==null&&own(state,item)){
      tab=0;pick(item);return;
    }
    showMap(false);baseline=JSON.stringify(layout(state.life));draft=JSON.parse(baseline);
    tab=0;selected=null;
    if(item!==null&&own(state,item)){
      current=draft.items[item]?.[0]??current;
      pick(item);
    }else paint();
    root.scrollIntoView({behavior:stopped?'instant':'smooth',block:'nearest'});
  }
  function pick(i){
    if(saving)return;
    const prior=draft.items[i];
    if(prior?.[0]!==current){
      let point;
      for(const y of [68,86])for(const x of [14,86,38,62]){
        const test=[current,x,y,prior?.[3]||0];
        if(!point&&fits(draft.items,i,test))point=test;
      }
      if(!point){note('空间不够，先收起一件家具。');return}
      draft.items[i]=point;
    }
    selected=i;paint();
  }
  function closeEditor(){
    draft=drag=null;showMap(false);paint();
  }
  async function commit(){
    if(saving)return;
    if(JSON.stringify(layout(state.life))!==baseline){note('对方刚更新了装修，请取消后重新打开。');return}
    saving=true;root.classList.add('is-saving');note('正在保存…');
    try{
      if(await save(['decorate',baseline,draft.items,draft.styles])){closeEditor();note('装修已保存到两个人的小窝。')}
      else note('装修未保存，请检查连接或重新打开装修。');
    }finally{saving=false;root.classList.remove('is-saving')}
  }
  function editor(){
    const row=el('div','decor-row'),tabs=el('div','decor-tabs'),tray=el('div','decor-tray');
    const names=['家具','地板','地毯','灯光'];
    names.forEach((name,i)=>{
      const b=button(name,()=>{selected=null;tab=i;paint()});b.setAttribute('aria-pressed',String(tab===i));tabs.append(b);
    });
    const style=draft.styles[current];
    if(!tab){
      catalog.forEach(([name],i)=>{
        if(!own(state,i))return;
        const where=draft.items[i]?.[0],b=button(name,()=>pick(i));
        b.prepend(itemArt(i));b.setAttribute('aria-pressed',String(i===selected));
        if(where!=null)b.append(el('small','',places[where]));tray.append(b);
      });
      tray.append(button('＋ 小铺',()=>{shop()}));
      if(selected!==null){
        row.append(button('翻转',()=>{draft.items[selected][3]^=1;display()}),
          button('收起',()=>{draft.items[selected]=null;selected=null;paint()}));
      }
    }else{
      const choices=[[],['原色','浅橡木','胡桃木','海盐砖'],['无','奶油花','莓果格','鼠尾草'],['自然','暖灯','月色','蜜桃']];
      choices[tab].forEach((name,i)=>{
        const b=button(name,()=>{style[tab-1]=i;paint()});b.setAttribute('aria-pressed',String(i===style[tab-1]));tray.append(b);
      });
    }
    row.append(button('取消',closeEditor),button('保存装修',commit,'edit-home'));
    rail.append(tabs,tray,row);note(tab?'左上角可切换房间，每间独立搭配。':'点家具摆放，拖动调整位置 · 左上角切换房间');
  }
  stage.onpointerdown=e=>{
    if(!draft||tab||saving||drag||!map.hidden)return;
    const target=e.target.closest('[data-item]'),i=target?Number(target.dataset.item):selected;
    if(i===null)return;
    const [x,y]=point(e),[,u,v]=draft.items[i];selected=i;
    drag={id:e.pointerId,i,dx:target?u-x:0,dy:target?v-y:0,prev:[...draft.items[i]]};
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {i,dx,dy}=drag,[x,y]=point(e);
    const pt=[current,clamp(x+dx,13,87),clamp(y+dy,62,94),drag.prev[3]];
    draft.items[i]=pt;display();
    note(fits(draft.items,i,pt)?catalog[i][0]+' · 松开放下':'和其他家具重叠了，换个位置吧。');
  };
  stage.onpointerup=stage.onpointercancel=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {i,prev}=drag;
    if(e.type==='pointerup')stage.onpointermove(e);
    const invalid=!fits(draft.items,i,draft.items[i]);
    if(invalid||e.type==='pointercancel')draft.items[i]=prev;
    drag=null;paint();if(invalid)note('位置有点挤，已放回原处。');
  };
  function setPair(next,session){
    store=session;
    if(pair&&pair.me===next.me&&roles.every(r=>JSON.stringify(pair[r])===JSON.stringify(next[r])))return;
    if(pair&&pair.me!==next.me){draft=drag=null;showMap(false)}
    pair=next;me=Number(next.me==='dog');paint();
  }
  function furnish(s,send,openShop){
    const old=state&&JSON.stringify(layout(state.life));
    state=s;save=send;shop=openShop;
    if(!draft&&old!==JSON.stringify(layout(s.life)))paint();
    else if(draft&&!drag&&!saving)controls();
  }
  return {setPair,furnish,decorate,itemArt,animate(value){stopped=value;paint()}};
}
