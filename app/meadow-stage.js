// A fixed-size foreground stage above the scrollable controls. Its canvas lives
// for one map visit, so receiving a partner's action never restarts the scene.
function meadowStage(api){
  const {el}=Tables,{animal,item,model,landscapes,images,prop}=Meadow,H=Homestead;
  const root=el('div','wo-stage'),canvas=el('canvas','wo-picture'),c=canvas.getContext('2d');
  canvas.width=800;canvas.height=280;canvas.setAttribute('aria-hidden','true');
  const meter=el('div','wo-meter'),caption=el('span'),counter=el('b'),bar=el('progress');bar.max=1;
  const view=el('div','wo-view');view.append(canvas);meter.append(caption,counter,bar);root.append(view,meter);root.hidden=true;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let meadow,full,sample,scene,index,current,raf,nextPaint=0,prize,background;
  function sprite(src,x,y,size,rot=0,flip=false,scale=1,opacity=1){
    if(!src)return;c.save();c.globalAlpha=opacity;c.translate(x,y);c.rotate(rot);c.scale(flip?-1:1,scale);
    c.drawImage(src,-size/2,-size,size,size);c.restore();
  }
  function oval(x,y,w,h,fill){c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,7);c.fill();}
  function stroke(x,y,u,v,color,width){c.lineCap='round';c.beginPath();c.lineWidth=width;c.strokeStyle=color;c.moveTo(x,y);c.lineTo(u,v);c.stroke();}
  function shine(x,y,size){
    c.fillStyle='#fff8ad';c.beginPath();for(let i=0;i<8;i++){
      const a=i*Math.PI/4,r=i%2?size*.31:size;c.lineTo(x+r*Math.cos(a),y+r*1.25*Math.sin(a));
    }c.fill();
  }
  // Keep a single background per open stage, including its weather and shade.
  // The decoded sheet may arrive after the first paint, so track its identity.
  const baseLayer=document.createElement('canvas');baseLayer.width=800;
  let baseScene,baseSheet,baseSky;
  function paintBase(sky){
    const sheet=scene==='farm'?null:images[Meadow.backdrop(background)];
    if(baseScene!==scene||baseSheet!==sheet||baseSky!==sky||baseLayer.height!==canvas.height){
      baseLayer.height=canvas.height;
      const b=baseLayer.getContext('2d');
      cover(b,background,sky);
      if(full){
        const shade=b.createLinearGradient(0,260,0,canvas.height);
        shade.addColorStop(0,'#55321600');shade.addColorStop(1,'#44251147');
        b.fillStyle=shade;b.fillRect(0,260,800,canvas.height-260);
      }
      baseScene=scene;baseSheet=sheet;baseSky=sky;
    }
    c.drawImage(baseLayer,0,0);
  }
  function cover(c,k,sky){
    if(k>=8){
      const src=images[Meadow.backdrop(k)],town=k>=12,n=town?3:2,i=town?k-12:k-8;
      const h=canvas.height;
      c.fillStyle=town?'#ffe7bb':'#c9e29a';c.fillRect(0,0,800,h);
      if(src){
        const sw=src.width/n,sh=src.height/n,cut=Math.min(sh-12,(sw-14)*h/800);
        c.drawImage(src,i%n*sw+7,Math.floor(i/n)*sh+(sh-cut)*(full ? .5 : .72),sw-14,cut,0,0,800,h);
      }
      if(!town){
        const tint={night:'#24275278',dusk:'#ffa04b30',rain:'#39576a4d',snow:'#ffffff52'}[sky];
        if(tint){c.fillStyle=tint;c.fillRect(0,0,800,h);}
      }
      return;
    }
    if(scene==='farm'){
      c.drawImage(meadow??=WorldArt.farmView(),0,0,800,canvas.height);
      if(!full)c.drawImage(meadow,0,0,800,130,0,0,800,76);
      const tint={night:'#25296066',dusk:'#ff934333',rain:'#36467744',snow:'#ffffff52'}[sky];
      if(tint){c.fillStyle=tint;c.fillRect(0,0,800,520);}
      return;
    }
    const src=k<4?images.outdoors:images.workshops;
    if(!src){
      c.fillStyle=['#c5e298','#c5e298','#bbdf95','#95d6df','#ffdfa8','#eec592','#f7eba7','#ffc9b7'][k];
      c.fillRect(0,0,800,canvas.height);return;
    }
    const cut=k<4?[2,315,630,943,1254]:[2,322,629,943,1254];
    const y=cut[k%4],h=cut[k%4+1]-y-5,w=h*800/canvas.height;
    c.drawImage(src,k===3?(full?260:0):(src.width-w)/2,y,w,h,0,0,800,canvas.height);
    if(![4,5].includes(k)){
      const filter={night:'#33336866',dusk:'#ff9d6130',rain:'#30446140',snow:'#defffb38'}[sky];
      if(filter){c.fillStyle=filter;c.fillRect(0,0,800,canvas.height);}
    }
  }
  const sweets=[];let furnishings;
  function piece(i,x,y,size){
    if(!furnishings){furnishings=new Image();furnishings.src='light/room-items.webp';}
    if(!furnishings.naturalWidth)return;
    const sw=furnishings.width/4,sh=furnishings.height/3;
    c.drawImage(furnishings,i%4*sw,Math.floor(i/4)*sh,sw,sh,x-size/2,y-size*sh/sw,size,size*sh/sw);
  }
  function special({w,t,now,j,p,bob,beat,lift,hero}){
    const ui=api.ui(),other=api.hero(1-api.me),h=canvas.height,base=h-(full?80:28),size=full?195:166;
    const pet=(img,x,y,n=size,tilt=0,flip=false,sit=false)=>{
      oval(x,y,n*.29,9,'#55361e40');sprite(img,x,y+n*.17+bob,n,reduce?0:tilt,flip,sit ? .91:1);
    };
    function ring(x,y,r){c.strokeStyle='#fff8d6';c.lineWidth=4;c.beginPath();c.ellipse(x,y,r,r*.35,0,0,7);c.stroke();}
    if(!full&&background>=12){
      pet(hero,240,base);sprite(api.portrait(scene),519,base+13,253);shine(624,48+bob,12);return;
    }
    if(scene==='swing'){
      if(!H.has(w,'双人秋千')){pet(hero,261,base);sprite(model('swing'),509,base,225,0,false,1,.6);return;}
      const y=full?59:12,span=base-y,ride=w.ride;
      const energy=ride?Math.max(0,1-(now-ride.at)/6500):0;
      const a=reduce?0:Math.sin(now/487)*(.022+.139*energy),dx=Math.sin(a)*span,dy=span*(Math.cos(a)-1);
      for(const x of [123,677])for(const d of [-1,1])stroke(x,y,x+d*64,base+34,'#824625',19);
      stroke(96,y,704,y,'#643722',31);stroke(99,y-4,701,y-4,'#c77c40',19);
      const both=api.together();
      for(const i of [0,1]){
        const x=i?518:282,X=x+dx,Y=base+dy;
        for(const d of [-1,1])stroke(x+d*99,y,X+d*99,Y,'#794029',8);
        stroke(X-105,Y,X+105,Y,'#593323',27);stroke(X-105,Y-4,X+105,Y-4,'#edaa50',16);
        if(i===api.me||both)pet(api.hero(i),X,Y-4,size,-a*.5,!!i,true);
        else if(w.bell){sprite(prop(12),X,Y-14,121,a);if(w.bell.rung)ring(X,Y-66,70+bob*4);}
      }
      if(ride&&now-ride.at<30000)for(let n=0;n<ride.n;n++)shine(360+n*40,y+40,12+bob);
      return;
    }
    if(scene==='tree'){
      const x=505,n=full?376:243,total=w.tree[0]+w.tree[1],water=H.daily(w,now).water;
      sprite(model('tree'),x,base+34,n);
      for(let i=0;i<Math.min(total,18);i++){
        const u=x+Math.sin(i*2.4)*n*.31,v=base-n*(.51+.16*Math.cos(i*3.8));
        if(i<6)for(let k=0;k<5;k++)oval(u+8*Math.cos(k*1.26),v+8*Math.sin(k*1.26),6,6,'#ffd8df');
        else if(i<12)oval(u,v,11,12,'#fb8261');else shine(u,v,9+bob);
      }
      for(const i of [0,1])sprite(prop(14),423+150*i,base+18,71,0,!!i,1,water[i]?1:.35);
      if(water.every(Boolean))sprite(item('星露'),505,base-42+bob,77);
      pet(hero,218,base,size,lift*.16);
      if(j){sprite(prop(14),335,base-33,108,.62+beat*.22,true);for(let i=0;i<8;i++)oval(360+i*8,base-62+((i*.13+p*3)%1)*67,4,7,'#a3ecff');}
      return;
    }
    if(scene==='spring'){
      const built=H.has(w,'星泉喷池');pet(hero,207,base);
      sprite(model('spring'),489,base+21,full?285:212,0,false,1,built?1:.52);
      if(built){for(let n=0;n<19;n++){
        const a=(t/1480+n/19)%1;oval(491+(n-9)*13*a,base-70-154*Math.sin(a*Math.PI),5,8,'#c4f7ff');
      }if(w.pool)shine(499,base-175+bob,w.pool.echo?32:18);
      for(let i=0;i<Math.min(w.bricks||0,7);i++)shine(390+i*32,base-8,10);}
      return;
    }
    if(scene==='home'){
      pet(hero,286,base);pet(other,482,base,size,0,true);
      if(w.post.length)sprite(prop(7),157,base+15,105);
      if(ui.display!=null||w.display!=null||w.exhibit){
        stroke(571,base-15,729,base-15,'#95542f',24);stroke(571,base-22,729,base-22,'#f5bb67',11);
        if(ui.display!=null||w.display!=null)piece(ui.display??w.display,650,base-22,142);
        else{const card=w.memories?.find(r=>r.id===w.exhibit);sprite(item(card?.title)||prop(1),650,base-21,125);}
      }
      return;
    }
    const chat=scene==='chat',mirror=scene==='closet';
    if(mirror){
      const x=ui.pose===2?Math.sin(t/510)*24:0;
      c.fillStyle=['#ffc6aa44','#99e4d846','#bdd4ff44','#d0b4ff55'][ui.swatch];c.fillRect(0,0,800,h);
      for(const i of [0,1]){
        const X=282+238*i+x;
        if(ui.pose===2){stroke(X-93-x,60,X-93,base,'#915832',7);stroke(X+93-x,60,X+93,base,'#915832',7);stroke(X-101,base,X+101,base,'#965130',20);}
        pet(ui.looks?.[i]||api.hero(i),X,base,214,ui.pose===1 ? .12:0,!!i,ui.pose===2);
        if(ui.pose===1)sprite(prop(14),X+64,base+5,87,.65,true);
      }return;
    }
    pet(hero,chat?258:270,base,size,beat*.11,false,chat);
    if(chat){
      pet(other,545,base,size,0,true,true);
      oval(400,base-15,161,38,'#975231');oval(400,base-23,161,36,'#ffc67c');
      for(const i of [0,1]){
        const x=322+i*156;oval(x,base-26,45,14,i?'#94daca':'#f4978c');
        stroke(x,base-60,x,base-40,'#fff9eb',43);oval(x,base-62,19,7,'#945535');
        for(let n=0;n<3;n++)oval(x+8*Math.sin(t/432+n),base-77-(t/37+n*18)%56,5,8,'#fff9');
        if(w.moods?.[i]!=null)shine(x,base-142,11+bob);
      }return;
    }
    let icon=prop(1);
    if(scene==='mail'){
      icon=prop(11);sprite(icon,470,base,143);
      sprite(prop(15),527,base-45-(j?Math.abs(Math.cos(p*Math.PI))*79:79),95,.12*beat);
      if(j&&p>.5)ring(521,base-51,53*p);return;
    }
    if(scene==='florist'){
      for(let n=0;n<3;n++)sprite(item('雏菊'),486+(n-1)*(66-56*p),base-37,109,(n-1)*.21);
      sprite(item('花束'),480,base,148,.09*beat,ui.reverse,1,j?p:1);
      stroke(459,base-36,503,base-36,['#fa6578','#78d5aa','#61adf1'][ui.paper],11);return;
    }
    if(scene==='game')icon=prop(0);
    if(scene==='box')icon=prop(7+ui.prize%3);
    if(scene==='store'){piece(ui.piece??10,501,base,193);shine(560,base-135,12+bob);return;}
    if(scene==='cafe'){
      const i=ui.sweet??2;
      if(!sweets[i]){
        const svg=CafeScene.dish(i);svg.setAttribute('width',160);svg.setAttribute('height',160);
        const art=sweets[i]=new Image();art.src='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
      }
      if(sweets[i].naturalWidth)icon=sweets[i];else icon=prop(6);
      oval(492,base-17,102,23,'#fff2d3');
    }
    sprite(icon,492,base+bob,156,.018*bob);shine(570,base-121,13+bob);
  }
  function progress(label,fraction,right){
    if(meter.hidden)meter.hidden=false;
    if(caption.textContent!==label){caption.textContent=label;bar.setAttribute('aria-label',label);}
    if(counter.textContent!==right)counter.textContent=right;
    if(bar.value!==fraction)bar.value=fraction;
  }
  function frame(clock){
    if(root.hidden||!root.isConnected)return;
    raf=requestAnimationFrame(frame);
    // Use a running deadline, not a fixed delay from the previous paint:
    // at 60 Hz a 39 ms delay used to skip two frames instead of one.
    const interval=reduce?100:1000/30;
    if(document.hidden||clock+1<nextPaint||api.covered())return;
    nextPaint=(clock-nextPaint>interval/2?clock:nextPaint)+interval;
    const t=reduce?0:clock,now=api.now(),w=api.world(),j=current;
    const p=j?Math.min(1,Math.max(0,(clock-j.start)/j.ms)):0;
    const beat=reduce?0:Math.sin(p*6*Math.PI),lift=Math.abs(beat);
    const hero=api.hero(),bob=Math.sin(t/370)*3,sky=api.sky();
    c.setTransform(1,0,0,1,0,0);paintBase(sky);
    if(full&&scene!=='farm'&&background<8){
      const zoom=scene==='pen'?1:scene==='fish'?1.04:1.26;
      c.translate(400*(1-zoom),canvas.height-280*zoom-28);c.scale(zoom,zoom);
    }
    // Keep atmospheric motion behind the work and away from the controls.
    for(let n=0;n<12;n++){
      const a=t/1700+n*2.31,x=(n*191+t/78)%860-30,y=27+n*16+Math.sin(a)*15;
      if(background===3)oval(x,117+y*.74,5+Math.sin(a)*4,1.4,'#fffdddab');
      else if(background===7)oval(x,y,5,2+Math.cos(a),'#ffd6dccf');
      else if(background===4||background===5)oval(x,y,2,2,'#fffce698');
      else if(sky==='rain')stroke(x,(y+t/6)%275,x+4,(y+t/6)%275-12,'#ddedffd1',2);
      else if(sky==='snow')oval(x,(y+t/27)%275,3.6,3.6,'#fffeffdf');
      else oval(x,y,2.5+Math.sin(a),2.5+Math.sin(a),'#fffac8ac');
    }
    function actor(x,y,size,lean=0,flip=false){
      oval(x,y-9,size*.32,10,'#56351c47');
      sprite(hero,x,y+size*.13+bob,size,reduce?0:lean,flip,1-.045*lift);
    }
    function drops(x,y){
      for(let n=0;n<10;n++){
        const r=(p*4+n*.1)%1;
        oval(x+32*r+Math.sin(n*7)*14,y+75*r,4,7,'#92e6ff');oval(x+32*r+Math.sin(n*7)*14,y+75*r-3,2,2,'white');
      }
    }
    if(background>=8){
      special({w,t,now,j,p,bob,beat,lift,hero});
    }else if(scene==='farm'){
      if(!full){c.translate(165,-11);c.scale(.62,.62);}
      actor(89,369,171);
      w.plots.forEach((f,i)=>{
        const x=264+i%3*208,y=i<3?279:466,ready=f&&f.ready<=now;
        c.drawImage(WorldArt.soil(f,sky==='snow'),x-92,y-128,184,126);
        if(!f)return;
        const growth=Math.min(1,(now-f.at)/(f.ready-f.at));
        for(const dx of [-38,38])sprite(WorldArt.crop(f.crop,ready?3:growth>.5?2:1),x+dx,y-31,ready?99:58+growth*30,.06*Math.sin(t/450+i));
        if(w.plan?.plot===i&&!w.plan.done)sprite(prop(0),x-62,y-85,80);
        if(ready)shine(x,y-122,13+bob);
        else if(f.water!==null)sprite(item('水壶'),x+64,y-44,55);
      });
    }else if(scene==='wood'){
      const ready=w.wood[api.me]<=now;
      sprite(model('oak'),95,258,272);
      actor(ready?268+90*p:320,239,184,lift*.23);
      if(ready){
        for(let n=0;n<3;n++){
          const x=481+n*68,y=230+n%2*26;
          if(!j||p<(n+1)/3)sprite(item('木材'),x,y,93,n*.12);
          else sprite(item('木材'),172+n*36,259-n*11,71);
        }
        if(j){
          sprite(item('菜篮'),345+80*p,257-33*p,105,.13*beat);
          if(p>.55){c.strokeStyle='#ffe0a2';c.lineWidth=4;c.beginPath();c.ellipse(349+80*p,212-33*p,54-20*p,18,0,0,7);c.stroke();}
          for(let n=0;n<9;n++){
            const r=(p*3+n*.07)%1;oval(478+r*(n-3)*28,204-Math.sin(r*Math.PI)*78,5,3,n%2?'#a85a30':'#ffe593');
          }
        }else for(let n=0;n<3;n++)shine(476+n*73,142+n%2*23,8+4*Math.cos(n+t/370));
      }else sprite(item('菜篮'),458,248,105,.14);
    }else if(scene==='pen'){
      actor(122,249,166,j?lift*.16:0);
      for(let i=0;i<3;i++){
        const feeding=j?.type==='pen'&&j.i===i,ready=w.pens[i]&&w.pens[i]<=now;
        const pet=api.ui().pat,pat=pet?.i===i&&clock-pet.at<1500;
        const f=pat?[0,1,2,1][Math.floor((clock-pet.at)/180)%4]:Meadow.gait(i,t,w.pens[i],now,feeding),x=277+i*191+12*Math.sin(t/1100+i),size=[126,211,144][i];
        if(pat){shine(x,224-size,16+bob);oval(x-39,254-size*.74+bob*3,23,17,'#fff2d9');}
        stroke(x-43,247,x-11,247,'#8c4d2e',21);if(w.pens[i])sprite(item(H.animals[i][1]),x-25,249,45);
        if(feeding){
          const a=Math.min(1,p*3);sprite(item(j.tool),192+(x-238)*a,200+63*a-Math.sin(a*Math.PI)*101,67,p);
        }
        if(index===i)oval(x,243,size*.49,21,'#ffeb89df');
        oval(x,246,size*.34,9,'#56351c4a');sprite(animal(i,f),x,264-(f===1?13:0),size,0,false,1+.018*Math.sin(t/240+i));
        if(ready){
          const pickup=j?.type==='collect'&&j.i===i?p:0;
          sprite(item(H.animals[i][2]),x+44+(185-x)*pickup,252-Math.sin(pickup*Math.PI)*96,78);
        }
        else if(f===3&&w.pens[i]){c.fillStyle='#fff';c.font='bold 26px system-ui';c.fillText('zᶻ',x+39,100+bob);}
      }
    }else if(scene==='fish'){
      const line=w.lines[api.me],phase=line?H.bite(line,now):'idle',bite=phase==='bite';
      actor(178,full?92:196,153,bite ? .07 : 0);
      if(api.ui().bay){for(let i=0;i<5;i++){oval(657+55*Math.sin(i*2),145+37*Math.cos(i),35,15,'#5ba978');if(i%2)oval(657+55*Math.sin(i*2),136+37*Math.cos(i),13,10,'#ffd3dc');}}
      const peer=w.lines[1-api.me];if(peer&&H.bite(peer,now)!=='gone'){
        const y=H.bite(peer,now)==='bite'?235:208-bob;
        sprite(api.hero(1-api.me),308,full?118:225,128);stroke(324,full?60:163,429,full?-29:64,'#b77537',8);stroke(429,full?-29:64,615,y,'#fff',3);oval(615,y,10,14,'#8cf6d8');
      }
      for(let i=0;i<3;i++){
        const a=t/(970+i*138)+i*3.4;
        sprite(animal(i+3),(api.ui().bay?532:445)+94*i+Math.sin(a)*49,212+i*27+12*Math.cos(a),88+Math.sin(t/140)*4,0,Math.cos(a)>0,.82,.84);
      }
      if(phase==='wait'||bite){
        const y=bite?223:198+bob;
        stroke(217,full?62:175,355,full?-55:53,'#713d23',11);stroke(217,full?62:175,355,full?-55:53,'#dfa056',6);stroke(355,full?-55:53,507,y,'#fffdf4',3);
        c.strokeStyle='#fffff1';c.lineWidth=3;c.beginPath();c.ellipse(507,210,30+2*bob,9,0,0,7);c.stroke();
        oval(507,y,11,20,'#fffce4');oval(507,y-8,11,13,'#ed523d');
        if(bite){c.font='bold 74px sans-serif';c.lineWidth=10;c.strokeStyle='#fff';c.strokeText('!!',488,137+bob);c.fillStyle='#e94824';c.fillText('!!',488,137+bob);}
      }
    }else if(scene==='farm'||scene==='plot'||scene==='tree'){
      const tree=scene==='tree',f=w.plots[index??w.plots.findIndex(Boolean)];
      actor(256,255,175,.19*lift);
      if(tree)sprite(model('tree'),529,266,252);
      else for(let i=0;i<3;i++){
        const ripe=f&&f.ready<=now,size=f?ripe?104:73:53;
        if(j?.type==='pick'&&p>(i+1)/3)continue;
        const planted=f||j?.type==='plant'&&p>(i+.3)/3;
        if(planted)sprite(f?WorldArt.crop(f.crop,ripe?3:now-f.at>(f.ready-f.at)/2?2:1):item('幼苗'),401+109*i,244+(i%2)*14,size,.045*Math.sin(t/580+i));
        else oval(401+109*i,230,32,9,'#703e25b8');
      }
      if(j?.id===12){sprite(item('水壶'),369,181,96,.66+.15*beat,true);drops(435,168);}
      else if(j)sprite(item(j.type==='pick'?j.product:j.tool),352+78*p,198-25*lift,80,.2*beat);
    }else if(scene==='bee'||scene==='florist'){
      actor(267,252,184,.14*lift);
      sprite(scene==='bee'?model('bee'):item('花束'),515,251,177);
      if(j?.type==='honey')sprite(item('蜂蜜'),434-83*p,249-52*Math.sin(p*Math.PI),95,.1*beat);
      for(let i=0;i<4;i++){
        const a=t/770+i*1.5;sprite(animal(6),501+Math.cos(a)*189,105+54*Math.sin(2*a),59+.7*bob,Math.sin(a)*.23,Math.sin(a)<0);
      }
    }else{
      actor(248,249,184,.18*beat);
      if(scene==='kitchen'||scene==='craft'){
        const cook=scene==='kitchen',k=j?.product||sample||(cook?'草莓蛋糕':'面粉');
        if(j){
          Object.keys(H.recipes[j.i][1]).forEach((ingredient,i)=>{
            const a=Math.min(1,p*1.45),src=ingredient==='鱼'?animal(3):item(ingredient==='时令'?'雪梨':ingredient);
            sprite(src,635+i*52-(160+i*52)*a,232-Math.sin(a*Math.PI)*115,76,a, false,1,1-a);
          });
          if(!cook&&k!=='面粉')sprite(item('木槌'),357,207,100,-.12+lift*.77,true);
          else for(let i=0;i<12;i++){const y=(p*2+i*.13)%1;oval(470+Math.sin(y*6+i)*41,153-y*120,8+8*y,10+6*y,'#ffffff75');}
        }
        const ui=api.ui();
        stroke(362,245,605,245,'#824523',41);stroke(362,238,605,238,'#eeb275',32);
        if(k==='面粉'&&(!j||p<.82)){
          sprite(prop(2),475,241,174);const a=reduce?0:t/310+p*18;
          stroke(482,129,482+53*Math.cos(a),125+17*Math.sin(a),'#6b361e',12);
          if(j)for(let n=0;n<7;n++)oval(517+n*8,195-(p*3+n*.19)%1*83,9,7,'#fffbddab');
        }else{
          const step=j?Math.min(3,Math.floor(p*4)):ui.prep||3;
          if(cook)oval(484,219,91,20,['#fffadb','#ffb4bf','#96debe'][ui.plate]);
          const half=cook&&(j||ui.prep)&&step<3;
          const src=k==='草莓蛋糕'?prop(3+step):item(half?'汤锅':k);
          sprite(src,484,235,154,j ? .07*beat:0,false,j ? .74+p*.26:1);
          if(half&&step===0)stroke(476+beat*23,151,508+beat*27,69,'#9b673a',10);
          if(cook&&j&&p>.9)sprite(prop(7+ui.paper),513,254,145,0,false,1,(p-.9)*10);
        }
      }else{
        const town=!(scene in Meadow.structures);
        sprite(api.portrait(scene),510,254,town?246:195,scene==='swing'?bob*.015:0);
        if(scene==='spring')for(let n=0;n<9;n++){
          const a=(t/1350+n/9)%1;oval(510+(n-4)*18*a,196-165*Math.sin(a*Math.PI),4,7,'#d4fcff');
        }
        if(scene==='post'&&(w.post.length||api.ui().gift!=null)&&!j)sprite(prop(7+(api.ui().gift!=null?api.ui().paper:w.post[0].paper||0)),631,251+bob,102);
        if(scene==='swing'||town)shine(614,64+bob,11+bob);
        if(scene==='post'&&j){
          const a=j.type==='send'?p:1-p;
          sprite(prop(j.type==='receive'&&p>.69?10:7+j.paper),335+a*159,224-Math.sin(a*Math.PI)*112,110,.18*beat);
        }
      }
    }
    if(prize&&clock-prize.at<1320){
      const a=reduce ? .5 : (clock-prize.at)/1320;
      const x=scene==='fish'?543:425;
      sprite(prize.img,x,196-a*77,112,0,false,1,Math.min(1,5*(1-a)));
      for(let i=0;i<7;i++)shine(x+Math.sin(i*6.28/7)*(65+a*50),142-a*67+Math.cos(i*6.28/7)*68,Math.sin(a*Math.PI)*16);
    }
    if(j)progress(p===1?'正在同步…':j.label,p,Math.floor(p*100)+'%');
    else if(scene==='wood'){
      const left=Math.max(0,w.wood[api.me]-now);
      progress(left?'树枝再生中':'木材已备好',1-left/90000,left?api.remaining(w.wood[api.me]):'拾取需 2.4 秒');
    }else if(!meter.hidden)meter.hidden=true;
  }
  function set(k,i,detail=false,product){
    const same=scene===k&&index===i&&full===detail&&!root.hidden;
    full=detail;sample=product;
    const height=detail?520:280;
    if(canvas.height!==height)canvas.height=height;
    if(scene!==k||index!==i)prize=null;
    scene=k;index=i;background=landscapes[k]??(LittleMap.places.some(p=>p[0]===k)?7:undefined);root.hidden=background===undefined;
    if(same)return;
    if(!root.hidden&&k!=='farm')Meadow.sheet(Meadow.backdrop(background)).catch(()=>{});
    cancelAnimationFrame(raf);nextPaint=0;if(!root.hidden)frame(performance.now());
  }
  return {root,view,set,start(j){current=j;prize=null;},finish(img){current=null;if(img)prize={img,at:performance.now()};},
    dispose(){cancelAnimationFrame(raf);current=prize=null;}};
}
