function mountApartment(root, art, updateRoom) {
  // Each focus rectangle is relative to the complete hand-drawn background.
  const rooms=[
    ['全屋',0,0,1,'点一下房间，去近处看看。'],
    ['客厅',.228,.438,.552,'沙发上有两只靠垫，地毯上留着彼此的位置。'],
    ['卧室',.015,.006,.51,'格子被晒得暖暖的，床头给你留了一盏灯。'],
    ['厨房',.493,.002,.507,'锅里咕嘟咕嘟，今天想一起吃什么？'],
    ['卫生间',.655,.367,.345,'小浴缸旁搭着一条干毛巾。'],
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
  const activities={
    work:{room:1,spot:[40.5,78.7,21.6],desk:'work-desk',text:'在小木桌前敲键盘'},
    game:{room:1,spot:[39.7,79,21.3],desk:'game-desk',front:'game-computer',text:'戴着耳机，在电脑前玩游戏'},
    calligraphy:{room:1,spot:[59.8,77.2,21.5],desk:'ink-desk',text:'在书案前练毛笔字'},
    school:{room:5,spot:[17,87.1,17.8],together:[[11.7,83.2,15],[22.6,88.1,15]],text:'背起小书包，正从玄关出发'}
  };
  const idleText={cat:'趴在地毯上甩尾巴',samoyed:'坐在地毯上歪头眨眼',tusong:'坐在地毯上摇着蓬松的大尾巴',pig:'在地毯上歪头打招呼'};
  // On a shared bed, at the counter or in the bathroom, reserve two distinct footprints.
  const bathroomSpots=[[81,59.5,15.4],[89.6,65.8,15.6]];
  const daily={
    sleep:{room:2,spot:[30.3,32.1,21.6],together:[[24.6,29.7,16.1],[35.4,32.7,16.1]],text:'窝在格子被里睡得正香'},
    eat:{room:3,spot:[72.8,40.5,21],together:[[63.6,39,19.6],[77.7,40.4,19.6]],text:'捧着小碗吃煎蛋拌饭'},
    cook:{room:3,spot:[63.6,37,21.8],together:[[61.7,36.5,19.5],[75.4,38.3,19.5]],text:'系着围裙搅拌小汤锅'},
    bath:{room:4,spot:[81.2,59.9,16.5],together:bathroomSpots,text:'和小黄鸭一起泡澡'},
    toilet:{room:4,spot:[86.1,63.1,17.2],together:bathroomSpots,text:'坐在马桶上看爪印小报'}
  };
  const action={};
  for (const [look,poses] of Object.entries(petProfiles)) {
    for(const [id] of poses){
      const act=id.split('-')[1];
      action[id]=act==='idle'?{room:1,spot:[40.4,79.2,23],text:idleText[look]}:activities[act]||daily[act];
    }
  }
  function placement(place,other,index){
    // Assign living-room seats by person, even when both picked the same sprite and desk.
    if(place.room===1){
      const [,y,w]=place.spot;
      if(other.room===1 && place.desk && other.desk)return index?[60.6,77.2,20.4]:[39,79,20.4];
      return index?[59,y-.6,w]:[40.4,y,w];
    }
    if(place===other && place.together)return place.together[index];
    if(place.room===other.room){
      if(place===daily.cook)return [61.7,36.8,20.8];
      if(place===daily.eat)return [76,40.4,20.2];
      if(place===daily.bath)return place.together[0];
      if(place===daily.toilet)return place.together[1];
    }
    return place.spot;
  }
  let pair,stopped=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showActor(node,pose,[left,top,size]){
    const {desk,front}=action[pose];
    node.style.zIndex=Math.round(top*10);
    node.style.setProperty('--love-y',pose.endsWith('-sleep')?'27%':'11%');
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
    const cat=action[pair.cat.pose],dog=action[pair.dog.pose];
    const bathroom=[cat,dog].filter(place=>place.room===4);
    if(!bathroom.length)delete stage.dataset.occupied;
    else if(bathroom.length===2)stage.dataset.occupied='both';
    else stage.dataset.occupied=bathroom[0]===daily.bath?'bath':'toilet';
    showActor(q('.kitty'),pair.cat.pose,placement(cat,dog,0));
    showActor(q('.pup'),pair.dog.pose,placement(dog,cat,1));
    root.classList.toggle('is-still',stopped);
    const residents=[{room:cat.room,line:pair.cat.name+cat.text},{room:dog.room,line:pair.dog.name+dog.text}];
    const describe=list=>list.map(p=>p.line).join('，')+'。';
    q('.floorplan').alt='一室一厅的小窝。'+describe(residents);
    Array.from(rail.children).forEach((button,i)=>{
      button.classList.toggle('cat-here',cat.room===i);
      button.classList.toggle('dog-here',dog.room===i);
    });
    const here=residents.filter(p=>p.room===current);
    if(here.length)caption=describe(here);
    if(cat===dog && (!current || here.length)){
      const both=pair.cat.name+'和'+pair.dog.name;
      if(cat===daily.sleep)caption=both+'挨着睡着了，连呼噜声都轻轻的。';
      if(cat===daily.eat)caption=both+'一起开饭，碗里各有一颗煎蛋。';
      if(cat===daily.cook)caption=both+'一起下厨，两锅汤都咕嘟咕嘟。';
      if(cat===daily.bath)caption=both+'一起泡澡，小黄鸭碰了碰头。';
      if(cat===daily.toilet)caption=both+'都在认真读今天的爪印小报。';
      if(cat===activities.school)caption=both+'背好小书包，一起出门上学。';
      if(cat===activities.game)caption=both+'戴好耳机，准备双人开局。';
      if(cat===activities.work)caption=both+'并排坐好，键盘声响成一片。';
      if(cat===activities.calligraphy)caption=both+'铺开宣纸，一起练字。';
    }
    if(q('.room-copy').textContent!==caption)q('.room-copy').textContent=caption;
  }
  function animate(paused){stopped=paused;paint()}
  function setPair(data){
    if(!Object.hasOwn(action,data?.cat?.pose) || !Object.hasOwn(action,data?.dog?.pose))return;
    if(pair && pair.me===data.me && ['cat','dog'].every(p=>pair[p].name===data[p].name && pair[p].pose===data[p].pose))return;
    const follow=current && pair && pair.me===data.me && pair[data.me]?.pose!==data[data.me]?.pose;
    pair={me:data.me,cat:{...data.cat},dog:{...data.dog}};
    if(follow)select(action[pair[data.me].pose].room,false);
    else paint();
  }
  select(0,false);
  return {select,animate,setPair};
}
