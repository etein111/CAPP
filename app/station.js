// Stable indices 0–5 also identify the original home gifts. No client-supplied prices or awards.
const Station=(()=>{
  const prizes=[
    ['草莓帽','在成长页给左边的小家伙戴上一颗草莓。'],
    ['薄荷围巾','在成长页给右边的小家伙围上一圈薄荷绿。'],
    ['云朵地毯','放到小窝里，刚好躺下两只。'],
    ['拍立得相框','把一张不会褪色的合照摆在家里。'],
    ['双人电影票','挑一部两个人都没看过的电影，倒数三秒一起按播放。'],
    ['夸夸兑换券','各说一件最近发现的、对方自己都没注意到的优点。'],
    ['耳机分你一半','一人选一首歌，交换听完后最喜欢的一句歌词。'],
    ['甜点交换日','替对方挑一份甜点，视频里一起吃第一口。'],
    ['同一刻快门','倒数三秒，各拍一张此刻眼前的风景。'],
    ['热饮聊天室','带上最爱喝的那杯，聊十分钟今天的小事。'],
    ['月亮点播台','睡前给对方讲一个以“今晚的月亮”开头的故事。'],
    ['发芽的小愿望','各写一个下次见面想做的小事，一起选定日期。'],
    ['草莓土松','今天的草莓有点毛茸茸。'],['恐龙猪猪','嗷呜！这只小恐龙只会撒娇。'],
    ['心心相贴','隔着屏幕，也想把你抱紧一点。'],['追星旅行家','不管飞多远，落点永远是你家。']
  ].map(([name,desc],i)=>({name,desc,type:i<2?'装扮':i<4?'家具':i<12?'约会券':'限定摆件'}));
  const capsule=prizes.map((_,i)=>i);
  for(const suit of [9,10,11,12,13,14])
    prizes.push({name:Living.outfits[suit],type:'限定套装',suit,desc:'两个人都能穿，头饰、衣服和特效可拆开混搭。'});
  const series=[
    {name:'蜜糖烘焙屋',items:[16,17]},
    {name:'春日花园',items:[18,19]},
    {name:'星海来信',items:[20,21]}
  ];
  // Append-only prize IDs: both players share the album, not the equipped style.
  const bubbleBox={id:series.length,price:6,items:[]};
  for(const [bubble,name,sample] of [
    ['toast','土松吐司','给你留了最香的一角'],
    ['peach','猪猪蜜桃','今天也要贴贴呀'],
    ['berry','莓莓奶油','第一口甜的分给你'],
    ['clover','四叶来信','今天的好运寄给你'],
    ['moon','星月晚安','梦里见，晚安啦'],
    ['whale','晴海小鲸','想和你去听海']
  ]){
    bubbleBox.items.push(prizes.length);
    prizes.push({name,bubble,sample,type:'聊天气泡',desc:'两人共享，各自换装。对方也能看到你选的气泡。'});
  }
  const boxes=[...series,bubbleBox];
  const fees={spin:3,box:9,wrap:3,craft:4};
  const goals=[[3,2],[8,3],[15,5]];
  // Keep the old six-entry collection readable by phones still running the previous release.
  function get(s){
    const w=s.station??={coins:12,dust:0,spins:s.draws||0,parcels:[null,null],log:[],album:[],
      tickets:prizes.map(()=>0),pin:null};
    w.bubbles??=[null,null];
    for(const i of s.collection)if(!w.album.includes(i)){
      w.album.push(i);if(i===4||i===5)w.tickets[i]++;
    }
    return w;
  }
  const unlocked=(s,i)=>i<9||get(s).album.some(n=>prizes[n].suit===i);
  function record(w,entry){
    w.log.unshift({...entry,at:Date.now()});w.log.length=Math.min(w.log.length,24);
  }
  function game(s,g){
    const w=get(s),coins=g.result.winner==='miss'?1:Math.max(2,Math.floor(g.result.stars/2));
    w.coins+=coins;g.result.coins=coins;record(w,{op:'game',kind:g.kind,coins,supply:g.result.supply});
  }
  function progress(w,talk){
    const today=Living.day(Date.now()),count=talk?.day===today?talk.count:0;
    const paid=w.day===today?w.claimed:0;
    const earned=goals.reduce((sum,[n,c])=>sum+(count>=n?c:0),0);
    return {today,count,paid,available:Math.max(0,earned-paid)};
  }
  function action(s,p,v,check,pick,talk){
    check(Array.isArray(v));
    const [op,id]=v,w=get(s),peer=1-p;
    const missing=pool=>pool.filter(i=>!w.album.includes(i));
    let cost=fees[op]||0;
    const spend=()=>{check(w.coins>=cost,'惊喜币不足，先去赚币吧。');w.coins-=cost;};
    if(op==='bubble'){
      check(v.length===2 && (id===null || (bubbleBox.items.includes(id) && w.album.includes(id))),'请先解锁这款气泡。');
      w.bubbles[p]=id;return;
    }
    if(op==='claim'){
      const {today,paid,available}=progress(w,talk);
      check(available>0,'还没有新的聊天奖励。');
      w.coins+=available;w.day=today;w.claimed=paid+available;
      record(w,{op,p,coins:available});return;
    }
    if(op==='wrap'){
      check(!w.parcels[peer],'等对方拆开上一份礼物吧。');
      check(typeof id==='string'&&id.trim()&&id.length<=80&&!/[\u0000-\u001f]/.test(id),'写一句 80 字以内的悄悄话吧。');
      spend();w.parcels[peer]={note:id.trim(),at:Date.now()};record(w,{op,p,coins:-fees.wrap});return;
    }
    if(op==='pin'){
      check(id===null||w.album.includes(id));w.pin=id;return;
    }
    if(op==='redeem'){
      check(Number.isInteger(id)&&id>=4&&id<12&&w.tickets[id]>0,'这张约会券已用完。');
      w.tickets[id]--;
      s.cards.unshift({id:`date-${s.rev}`,kind:'station',type:'together',owner:null,text:prizes[id].desc,
        status:'open',swapped:true,done:[]});
      record(w,{op,p,item:id});return;
    }
    let item,guarantee=false,note;
    if(op==='box'){
      check(Number.isInteger(id)&&id>=0&&id<boxes.length);
      const pool=missing(boxes[id].items);check(pool.length,'这套已经集齐啦。');
      cost=boxes[id].price??fees.box;
      spend();item=pick(pool);
    }else if(op==='craft'){
      check(missing(capsule).includes(id)&&w.dust>=fees.craft,'请选择未收藏的款式，并准备 4 片星砂。');
      w.dust-=fees.craft;item=id;
    }else if(op==='spin'||op==='unwrap'){
      if(op==='spin')spend();
      else{
        check(w.parcels[p],'没有待拆的礼物。');note=w.parcels[p].note;w.parcels[p]=null;
      }
      const pool=missing(capsule);guarantee=++w.spins%5===0&&pool.length>0;
      // Three copies per regular prize, one per limited figurine.
      item=pick(guarantee?pool:capsule.concat(capsule.slice(0,12),capsule.slice(0,12)));
    }else check(false);
    const repeat=w.album.includes(item),complete=!missing(capsule).length;
    if(!repeat)w.album.push(item);
    else if(complete)s.stars+=2;
    else w.dust++;
    if(item>=4&&item<12)w.tickets[item]++;
    if(item<6&&!repeat)s.collection.push(item);
    s.draws++;
    const supply=op==='craft'?undefined:Companions.drop(s,op==='box'?'盲盒':'扭蛋',pick);
    record(w,{op,p,item,note,repeat,guarantee,supply,stars:repeat&&complete?2:0,coins:-cost});
  }
  function hide(s){
    const w=get(s);
    w.parcels=w.parcels.map(x=>x?{at:x.at}:null);
  }
  return {prizes,series,bubbleBox,fees,goals,get,game,progress,action,hide,unlocked};
})();
