// Static content only: the shared rules choose the map and calculate every quote.
// Each row is a district; the number selects a building in the 5×5 art sheet.
const MarketWorlds=[
  {id:'island',name:'晴湾海岛',tag:'经典经营',brief:'坐海风列车赶集，收集风来信和星邮卡。',feature:'慢行券选单骰，攒下同区三家店，租金提高 60%。'},
  {id:'sea',name:'泡泡海底',tag:'寻珠潜水',brief:'穿过珊瑚礁，乘潜艇去深海采珠。',feature:'潜水站卖珍珠得 70 枚。每张免租券多赚 35 枚，不消耗券。',
    districts:'珊瑚湾 珍珠滩 海螺巷 水母港 蓝鲸沟 暖流岛 逐浪礁 深海宫',
    shops:[
      '珊瑚:garden:1 小丑鱼:food:2 贝珠:craft:0','海龟:arts:7 螺湾:resort:3 黄潜艇:voyage:4',
      '红蟹:food:6 海藻:garden:1 水母:arts:5','珍珠:craft:0 鲸歌:arts:5 海螺:resort:3',
      '探海:voyage:4 海盐:food:2 珊瑚玉:craft:0','海葵:garden:1 寄居蟹:resort:3 龟背:voyage:7',
      '蟹钳:craft:6 远洋:voyage:4 海星:food:6','泡泡:resort:5 夜光藻:garden:1 潮音:arts:7'],
    special:['潜水站','深潜站','海底集','净海日','护礁日','海星滩','月贝湾','漂流瓶','鲸来信'],
    swaps:[[3,5],[8,6],[13,15],[28,26],[33,35],[38,36]],
    cards:'鲸尾顺风 珍珠落海 洋流快线 贝壳订单 珊瑚繁花 鲸影大奖 潜艇检修 珊瑚白化 水母伞 蓝鲸慢游 珍珠镶边 海底赶集 海龟捎信 蟹堡外送 沉船宝箱 鲸歌剧场 洋流岔口 沉船钥匙 深海巴士 珊瑚预售 开蚌寻珠 海底合照 鱼群迁徙 珊瑚避风 双人氧舱 海豚转圈 海螺翻修 海湾商会 海底野餐 海龟速递 月贝宝藏 鲸歌返场',
    stories:['蓝鲸用尾巴轻轻推了你一把。','回头寻找掉落的粉珍珠。','搭上发光的水母群。','贝壳首饰在码头卖光了！','一起种的珊瑚终于开花了。','你们拍到了蓝鲸跃出海面的瞬间。','潜艇的气阀需要换新。','替营业中的店铺修补珊瑚。','一把会发光的水母小伞。','蓝鲸带来了两张慢行券。','老海龟帮你装饰门面。','潜水员带来了整船客人。','一起拆开海龟背上的包裹。','对方从海底送来一份热蟹堡。','在旧船舱里发现了宝箱。','鲸歌在海沟回响。'],
    signature:'pearl',choice:'卖出珍珠，或搭洋流前进到下一处礼物格？',steps:[6,-2,9]},
  {id:'space',name:'星环太空',tag:'轨道跃迁',brief:'开一家火箭咖啡馆，在星环间穿梭。',feature:'跃迁站可免费前进 4 格，照常结算落点。虫洞能带你飞到空店。',
    districts:'月兔港 火星街 星环城 流星带 银河桥 星云湾 双子星 极光站',
    shops:[
      '火箭:food:10 星晶:craft:13 月兔:resort:12','星兰:garden:9 星际:voyage:15 天文:arts:11',
      '飞碟:voyage:12 机巧:craft:14 星糖:food:8','月桂:garden:9 电波:arts:15 星环:resort:8',
      '流星:voyage:10 晶石:craft:13 星莓:garden:9','极光:arts:11 银河:food:10 星舰:resort:12',
      '彗尾:craft:14 星图:arts:15 月尘:resort:11','轨道:voyage:10 星露:garden:9 星球:food:8'],
    special:['跃迁站','折跃站','星际集','清轨日','供氧日','月兔窝','恒星池','星信号','银河邮'],
    swaps:[[3,1],[8,4],[13,11],[18,16],[27,25],[28,24],[33,31],[38,34]],
    cards:'彗星引力 逆行轨道 光速航班 星晶订单 太空丰收 星云摄影 太阳风暴 微型陨石 能量护盾 失重漫步 舱体升级 星港集会 双人船票 星餐配送 月背遗迹 星环演出 虫洞导航 空间钥匙 跨星航线 温室预售 陨石盲袋 月球合照 星舰巡游 备用氧气 双人护罩 轨道重启 星舰改装 星系联盟 银河野餐 探测先驱 月球样本 极光返场',
    stories:['借彗星引力加速。','飞船偏离了预定航道。','点亮曲速引擎。','星晶实验室收到一笔大订单！','太空温室一起迎来丰收。','你们的星云照片登上杂志封面。','太阳风吹坏了通讯天线。','陨石雨擦伤了营业店的外壳。','护盾可以保护你一次。','月兔送来了两张慢行券。','回收的舱板正好可以搭建新楼。','货船在星港排起长队。','一起领取星舰通行证。','对方送来了热气腾腾的星球饭团。','月背的补给舱打开了。','乐队在星环上演出。'],
    signature:'wormhole',choice:'跳到前方最近的空店，或退后 2 格；没有空店时可领取旅费。',steps:[7,-4,10]},
  {id:'grove',name:'森语秘境',tag:'精灵祝福',brief:'沿萤火小径开店，和树灵交换礼物。',feature:'树灵站可领 60 枚建设券额度。遇见许愿树，可让双方共享祝福。',
    districts:'蘑菇径 花眠谷 松果村 露水林 荧光湖 月桂丘 风铃树 眠龙境',
    shops:[
      '蘑菇:food:16 树灵:resort:17 花精:garden:18','魔药:craft:19 古树:arts:21 风叶:voyage:23',
      '橡果:resort:20 森莓:food:16 露珠:garden:18','水晶:craft:22 树冠:voyage:17 童话:arts:21',
      '花露:garden:19 松子:food:20 萤火:arts:17','月光:craft:22 叶舟:voyage:23 菌伞:resort:16',
      '苔藓:garden:18 符文:arts:21 巫师:craft:19','追风:voyage:23 蜂蜜:food:20 仙踪:resort:17'],
    special:['树灵站','古树站','精灵集','除草日','护林日','萤火池','许愿泉','叶来信','精灵书'],
    swaps:[[3,5],[8,2],[13,15],[18,14],[27,29],[28,22],[33,39],[38,32]],
    cards:'顺风叶舟 迷路蘑菇 飞龙顺路 花精订单 森林丰收 精灵摄影 树桥修理 藤蔓疯长 蘑菇小伞 树懒散步 榛果木料 萤火夜市 松鼠捎礼 蜂蜜外送 林中宝箱 蛙鸣合唱 许愿古树 树洞钥匙 乘风纸鸢 花露预售 松果盲袋 精灵合照 萤火巡游 树荫避雨 双人叶伞 时光魔药 树屋改造 森林商会 露水野餐 松鼠配送 月光宝箱 萤火返场',
    stories:['叶舟顺着溪水滑向前方。','蘑菇把路牌转了个方向。','搭上了小飞龙的后背。','精灵们订了整季的花露。','一起把橡果送进仓库。','相机捕捉到了第一只精灵。','请木匠修好松鼠们的树桥。','清理营业店铺门口的藤蔓。','摘下一把大蘑菇伞。','树懒送来两张慢行券。','榛果木料可以用来盖新家。','萤火虫点亮了夜市。','一起拆开松鼠的礼盒。','对方送来一罐甜甜的蜂蜜。','树洞里藏着闪亮的宝箱。','小青蛙合唱团开演了。'],
    signature:'wish',choice:'让自家一家店免费升一级，或为两人各许一张免租券。五级仍需搭档。',steps:[4,-1,7]}
];

