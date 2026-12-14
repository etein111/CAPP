function mountApartment(root, art, updateRoom) {
  // Each focus rectangle is relative to the complete hand-drawn background.
  const rooms=[
    ['全屋',0,0,1,'点一下房间，去近处看看。'],
    ['客厅',.228,.438,.552,'沙发上有两只靠垫，地毯上留着彼此的位置。'],
    ['卧室',.015,.006,.51,'格子被晒得暖暖的，床头给你留了一盏灯。'],
    ['厨房',.493,.002,.507,'锅里咕嘟咕嘟，今天想一起吃什么？'],
    ['卫生间',.598,.365,.402,'小浴缸旁搭着一条干毛巾。'],
    ['玄关',0,.537,.463,'两双拖鞋都在门口，欢迎回家。']
  ];
  const spots=[[.30,.644,.38,.207],[.052,.133,.392,.263],[.558,.108,.37,.255],[.772,.46,.195,.223],[.036,.653,.215,.249]];
  const q=s=>root.querySelector(s), stage=q('.home-diorama'), rail=q('.room-rail');let current=0;
  function select(i,save=true){
    if(!Number.isInteger(i)||!rooms[i])return;
    current=i;const [,x,y,w]=rooms[i];
    stage.style.transform=`translate(${-x*100/w}%,${-y*100/w}%) scale(${1/w})`;
    Array.from(rail.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
    q('.room-taps').hidden=i!==0;
    paint();
    if(save)updateRoom(i);
  }
  rooms.forEach(([label],i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.className='cursor-interaction';
    b.onclick=()=>select(i);rail.append(b);
    if(i===0)return;
    const [left,top,width,height]=spots[i-1],spot=document.createElement('button');
    spot.type='button';spot.className='cursor-interaction';spot.setAttribute('aria-label','放大'+label);
    Object.assign(spot.style,{left:left*100+'%',top:top*100+'%',width:width*100+'%',height:height*100+'%'});
    spot.onclick=()=>{select(i);b.focus({preventScroll:true})};q('.room-taps').append(spot);
  });
  q('.home-viewport').onclick=e=>{if(current&&e.target===q('.home-diorama'))select(0)};
  q('.floorplan').src=art.house;
  // The sprite feet sit at (50%, 80%) of the artist's 576 px canvas.
  // Props are registered to that canvas and painted behind / in front of the paws.
  const action={
    'cat-work':[40.5,78.7,21.6,'work-desk',null,'在小木桌前敲键盘'],
    'cat-game':[39.7,79,21.3,'game-desk','game-computer','戴着耳机，在电脑前玩游戏'],
    'cat-idle':[40.4,79.2,23,null,null,'趴在地毯上甩尾巴'],
    'samoyed-calligraphy':[59.8,77.2,21.5,'ink-desk',null,'在书案前练毛笔字'],
    'samoyed-school':[17,87.1,17.8,null,null,'背起小书包，正从玄关出发'],
    'samoyed-idle':[59,78.6,23,null,null,'坐在地毯上歪头眨眼']
  };
  let pair,stopped=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showActor(node,pose){
    const [left,top,size,desk,front]=action[pose];
    Object.assign(node.style,{left:left+'%',top:top+'%',width:size+'%'});
    node.dataset.pose=pose;
    for(const [sel,source] of [['.desk',desk&&art.prop(desk)],['.pet-sprite',art.resident(pose,stopped)],['.front',front&&art.prop(front)]]){
      const img=node.querySelector(sel);img.hidden=!source;
      if(source && img.getAttribute('src')!==source) img.src=source;
    }
  }
  function paint(){
    let caption=rooms[current][4];
    if (!pair) {q('.room-copy').textContent=caption;return;}
    showActor(q('.kitty'),pair.cat.pose);showActor(q('.pup'),pair.dog.pose);
    root.classList.toggle('is-still',stopped);
    root.classList.toggle('at-door',pair.dog.pose==='samoyed-school');
    const cat=pair.cat.name+action[pair.cat.pose][5];
    const dog=pair.dog.name+action[pair.dog.pose][5];
    const away=pair.dog.pose==='samoyed-school';
    q('.floorplan').alt=`一室一厅的小窝。${cat}，${dog}。`;
    if(current===1)caption=away?`${cat}。`:`${cat}，${dog}。`;
    if(current===5 && away)caption=`${dog}。`;
    if(q('.room-copy').textContent!==caption)q('.room-copy').textContent=caption;
  }
  function animate(paused){stopped=paused;paint()}
  function setPair(data){
    if(!Object.hasOwn(action,data?.cat?.pose) || !Object.hasOwn(action,data?.dog?.pose))return;
    if(pair && ['cat','dog'].every(p=>pair[p].name===data[p].name && pair[p].pose===data[p].pose))return;
    pair={cat:{...data.cat},dog:{...data.dog}};paint();
  }
  select(0,false);
  return {select,animate,setPair};
}
