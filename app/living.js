// One household ledger. Date.now runs in the trusted engine for paired homes.
const Living=(()=>{
  const weather=['随日子','晴空','小雨','飘雪','晚霞','星夜'];
  const gestures=['抱一抱','摸摸头','送咖啡','留便签','盖被子','送花'];
  const categories=['见面','约会','纪念日','生日','考试','工作','其他'];
  const places=['客厅','卧室','厨房','玄关'];
  const slots=[[63,89,12],[11,37,11],[84,41,11],[34,88,12]];
  // [name, cost, growth level, symbol]; blind-box pieces have no store price.
  const catalog=[
    ['向日葵花篮',4,1,'basket'],['牛奶猫窝',6,1,'bed'],['星星夜灯',8,1,'lamp'],
    ['木头小画架',9,2,'easel'],['抹茶唱片机',12,2,'gram'],['奶油蛋糕车',14,3,'cart'],
    ['海盐水族箱',16,4,'tank'],['旅行行李箱',18,5,'case'],['云朵地毯',null,1,'cloud'],
    ['双人拍立得相框',null,1,'frame']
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
    return i===8||i===9?s.collection.includes(i-6):get(s).owned.includes(i);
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
      check(valid(a,places)&&(id===null||valid(id,catalog)&&own(s,id)));
      l.placed=l.placed.map(i=>i===id?null:i);
      l.placed[a]=id;return;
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
        w.done=now;progress(s,4);
        if(l.wishBonus!==today){s.stars+=5;l.wishBonus=today;}
      }else delete w.reflection;
      delete w.pending;return;
    }
    check(false);
  }
  return {weather,gestures,categories,places,slots,catalog,levels,steps,level,day,timestamp,get,own,action,progress};
})();
