// Pawprint Promenade. This module has no DOM or storage dependencies.
const Market = (()=>{
  'use strict';
  const districts=['春芽里','海盐湾','风铃巷','松果森','橘灯町','月见坡','星河港','云朵山'];
  const colors=['#90bc68','#62b9ca','#ed9d91','#56a88a','#f5ac54','#ac92ce','#779bdb','#e87589'];
  const names='花房 果铺 面包坊 贝壳屋 冰茶铺 冲浪社 文具店 玻璃坊 八音盒 松饼屋 树屋 营地 灯笼铺 糖果屋 暖汤馆 书局 茶室 画廊 船坞 水族馆 天文台 云朵屋 温泉馆 星光塔'.split(' ');
  const specials={0:['home','小窝','经过或停留领取 200，还能补 1 张慢行券（最多 3 张）。'],
    10:['train','海风站','可花 60 买一张慢行券，或免费领取 40 旅费。'],
    20:['fair','周末集','领 100 摆摊费，每家营业中的店另加 15。'],
    30:['train','山顶站','可花 60 买一张慢行券，或免费领取 40 旅费。'],
    7:['tax','清洁日','支付 75 街区清洁费。'],23:['tax','绿化日','支付 95 绿化费。'],
    17:['gift','野餐地','捡到 1 张免租券，下次遇到租金时自动使用。'],37:['gift','萤火谷','捡到 1 张免租券，下次遇到租金时自动使用。']};
  for (const i of [3,13,27,33,8,18,28,38]) specials[i]=['card',i%2?'风来信':'星邮局','从共用的洗牌堆抽一张信，翻开后按卡面结算。'];
  const levels=['待售','小摊','小铺','洋房','商厦','地标'];
  let n=0;
  const map=Array.from({length:40},(_,i)=>{
    if(specials[i]) {const [kind,name,desc]=specials[i];return {kind,name,desc,i};}
    const d=Math.floor(n/3),price=120+30*d+10*(n%3);
    return {kind:'shop',i,d,name:names[n++],price,build:60+d*10,loan:price/2};
  });
  const letters=[
    ['海风顺路','乘小火车前进 5 格，照常结算。','travel',5],['忘带钥匙','沿着脚印退后 3 格，照常结算。','travel',-3],
    ['星空巴士','前进 8 格，经过小窝也有补给。','travel',8],['街坊来信','今天卖出好多花束，收入 160。','cash',160],
    ['草莓丰收','两人各收 90。','pair',90],['拍立得大奖','摄影赛奖金 220。','cash',220],
    ['街灯坏啦','帮忙修路灯，支出 100。','bill',100],['小雨滴答','每间营业中的店支付 25 修缮费。','repair',25],
    ['免租小伞','下次付租自动免单一次。','shield',1],['慢悠悠','获得 2 张慢行券，上限 3 张。','ticket',2],
    ['招牌上新','下次升级减免 50，可累积至 100。','coupon',50],['周末夜市','收入 60，每间营业店铺加 30。','fair',30],
    ['小窝团购','两人各获 1 张慢行券，上限 3 张。','both',1],['点心外送','向对方支付 80，收到一篮点心。','order',80],
    ['雨后彩虹','获得一张免租券和 60 零钱。','rainbow',60],['海边音乐节','每座已建成的商厦或地标收入 80，另奖 80。','show',80]
  ];
  function require(ok,msg='现在不能这样操作。'){if(!ok)throw Error(msg);}
  const owned=(g,p)=>map.filter(t=>g.owner[t.i]===p);
  const open=(g,p)=>owned(g,p).filter(t=>!g.lien[t.i]);
  const district=(g,i)=>map[i].kind==='shop' && g.owner[i]!==-1 ? open(g,g.owner[i]).filter(t=>t.d===map[i].d).length:0;
  const refund=i=>Math.floor(map[i].build*.6);
  const redeem=i=>Math.ceil(map[i].loan*11/10);
  const rent=(g,i,level=g.level[i])=>g.lien[i]||!level?0:Math.ceil(map[i].price*[0,20,42,74,113,165][level]*[100,100,125,160][district(g,i)]/10000);
  const value=(g,i)=>map[i].price+(g.level[i]-1)*map[i].build-redeemedDebt(g,i);
  const redeemedDebt=(g,i)=>g.lien[i]?redeem(i):0;
  const worth=(g,p)=>g.cash[p]+owned(g,p).reduce((a,t)=>a+value(g,t.i),0);
  const liquid=(g,p)=>g.cash[p]+open(g,p).reduce((a,t)=>a+t.loan+(g.level[t.i]-1)*refund(t.i),0);
  const upgrade=(g,p,i)=>map[i].build-Math.min(g.coupon[p],map[i].build);
  const locked=(g,i)=>g.level[i]>=4 && district(g,i)<2;
  const who=p=>p?'薄荷':'杏桃';
  function log(g,msg,p=g.actor){g.notes.unshift(`${Math.ceil(g.step/2)} 日 · ${who(p)} ${msg}`);g.notes.length=Math.min(40,g.notes.length);}
  function score(g){g.score=[worth(g,0),worth(g,1)];}
  function init(g){
    Object.assign(g,{cash:[1200,1200],pos:[0,0],owner:map.map(()=>-1),level:map.map(()=>0),lien:map.map(()=>false),
      days:g.mode||24,step:1,actor:g.first,phase:'roll',ticket:[2,2],shield:[0,0],coupon:[0,0],deck:[],drawn:0,
      built:false,traded:false,rollNo:0,trip:0,travel:null,card:null,dice:[],debt:null,bid:null,trade:null});score(g);
  }
  function end(g){
    if(g.step>=g.days*2){
      score(g);const [a,b]=g.score;
      g.result={winner:a===b?'tie':Number(b>a),why:`${g.days} 天打烊 · 净资产 ${a} : ${b}`};g.phase='end';return;
    }
    g.step++;g.actor=1-g.actor;g.turn=g.actor;g.phase='roll';g.traded=false;g.built=false;g.card=null;
  }
  function pay(g,amount,to,reason){
    const p=g.actor;
    if(g.cash[p]<amount){g.debt={amount,to,reason};g.phase='debt';log(g,`待付${reason} ${amount}`);return;}
    g.cash[p]-=amount;if(to!==null)g.cash[to]+=amount;
    log(g,`${reason} −${amount}`);g.debt=null;end(g);
  }
  function addTicket(g,p,num){g.ticket[p]=Math.min(3,g.ticket[p]+num);}
  function travel(g,steps){
    const p=g.actor,from=g.pos[p],i=(from+steps+40)%40,t=map[i];
    g.pos[p]=i;g.travel={id:++g.trip,p,from,steps};g.card=null;
    log(g,`${steps>0?'前进':'后退'} ${Math.abs(steps)} 格，抵达${t.name}`);
    if(from+steps>=40){g.cash[p]+=200;addTicket(g,p,1);log(g,'经过小窝 +200，补充慢行券');}
    if(t.kind==='shop'){
      if(g.owner[i]===-1){g.phase='buy';return;}
      if(g.owner[i]===p || g.lien[i]){log(g,g.lien[i]?'店铺抵押中，免租':'回到自家店铺');g.phase='rest';return;}
      if(g.shield[p]){g.shield[p]--;log(g,`免租券抵扣 ${rent(g,i)}`);}
      else return pay(g,rent(g,i),1-p,`${t.name}租金`);
    } else if(t.kind==='card'){g.phase='draw';return;}
    else if(t.kind==='train'){g.phase='station';return;}
    else if(t.kind==='tax')return pay(g,i===7?75:95,null,t.name);
    else if(t.kind==='fair'){const a=100+15*open(g,p).length;g.cash[p]+=a;log(g,`市集 +${a}`);}
    else if(t.kind==='gift'){g.shield[p]++;log(g,'捡到免租券');}
    end(g);
  }
  function resolve(g){
    const p=g.actor,[title,,type,a]=letters[g.card],count=open(g,p).length;
    log(g,`拆开「${title}」${letters[g.card][1]}`);
    switch(type){
      case 'travel':return travel(g,a);
      case 'cash':g.cash[p]+=a;break;
      case 'pair':g.cash[0]+=a;g.cash[1]+=a;break;
      case 'bill':return pay(g,a,null,title);
      case 'repair':return pay(g,count*a,null,title);
      case 'shield':g.shield[p]++;break;
      case 'ticket':addTicket(g,p,a);break;
      case 'coupon':g.coupon[p]=Math.min(100,g.coupon[p]+a);break;
      case 'fair':g.cash[p]+=60+a*count;break;
      case 'both':addTicket(g,0,1);addTicket(g,1,1);break;
      case 'order':return pay(g,a,1-p,title);
      case 'rainbow':g.shield[p]++;g.cash[p]+=a;break;
      case 'show':g.cash[p]+=a*(1+open(g,p).filter(t=>g.level[t.i]>=4).length);break;
    }
    end(g);
  }
  function purchase(g,i,p,price){
    require(g.cash[p]>=price && g.owner[i]===-1);g.cash[p]-=price;g.owner[i]=p;g.level[i]=1;
    log(g,`买下${map[i].name} −${price}`,p);end(g);
  }
  function manage(g,p,[op,i]){
    require(Number.isInteger(i)&&g.owner[i]===p && ['roll','buy','rest','debt'].includes(g.phase));
    const t=map[i],lv=g.level[i],cost=upgrade(g,p,i);
    if(op==='redeem'){
      require(g.lien[i] && g.phase!=='debt' && g.cash[p]>=redeem(i));
      g.lien[i]=false;g.cash[p]-=redeem(i);log(g,`赎回${t.name} −${redeem(i)}`);return;
    }
    require(!g.lien[i]);
    if(op==='build'){
      require(g.phase!=='debt' && !g.built && lv<5 && g.cash[p]>=cost && !locked(g,i));
      g.cash[p]-=cost;g.coupon[p]-=t.build-cost;g.level[i]++;g.built=true;log(g,`${t.name}升至${levels[lv+1]} −${cost}`);
    }else if(op==='sell'){
      require(lv>1);g.level[i]--;g.cash[p]+=refund(i);log(g,`${t.name}降级 +${refund(i)}`);
    }else{
      require(op==='loan' && lv===1);g.lien[i]=true;g.cash[p]+=t.loan;log(g,`抵押${t.name} +${t.loan}`);
    }
  }
  function trade(g,p,v){
    const [,give,take,extra]=v;
    require(!g.traded && g.phase==='roll' && Number.isInteger(extra) && extra>=-g.cash[1-p] && extra<=g.cash[p]);
    require(give!==null||take!==null);
    for(const [i,owner] of [[give,p],[take,1-p]])if(i!==null)require(Number.isInteger(i)&&g.owner[i]===owner&&!g.lien[i]);
    g.traded=true;g.trade={give,take,extra};g.phase='offer';g.turn=1-p;
  }
  function action(g,p,v){
    const a=g.actor,i=g.pos[a],t=map[i];
    if(Array.isArray(v)){
      if(v[0]==='trade')return trade(g,p,v);
      if(v[0]==='bid'){
        const n=v[1];require(g.phase==='auction' && Number.isInteger(n) && n>=g.bid.price+10 && n<=g.cash[p]);
        g.bid={price:n,leader:p};g.turn=1-p;log(g,`出价 ${n} 竞拍${t.name}`,p);return;
      }
      return manage(g,p,v);
    }
    switch(g.phase){
      case 'offer':{
        require(['yes','no'].includes(v));const {give,take,extra}=g.trade;
        if(v==='yes'){
          if(give!==null)g.owner[give]=p;if(take!==null)g.owner[take]=a;
          g.cash[p]+=extra;g.cash[a]-=extra;
          log(g,`成交：送出${map[give]?.name||'现金'}，收下${map[take]?.name||'现金'}，差价 ${-extra}`);
        }else log(g,'没有接受提议',p);
        g.trade=null;g.turn=a;g.phase='roll';return;
      }
      case 'roll':
        require(v==='roll');g.rollNo++;g.dice=[1,1].map(()=>1+Math.floor(Math.random()*6));g.phase='walk';return;
      case 'walk':{
        const normal=g.dice[0]+g.dice[1];
        if(v!==normal){require(g.ticket[p]>0 && g.dice.includes(v));g.ticket[p]--;}
        return travel(g,v);
      }
      case 'buy':
        if(v==='buy')return purchase(g,i,p,t.price);
        require(v==='auction');g.phase='auction';g.bid={price:Math.floor(t.price/20)*10-10,leader:null};g.turn=1-p;return;
      case 'auction':{
        require(v==='pass');const {price,leader}=g.bid;g.bid=null;
        if(leader===null){log(g,`${t.name}流拍`);return end(g);}
        return purchase(g,i,leader,price);
      }
      case 'rest': require(v==='end');return end(g);
      case 'station':
        if(v==='ticket'){require(g.cash[p]>=60 && g.ticket[p]<3);g.cash[p]-=60;addTicket(g,p,1);log(g,'买慢行券 −60');}
        else{require(v==='cash');g.cash[p]+=40;log(g,'旅费 +40');}return end(g);
      case 'draw':{
        require(v==='draw');if(!g.deck.length)g.deck=letters.map((_,j)=>j);
        const slot=Math.floor(Math.random()*g.deck.length);
        g.card=g.deck.splice(slot,1)[0];g.drawn++;g.phase='letter';return;
      }
      case 'letter':require(v==='resolve');return resolve(g);
      case 'debt':{
        const {amount,to,reason}=g.debt;
        if(v==='pay'){require(g.cash[p]>=amount);return pay(g,amount,to,reason);}
        require(v==='bankrupt' && liquid(g,p)<amount,'还可以降级或抵押店铺来还款。');
        const balance=liquid(g,p);if(to!==null)g.cash[to]+=balance;
        for(const shop of owned(g,p)){const j=shop.i;g.owner[j]=-1;g.lien[j]=false;g.level[j]=0;}
        g.cash[p]=0;g.debt=null;g.phase='end';g.result={winner:1-p,why:`${who(p)}清算 ${balance}，不足支付${reason} ${amount}。`};return;
      }
      default:require(false);
    }
  }
  const game={init,move(g,p,v){action(g,p,v);score(g);},hide(g){delete g.deck;}};
  return {game,map,letters,districts,colors,levels,owned,open,district,rent,worth,liquid,refund,redeem,upgrade,locked,value};
})();
