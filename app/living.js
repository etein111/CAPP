// One household ledger. Date.now runs in the trusted engine for paired homes.
const Living=(()=>{
  // Stable IDs: [headpiece, clothing, sparkle]. 4 is the original blind-box gift.
  const outfits=['原装','莓果奶霜','海盐水手','月光兔兔',null,'棒球小子','高街套装','恐龙睡衣','星月魔法师',
    '蜂蜜小熊','莓莓甜点师','云朵小羊','铃兰花仙','深海水母','星轨邮差'];
  function look(l,p){
    const a=[...(l.looks?.[p]||[0,0,0])];
    if(l.worn[p])a[p]=4;
    return a;
  }
  const weather=['随日子','晴空','小雨','飘雪','晚霞','星夜'];
  const gestures=['抱一抱','摸摸头','送咖啡','留便签','盖被子','送花'];
  const categories=['见面','约会','纪念日','生日','考试','工作','其他'];
  const places=['客厅','卧室','厨房','玄关','卫生间'];
  // [name, cost, growth level, symbol]; blind-box pieces have no store price.
  const catalog=[
    ['向日葵花篮',4,1,'basket'],['牛奶猫窝',6,1,'bed'],['星星夜灯',8,1,'lamp'],
    ['木头小画架',9,2,'easel'],['抹茶唱片机',12,2,'gram'],['奶油蛋糕车',14,3,'cart'],
    ['海盐水族箱',16,4,'tank'],['旅行行李箱',18,5,'case'],['云朵地毯',null,1,'cloud'],
    ['双人拍立得相框',null,1,'frame'],['午后茶桌',null,1,'tea'],['花盆龟背竹',null,1,'plant']
  ];
  const levels=['初来乍到','形影相随','心有灵犀','甜蜜搭档','小窝守护者'];
  const steps=[0,10,28,56,96];
  const level=xp=>steps.filter(x=>xp>=x).length;
  const day=ts=>new Date(ts+28800000).toISOString().slice(0,10);
  function timestamp(date,time='00:00'){
    if(!/^20\d\d-\d\d-\d\d$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return NaN;
    const n=Date.parse(date+'T'+time+':00+08:00');
    return Number.isFinite(n)&&day(n)===date?n:NaN;
  }
  function get(s){
    return s.life??={serial:0,weather:0,events:[],wishes:[],mail:[],xp:[0,0],last:['',''],
      daily:['',''],owned:[],placed:[null,null,null,null],worn:[false,false],won:[]};
  }
  function own(s,i){
    return i===10||i===11|| (i===8||i===9?s.collection.includes(i-6):get(s).owned.includes(i));
  }
  // One entry per item (room, floor anchor, facing). Legacy homes kept one ID per room.
  function layout(l){
    if(l.layout)return l.layout;
    const items=catalog.map(()=>null);
    l.placed.forEach((id,r)=>{if(id!==null)items[id]=[r,15,69,0]});
    return {items,styles:places.map((_,r)=>[0,[1,2,0,3,0][r],0])};
  }
  function fits(items,i,point){
    const [room,x,y]=point;
    return i===8||items.every((other,j)=>!other||i===j||j===8||other[0]!==room||
      Math.abs(x-other[1])>=20||Math.abs(y-other[2])>=15);
  }
  function progress(s,points,kind){
    const l=get(s);
    for(const p of [0,1])l.xp[p]+=points;
    if(kind&&!l.won.includes(kind))l.won.push(kind);
  }
  function action(s,p,v,check){
    check(Array.isArray(v));
    const [op,id,a,b,c,d]=v,l=get(s),now=Date.now(),today=day(now);
    const valid=(i,list)=>Number.isInteger(i)&&i>=0&&i<list.length;
    const text=(str,n,min=1)=>{
      check(typeof str==='string'&&str.trim().length>=min&&str.length<=n&&!/[\u0000-\u001f]/.test(str),'请检查文字内容和长度。');
      return str.trim();
    };
    const find=(arr,i)=>{
      const row=arr.find(x=>x.id===i);check(row,'这项内容已经更新。');return row;
    };
    if(op==='weather'){check(valid(id,weather));l.weather=id;return;}
    if(op==='mail'){
      check(valid(id,gestures));
      const note=text(a,80,id===3?1:0);
      l.mail.unshift({id:++l.serial,from:p,type:id,note,at:now,seen:false});
      l.mail.length=Math.min(l.mail.length,36);
      if(l.last[p]!==today){l.last[p]=today;l.xp[p]+=2;}
      return;
    }
    if(op==='read'){
      const m=find(l.mail,id);check(m.from!==p&&!m.seen);
      m.seen=true;return;
    }
    if(op==='snack'){
      check(l.daily[p]!==today,'今天已经吃过啦。');
      l.xp[p]+=2;l.daily[p]=today;
      if(l.daily[1-p]===today)s.stars+=3;
      return;
    }
    if(op==='buy'){
      check(valid(id,catalog)&&!own(s,id));
      const [,price,min]=catalog[id];
      check(price!==null&&level(Math.min(...l.xp))>=min,'两只都长大一点再来吧。');
      check(s.stars>=price,'星星不够啦。');
      s.stars-=price;l.owned.push(id);return;
    }
    if(op==='place'){
      check(valid(a,places)&&a<4&&(id===null||valid(id,catalog)&&own(s,id)));
      if(l.layout){
        const items=l.layout.items;
        if(l.placed[a]!==null)items[l.placed[a]]=null;
        if(id!==null){
          const point=[a,15,69,0];
          check(fits(items,id,point),'请在装修中选择空位。');
          items[id]=point;
        }
      }
      l.placed=l.placed.map(i=>i===id?null:i);
      l.placed[a]=id;return;
    }
    if(op==='decorate'){
      const list=(x,n)=>Array.isArray(x)&&x.length===n;
      const range=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
      check(id===JSON.stringify(layout(l)),'对方已更新装修，请重新打开。');
      check(list(a,catalog.length)&&list(b,places.length));
      for(const style of b)check(list(style,3)&&style.every(n=>range(n,0,3)));
      a.forEach((point,i)=>{
        if(point===null)return;
        check(own(s,i)&&list(point,4)&&valid(point[0],places)&&range(point[1],13,87)&&
          range(point[2],62,94)&&range(point[3],0,1));
      });
      a.forEach((point,i)=>{if(point)check(fits(a,i,point),'家具挤在一起啦。')});
      l.layout={items:a,styles:b};
      l.placed=l.placed.map((_,r)=>{const i=a.findIndex(pt=>pt?.[0]===r);return i<0?null:i});
      return;
    }
    if(op==='dress'){
      const free=i=>valid(i,outfits)&&outfits[i]!==null&&Station.unlocked(s,i);
      check(id===p && free(c));
      for(const [slot,i] of [a,b].entries()){
        check(free(i)||(slot===p&&i===4&&s.collection.includes(p)));
      }
      l.looks??=[[0,0,0],[0,0,0]];
      l.looks[p]=[a===4?0:a,b===4?0:b,c];
      l.worn[p]=[a,b][p]===4;
      return;
    }
    if(op==='wear'){
      check(id===p&&s.collection.includes(p));l.worn[p]=!l.worn[p];return;
    }
    if(op==='event'||op==='wish'){
      const event=op==='event',arr=event?l.events:l.wishes;
      const item=id===null?{id:++l.serial,from:p,at:now}:find(arr,id);
      check(item.from===p&&!item.done&&!item.pending,'只有创建人能修改未完成的条目。');
      item.title=text(a,42);
      if(event){
        check(valid(b,categories)&&typeof c==='string'&&typeof d==='string'&&
          Number.isFinite(timestamp(c,d)),'请选择有效的日期和时间。');
        Object.assign(item,{category:b,date:c,time:d});
      }else item.detail=text(b,100,0);
      if(id===null){
        check(arr.length<240,'已经记了 240 条，请先整理一下。');
        arr.unshift(item);
      }
      return;
    }
    if(op==='remove'){
      check(['event','wish'].includes(a));
      const arr=a==='event'?l.events:l.wishes,item=find(arr,id);
      check(item.from===p,'只有创建人可以删除。');
      if(a==='wish'&&s.world?.pool?.id===id)delete s.world.pool;
      arr.splice(arr.indexOf(item),1);return;
    }
    if(op==='fulfil'){
      const w=find(l.wishes,id);
      check(!w.done&&!w.pending);
      w.reflection=text(a,100,0);w.pending={by:p,at:now};return;
    }
    if(op==='reopen'||op==='confirm'){
      const w=find(l.wishes,id);check(w.pending&&!w.done);
      if(op==='confirm'){
        check(w.pending.by!==p,'请另一位确认。');
        if(s.world?.pool?.id===id){s.world.bricks=(s.world.bricks||0)+1;delete s.world.pool;}
        w.done=now;progress(s,4);
        if(l.wishBonus!==today){s.stars+=5;l.wishBonus=today;}
      }else delete w.reflection;
      delete w.pending;return;
    }
    check(false);
  }
  return {outfits,look,weather,gestures,categories,places,layout,fits,catalog,levels,steps,level,day,timestamp,get,own,action,progress};
})();