function worldShops(world){
  const tiers={food:'小摊 小馆 食堂 料理楼 五星餐厅',garden:'花摊 花房 温室 空中花园 植物宫',craft:'小摊 小铺 工坊 匠人楼 工艺殿',
    resort:'小屋 旅舍 客栈 大酒店 度假村',voyage:'驿亭 驿站 旅行社 航运楼 航行港',arts:'书摊 书屋 画廊 展览馆 艺术宫'};
  const custom={'火箭':'咖啡车 咖啡馆 烘豆坊 咖啡楼 星级咖啡厅','蘑菇':'面包车 面包坊 烘焙屋 甜品楼 面包城','珍珠':'小摊 宝铺 工坊 珠宝楼 珍宝殿','水母':'小舞台 剧场 音乐厅 歌剧院 艺术中心','魔药':'小摊 药铺 炼金坊 魔法塔 炼金学院'};
  return world.shops.flatMap(row=>row.split(' ')).map(entry=>{
    const [root,industry,art]=entry.split(':');
    const path=(custom[root]||tiers[industry]).split(' ').map(t=>root+t);
    return [path[1],industry,path.join(' '),Number(art)];
  });
}
function worldSpecials(world,specials){
  const keys=[10,30,20,7,23,17,37];
  keys.forEach((i,k)=>{
    const t=specials[i];t[1]=world.special[k];
    if(t[0]==='train')t[2]=world.feature+' 也能选择购买慢行券或领旅费。';
    if(t[0]==='tax')t[2]=`支付 ${i===7?75:95} 枚维护费。`;
  });
  for(const [key,t] of Object.entries(specials))if(t[0]==='card'){
    t[1]=world.special[Number(key)%2?7:8];t[2]=`停在这里抽${t[1]}。路过不抽。`;
  }
  // Swaps preserve parity, which identifies the two separate draw piles.
  for(const [from,to] of world.swaps){specials[to]=specials[from];delete specials[from];}
}
function worldLetters(world,letters){
  const names=world.cards.split(' ');
  const effects=['','','','获得 160 枚。','两人各得 90 枚。','获得 220 枚。','支付 100 枚。','每家支付 25 枚。','下次遇到租金自动免租。','最多持有 3 张。','下次升级自动抵扣 50 枚。','收入 60，每家营业店再加 30。','两人各得一张慢行券。','付给对方 80 枚。','得到免租券和 60 枚。','收入 80，每家四级以上营业店再加 80。'];
  letters.forEach((card,id)=>{
    card[0]=names[id];
    if(id<3){const n=world.steps[id];card[3]=n;effects[id]=`${n>0?'前进':'后退'} ${Math.abs(n)} 格。`;}
    if(id<16)card[1]=world.stories[id]+effects[id];
  });
  letters[16]=[names[16],world.choice,world.signature];
  letters[22][1]='客流涌向商街。下次实际收租加收一半，不叠加。';
  letters[23][1]='拿一张免租券，还是先存一笔备用金？';
  letters[24][1]='由对方决定：一起领免租券，还是一人领一份补贴。';
  const local={
    sea:{19:['按花果茶饮店数量收预付款，或领取一张免租券。','reef'],27:['按免租券数量领采珠分成，或让两人各得 80 枚。','divers'],30:['捡起两张慢行券，或顺着水流前进 3 格。','current']},
    space:{19:['收下温室收益，或跃迁至下一个星港车站。','port'],27:['每个营业街区提供一笔研究费，或为下一次收租加成。','orbit'],30:['收下月球样本，或前往下一处银河邮抽卡。','signal']},
    grove:{19:['卖出花露，或换取建设券和一张重掷券。','nectar'],27:['森林集会：每间三级以上营业店都有分红，也可让双方各得一张慢行券。','council'],30:['把月光送给对方，两人各得建设券额度 50；也可自留 100 枚。','moonlight']}
  };
  for(const [id,[story,op]] of Object.entries(local[world.id]))letters[id]=[names[id],story,op];
}
