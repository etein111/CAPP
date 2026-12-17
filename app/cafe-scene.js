// A cutaway patisserie street. The till, cake case and passing customers all use
// the same public receipts as the accounts; the scene never sees sealed orders.
const CafeScene=(()=>{
  'use strict';
  const ink='#654238',cream='#fff4d6',pink='#ff7775',mint='#80cba8';
  const many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const group=(x,y,k,inside,extra='')=>`<g transform="translate(${x} ${y}) scale(${k})" ${extra}>${inside}</g>`;
  const path=(d,c='none',w=2.5,s=ink)=>`<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
  const box=(x,y,w,h,r,c,b=2.5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${ink}" stroke-width="${b}"/>`;
  const oval=(x,y,rx,ry,c,w=0)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${ink}" stroke-width="${w}"/>`;
  const star=(x,y,s,c='#ffcd56')=>group(x,y,s,path('M0-12 4-4 12 0 4 4 0 12-4 4-12 0-4-4Z',c,1.5));
  function sweet(i){
    switch(i){
      case 0:return oval(0,3,21,19,'#d28449',2.6)+oval(0,0,21,18,'#ffc867',2.5)+
        [[-11,3],[3,10],[11,-5],[-5,-9],[1,0]].map(([x,y])=>oval(x,y,3.6,3,'#92503a',1)).join('')+path('M-16-5q3-6 7-6','none',3,cream);
      case 1:return oval(0,12,22,9,'#fff9df',2.4)+path('M-13-11Q-8-17 13-11L18 10C12 20-16 17-18 10Z','#ffda62')+path('M-13-11Q3-19 13-11L15-4Q12 5 8-3Q4-8-1 0Q-5 3-8-4L-14-4Z','#c96d3d',1.7)+oval(0,-14,6,5,pink,2)+path('M2-18Q4-23 9-22');
      case 2:return path('M-21-5 16-11 21 12Q7 21-21 14Z','#ffcf9e')+path('M-20 6Q7 11 19 4','none',5,pink)+path('M-21-5 12-16Q22-13 20-4Q11 3-21-1Z',cream,2)+path('M-4-14C-3-23 13-22 10-14Q8-6 3-6Q-3-8-4-14Z',pink,2)+path('M-1-22L4-19 9-23','none',3,'#6b9c61');
      case 3:return path('M-13-9L1-17Q20-22 21-3Q22 12 6 16L-5 20Z','#82b575')+oval(-5,3,16,16,'#b2d278',2.5)+path('M-6 4C-5-2 4 1 1 7C-5 18-20 4-10-5Q-1-13 7-2','none',4,cream)+oval(0,-15,7,5,cream,1.5);
      case 4:return path('M-14-3 0 22 14-3Z','#ffc163')+path('M-5 7 7-2M0 13 8 6','none',2,'#cf7d40')+path('M-15 0Q-22-4-13-12C-11-24 11-24 13-12Q22-2 13 0Q10 7 4 1Q-2 8-6 1Q-12 5-15 0Z','#ffa3af')+path('M-8-12l3 2M2-14l4-2M7-6l4 2','none',3,cream);
      default:return box(-20,1,40,17,8,'#a08eda')+box(-20,5,40,6,3,cream,1.5)+box(-18,-15,36,17,8,'#ffa3ad')+box(-19,-10,38,6,3,cream,1.5)+path('M-11-1H3M-8 15H6','none',2,'#fff0dc');
    }
  }
  // Distinct silhouettes remain readable even in the compact forecast.
  function patron(type){
    const face=['#fff2d6','#ecb473','#fff1df','#ffd3b1','#ffda5b','#bda39b'][type];
    const shirt=['#ffb54f','#698db8','#f38c9b','#bd8ac5','#8dc6ad','#36394e'][type];
    const ears=[path('M-16-6Q-25-29-16-29Q-10-28-8-10M6-11Q6-30 15-29Q21-27 16-7',face),
      path('M-11-17Q-24-19-24-2Q-22 6-13-2M11-17Q24-19 24-2Q22 6 13-2','#9f5b41'),
      path('M-19-5L-18-22L-5-15M6-15L19-22L19-5',face),
      oval(-13,-15,7,7,face,2.5)+oval(13,-15,7,7,face,2.5),path('M0-15L-5-23L4-20L7-23','none',3),
      oval(-15,-13,8,8,ink,2)+oval(15,-13,8,8,ink,2)][type];
    const accessory=[path('M-18-14Q-5-30 14-18L21-11H-18Z','#ffce4c')+box(-20,-15,40,5,2,'#ffe595',1.6),
      path('M-5 12L0 24 5 12Z',cream,1)+path('M0 14L0 19','none',4,pink)+box(9,14,14,10,2,'#aa6a42',2),
      box(-11,10,22,14,4,'#587c85',2)+oval(0,17,5,5,cream,1.5)+path('M2-17Q21-34 20-14Z',pink,2),
      path('M0 23Q-14 14-6 11Q-2 10 0 14Q4 8 8 12Q11 16 0 23Z',pink,1.4),
      path('M-18-12Q-6-27 12-18L19-12Z','#8ccddb',2)+oval(-7,-21,4,4,pink,1.5),
      path('M-16-15Q-19-22-9-23L10-24Q18-24 16-15Z','#6f5356',2)+box(-20,-17,40,5,2,ink,1)+oval(-9,-1,7,7,'none',1.8)+oval(9,-1,7,7,'none',1.8)+path('M-2-2H2')][type];
    return oval(-8,24,6,4,ink)+oval(8,24,6,4,ink)+box(-14,3,28,21,9,shirt)+ears+
      oval(0,-3,20,16,face,2.6)+oval(-8,-2,2.1,3,ink)+oval(8,-2,2.1,3,ink)+oval(-14,3,3.4,2,'#fc998d')+oval(14,3,3.4,2,'#fc998d')+
      (type===4?oval(0,3,6,3,'#fa8a3b',1.5):path('M-3 3Q0 7 3 3','none',1.9))+accessory;
  }
  function icon(html){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','-32 -32 64 64');svg.setAttribute('aria-hidden','true');
    svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.innerHTML=html;return svg;
  }
  function planter(x,y,k,bloom){
    return group(x,y,k,oval(0,6,22,6,'#57442c30')+path('M-16-15H16L12 4Q0 10-12 4Z','#e58c56')+
      box(-18,-19,36,8,4,'#ffd195')+many(5,i=>oval((i-2)*7,-21-(i%2)*9,10,11,['#74ad70','#9bca71','#549672'][i%3],1.6))+
      (bloom?many(3,i=>oval((i-1)*12,-23-i%2*10,6,6,[pink,cream,'#ffca47'][i],1.5)+oval((i-1)*12,-23-i%2*10,2,2,'#e98438')):''));
  }
  function storefront(p,{levels,weather,menus,lot,lotWinner,fans}){
    const level=levels[p],warm=weather===3,prize=lotWinner===p;
    const [color,light,dark]=p?['#5db3a4','#addec1','#387678']:['#eb7560','#ffb895','#b54f45'];
    const stock=menus?.[p]?.map(m=>m.dish)??(p?[2,0,1]:[0,2,1]);
    const chimney=box(191,8,31,56,5,'#ca8058')+box(186,4,41,12,4,'#ffce85')+
      `<g class="cs-steam">${oval(202,-6,7,6,'#ffffffe0')}${oval(208,-18,10,7,'#ffffffbc')}</g>`;
    const roof=path('M0 64L50 19H254L209 64Z',light,3.4)+path('M209 64L254 19L285 63V196L209 226Z',dark,3.5)+
      path('M210 70L253 32L274 66V191L210 217Z','#ce8560')+
      path('M2 64L211 64V220H2Z','#ffdb9a',3.6)+
      many(3,i=>path(`M${15+i*11} ${53-i*10}h202`,'none',3,color))+
      box(-8,54,228,21,6,color,3)+path('M220 55L255 18 294 58 282 70 254 42 220 75Z',color,3)+
      path('M255 21L290 58','none',5,light);
    const window=path('M222 130L263 113V174L222 191Z',dark,3)+path('M228 134L257 122V170L228 182Z',warm?'#fff0a8':'#bde3e6',2)+path('M242 130V175M228 157L257 144')+path('M216 190L270 168V178L216 200Z','#ffa767');
    const chef=group(111,145,1.13,oval(-18,-11,8,8,ink)+oval(18,-11,8,8,ink)+oval(0,0,23,19,p?'#f9dac8':'#fdc684',3)+
      path('M-15-15Q-31-29-12-31Q-3-43 8-33Q30-34 16-15Z',cream,2.6)+box(-16,-20,33,8,3,cream,2)+
      oval(-8,0,2.6,3.4,ink)+oval(8,0,2.6,3.4,ink)+oval(-15,5,4,2,pink)+oval(15,5,4,2,pink)+path('M-4 5q4 6 8 0'));
    const kitchen=box(12,93,188,96,8,warm?'#f3a353':'#a5604a',3)+
      many(2,i=>group(22+141*i,117,1,box(0,15,37,8,3,'#ecb377')+box(2,-1,13,16,4,mint,1.5)+box(20,0,13,15,4,pink,1.5)+box(0,-4,17,5,2,cream,1.5)+box(18,-3,17,5,2,cream,1.5)))+
      `<g class="cs-chef">${chef}</g>`+box(-4,160,224,57,6,color,3)+box(-9,155,233,12,5,'#ffd396',3)+
      box(16,169,181,43,6,'#fff0cc',3)+many(3,i=>group(50+i*56,190,.85,sweet(stock[i%stock.length])))+
      path('M42 172L22 196M57 172L27 207M164 172L140 207','none',5,'#ffffff75')+box(-5,214,224,12,4,dark,3);
    const awning=many(9,i=>group(-13+27*i,0,1,path('M11 75H35L27 99Q13 122 0 99Z',i%2?cream:color,2)+path('M9 79H33L28 94H3Z',i%2?'#fffbea':light,0)));
    const sign=box(22,28,170,48,18,'#ffe79e',3.5)+box(27,33,160,38,15,'#fff6df',1.7)+
      group(35,43,1.18,sweet(p?1:2))+`<text class="cs-name" x="117" y="60" text-anchor="middle" fill="${ink}"></text>`+
      (prize?group(187,27,1,path('M-15 7L-20-15L-7-7L0-22L7-7L20-15L15 7Z','#ffc64a')+box(-15,4,30,6,2,'#f39e4c')):'');
    const extras=(level?group(247,91,.88,oval(0,0,24,24,cream,3)+group(0,0,1.3,star(0,0,1))):'')+
      (level===2?many(7,i=>oval(12+32*i,111,5,5,'#ffef91',1.8)): '')+many(fans[p],i=>star(231+11*i,208-4*i,.53));
    return group(p?395:51,59,.96,oval(138,207,163,32,'#9d644637')+chimney+roof+window+kitchen+awning+sign+extras+planter(-4,224,1.2,weather===2||level>0)+planter(265,199,1.4,weather===2||prize&&lot===1));
  }
  function street(weather){
    const night=weather===3;
    const sky=['#a4dfee','#9cbac8','#ffcccc','#454473'][weather];
    const tile=night?'#bc8993':weather===1?'#b3cbcd':'#ffdfa9';
    const trees=many(10,i=>group(i*88-36,167-(i%4)*15,1,
      box(-5,-14,10,81,4,'#c37a4a')+oval(0,-27,63,86,night?'#396075':weather===2?'#ef9196':'#77b489',2)+
      oval(-18,-52,46,57,night?'#437884':weather===2?'#ffb7b5':'#a6ce7c')+many(4,k=>oval(k*13-37,-30-35*(k%2),8,5,'#ffffff60'))));
    const lane=box(0,224,720,220,0,tile,0)+many(4,i=>path(`M0 ${260+i*49}H720`,'none',4,'#98623835'))+
      many(13,i=>path(`M${90*i-90} 225l-340 200`,'none',3,'#895a4030'))+
      path('M0 282H720','none',7,'#fff5dfbb')+path('M0 289H720','none',3,'#75473565');
    const bunting=path('M0 0Q183 75 360 0Q540 75 720 0','none',3)+many(18,i=>{
      const u=(i%9+.5)/9,y=150*u*(1-u);
      return group(i*40+20,y,1,night?oval(0,4,18,18,'#ffcc5f50')+oval(0,5,7,10,cream,1.5):path('M-12 0H12L0 19Z',[pink,cream,mint,'#ffbf53'][i%4],1.8));
    });
    return box(0,0,720,420,0,sky,0)+oval(368,52,33,33,night?cream:'#ffe383')+
      (night?oval(384,39,28,28,sky)+many(13,i=>star(i*64,18+i%3*19,.45,cream)):many(3,i=>group(110+i*251,50-i%2*12,1,oval(-6,0,61,14,'#ffffff95')+oval(2,-9,30,21,'#ffffff95'))))+
      trees+lane+storeLight(362,248,night)+bunting+planter(22,301,1.6,true)+planter(699,300,1.6,true);
  }
  function storeLight(x,y,lit){
    return group(x,y,1,oval(6,0,23,5,'#53351644')+box(-6,-113,12,115,5,'#5d7164')+box(-12,-20,24,22,6,'#3d635a')+
      (lit?oval(0,-119,41,41,'#ffeb8c50'):'')+path('M-16-138H16L11-102H-11Z',lit?'#fff7aa':cream)+path('M-22-138L0-155 22-138Z','#536f69')+oval(0,-155,5,5,'#ffb752',1.8));
  }
  // Orthographic dollhouse. Both wall planes meet above the centre of the
  // tiled floor; furniture is drawn back to front in the same projection.
  function room(p,opts){
    const {levels,weather,guests,menus,me,ownMenu}=opts,level=levels[p];
    const accent=p?'#66bcac':'#f28476',shadow=p?'#3d897e':'#bd5848';
    const tile=p?'#baddbe':'#ffc396';
    const menu=menus?.[p]?.map(m=>m.dish)??(p===me?ownMenu?.map(m=>m[0]):null);
    const patrons=guests.map((v,i)=>({...v,i})).filter(x=>x.shop===p);
    const seats=[];
    const wallpaper=path('M22 112L360 8V146L22 258Z',p?'#e8eabe':'#ffe1ac',4)+
      path('M360 8L698 112V258L360 146Z',p?'#ffe5b9':'#ffd0ad',4)+
      many(2,i=>`<g transform="${i?'translate(720 0) scale(-1 1)':''}">`+
        many(13,k=>box(32+k*25,115-k*7.7,9,122,1,'#fff5cc70',0))+
        path('M22 107L360 3V18L22 124Z',accent,3)+path('M22 212L360 103V150L22 258Z',accent,3)+
        path('M22 210L360 102','none',8,shadow)+box(16,106,14,154,6,shadow)+`</g>`)+box(353,7,14,145,6,shadow);
    const floor=path('M22 248L360 138L698 248V265L360 400L22 265Z',shadow,4)+
      many(8,i=>many(8,j=>path(`M${360+(i-j)*42} ${138+(i+j)*15.3}l42 15.3-42 15.3-42-15.3Z`,(i+j)%2?tile:'#fff0d0',1.3,'#e7b087')))+
      path('M22 249L360 382L698 249V264L360 400L22 264Z',shadow,3)+path('M24 249L360 382L696 249','none',5,cream);
    const oven=(x,y)=>group(x,y,1,oval(5,2,56,15,'#5a2c3336')+path('M-44-24V-86L13-104L44-89V-17L-14 5Z','#ac654f')+
      path('M-14 5V-68L44-89V-17Z','#e6a46e')+path('M-44-86L13-104L44-89L-14-68Z','#fff2d5')+
      path('M-6-13V-52L36-66V-29Z','#683c42')+path('M-2-19V-43L31-55V-32Z','#ff994d',0)+
      `<g class="cs-bake">${oval(7,-31,7,6,cream,1)}${oval(22,-37,7,6,cream,1)}</g>`+
      many(3,k=>oval(0+k*15,-63-k*5,3,4,cream,1.4)));
    const prep=group(110,95,1,`<g transform="matrix(1 -.31 0 1 0 0)">`+
      box(-45,19,84,84,20,cream,4)+box(-36,28,66,64,14,['#96dced','#9cb8ce','#ffb0a9','#626093'][weather],2)+oval(13,47,10,10,cream)+
      path('M-36 64H30M-3 26V96','none',6,cream)+box(-50,94,96,10,4,shadow)+`</g>`)+
      oven(327,165)+(level>0?oven(256,189):planter(227,191,1.55,true))+
      (level>1?oven(185,211):planter(131,227,1.48,false));
    const wall=group(391,34,1,`<g transform="matrix(1 .31 0 1 0 0)">`+
      box(0,1,124,87,7,'#af714c',3)+box(6,7,112,75,4,'#466f62')+
      many(3,i=>group(26+i*36,34,.62,sweet(menu?.[i%menu.length]??i)))+
      path('M20 60H98M36 69H80','none',3,cream)+
      many(2,i=>group(145,i*41,1,box(-2,33,112,9,3,'#ae6848')+many(4,j=>group(6+j*26,7,1,box(0,0,19,26,5,[pink,mint,'#ffcc65',cream][(j+i)%4],2)+box(-2,-2,23,6,2,cream,1.6)))) )+`</g>`);
    const counter=oval(417,215,149,38,'#66342738')+
      group(462,119,1.3,`<g class="cs-chef">${patron(p?2:1)}${path('M-16-13Q-26-26-14-30Q-8-43 6-33Q26-34 15-14Z',cream,2)}${box(-17,-19,34,7,2,cream,1.5)}</g>`)+
      path('M273 157L507 237V291L273 207Z',accent,3.5)+path('M507 237L567 213V266L507 291Z',shadow,3.5)+
      path('M265 157L328 134L576 211L508 240Z','#cb8152',3.5)+path('M265 149L328 126L576 203L508 230Z','#ffdf9f',3.5)+
      path('M284 194L498 271','none',5,cream)+many(3,i=>star(347+i*48,194+i*17,.92))+
      path('M297 150V112L336 98L506 151V194L464 208Z','#dcffff61',2.3)+
      many(4,i=>group(328+43*i,139+14*i,.8,menu?.length?sweet(menu[i%menu.length]):oval(0,9,18,6,cream,2)))+
      path('M297 112L464 167L506 151M464 167V208')+path('M321 123L307 144M374 141L361 162M446 164L433 185','none',4,'#ffffffc9')+
      group(521,191,.9,box(-16,-12,32,25,6,accent)+box(-13,-10,26,12,2,ink)+oval(0,-4,6,2,mint));
    function table(x,y,i){
      const guest=patrons[i];
      if(guest)seats.push({x,y,i:guest.i});
      const dining=guest?group(0,-54,1.6,`<g class="cs-bob">${patron(guest.type)}</g>`):'';
      const order=guest?group(0,-15,.9,sweet(guest.dish)):group(0,-15,.77,oval(0,2,10,12,mint,2)+oval(0,-15,8,8,pink,2)+oval(0,-15,3,3,cream));
      return group(x,y,1,oval(0,16,60,18,'#6a473832')+box(-34,-69,68,52,20,shadow)+box(-29,-63,58,44,17,accent)+
        dining+box(-7,-6,14,33,5,ink)+oval(0,27,23,7,'#b37449',2)+oval(0,-3,52,21,'#c78356',3)+oval(0,-9,52,21,cream,3)+
        oval(0,-9,28,12,'#ffe4a7',1.5)+order);
    }
    const seatsHtml=table(183,267,0)+table(552,269,1)+table(345,322,2);
    const lights=many(3,i=>group(194+i*159,[60,24,67][i],1,path('M0-36V0','none',4,ink)+oval(0,12,34,31,'#ffffd64a')+oval(0,11,12,12,'#fff7b8',2)+path('M-22 9Q0-29 22 9Z',accent)));
    const backdrop=box(0,0,720,408,0,weather===3?'#464671':p?'#cceddf':'#f6d5b9',0)+oval(360,276,325,116,'#63373423');
    return {html:backdrop+wallpaper+floor+prep+wall+counter+seatsHtml+lights,seats};
  }
  function render(parent,opts){
    const {weather,names,guests,replay,onShop,onGuest,sound}=opts;
    const scene=document.createElement('div');scene.className='cs-town';
    const svg=icon(street(weather)+storefront(0,opts)+storefront(1,opts));
    svg.setAttribute('viewBox','0 0 720 408');scene.append(svg);
    const control=(label,x,y,w,h,fn)=>{
      const b=document.createElement('button');b.type='button';b.className='cs-hit';b.setAttribute('aria-label',label);
      Object.assign(b.style,{left:`${x/7.2}%`,top:`${y/4.08}%`,width:`${w/7.2}%`,height:`${h/4.08}%`});
      b.onclick=fn;scene.append(b);return b;
    };
    let current=null;
    function enter(p){
      current=p;
      const {html,seats}=room(p,opts);
      let inside=scene.querySelector('.cs-room');
      const opened=!inside;
      if(!inside){
        inside=document.createElement('div');inside.className='cs-room';
        scene.append(inside);
      }
      const roomArt=icon(html);roomArt.setAttribute('viewBox','0 0 720 408');
      const back=Tables.button('‹ 街景',()=>{
        current=null;opts.onBack?.();inside.remove();scene.classList.remove('cs-inside');
        sound?.effect('tick');scene.querySelectorAll('button')[p].focus({preventScroll:true});
      },'cs-back');
      inside.replaceChildren(roomArt,back);
      scene.classList.add('cs-inside');
      for(const seat of seats){
        const b=control(`查看${CafeRules.guests[guests[seat.i].type]}的订单`,seat.x-52,seat.y-105,104,120,()=>onGuest(seat.i));
        inside.append(b);
      }
      const title=Tables.el('b','cs-tag',names[p]);inside.append(title);
      if(opened)back.focus({preventScroll:true});
    }
    svg.querySelectorAll('.cs-name').forEach((text,p)=>{
      text.textContent=Array.from(names[p]).length>5?Array.from(names[p]).slice(0,4).join('')+'…':names[p];
      control(`${names[p]} 的小铺 · 厨房 ${opts.levels[p]} 级`,p?380:30,42,302,228,()=>{enter(p);onShop(p);});
    });
    // A representative from each group stays tappable, including after replay.
    const reps=new Map();guests.forEach((x,i)=>{if(!reps.has(x.type))reps.set(x.type,i);});
    [...reps.values()].forEach((i,k)=>{
      const g=guests[i],cx=360+112*(k-(reps.size-1)/2);
      const b=control(`${CafeRules.guests[g.type]} · ${CafeRules.food[g.dish]}`,cx-55,278,110,130,()=>onGuest(i));
      const guest=icon(oval(0,25,27,5,'#75472e39')+`<g class="cs-bob">${patron(g.type)}</g>`+
        group(12,-43,.74,box(-27,-26,54,52,18,'#fffff4',2.8)+sweet(g.dish)));
      guest.setAttribute('viewBox','-45 -65 90 102');guest.style.animationDelay=`-${k*.31}s`;b.append(guest);
    });
    if(opts.lotWinner>=0){
      const marker=[box(-19,-20,38,21,5,'#ffdc61')+path('M-7-19V-1','none',6,cream),path('M-27-2H27L17 12H-17Z',pink)+many(3,i=>oval(i*17-17,-9,10,10,[pink,cream,mint][i],2)),star(0,-8,1.6),box(-19,-20,38,28,4,'#e9a475')+path('M0-20V8','none',6,cream)];
      const cart=box(-33,-3,66,27,5,'#efab54')+box(-37,-5,74,9,4,cream)+oval(-20,27,8,8,ink)+oval(20,27,8,8,ink)+marker[opts.lot];
      svg.insertAdjacentHTML('beforeend',group(opts.lotWinner?634:290,245,.84,cart));
    }
    if(weather===1)svg.insertAdjacentHTML('beforeend',`<g class="cs-rain">${many(46,i=>path(`M${i*119%760} ${i*71%365-42}l-7 17`,'none',3,'#fffc'))}</g>`);
    if(replay){
      // Use the receipt order and actual destination. A lost sale walks past both stores.
      const people=guests.map(({type,shop,price,dish},i)=>{
        const end=shop<0?765:shop?508+i%4*23:126+i%4*23;
        const from=shop<0?-45:shop?760:-40;
        const delay=i*3.7/guests.length;
        const coin=shop<0?'':`<g class="cs-money">${box(-32,-66,64,32,13,'#ffdc62')}<text x="0" y="-42" fill="${ink}" text-anchor="middle">+${price}</text></g>`;
        return `<g class="cs-visit" style="--x:${end}px;--from:${from}px;--wait:${delay}s">${patron(type)}${group(21,9,.63,sweet(dish))}${coin}</g>`;
      });
      svg.insertAdjacentHTML('beforeend',people.join(''));
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        for(const p of [0,1]){
          const index=guests.findIndex(x=>x.shop===p);
          if(index>=0)svg.querySelectorAll('.cs-visit')[index].querySelector('.cs-money').addEventListener('animationstart',()=>{
            if(scene.isConnected)sound?.effect('coin');
          },{once:true});
        }
      }
    }
    parent.append(scene);
    return menu=>{
      opts.ownMenu=menu;
      if(!replay&&current===opts.me)enter(current);
    };
  }
  return {render,dish:i=>icon(sweet(i)),guest:i=>icon(patron(i))};
})();
