// Shared by QuickJS and the browser. Only the day's forecast and closed books
// are public. The two simultaneous orders use Arcade's sealed envelope protocol.
const CafeRules=(()=>{
  'use strict';
  const food=['蜂蜜曲奇','奶糖布丁','莓果蛋糕','抹茶卷','冰淇淋','马卡龙'];
  const cost=[2,3,4,4,3,5];
  const guests=['放学学生','上班族','探店博主','约会情侣','小朋友','美食家'];
  const budget=[5,7,9,9,6,10];
  const tastes=['一枚差价抵两分','喜欢熟客多的老店','偏爱人气热卖款','喜欢选择多的店','只点最想吃的','偏爱精致的高成本甜点'];
  const weather=['晴空散步','细雨屋檐','周末花市','星灯夜市'];
  const lots=['云朵黄油','橱窗花车','星星餐具','团购订单'];
  const perks=['今天前 8 份备货各省 1 枚','今天散客比价时偏好 +2','每卖一份多得 1 枚小费','4 位团购客优先按标价购买'];
  const plans=['专心营业','街角广告','免费试吃','扩建厨房'];
  const initial=60;
  const capacity=(g,p)=>10+2*g.level[p];
  // Reusable credit allows a shop that overspent to continue. No coins are
  // created: the player must still erase the loss to overtake the opponent.
  const available=(g,p)=>Math.max(10,initial+g.score[p]);
  const fees=(g,p)=>[0,5,6,g.level[p]===0?12:18];
  const fanCap=g=>g.plus?4:3;
  const bonus=(g,p)=>[0,g.plus?3:2,Math.min(fanCap(g)-g.fans[p],g.plus?2:1),0];
  const limits=g=>({dishes:g.plus?6:3,slots:g.plus?3:2});
  const terms=(g,p,day,[menu,ad,bid])=>{
    const qty=menu.reduce((n,[,q])=>n+q,0);
    const stock=menu.reduce((n,[d,q])=>n+q*day.cost[d],0);
    const fee=fees(g,p)[ad];
    const full=menu.reduce((n,[,q,price])=>n+q*(price+g.level[p]),0);
    return {qty,stock,fee,total:stock+fee+bid,full};
  };
  function market(g,shuffle,range){
    const size=limits(g).dishes;
    const cycle=(n,m)=>Array.from({length:Math.ceil(n/m)},()=>shuffle(range(m))).flat();
    const days=cycle(g.count,4),auctions=cycle(g.count,4),hot=cycle(g.count,size);
    const extra=[[],[1,5],[0,2,3,4],[1,2,3,3,5,5]];
    return range(g.count).map(i=>{
      const weather=days[i],recipe=hot[i],lot=auctions[i];
      // Each day has a distinct mix; duplicate a few patrons to model the
      // local crowd rather than rolling more customers after prices lock.
      const patrons=shuffle([...range(6),...range(6),...extra[weather]]);
      const regular=patrons.length-3;
      const wishes=shuffle([...cycle(regular,size).slice(0,regular),recipe,recipe,recipe]);
      const sale=g.plus?shuffle(range(size).filter(d=>d!==recipe))[0]:-1;
      return {weather,hot:recipe,lot,sale,cost:cost.map((v,d)=>v-Number(d===sale)),
        guests:patrons.map((type,j)=>({type,dish:wishes[j],shop:-1,price:0}))};
    });
  }
  // All lots are first-price sealed bids. Losing a tie never burns a bid.
  function settle(g,day,picks){
    const [a,b]=picks.map(x=>x[2]);
    const lotWinner=a===b?-1:Number(b>a);
    const levels=g.level.slice(),fans=g.fans.slice(),before=g.score.slice();
    const accounts=picks.map((order,p)=>{
      const [menu,ad,bid]=order, won=lotWinner===p;
      const {stock,qty,fee}=terms(g,p,day,order);
      return {ad,bid,paid:won?bid:0,stock,fee,discount:won&&day.lot===0?Math.min(8,qty):0,
        menu:menu.map(([dish,qty,price])=>({dish,qty,price,sold:0})),sold:0,sales:0,tips:0,unsold:qty};
    });
    const queue=[];
    function serve(type,want,shop,entry,source,reason){
      if(entry){
        const book=accounts[shop];
        entry.sold++;book.sold++;book.unsold--;book.sales+=entry.price;
        book.tips+=levels[shop]+Number(shop===lotWinner&&day.lot===2);
      }
      // Compact, immutable receipts. Include the wished-for and actual item so
      // both players can later see substitutions and lost orders.
      queue.push([type,want,shop,entry?.dish??want,entry?.price||0,source,reason]);
    }
    for(const p of [0,1]){
      const account=accounts[p];
      const priority=[fans[p],account.ad===1?bonus(g,p)[1]:0,lotWinner===p&&day.lot===3?4:0];
      let n=0;
      priority.forEach((count,k)=>{
        for(let i=0;i<count;i++){
          const menu=account.menu,first=menu[n++%menu.length];
          const item=first.qty>first.sold?first:menu.find(e=>e.qty>e.sold);
          serve([1,2,3][k],first.dish,item?p:-1,item,k+1,item?0:1);
        }
      });
    }
    let tie=(g.first+g.round-1)%2;
    for(const {type,dish:want} of day.guests){
      const best=accounts.map(({menu},p)=>{
        const sign=lotWinner===p&&day.lot===1?2:0;
        let best=null;
        for(const item of menu){
          const {dish,price}=item;
          if(item.sold===item.qty || price>budget[type] || (type===4&&want!==dish))continue;
          const hot=dish===day.hot;
          const taste=[-price,Math.min(2,fans[p]),hot?2:0,menu.length-1,0,cost[dish]-2][type];
          const value=(want===dish?4:0)+(hot?2:0)+taste+sign-price;
          if(!best||value>best.value||value===best.value&&price<best.item.price)best={value,item};
        }
        return best;
      });
      let shop=-1,reason=0;
      if(best[0]&&best[1]){
        if(best[0].value===best[1].value){shop=tie;tie=1-tie;reason=4;}
        else shop=Number(best[1].value>best[0].value);
      }else if(best[0]||best[1]){
        shop=best[0]?0:1;reason=5;
      }else{
        const stock=accounts.flatMap(a=>a.menu.filter(m=>m.sold<m.qty));
        reason=!stock.length?1:type===4&&!stock.some(m=>m.dish===want)?2:3;
      }
      serve(type,want,shop,best[shop]?.item,0,reason);
    }
    accounts.forEach((book,p)=>{
      book.net=book.sales+book.tips+book.discount-book.stock-book.fee-book.paid;
      g.score[p]+=book.net;
      if(book.ad===2)g.fans[p]+=bonus(g,p)[2];
      if(book.ad===3)g.level[p]++;
    });
    const text=`${weather[day.weather]} · 售出 ${accounts.map(a=>a.sold).join(' / ')} · 净赚 ${accounts.map(a=>a.net).join(' / ')}`;
    const {weather:sky,hot,lot,sale}=day;
    return {day:g.round,weather:sky,hot,lot,sale,lotWinner,queue,accounts,levels,fans,before,text};
  }
  const reasons=['偏好更高','售罄','没有心愿甜点','超出预算','同分轮流','只有这家合适'];
  function unpack([type,want,shop,dish,price,source,reason]){
    return {type,want,shop,dish,price,source,reason:reasons[reason]};
  }
  function install({games,plus,check,range,shuffle,index,sealed}){
    function valid(g,p,v){
      const day=g.deck[g.round-1];
      check(Array.isArray(v)&&v.length===3);
      const [menu,ad,bid]=v,{dishes,slots}=limits(g);
      check(Array.isArray(menu)&&menu.length>0&&menu.length<=slots,'请选好要上架的甜点。');
      for(const item of menu){
        check(Array.isArray(item)&&item.length===3&&index(item[0],dishes)&&index(item[1],15)&&item[1]>0&&index(item[2],11)&&item[2]>=3,'每款至少备 1 份，售价 3～10 枚。');
      }
      check(new Set(menu.map(x=>x[0])).size===menu.length,'同款甜点只需上架一次。');
      check(index(ad,4)&&index(bid,16));
      check(ad!==3||g.level[p]<2,'厨房已扩建到顶。');
      check(ad!==2||g.fans[p]<fanCap(g),'熟客已满啦。');
      check(ad<2||g.round<g.count,'最后一天，来不及享受这项投资啦。');
      const {qty,total}=terms(g,p,day,v);
      check(qty<=capacity(g,p),'今天的厨房放不下这么多。');
      check(total<=available(g,p),'预算不够，试着减少备货或出价。');
      return true;
    }
    const trade=sealed(5,g=>{
      g.bakery=1;g.fans=[0,0];g.level=[0,0];g.deck=market(g,shuffle,range);
    },valid,(g,a,b)=>{
      g.receipt=settle(g,g.deck[g.round-1],[a,b]);
      return g.receipt.text;
    });
    for(const book of [games,plus]){
      const old=book.cafe;
      book.cafe={...trade,
        move(g,p,v){
          if(!g.bakery)return old.move(g,p,v);
          trade.move(g,p,v);
          if(!g.receipt)return;
          Object.assign(g.reveals[0],g.receipt);delete g.receipt;
          if(g.result){
            g.result.why=`${g.count} 天净利润 ${g.score.join(' : ')} 枚`;
            delete g.moves;delete g.deck;
          }
        },
        hide(g,p){return (g.bakery?trade:old).hide(g,p);}
      };
    }
  }
  return {install,food,cost,guests,budget,tastes,weather,lots,perks,plans,initial,
    capacity,available,fees,fanCap,bonus,limits,terms,unpack};
})();
