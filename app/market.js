// Pawprint Promenade. This module has no DOM or storage dependencies.
const marketStartDays=Object.freeze([40,80,100]);
const marketExtraDays=Object.freeze([20,30,50]);
function createMarket(world){
  'use strict';
  const districts=world.districts?.split(' ')||['春芽里','海盐湾','风铃巷','松果森','橘灯町','月见坡','星河港','云朵山'];
  const colors=['#90bc68','#62b9ca','#ed9d91','#56a88a','#f5ac54','#ac92ce','#779bdb','#e87589'];
  // Districts reward neighbours. Industries link shops all across the island.
  const industries={
    food:{name:'风味餐饮',benefit:'到自己的任一餐饮店，领招牌菜收入',rate:45},
    garden:{name:'花果茶饮',benefit:'到周末集，额外收摊位分红',rate:55},
    craft:{name:'匠人工坊',benefit:'每次手动升级少付建设费',rate:8},
    resort:{name:'山林度假',benefit:'到车站，额外领旅客接待费',rate:35},
    voyage:{name:'海天探索',benefit:'前进经过小窝，额外领航线分红',rate:25},
    arts:{name:'文化艺术',benefit:'每次翻开事件卡，领灵感稿费',rate:15}
  };
  // Index in this list is the same in each of the five painted sprite sheets.
  const businesses=world.shops?worldShops(world):[
    ['花房','garden','花束小推车 花间小屋 四季温室 空中花园楼 繁花植物宫'],
    ['果铺','garden','鲜橙摊 甜橙果铺 鲜榨果屋 丰收果行 山海果园庄园'],
    ['面包坊','food','可颂车 街角面包坊 柴炉烘焙屋 麦香烘焙楼 金麦面包工厂'],
    ['贝壳屋','craft','拾贝摊 贝壳小屋 珍珠工坊 珠宝名楼 海珠珍宝殿'],
    ['冰茶铺','garden','柠檬茶车 冰茶铺 鲜萃茶屋 海景茶露台 日光冰茶会馆'],
    ['冲浪社','voyage','租板摊 冲浪社 乘风冲浪学校 海浪训练中心 国际冲浪俱乐部'],
    ['文具店','arts','铅笔摊 文具小店 手账工房 彩笔百货楼 灵感文具城'],
    ['玻璃坊','craft','彩瓶摊 玻璃小坊 琉璃作坊 彩窗艺廊 千彩琉璃宫'],
    ['八音盒','craft','发条摊 八音盒小铺 旋律工坊 音乐盒沙龙 八音交响厅'],
    ['松饼屋','food','松饼车 蜂蜜松饼屋 枫糖甜点坊 云顶松饼餐厅 五星松饼会馆'],
    ['树屋','resort','林间小屋 松果树屋 树梢旅舍 吊桥树屋客栈 树冠度假村'],
    ['营地','resort','单人帐篷 营地小站 双篷营舍 雪峰露营基地 星月露营谷'],
    ['灯笼铺','craft','花灯摊 灯笼铺 灯彩工坊 千灯阁 不夜花灯楼'],
    ['糖果屋','food','糖果摊 薄荷糖屋 手造糖果坊 甜心糖堡 梦幻糖果工厂'],
    ['拉面馆','food','拉面摊 街角拉面馆 手打拉面屋 匠人拉面楼 五星级拉面楼'],
    ['书局','arts','旧书摊 小岛书局 月光阅读楼 海风书城 万卷图书馆'],
    ['茶室','garden','香茗摊 青瓷茶室 竹影茶舍 三层品茗楼 云雾茶艺宫'],
    ['画廊','arts','写生摊 画廊小屋 海岸画室 白帆美术馆 海岛艺术博物馆'],
    ['船坞','voyage','小舟泊位 木帆船坞 帆船修造所 蔚蓝游艇港 远洋造船港'],
    ['水族馆','voyage','金鱼摊 珊瑚水族屋 水母展馆 鲸尾水族馆 蓝鲸海洋世界'],
    ['天文台','voyage','观星亭 星夜天文台 星轨观测楼 银河天文馆 深空观测中心'],
    ['云朵屋','resort','云朵帐篷 云朵小屋 白云民宿 云海旅馆 热气球云端酒店'],
    ['温泉馆','resort','木桶足汤 温泉小馆 露天汤屋 樱花温泉旅店 山泉温泉乡'],
    ['星光塔','arts','街头舞台 星光小塔 繁星剧场 星空影剧院 星光大剧院']
  ];
  const title=(t,lv)=>lv?t.path[lv-1]:t.name;
  const specials={0:['home','小窝','经过或停留领取 200，还能补 1 张慢行券（最多 3 张）。'],
    10:['train','海风站','可花 60 买一张慢行券，或免费领取 40 旅费。'],
    20:['fair','周末集','领 100 摆摊费，每家营业中的店另加 15。'],
    30:['train','山顶站','可花 60 买一张慢行券，或免费领取 40 旅费。'],
    7:['tax','清洁日','支付 75 街区清洁费。'],23:['tax','绿化日','支付 95 绿化费。'],
    17:['gift','野餐地','捡到 1 张免租券，下次遇到租金时自动使用。'],37:['gift','萤火谷','捡到 1 张免租券，下次遇到租金时自动使用。']};
  for (const i of [3,13,27,33,8,18,28,38]) specials[i]=['card',i%2?'风来信':'星邮局',i%2?'停在这里抽风来信。可能改道、翻新店铺或遇到一笔意外开销。路过不抽。':'停在这里抽星邮卡。可能一起领奖、触发租金加成，或由对方替你做选择。路过不抽。'];
  if(world.special){
    worldSpecials(world,specials);
    industries.garden.benefit=`到${specials[20][1]}，额外收摊位分红`;
    industries.resort.name='休闲度假';industries.voyage.name='远行探索';
  }
  let n=0;
  const map=Array.from({length:40},(_,i)=>{
    if(specials[i]) {const [kind,name,desc]=specials[i];return {kind,name,desc,i,world:world.id};}
    const d=Math.floor(n/3),price=120+30*d+10*(n%3);
    const [name,industry,names,building]=businesses[n];
    return {kind:'shop',i,d,art:n++,world:world.id,building,name,industry,path:names.split(' '),price,build:60+d*10,loan:price/2};
  });
  // Existing IDs 0–15 are stable: a saved game can be reopened mid-reveal.
  const letters=[
    ['海风顺路','搭上叮当小火车，向前 5 格。','travel',5],['忘带钥匙','把钥匙落在上一条街了，退后 3 格。','travel',-3],
    ['星空巴士','搭上夜班车，向前 8 格。','travel',8],['街坊来信','花店收到一整篮订单！','cash',160],
    ['草莓丰收','一起把草莓运进集市。','pair',90],['拍立得大奖','海边合照拿下摄影比赛头奖。','cash',220],
    ['街灯坏啦','认领一盏街灯的维修费。','bill',100],['小雨滴答','给每间营业店铺补屋顶，每家 25 枚。','repair',25],
    ['免租小伞','下一次踩到对方营业的店铺时自动免租。','shield',1],['慢悠悠','海风捎来了两张慢行券，最多持有 3 张。','ticket',2],
    ['招牌上新','下次升级自动抵扣，最多攒 100 枚。','coupon',50],['周末夜市','摆摊收入 60，每间营业店铺再加 30。','fair',30],
    ['小窝团购','一起拆开野餐礼包，各拿一张慢行券。','both',1],['点心外送','对方冒着海风，送来了热面包。','order',80],
    ['雨后彩虹','宝箱里有一张免租券和一袋零钱。','rainbow',60],['海边音乐节','演出费 80，每家四级或五级营业店再加 80。','show',80],
    ['岔路列车','站长留了两个座位，选一条路线吧。','fork'],['旧铺钥匙','拿一笔现金，或请街坊帮你免费赎回一家店。','key'],
    ['追星夜巴','下一站去哪儿？经过小窝也能领补给。','bus'],['鲜花预售','收下现款，还是换一张装修抵扣券？','presale'],
    ['草莓盲袋','稳稳收下 75，或试试手气：各一半机会赚 220 或付 70。','chance'],['双人合影','把相机递给对方，由对方决定怎么分奖金。','photo'],
    ['灯光巡游','街灯带来了客流。下次实际收租加收一半，不叠加。','surge'],['雨天避风港','修好雨棚，或先存一笔备用金？','shelter'],
    ['借伞给你','由对方决定：共用一把大伞，还是一人领一份补贴。','share'],['纸飞机回旋','留到以后选路线时使用，可以重新投两颗骰子。','reroll',1],
    ['街区翻新','选一家正在营业的店免费升一级，或接受补贴。五级仍需同区或同行伙伴。','remodel'],['夜市合伙人','拿固定摊位费，或按营业中的不同街区收分红。','districts'],
    ['野餐邀约','邀请对方来野餐，由对方决定带什么。','picnic'],['骑车送餐','去前方最近的空店，或直接收下配送费。','courier'],
    ['潮汐宝箱','退潮了！开出现金，或留一张重新掷骰的机会。','treasure'],['海风安可','Encore！选择一次巡演，或把报酬分给彼此。','encore']
  ];
  if(world.cards)worldLetters(world,letters);
  // Never renumber old cards. A partly used pile refills with the expanded deck.
  letters.push(
    ['定向飞镖','挑一颗定步骰，或立刻赶往下一站。','dart'],
    ['逆风邮差','掉头找包裹，还是把倒车票留在背包里？','return'],
    ['新店招募','直购时用地契券省四成半，或领开张金。','tenant'],
    ['风暴前夜','准备保单，或马上领取备用金。','cover'],
    ['三日众筹','锁定 100 枚，三天后收回 260；临近打烊只能拿现款。','fund'],
    ['施工竞速','带走工程队，或把建设额度补满。','rush'],
    ['老街回购','可将一间未抵押的店按净值加 90 卖给商街，地块重新开放。','sale'],
    ['赶集专线','搭上直达市集的班车，途中经过小窝也有补给。','shuttle'],
    ['跨城快递','下一次经过小窝加领 160，或现在收零钱。','parcel'],
    ['联名企划','让下一位店长决定：大家得到保单，或每人领 85。','mutual'],
    ['逆流奖学金','净值差距越大，扶持越多；也可换一次精确落点。','grant'],
    ['夜班工厂','立刻升级一间一、二级营业店，或带走工程队。','factory'],
    ['小店调研','一级店每间多拿 55，或买一份三天后兑付的合约。','survey'],
    ['巡游改道','选择退回最近的车站，或让所有店长拿到倒车票。','detour'],
    ['联合招标','由下一位店长选择：大家得地契券，或每人拿 95。','tender'],
    ['气象研究所','黑天鹅期间可以领取应急金，否则可备好保险。','weather']
  );
  const pools=[[0,1,3,6,7,9,10,11,16,17,19,20,23,25,26,29,32,33,34,35,36,37,38,39],
               [2,4,5,8,12,13,14,15,18,21,22,24,27,28,30,31,40,41,42,43,44,45,46,47]];
  const asksPartner=id=>['photo','share','picnic','mutual','tender'].includes(letters[id][2]);
  const eventType=i=>i%2?0:1;
  function shuffled(ids){
    const out=ids.slice();
    for(let i=out.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[out[i],out[k]]=[out[k],out[i]];}
    return out;
  }
  const nextSeat=(g,p)=>(p+1)%g.cash.length;
  const each=(g,key,n=1)=>g.cash.forEach((_,p)=>grant(g,key,p,n));
  // Calendar effects run once at the start of a whole day, never between seats.
  const day=g=>Math.ceil(g.step/g.cash.length);
  const shocks={
    typhoon:['暴风停航','三级以上每店抢修 45（最多 180），全街租金减半。',2,'☂'],
    credit:['信贷急冻','现金超过 900 的部分征收 15%（最多 240），租金封顶 160。',3,'❄'],
    rebuild:['旧街重建','每家营业店筹款 25（最多 150），空地直购打七折。',3,'⚒'],
    trend:['小店逆袭','一、二级店租金翻倍，四、五级店租金降至六成。',3,'★'],
    strike:['材料断供','非抵押店每个加盖楼层收 15（最多 180），手动建设费增加 35。',2,'⚡'],
    festival:['全城免票','全街租金封顶 90，经过小窝多领 120，市集多领 150。',2,'✿']
  };
  const tools={compass:['定步骰',135],reverse:['倒车票',75],policy:['保单',65],permit:['地契券',65],express:['快递单',85],crane:['工程队',55]};
  const stock=g=>Object.keys(tools).filter((_,i)=>(day(g)+i)%2===0);
  const rate=g=>g.shock?.key;
  const homePay=(g,p)=>200+(g.express[p]?160:0)+(rate(g)==='festival'?120:0);
  const fairPay=(g,p)=>100+15*open(g,p).length+(rate(g)==='festival'?150:0);
  const price=(g,i)=>Math.ceil(map[i].price*(rate(g)==='rebuild'?.7:1));
  const bargain=(g,i)=>Math.max(0,price(g,i)-Math.min(120,Math.floor(price(g,i)*.45)));
  function calendar(g){
    for(const key in tools)g[key]??=g.cash.map(()=>0);
    g.funds??=g.cash.map(()=>null);g.relief??=g.cash.map(()=>0);
    g.bulletins??=[];g.seasons??=[];
  }
  function indemnity(g,p,cost){
    if(!cost||!g.policy[p])return cost;
    const covered=Math.min(160,cost);g.policy[p]--;log(g,`保单赔付 ${covered}`,p);return cost-covered;
  }
  function sunrise(g){
    const d=day(g);
    g.funds.forEach((f,p)=>{
      if(f&&d>=f.due){post(g,'合约到期',p,f.pay);log(g,`合约到账 +${f.pay}`,p);g.funds[p]=null;}
    });
    if(g.shock&&d>g.shock.until)g.shock=null;
    if(g.shock||d<(g.nextShock??4))return;
    const previous=g.bulletins[0]?.key;
    const keys=Object.keys(shocks).filter(k=>k!==previous);
    const key=keys[Math.floor(Math.random()*keys.length)], [name,,length]=shocks[key];
    const changes=g.cash.map((cash,p)=>{
      const shops=open(g,p),floors=shops.reduce((n,t)=>n+g.level[t.i]-1,0);
      const cost=({typhoon:Math.min(180,45*shops.filter(t=>g.level[t.i]>=3).length),
        credit:Math.min(240,Math.floor(Math.max(0,cash-900)*.15)),rebuild:Math.min(150,25*shops.length),
        strike:Math.min(180,15*floors)})[key]||0;
      const paid=indemnity(g,p,Math.min(cash,cost));
      if(paid)post(g,name,p,-paid);
      return paid;
    });
    g.shock={key,start:d,until:d+length-1,changes};
    g.nextShock=d+5+Math.floor(Math.random()*4);
    g.bulletins.unshift(g.shock);g.bulletins.length=Math.min(24,g.bulletins.length);
    log(g,`遇到黑天鹅「${name}」· 持续到第 ${g.shock.until} 天`);
  }
  function gap(g,p){return Math.max(...g.cash.map((_,i)=>worth(g,i)))-worth(g,p);}
  const chasing=(g,p,income=0)=>day(g)>=3&&gap(g,p)-income>=350;
  function aid(g,p){
    if(!chasing(g,p)||day(g)<g.relief[p])return [];
    return [['compass','定步骰 ×1'],['permit','地契券 ×1'],['coupon',`建设券 +${100-g.coupon[p]}`]]
      .filter(([key])=>g[key][p]<(key==='coupon'?100:2));
  }
  function payable(g,p,i,steps=0){
    const base=due(g,i);
    const income=g.pos[p]+steps>=40?homePay(g,p)+benefit(g,p,'voyage'):0;
    const behind=chasing(g,p,income);
    return behind&&base>220?220+Math.ceil((base-220)/2):base;
  }
  function canExtend(g){
    return !!g.result && g.phase==='end' && g.step===g.days*g.cash.length &&
      (g.result.closed==='days'||(!g.result.closed&&g.result.why.startsWith(`${g.days} 天打烊`)));
  }
  function extend(g,n){
    require(canExtend(g)&&marketExtraDays.includes(n),'只有正常打烊的商街可以续天。');
    migrate(g);g.seasons.unshift({day:g.days,winner:g.result.winner,score:g.score.slice()});
    g.seasons.length=Math.min(24,g.seasons.length);
    g.days+=n;g.result=null;delete g.receipt;
    g.motion={id:(g.motion?.id||0)+1,entries:[],items:[]};
    end(g,true);log(g,`续营 ${n} 天，打烊日改为第 ${g.days} 天`);score(g);
  }
  function migrate(g){
    calendar(g);
    g.reroll??=[0,0];g.surge??=[false,false];g.album??=[];
    // A legacy shared deck finishes its current cycle before splitting in two.
    if(!Array.isArray(g.deck[0])){
      if(g.deck.length)g.legacy=shuffled(g.deck);
      g.deck=[[],[]];
    }
  }
  function drawPile(g){return g.legacy?.length?g.legacy:g.deck[eventType(g.pos[g.actor])];}
  function draw(g,slot){
    const i=g.pos[g.actor],pile=drawPile(g);
    require(g.phase==='draw' && map[i].kind==='card' && Number.isInteger(slot) && slot>=0 && slot<3);
    if(!pile.length)pile.push(...shuffled(pools[eventType(i)]));
    require(slot<pile.length);
    g.motion.flip=slot;
    g.card=pile.splice(slot,1)[0];g.drawn++;g.phase='letter';reward(g,'arts');
    if(asksPartner(g.card))g.turn=nextSeat(g,g.actor);
  }
  // Client and server share quotes, but the server rebuilds them on every move.
  // The only user input is a slot index, never a price, destination or effect.
  function options(g){
    const p=g.actor,pos=g.pos[p],shops=open(g,p),[, ,type,a]=letters[g.card];
    const cash=n=>({label:`收下 ${n} 枚`,op:'cash',n});
    const both=n=>({label:`每人得 ${n} 枚`,op:'pair',n});
    const go=n=>({label:`${n>0?'前进':'后退'} ${Math.abs(n)} 格 · ${map[(pos+n+40)%40].name}`,op:'travel',n});
    const shield={label:'免租券 +1',op:'shield'},again={label:'重掷券 +1',op:'reroll'};
    const coupon=n=>({label:`建设券 +${Math.min(n,100-g.coupon[p])}`,op:'coupon',n});
    const surge={label:'下次收租 +50%',op:'surge'};
    const upgrades=()=>shops.filter(t=>g.level[t.i]<5&&!locked(g,t.i)).map(t=>({label:`${t.name} → ${title(t,g.level[t.i]+1)}`,op:'remodel',n:t.i}));
    const nearest=predicate=>map.findIndex((_,d)=>d>0&&predicate(map[(pos+d)%map.length]));
    const tool=key=>g[key][p]>=2?cash(95):{label:tools[key][0]+' +1',op:'tool',key};
    const fund=g.cash[p]>=100&&day(g)+3<=g.days&&!g.funds[p]?[{label:`投入 100 · 第 ${day(g)+3} 天收 260`,op:'fund'}]:[];
    const shareTool=key=>({label:'每人得'+tools[key][0]+'（上限 2）',op:'kit',key});
    switch(type){
      case 'dart':return [tool('compass'),go(nearest(t=>t.kind==='train'))];
      case 'return':return [tool('reverse'),go(-4)];
      case 'tenant':return [tool('permit'),cash(70)];
      case 'cover':return [tool('policy'),cash(65)];
      case 'fund':return [cash(80),...fund];
      case 'rush':return [tool('crane'),coupon(100)];
      case 'sale':return [cash(55),...shops.map(t=>({label:`卖出${t.name} +${value(g,t.i)+90}`,op:'sale',n:t.i}))];
      case 'shuttle':return [go(nearest(t=>t.kind==='fair')),cash(75)];
      case 'parcel':return [tool('express'),cash(80)];
      case 'mutual':return [shareTool('policy'),both(85)];
      case 'grant':return [cash(60+Math.min(200,Math.floor(gap(g,p)/3))),tool('compass')];
      case 'factory':return [tool('crane'),...upgrades().filter(o=>g.level[o.n]<=2)];
      case 'survey':return [cash(75+55*shops.filter(t=>g.level[t.i]===1).length),...fund];
      case 'detour':return [go(-map.findIndex((_,d)=>d>0&&map[(pos-d+40)%40].kind==='train')),shareTool('reverse')];
      case 'tender':return [shareTool('permit'),both(95)];
      case 'weather':return [cash(g.shock?200:60),tool('policy')];
      case 'reef':return [cash(75+50*shops.filter(t=>t.industry==='garden').length),shield];
      case 'divers':return [cash(90+45*g.shield[p]),both(80)];
      case 'current':return [{label:`慢行券 +${Math.min(2,3-g.ticket[p])}`,op:'ticket',n:2},go(3)];
      case 'port':return [cash(95),go(nearest(t=>t.kind==='train'))];
      case 'orbit':return [cash(55+35*new Set(shops.map(t=>t.d)).size),...(g.surge[p]?[again]:[surge])];
      case 'signal':return [cash(90),go(nearest(t=>t.kind==='card'&&eventType(t.i)===1))];
      case 'nectar':return [cash(100),{label:`建设券 +${Math.min(60,100-g.coupon[p])} · 重掷券 +1`,op:type}];
      case 'council':return [cash(60+55*shops.filter(t=>g.level[t.i]>=3).length),{label:'每人领慢行券（上限 3）',op:'both'}];
      case 'moonlight':return [cash(100),{label:'全员建设券 +50（上限 100）',op:type}];
      case 'pearl':return [cash(120+35*g.shield[p]),go(nearest(t=>t.kind==='gift'))];
      case 'wormhole':{
        const d=nearest(t=>t.kind==='shop'&&g.owner[t.i]===-1);
        return [d>0?go(d):cash(90),go(-2)];
      }
      case 'wish':return [{label:'每人得免租券',op:'share'},...upgrades()];
      case 'cash':return [cash(a)];
      case 'pair':return [both(a)];
      case 'travel':return [go(a)];
      case 'shield':return [shield];
      case 'reroll':return [again];
      case 'coupon':return [coupon(a)];
      case 'fair':return [cash(60+a*shops.length)];
      case 'show':return [cash(a*(1+shops.filter(t=>g.level[t.i]>=4).length))];
      case 'repair':case 'bill':{
        const n=type==='bill'?a:a*shops.length;return [{label:g.policy[p]&&n?`保单抵 ${Math.min(160,n)} · 支付 ${Math.max(0,n-160)}`:`支付 ${n} 枚`,op:'bill',n}];
      }
      case 'order':return [{label:`付给对方 ${a} 枚`,op:type,n:a}];
      case 'rainbow':return [{label:`免租券 +1 · 现金 +${a}`,op:type,n:a}];
      case 'ticket':return [{label:`慢行券 +${Math.min(3-g.ticket[p],a)}`,op:type,n:a}];
      case 'both':return [{label:'每人领慢行券（上限 3）',op:type}];
      case 'fork':return [go(2),go(5)];
      case 'bus':return [go(3),go(8)];
      case 'key':return [cash(65),...owned(g,p).filter(t=>g.lien[t.i]).map(t=>({label:`赎回${t.name} · 省 ${redeem(t.i)}`,op:type,n:t.i}))];
      case 'presale':return [cash(55),coupon(100)];
      case 'chance':return [cash(75),{label:'试试手气',op:type}];
      case 'photo':return [both(90),{label:'拍照者 +160 · 我 +60',op:type}];
      case 'surge':return g.surge[p]?[cash(90)]:[surge,cash(65)];
      case 'shelter':return [shield,cash(80)];
      case 'share':return [{label:'每人得免租券',op:type},both(100)];
      case 'remodel':return [cash(60),...upgrades()];
      case 'districts':return [cash(90),cash(35*new Set(shops.map(t=>t.d)).size)];
      case 'picnic':return [{label:'野餐篮 · 各得重掷券',op:type},both(75)];
      case 'courier':{
        const n=nearest(t=>t.kind==='shop'&&g.owner[t.i]===-1);
        return n>0?[cash(85),go(n)]:[cash(85)];
      }
      case 'treasure':return [cash(100),again];
      case 'encore':return [cash(45+35*shops.length),both(130)];
      default:throw Error('无法识别这张事件卡。');
    }
  }
  function resolve(g,slot){
    require(g.phase==='letter' && map[g.pos[g.actor]].kind==='card' && Number.isInteger(slot));
    const choice=options(g)[slot];require(choice);
    const p=g.actor,i=g.pos[p],id=g.card,[title]=letters[id];
    let {op,n,label}=choice;
    if(op==='chance'){
      const win=Math.random()<.5;op=win?'cash':'bill';n=win?220:70;label=win?'盲袋中奖 +220':'盲袋落空 −70';
    }
    if(op==='photo')label=`${who(g,p)} +160 · ${who(g,nextSeat(g,p))} +60`;
    const receipt={day:Math.ceil(g.step/g.cash.length),i,id,p,by:g.turn,label};
    g.motion.event=op;
    g.album.unshift(receipt);g.album.length=Math.min(200,g.album.length);log(g,`「${title}」${label}`,g.turn);
    g.turn=p;g.card=null;
    switch(op){
      case 'tool':grant(g,choice.key,p);break;
      case 'kit':each(g,choice.key);break;
      case 'fund':post(g,title,p,-100);g.funds[p]={due:day(g)+3,pay:260};break;
      case 'sale':post(g,title,p,value(g,n)+90);g.owner[n]=-1;g.level[n]=0;break;
      case 'travel':return travel(g,n);
      case 'cash':post(g,title,p,n);break;
      case 'pair':post(g,title,p,n,n,null);break;
      case 'order':return pay(g,n,nextSeat(g,p),title);
      case 'bill':return pay(g,indemnity(g,p,n),null,title);
      case 'shield':grant(g,'shield',p);break;
      case 'ticket':grant(g,'ticket',p,n);break;
      case 'coupon':grant(g,'coupon',p,n);break;
      case 'both':each(g,'ticket');break;
      case 'rainbow':grant(g,'shield',p);post(g,title,p,n);break;
      case 'reroll':grant(g,'reroll',p);break;
      case 'key':g.lien[n]=false;break;
      case 'photo':post(g,title,p,160,60);break;
      case 'surge':grant(g,'surge',p);break;
      case 'share':each(g,'shield');break;
      case 'remodel':construct(g,n,p,0);break;
      case 'nectar':grant(g,'coupon',p,60);grant(g,'reroll',p);break;
      case 'moonlight':each(g,'coupon',50);break;
      case 'picnic':each(g,'reroll');break;
      default:require(false);
    }
    end(g);
  }
  function require(ok,msg='现在不能这样操作。'){if(!ok)throw Error(msg);}
  const owned=(g,p)=>map.filter(t=>g.owner[t.i]===p);
  const open=(g,p)=>owned(g,p).filter(t=>!g.lien[t.i]);
  const district=(g,i)=>map[i].kind==='shop' && g.owner[i]!==-1 ? open(g,g.owner[i]).filter(t=>t.d===map[i].d).length:0;
  const refund=i=>Math.floor(map[i].build*.6);
  const redeem=i=>Math.ceil(map[i].loan*11/10);
  const rent=(g,i,level=g.level[i])=>g.lien[i]||!level?0:Math.ceil(map[i].price*[0,20,42,74,113,165][level]*[100,100,125,160][district(g,i)]/10000);
  function due(g,i,level=g.level[i]){
    const key=rate(g),base=rent(g,i,level)*(g.surge?.[g.owner[i]]?1.5:1);
    const factor=key==='typhoon'?.5:key==='trend'?(level<=2?2:level>=4?.6:1):1;
    return Math.min(Math.ceil(base*factor),key==='credit'?160:key==='festival'?90:Infinity);
  }
  const value=(g,i)=>map[i].price+(g.level[i]-1)*map[i].build-redeemedDebt(g,i);
  const redeemedDebt=(g,i)=>g.lien[i]?redeem(i):0;
  const worth=(g,p)=>g.cash[p]+owned(g,p).reduce((a,t)=>a+value(g,t.i),0);
  const liquid=(g,p)=>g.cash[p]+open(g,p).reduce((a,t)=>a+t.loan+(g.level[t.i]-1)*refund(t.i),0);
  function benefit(g,p,industry){
    return open(g,p).filter(t=>t.industry===industry && g.level[t.i]>=3)
      .reduce((sum,t)=>sum+industries[industry].rate*(g.level[t.i]===5?2:1),0);
  }
  // Preserve gross movements in execution order, even when rent cancels a
  // passing-home credit. Keep only the last action, never a second balance.
  function post(g,label,p,amount,other=0,target=nextSeat(g,p)){
    if(!amount&&!other)return;
    const delta=g.cash.map((_,i)=>i===p?amount:target===null||i===target?other:0);
    delta.forEach((v,i)=>g.cash[i]+=v);
    g.motion.entries.push({label,delta});
  }
  function reward(g,industry){
    const p=g.actor,n=benefit(g,p,industry);
    if(n){post(g,industries[industry].name+'分红',p,n);log(g,`${industries[industry].name}分红 +${n}`);}
  }
  // Construction discounts cannot make buying and selling a floor profitable.
  const buildPrice=(g,p,i)=>Math.max(refund(i)+1,map[i].build+(rate(g)==='strike'?35:0)-benefit(g,p,'craft'));
  const upgrade=(g,p,i)=>Math.max(0,buildPrice(g,p,i)-g.coupon[p]);
  const partners=(g,i)=>open(g,g.owner[i]).filter(t=>t.i!==i && (t.d===map[i].d || t.industry===map[i].industry));
  const locked=(g,i)=>g.level[i]>=4 && !partners(g,i).length;
  const who=(g,p)=>g.players?.[p]==='bot'?'三花':g.players?.[p]==='cat'?'杏桃':g.players?.[p]==='dog'||p?'薄荷':'杏桃';
  function log(g,msg,p=g.actor){g.notes.unshift(`${Math.ceil(g.step/g.cash.length)} 日 · ${who(g,p)} ${msg}`);g.notes.length=Math.min(40,g.notes.length);}
  function score(g){g.score=g.cash.map((_,p)=>worth(g,p));}
  function leader(g,out=-1){
    const best=Math.max(...g.score.filter((_,i)=>i!==out));
    const winners=g.score.flatMap((v,i)=>i!==out&&v===best?[i]:[]);
    return winners.length===1?winners[0]:'tie';
  }
  function init(g){
    const all=x=>Array(g.players?.length||2).fill(x);
    Object.assign(g,{cash:all(1200),pos:all(0),owner:map.map(()=>-1),level:map.map(()=>0),lien:map.map(()=>false),
      days:g.mode??marketStartDays[0],step:1,actor:g.first,phase:'roll',ticket:all(2),shield:all(0),coupon:all(0),deck:[[],[]],drawn:0,album:[],surge:all(false),reroll:all(0),
      built:false,traded:false,rollNo:0,trip:0,travel:null,card:null,dice:[],debt:null,bid:null,trade:null});
    calendar(g);g.reverse=all(1);g.nextShock=4+Math.floor(Math.random()*3);score(g);
  }
  function end(g,extending=false){
    if(g.step>=g.days*g.cash.length){
      score(g);
      g.result={closed:'days',winner:leader(g),why:`${g.days} 天打烊 · 净资产 ${g.score.join(' : ')}`};g.phase='end';return;
    }
    g.step++;g.actor=nextSeat(g,g.actor);g.turn=g.actor;g.phase='roll';g.traded=false;g.built=false;g.card=null;
    g.shopped=false;g.extraBuild=false;
    if(extending)g.nextShock=Math.max(day(g)+1,g.nextShock??4);
    if((g.step-1)%g.cash.length===0)sunrise(g);
  }
  // One receipt per accepted move. Debt and passing home can change cash on
  // the same trip, so the client must not infer rent from balance changes.
  function construct(g,i,p,cost){
    const before=g.level[i]++;
    g.receipt={kind:'build',i,p,before,cost};
  }
  function bankrupt(g,p,amount,to,reason){
    const balance=liquid(g,p);
    post(g,'清算变现',p,balance-g.cash[p]);post(g,'清偿债务',p,-balance,to===null?0:balance,to);
    for(const {i} of owned(g,p)){g.owner[i]=-1;g.lien[i]=false;g.level[i]=0;}
    g.debt=null;g.phase='end';score(g);
    g.result={closed:'bankrupt',winner:leader(g,p),why:`第 ${day(g)} 天 · ${who(g,p)}破产，提前结束。${reason}应付 ${amount}，清算实付 ${balance}。`};
  }
  function pay(g,amount,to,reason){
    const p=g.actor;
    if(g.cash[p]<amount){
      if(liquid(g,p)<amount)return bankrupt(g,p,amount,to,reason);
      g.debt={amount,to,reason};g.phase='debt';log(g,`待付${reason} ${amount}`);return;
    }
    const i=g.pos[p];
    if(to!==null && map[i].kind==='shop')g.receipt={kind:'rent',i,p,to,amount};
    post(g,reason,p,-amount,to===null?0:amount,to);
    log(g,`${reason} −${amount}`);g.debt=null;end(g);
  }
  // A slow move can spend a ticket and replenish it in the same trip. Record
  // the actual grant after the cap, even when the net change is zero.
  function grant(g,key,p,n=1,home=false){
    const before=Number(g[key][p]),cap=Object.hasOwn(tools,key)?2:({ticket:3,coupon:100,surge:1}[key]??Infinity);
    const after=Math.min(cap,before+n);
    g[key][p]=key==='surge'?Boolean(after):after;
    g.motion.items.push({key,p,amount:after-before,home});
    return after-before;
  }
  function travel(g,steps){
    const p=g.actor,from=g.pos[p],i=(from+steps+40)%40,t=map[i];
    g.pos[p]=i;g.travel={id:++g.trip,p,from,steps};g.card=null;
    log(g,`${steps>0?'前进':'后退'} ${Math.abs(steps)} 格，抵达${t.name}`);
    if(from+steps>=40){
      const income=homePay(g,p);if(g.express[p])g.express[p]--;
      post(g,'经过小窝',p,income);
      const gained=grant(g,'ticket',p,1,true);
      log(g,`经过小窝 +${income}，慢行券`+(gained?' +1':'已满'));reward(g,'voyage');
      g.motion.home=g.motion.entries.length;
    }
    if(t.kind==='shop'){
      if(g.owner[i]===-1){g.phase='buy';return;}
      if(g.owner[i]===p && !g.lien[i] && t.industry==='food')reward(g,'food');
      if(g.owner[i]===p || g.lien[i]){log(g,g.lien[i]?'店铺抵押中，免租':'回到自家店铺');g.phase='rest';return;}
      if(g.shield[p]){g.receipt={kind:'shield',i,p,amount:due(g,i)};g.shield[p]--;log(g,`免租券抵扣 ${due(g,i)}`);}
      else {
        const dueBefore=due(g,i),amount=payable(g,p,i),boosted=g.surge[g.owner[i]];g.surge[g.owner[i]]=false;
        if(amount<dueBefore)log(g,`追赶减租 ${dueBefore-amount}`);
        return pay(g,amount,g.owner[i],`${t.name}${boosted?'巡游加成':''}租金`);
      }
    } else if(t.kind==='card'){g.phase='draw';return;}
    else if(t.kind==='train'){reward(g,'resort');g.phase='station';return;}
    else if(t.kind==='tax')return pay(g,indemnity(g,p,i===7?75:95),null,t.name);
    else if(t.kind==='fair'){const a=fairPay(g,p);post(g,'市集收入',p,a);log(g,`市集 +${a}`);reward(g,'garden');}
    else if(t.kind==='gift'){grant(g,'shield',p);log(g,'捡到免租券');}
    end(g);
  }
  function purchase(g,i,p,price){
    require(g.cash[p]>=price && g.owner[i]===-1);post(g,g.phase==='auction'?'竞拍成交':'买下店铺',p,-price);g.owner[i]=p;construct(g,i,p,price);
    log(g,`开张：${title(map[i],1)} −${price}`,p);end(g);
  }
  function manage(g,p,[op,i]){
    require(Number.isInteger(i)&&g.owner[i]===p && ['roll','buy','rest','debt'].includes(g.phase));
    const t=map[i],lv=g.level[i],cost=upgrade(g,p,i);
    if(op==='redeem'){
      require(g.lien[i] && g.phase!=='debt' && g.cash[p]>=redeem(i));
      g.lien[i]=false;post(g,'赎回'+t.name,p,-redeem(i));log(g,`赎回${t.name} −${redeem(i)}`);return;
    }
    require(!g.lien[i]);
    if(op==='build'||op==='extraBuild'){
      require(g.phase!=='debt' && lv<5 && g.cash[p]>=cost && !locked(g,i));
      if(op==='extraBuild'){
        require(g.built&&!g.extraBuild&&g.crane[p]>0);g.crane[p]--;g.extraBuild=true;log(g,'工程队加班');
      }else require(!g.built);
      post(g,'升级'+t.name,p,-cost);g.coupon[p]-=buildPrice(g,p,i)-cost;construct(g,i,p,cost);g.built=true;log(g,`${t.name}升至${title(t,lv+1)} −${cost}`);
    }else if(op==='sell'){
      require(lv>1);g.level[i]--;post(g,'降级返还',p,refund(i));log(g,`回到${title(t,lv-1)} +${refund(i)}`);
    }else{
      require(op==='loan' && lv===1);g.lien[i]=true;post(g,'抵押'+t.name,p,t.loan);log(g,`抵押${t.name} +${t.loan}`);
    }
  }
  function trade(g,p,v){
    const [,give,take,extra,target=nextSeat(g,p)]=v;
    require(Number.isInteger(target)&&target!==p&&target>=0&&target<g.cash.length);
    require(!g.traded && g.phase==='roll' && Number.isInteger(extra) && extra>=-g.cash[target] && extra<=g.cash[p]);
    require(give!==null||take!==null);
    for(const [i,owner] of [[give,p],[take,target]])if(i!==null)require(Number.isInteger(i)&&g.owner[i]===owner&&!g.lien[i]);
    g.traded=true;g.trade={give,take,extra};g.phase='offer';g.turn=target;
  }
  // Once a bidder passes they sit out this auction. With three seats the
  // remaining challenger must still get a turn before the leader can win.
  function advanceBid(g,p){
    const {leader,price,passed=[]}=g.bid,i=g.pos[g.actor];
    for(let k=1;k<g.cash.length;k++){
      const next=(p+k)%g.cash.length;
      if(next!==leader&&!passed.includes(next)){g.turn=next;return;}
    }
    g.bid=null;
    if(leader===null){log(g,`${map[i].name}流拍`);return end(g);}
    purchase(g,i,leader,price);
  }
  function roll(g){
    g.rollNo++;g.dice=[1,1].map(()=>1+Math.floor(Math.random()*6));g.phase='walk';
  }
  function station(g){
    const p=g.actor;
    if(world.id==='sea')return {label:'卖珍珠',n:70+35*g.shield[p]};
    if(world.id==='space')return {label:`跃迁 4 格 · ${map[(g.pos[p]+4)%map.length].name}`,steps:4};
    if(world.id==='grove')return {label:'树灵建设券',n:Math.min(60,100-g.coupon[p])};
  }
  function action(g,p,v){
    const a=g.actor,i=g.pos[a],t=map[i];
    if(Array.isArray(v)){
      if(v[0]==='stock'){
        const key=v[1];require(v.length===2&&g.phase==='roll'&&!g.shopped&&stock(g).includes(key));
        const [name,cost]=tools[key];require(g[key][p]<2&&g.cash[p]>=cost);
        g.motion.source='补给铺';g.shopped=true;post(g,name,p,-cost);grant(g,key,p);log(g,`补给铺 · ${name} −${cost}`);return;
      }
      if(v[0]==='aid'){
        const key=v[1];require(v.length===2&&g.phase==='roll'&&aid(g,p).some(([k])=>k===key));
        g.motion.source='追赶补给';g.relief[p]=day(g)+4;grant(g,key,p,key==='coupon'?100:1);log(g,`追赶补给 · ${tools[key]?.[0]||'建设券'}`);return;
      }
      if(v[0]==='compass'){
        const n=v[1];require(v.length===2&&g.phase==='walk'&&g.compass[p]>0&&Number.isInteger(n)&&n>=1&&n<=6);
        g.compass[p]--;log(g,'使用定步骰');return travel(g,n);
      }
      if(v[0]==='draw' && v.length===2)return draw(g,v[1]);
      if(v[0]==='resolve' && v.length===2)return resolve(g,v[1]);
      if(v[0]==='trade')return trade(g,p,v);
      if(v[0]==='bid'){
        const n=v[1];require(g.phase==='auction' && Number.isInteger(n) && n>=g.bid.price+10 && n<=g.cash[p]);
        g.bid.price=n;g.bid.leader=p;log(g,`出价 ${n} 竞拍${t.name}`,p);return advanceBid(g,p);
      }
      return manage(g,p,v);
    }
    switch(g.phase){
      case 'offer':{
        require(['yes','no'].includes(v));const {give,take,extra}=g.trade;
        if(v==='yes'){
          if(give!==null)g.owner[give]=p;if(take!==null)g.owner[take]=a;
          post(g,'交易差价',p,extra,-extra,a);g.motion.trade=[give,take].filter(i=>i!==null);
          log(g,`成交：送出${map[give]?.name||'现金'}，收下${map[take]?.name||'现金'}，差价 ${-extra}`);
        }else log(g,'没有接受提议',p);
        g.trade=null;g.turn=a;g.phase='roll';return;
      }
      case 'roll':
        require(v==='roll');return roll(g);
      case 'walk':{
        if(v==='reroll'){require(g.reroll[p]>0);g.reroll[p]--;log(g,'使用重掷券');return roll(g);}
        const normal=g.dice[0]+g.dice[1];
        if(v==='reverse'){require(g.reverse[p]>0);g.reverse[p]--;log(g,'使用倒车票');return travel(g,-normal);}
        if(v!==normal){require(g.ticket[p]>0 && g.dice.includes(v));g.ticket[p]--;}
        return travel(g,v);
      }
      case 'buy':
        if(v==='discount'){
          require(g.permit[p]>0&&g.cash[p]>=bargain(g,i));g.permit[p]--;log(g,'使用地契券');return purchase(g,i,p,bargain(g,i));
        }
        if(v==='buy')return purchase(g,i,p,price(g,i));
        require(v==='auction');g.phase='auction';g.bid={price:Math.floor(t.price/20)*10-10,leader:null};g.turn=nextSeat(g,p);return;
      case 'auction':{
        require(v==='pass');
        if(g.cash.length===2&&g.bid.leader===null){g.bid=null;log(g,`${t.name}流拍`);return end(g);}
        (g.bid.passed??=[]).push(p);return advanceBid(g,p);
      }
      case 'rest': require(v==='end');return end(g);
      case 'station':
        if(v==='special'){
          const offer=station(g);require(offer);
          if(offer.steps)return travel(g,offer.steps);
          require(offer.n>0);
          if(world.id==='grove')grant(g,'coupon',p,offer.n);
          else post(g,offer.label,p,offer.n);
          log(g,`${offer.label} +${offer.n}`);return end(g);
        }
        if(v==='ticket'){require(g.cash[p]>=60 && g.ticket[p]<3);post(g,'买慢行券',p,-60);grant(g,'ticket',p);log(g,'买慢行券 −60');}
        else{require(v==='cash');post(g,'车站旅费',p,40);log(g,'旅费 +40');}return end(g);
      case 'draw':require(v==='draw');return draw(g,0);
      case 'letter':require(v==='resolve' && options(g).length===1);return resolve(g,0);
      case 'debt':{
        const {amount,to,reason}=g.debt;
        if(v==='pay'){require(g.cash[p]>=amount);return pay(g,amount,to,reason);}
        require(v==='bankrupt' && liquid(g,p)<amount,'还可以降级或抵押店铺来还款。');
        // A pre-upgrade save can already be waiting for the old confirmation.
        return bankrupt(g,p,amount,to,reason);
      }
      default:require(false);
    }
  }
  const game={init,
    move(g,p,v){
      migrate(g);delete g.receipt;
      g.motion={id:(g.motion?.id||0)+1,entries:[],items:[]};
      action(g,p,v);score(g);
    },
    hide(g){
      migrate(g);
      if(g.phase==='draw')g.fan=Math.min(3,drawPile(g).length||3);
      delete g.deck;delete g.legacy;delete g.nextShock;
    }
  };
  return {day,shocks,tools,stock,chasing,aid,price,bargain,payable,homePay,fairPay,canExtend,extend,world,station,game,map,letters,options,eventType,asksPartner,due,districts,colors,industries,title,benefit,partners,owned,open,district,rent,worth,liquid,refund,redeem,upgrade,locked,value};
}

// One immutable board definition per world; match state only stores its ID.
const Market=(()=>{
  const boards=new Map(MarketWorlds.map(world=>[world.id,createMarket(world)]));
  const forGame=g=>boards.get(g.world??'island');
  // Older tables keep their original deadline. A rematch uses a current preset.
  const baseDays=n=>marketStartDays.includes(n)?n:marketStartDays[0];
  return {...boards.get('island'),forGame,worlds:MarketWorlds,startDays:marketStartDays,extraDays:marketExtraDays,baseDays};
})();
