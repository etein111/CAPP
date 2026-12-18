function mountApartment(root,art){
  const {places,catalog,layout,own,fits}=Living;
  const q=s=>root.querySelector(s),stage=q('.home-diorama'),rail=q('.room-rail'),copy=q('.room-copy');
  const map=q('.room-map'),title=q('.room-title'),signs=q('.room-signs'),furniture=q('#lf-furniture');
  const actors=[q('.kitty'),q('.pup')],roles=['cat','dog'];
  const desks={work:'work-desk',game:'game-desk',calligraphy:'ink-desk'};
  // IDs retain the order of the original four furniture slots. The bathroom is off the hall.
  const doors=[[[3,'↙ 玄关'],[2,'↖ 厨房']],[[2,'↓ 厨房'],[4,'↘ 卫生间']],
    [[3,'↓ 玄关'],[0,'客厅 →'],[4,'↑ 卫生间']],[[2,'↖ 开放厨房'],[0,'客厅 →']],[[2,'↓ 厨房'],[1,'↑ 卧室']]];
  const {actions,floors,world}=Together;
  const tray=q('.room-duets');
  const duet=mountDuet(stage,actors,()=>{if(pair&&!draft&&!garden)controls()});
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
  // The backdrop, camera and route share one coordinate space. Saved positions stay
  // in room-local percentages so the original homes need no data conversion.
  const W=1024,H=1536,aspect=752/710;
  const zones=[[470,783,554,753],[0,0,482,434],[0,783,470,418],[0,1201,470,335],[0,434,482,349]];
  const views=[[314,784,710],[0,0,566],[0,738,562],[0,940,562],[0,303,572]];
  const px=x=>`${x/W*100}%`,py=y=>`${y/H*100}%`;
  const rect=([x,y,w,h])=>({left:px(x),top:py(y),width:px(w),height:py(h)});
  function local(r,[x,y]){
    const [a,b,w,h]=floors[r];return [(x-a)/w*100,62+((y-b)/h-.16)*32/.69];
  }
  // Each route joins the same central passage. Follow the bend before changing
  // direction, rather than interpolating a diagonal through the cabinets.
  const spine=[[522,1460],[522,1132],[527,867],[557,609],[547,346]];
  const gates=[1,4,1,0,3];
  function route(from,to){
    const [r]=from,[s]=to;
    // The long open lounge has one entrance on each side of the bend.
    const gate=(room,other)=>room===0&&other===3?0:gates[room];
    const a=gate(r,s),b=gate(s,r);
    const start=world(from),end=world(to),path=[start];
    if(r!==s){
      if(r===0)path.push([540,start[1]]);
      for(let i=a;;i+=Math.sign(b-a)){
        path.push(spine[i]);if(i===b)break;
      }
      if(s===0)path.push([540,end[1]]);
    }
    path.push(end);
    const lengths=[0];
    for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    const distance=lengths.at(-1);
    return {path,origin:r,offsets:lengths.map(n=>n/(distance||1)),duration:r===s?480:Math.min(2500,600+distance*1.08)};
  }
  function camera([x,y,w]){
    return `scale(${W/w}) translate(${px(-x)},${py(-y)})`;
  }
  function follow(r,trip,changed){
    const prior=stage.style.transform,final=camera(garden?[585,127,439]:views[r]);
    if(!changed&&prior&&!stopped)return;
    pan?.cancel();stage.style.transform=final;
    if(!prior||stopped||prior===final)return;
    if(!trip||draft){pan=stage.animate([{transform:prior},{transform:final}],{duration:650,easing:'ease-in-out'});return}
    // Ease between the two room framings. Only steer towards the passage on
    // long walks, so a short final step never has to carry an entire camera pan.
    const start=views[trip.origin],end=views[r];
    const frames=trip.path.map(([x,y],i)=>{
      const t=trip.offsets[i],mix=(a,b)=>a+(b-a)*t;
      const w=mix(start[2],end[2]),weight=Math.sin(t*Math.PI)*(y<1080 ? .95 : .35);
      const left=mix(start[0],end[0]),top=mix(start[1],end[1]);
      const targetX=left+(x-w/2-left)*weight,targetY=top+(y-w*aspect*.62-top)*weight;
      const frame=camera([clamp(targetX,0,W-w),clamp(targetY,0,H-w*aspect),w]);
      return {transform:i===0?prior:i===trip.path.length-1?final:frame,offset:t};
    });
    pan=stage.animate(frames,{duration:trip.duration,easing:'ease-in-out'});
  }
  const layers=zones.map((zone,i)=>{
    const light=el('div','room-light'),floor=el('div','room-floor'),rug=el('div','room-rug');
    Object.assign(light.style,rect(zone));Object.assign(floor.style,rect(floors[i]));
    const [x,y,w,h]=floors[i],width=i===3 ? .49 : .75,height=Math.min(154,h*.78);
    Object.assign(rug.style,rect([x+w*(1-width)/2,y+h*.5-height/2,w*width,height]));
    const layer=el('div','world-layer');layer.append(floor,rug,light);stage.insertBefore(layer,furniture);
    return layer;
  });
  const lastPoints=[];
  let pan,garden=false;
  const walks=[[],[]];
  const address=p=>Together.address(pair,p);
  const occupied=(items,r,x,y)=>items.some((pt,i)=>pt&&i!==8&&pt[0]===r&&Math.abs(x-pt[1])<18&&Math.abs(y-pt[2])<12);
  function separated(point,other){
    if(!other||other[0]!==point[0])return true;
    const [x,y]=world(point),[a,b]=world(other);
    return Math.hypot(x-a,(y-b)*.88)>=(point[0]===0?155:138);
  }
  function nearest(r,x,y,other){
    const items=state?layout(state.life).items:[];
    const free=(u,v)=>!occupied(items,r,u,v)&&separated([r,u,v],other);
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
    const [x,y]=world(point),prev=lastPoints[p];
    node.hidden=!!draft;node.dataset.pose=pose;
    node.style.setProperty('--love-y',act==='sleep'?'27%':'11%');
    const size=act==='sleep'?165:desk?210:point[0]===0?202:178;
    const dest={left:px(x),top:py(y)};
    Object.assign(node.style,dest,{width:px(size),zIndex:Math.round(y)*2+1});
    for(const [sel,src] of [['.desk',desk&&art.prop(desk)],['.pet-sprite',art.resident(pose,stopped)],['.front',act==='game'&&art.prop('game-computer')]]){
      const img=node.querySelector(sel);img.hidden=!src;
      if(sel==='.pet-sprite')showPet(img,src,art.resident(pose,true));
      else if(src&&img.getAttribute('src')!==src)img.src=src;
    }
    const moved=prev&&prev.some((n,j)=>n!==point[j]);
    if(moved||draft||stopped){walks[p].forEach(a=>a.cancel());walks[p]=[]}
    lastPoints[p]=point;
    if(!moved||draft||stopped)return;
    const trip=route(prev,point);
    const frames=trip.path.map(([u,v],i)=>({left:px(u),top:py(v),zIndex:Math.round(v)*2+1,offset:trip.offsets[i]}));
    const steps=Math.round(trip.duration/195);
    walks[p]=[node.animate(frames,{duration:trip.duration,easing:'ease-in-out'}),
      node.animate([{translate:'0 0'},{translate:'0 -5%'},{translate:'0 0'}],{duration:trip.duration/steps,iterations:steps})];
    return trip;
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
    if(!draft){
      const peek=button('',()=>viewGarden(true),'map-guide');
      peek.append(el('span','','看庭院'));map.append(peek);
    }else map.append(el('span','map-guide','点房间装修'));
  }
  function viewGarden(open){
    duet.cancel();
    showMap(false);garden=open;root.classList.toggle('in-garden',open);
    follow(current,null,true);controls();title.focus({preventScroll:true});
  }
  title.onclick=()=>garden?viewGarden(false):showMap(map.hidden);
  async function move(act,position){
    if(busy||draft||!pair||pan?.playState==='running')return;
    const pet=pair[pair.me],data={name:pet.name,pose:pet.pose.split('-')[0]+'-'+act};
    if(position)data.position=position;
    busy=true;
    try{await store.save(pair.me,data)}
    catch{note('没能到达，请稍后再试。')}finally{busy=false}
  }
  function walk(r,x,y){
    const next=nearest(r,x,y,address(1-me));
    if(next)move('idle',next);else note('这里有些挤，先收起一件家具吧。');
  }
  function approach(){
    const other=address(1-me),[r]=other,[x,y]=world(other);
    const items=state?layout(state.life).items:[];
    let target,best=Infinity;
    // Seek an unobstructed spot beside the other pet, including beside the bed.
    for(let u=14;u<=86;u+=2)for(let v=62;v<=92;v+=2){
      const pt=[r,u,v];
      if(!Together.close(pt,other)||occupied(items,r,u,v))continue;
      if(!separated(pt,other))continue;
      const [a,b]=world(pt),score=Math.abs(Math.abs(a-x)-(r===0?164:145))+Math.abs(b-y)+(me===(a>x?1:0)?0:8);
      if(score<best){best=score;target=pt}
    }
    if(target)move('idle',target);else note('旁边放不下两个人了，挪一挪家具吧。');
  }
  function approachAnimal(point){
    if(draft||garden||busy||pan?.playState==='running')return;
    showMap(false);
    const [r]=point,[x,y]=world(point),items=state?layout(state.life).items:[];
    let best=Infinity,target;
    for(let u=14;u<=86;u+=2)for(let v=62;v<=92;v+=2){
      const pt=[r,u,v];
      if(!Together.close(pt,point)||occupied(items,r,u,v)||!separated(pt,lastPoints[1-me]))continue;
      const [a,b]=world(pt),score=Math.abs(Math.abs(a-x)-106)+Math.abs(b-y+22);
      if(score<best){best=score;target=pt}
    }
    if(target)move('idle',target);else note('旁边有点挤，挪一挪家具再来吧。');
  }
  async function invite(index){
    if(busy||draft||duet.active||pan?.playState==='running')return;
    busy=true;
    try{await store.save(pair.me,{duet:index,room:current,after:pair.duet?.at||0})}
    catch(e){if(!duet.active)note(e.message==='409'?'位置变啦，重新靠近试试。':'没能发起互动，请稍后再试。')}
    finally{busy=false}
  }
  function go(r){
    showMap(false);
    if(draft){current=r;selected=null;paint();return}
    if(r!==current)walk(r,me?65:35,81);
  }
  function controls(){
    title.textContent=places[current]+' ⌄';
    tray.hidden=true;tray.replaceChildren();
    signs.replaceChildren();rail.replaceChildren();
    if(garden){title.textContent='返回'+places[current];note('庭院 · 点画面回到房间');return}
    if(draft){editor();return}
    for(const [r,label] of doors[current])signs.append(button(label,()=>go(r)));
    const pet=pair[pair.me],other=pair[roles[1-me]],there=address(1-me)[0];
    for(const act of actions[current]){
      if(validPetPose(pair.me,pet.pose.split('-')[0]+'-'+act)){
        const b=button(labels[act],()=>move(act));b.setAttribute('aria-pressed',String(pet.pose.endsWith('-'+act)));rail.append(b);
      }
    }
    const near=Together.room(pair)===current,privateTime=other.pose.endsWith('-toilet');
    if(near){
      tray.hidden=false;
      Together.titles[current].forEach((name,i)=>{
        const b=button(name,()=>invite(i));
        b.disabled=!!duet.active;
        b.setAttribute('aria-pressed',String(duet.active?.index===i));
        tray.append(b);
      });
    }else if(!privateTime)rail.prepend(button(there===current?'靠近对方':'去找对方',approach,'go-together'));
    else if(there!==current)rail.append(button('去卫生间',()=>go(there)));
    if(current===3)rail.prepend(button('出门',()=>art.world.open(),'go-together'),button('玄关展架',()=>art.world.open('home'),'go-together'));
    if(current===2)rail.prepend(button('农场厨房',()=>art.world.open('kitchen'),'go-together'));
    const edit=button('装修',()=>decorate(),'edit-home');edit.disabled=!state;rail.append(edit);
    if(duet.active)note(pair[duet.active.by].name+' 发起了「'+Together.titles[current][duet.active.index]+'」');
    else if(near)note('靠在一起啦 · 选个动作一起玩');
    else note((there===current?'你们都在'+places[current]:other.name+'在'+places[there])+' · '+(privateTime?'点地面走动，点邻房前往':'走近就能一起玩'));
  }
  function positionItem(pic,point,i){
    const [x,y]=world(point),size=[98,148,105,114,110,145,146,107,164,76,153,105][i];
    Object.assign(pic.style,{left:px(x),top:py(y),zIndex:i===8?1:Math.round(y)*2,width:px(size),
      transform:`translate(-50%,-91%) scaleX(${point[3]?-1:1})`});
  }
  function display(){
    if(!state)return;
    const {items,styles}=draft||layout(state.life);
    styles.forEach(([floor,rug,light],i)=>Object.assign(layers[i].dataset,{floor,rug,light}));
    furniture.replaceChildren();
    items.forEach((point,i)=>{
      if(!point)return;
      const pic=itemArt(i);positionItem(pic,point,i);pic.classList.toggle('picked',draft&&i===selected);
      pic.dataset.zone=point[0];furniture.append(pic);
    });
  }
  function paint(){
    if(!pair)return;
    if(!draft)current=address(me)[0];
    const changed=stage.dataset.room!==String(current);
    stage.dataset.room=current;root.classList.toggle('renovating',!!draft);
    root.classList.toggle('is-still',stopped);
    const points=[address(0),address(1)];
    // Keep both avatars visible even if simultaneous taps or new furniture occupy the same point.
    if(!draft){
      for(const p of [0,1]){
        const [room,x,y]=points[p];
        if(y>=62)points[p]=nearest(room,x,y,p?points[0]:null)||points[p];
      }
    }
    art.companions?.place({stage,points,stopped,route,approachAnimal,actors,me});
    const trips=points.map((point,p)=>actor(p,point));
    if(draft||trips.some(Boolean))duet.cancel();
    if(!garden)follow(current,trips[me],changed);
    display();controls();Wardrobe.refresh();
    if(!map.hidden)showMap(true);
  }
  function coords(e){
    const box=stage.getBoundingClientRect();
    return [(e.clientX-box.left)*W/box.width,(e.clientY-box.top)*H/box.height];
  }
  function point(e){return local(current,coords(e))}
  function hit([x,y]){
    const room=zones.findIndex(([u,v,w,h])=>x>=u&&x<u+w&&y>=v&&y<v+h);
    if(room!==-1)return room;
    if(x<634)return y<440?1:4;
    return -1;
  }
  stage.onclick=e=>{
    if(garden){viewGarden(false);return}
    if(!map.hidden){showMap(false);return}
    if(busy||draft||pan?.playState==='running')return;
    const box=actors[1-me].getBoundingClientRect();
    if(!duet.active&&e.clientX>box.left&&e.clientX<box.right&&e.clientY>box.top&&e.clientY<box.bottom&&
        !pair[roles[1-me]].pose.endsWith('-toilet')){
      if(Together.room(pair)===current)invite(pair.duet?.turns[current]||0);
      else approach();
      return;
    }
    const pos=coords(e),r=hit(pos);
    if(pos[0]>=480&&pos[0]<=570&&pos[1]>=788&&pos[1]<1055){go(4);return}
    if(r<0)return;
    const [x,y]=local(r,pos);
    if(pos[1]>=floors[r][1]-16)walk(r,x,y);
    else if(r!==current)go(r);
    else if(current===1)move('sleep');
    else if(current===2)move(x<46?'eat':'cook');
    else if(current===4)move('bath');
    else if(current===3)document.querySelector('.lf-tools button:nth-child(2)').click();
    else walk(current,x,64);
  };
  function decorate(item=null){
    if(!state||busy||saving||pan?.playState==='running')return;
    if(garden)viewGarden(false);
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
    if(i===null||pan?.playState==='running'||(target?Number(target.dataset.zone):hit(coords(e)))!==current)return;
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
    const event=next.duet,fresh=event&&event.at!==pair?.duet?.at;
    if(!fresh&&pair&&pair.me===next.me&&roles.every(r=>JSON.stringify(pair[r])===JSON.stringify(next[r])))return;
    duet.cancel();
    if(pair&&pair.me!==next.me){draft=drag=null;showMap(false)}
    pair=next;me=Number(next.me==='dog');paint();
    if(!fresh||draft||garden||event.room!==current||next.duetAge>3800||document.hidden||!root.getClientRects().length)return;
    const arrival=Promise.all([...walks.flat(),pan].filter(a=>a?.playState==='running').map(a=>a.finished));
    const points=lastPoints.map(world),[x,y,w]=views[current],size=current===0?202:178;
    const cx=clamp((points[0][0]+points[1][0])/2,x+size*1.23,x+w-size*1.23);
    const cy=clamp((points[0][1]+points[1][1])/2,y+size*1.5,y+w*aspect-size*.29);
    duet.play({event,pair,points,cx,cy,size,arrival,stopped});
    controls();
  }
  // The wall shelf is outside the editable floor layer. Changing it never writes a layout.
  const shelf=el('div','porch-shelf');shelf.hidden=true;stage.append(shelf);
  const [sx,sy]=world([3,80,51,0]);Object.assign(shelf.style,{left:px(sx),top:py(sy),width:px(96)});
  let exhibitKey='';
  function exhibit(w){
    const card=w?.memories?.find(c=>c.id===w.exhibit),i=w?.display,key=card?'card'+card.id:i!=null?'item'+i:'';
    if(key===exhibitKey)return;exhibitKey=key;shelf.hidden=!key;shelf.replaceChildren();
    if(card){const face=el('span','shelf-card',({swing:'🎐',mail:'💌',game:'🎟️',fish:'🐟',cafe:'🍮',craft:'🌻'})[card.kind]||'🎁');
      face.setAttribute('aria-label',card.title);shelf.append(face);
    }else if(i!=null)shelf.append(itemArt(i));
  }
  function furnish(s,send,openShop){
    const old=state&&JSON.stringify(layout(state.life));
    state=s;save=send;shop=openShop;
    if(!draft&&old!==JSON.stringify(layout(s.life)))paint();
    else if(draft&&!drag&&!saving)controls();
  }
  return {setPair,furnish,exhibit,decorate,itemArt,animate(value){stopped=value;duet.cancel();paint()}};
}
