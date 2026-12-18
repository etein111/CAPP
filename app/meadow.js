// Painted atlas cells are shared by the outdoor map, workbench and inventory.
const Meadow=(()=>{
  const H=Homestead,images={},cells=new Map();
  const structures={wood:0,pen:1,farm:2,fish:3,mill:4,glass:5,bee:6,swing:7,spring:8,tree:9,bed:10,oak:11,kitchen:12,craft:13,post:14,fence:15};
  const goods=[...H.crops.map(c=>c[0]),'幼苗','木材','水壶','斧头','肥料','蜂蜜','鸡蛋','牛奶','绒毛','面粉','花束',...H.food.slice(0,4),'四季果茶'];
  const sets={animals:4,goods:5,models:4,details:4,relay:4,'town-facades':3},landscapes={wood:0,pen:1,farm:2,plot:2,fish:3,kitchen:4,craft:5,bee:6,post:7,home:8,swing:9,spring:10,tree:11,...Object.fromEntries(H.towns.map((k,i)=>[k,12+i]))};
  const backdrop=k=>k>=12?'town-interiors':k>=8?'courtyard':k<4?'outdoors':'workshops';
  let home;
  function facade(k){
    if(k==='home')return home??=WorldArt.home(images.home);
    const i=H.towns.indexOf(k);return i<0?null:cell('town-facades',i);
  }
  const prop=i=>cell('relay',i);
  const pending=new Map();
  function sheet(k){
    if(!pending.has(k))pending.set(k,(async()=>{
      const url=`light/meadow-${k}.webp`;
      // Image.decode() can still leave the expensive first Canvas read on
      // the main thread. Decode the encoded blob before the first game frame.
      if(location.protocol!=='file:'&&window.createImageBitmap){
        const response=await fetch(url);
        if(!response.ok)throw Error(k);
        try{images[k]=await createImageBitmap(await response.blob());return;}catch{}
      }
      const img=new Image();img.src=url;await img.decode();images[k]=img;
    })().catch(e=>{pending.delete(k);throw e;}));
    return pending.get(k);
  }
  function load(){
    return Promise.all(['home',...Object.keys(sets)].map(sheet));
  }
  function cell(k,i){
    const key=k+i;if(cells.has(key))return cells.get(key);
    const img=images[k],n=sets[k],side=img.width/n,height=img.height/n;
    const c=document.createElement('canvas');c.width=c.height=Math.round(side);
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,i%n*side,Math.floor(i/n)*height,side,height,0,0,c.width,c.height);
    cells.set(key,c);return c;
  }
  const animal=(i,frame=0)=>cell('animals',i<3?4*i+frame:9+i);
  const model=k=>cell('models',structures[k]);
  const detail=i=>cell('details',i);
  const extras={星光鱼派:0,向日葵花篮:1,海盐水族箱:2,星露:3,木槌:12,汤锅:13,礼盒:14,菜篮:15};
  function item(k){
    if(k in extras)return detail(extras[k]);
    const i=goods.indexOf(k);if(i>=0)return cell('goods',i);
    const fish=H.fish.indexOf(k);if(fish>=0)return animal(fish+3);
    const building=H.buildings.indexOf(k);if(building>=0)return model(['swing','glass','mill','bee','spring','fence'][building]);
  }
  function icon(src,px=38){
    const c=document.createElement('canvas');c.className='wo-icon';c.setAttribute('aria-hidden','true');
    c.width=c.height=px*2;c.style.setProperty('--size',px+'px');
    c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c;
  }
  // The same frame sequence runs at map scale and in the pasture close-up.
  function gait(i,t,until,now,feed=false){
    const cycle=(t+1770*i)%8000,step=Math.floor(cycle/195)%2;
    if(feed||until>now&&cycle<2600)return [0,2,2,0][Math.floor(cycle/310)%4];
    if(until>now)return 3;
    return cycle<3500?step:cycle<5600?0:cycle<6950?2:3;
  }
  // 10–20 are short-lived work cues in /api/trail. Never used as rewards.
  const work={cardMail:[19,850,'盖上邮戳','礼盒'],returnStamp:[19,850,'盖回程戳','礼盒'],wood:[10,2400,'拾取木材','斧头'],plant:[11,950,'播下种子','幼苗'],water:[12,1100,'浇水','水壶'],tree:[12,1250,'浇水','水壶'],
    feedSoil:[13,950,'松土施肥','肥料'],pick:[14,1000,'收进篮子','幼苗'],pen:[15,1400,'喂食','小麦'],collect:[16,950,'收取产物','鸡蛋'],
    honey:[17,1400,'采集蜂蜜','蜂蜜'],make:[18,1550,'手工制作','木槌'],send:[19,1000,'打包寄出','礼盒'],receive:[19,900,'拆开礼物','礼盒'],cook:[20,1650,'烹饪','汤锅']};
  const cues=Object.values(work),cue=id=>id>=10?cues.find(r=>r[0]===id):undefined;
  function job(v,w){
    const [op,i,crop]=v;let type=op,product,tool;
    if(op==='pen'){
      type=w.pens[i]?'collect':'pen';tool=H.animals[i][1];product=H.animals[i][2];
    }else if(op==='plant')product=H.crops[crop][0];
    else if(op==='pick')product=H.crops[w.plots[i].crop][0];
    else if(op==='make'){
      product=H.recipes[i][0];if(H.food.includes(product))type='cook';
    }
    else if(op==='send')product=H.gifts[i];
    else if(op==='receive')product=w.post.find(g=>g.id===i)?.item;
    else if(op==='wood')product='木材';
    else if(op==='honey')product='蜂蜜';
    if(!work[type])return null;
    const [id,ms,label,base]=work[type];
    return {type,i,id,ms,paper:op==='receive'?w.post.find(g=>g.id===i)?.paper||0:crop||0,label:op==='make'?(H.food.includes(product)?'烹饪':H.buildings.includes(product)?'建造':'制作')+product:label,product,tool:tool||base};
  }
  return {load,sheet,prop,facade,backdrop,animal,model,item,detail,structures,landscapes,images,icon,gait,cue,job};
})();
