// A fixed-size foreground stage above the scrollable controls. Its canvas lives
// for one map visit, so receiving a partner's action never restarts the scene.
function meadowStage(api){
  const {el}=Tables,{animal,item,model,landscapes,images}=Meadow,H=Homestead;
  const root=el('div','wo-stage'),canvas=el('canvas','wo-picture'),c=canvas.getContext('2d');
  canvas.width=800;canvas.height=280;canvas.setAttribute('aria-hidden','true');
  const meter=el('div','wo-meter'),caption=el('span'),counter=el('b'),bar=el('progress');bar.max=1;
  const view=el('div','wo-view');view.append(canvas);meter.append(caption,counter,bar);root.append(view,meter);root.hidden=true;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let meadow,soil,full,sample,scene,index,current,raf,stamp=0,prize,background;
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
  function cover(k){
    if(full&&scene==='farm'){
      c.drawImage(meadow??=WorldArt.farmView(),0,0);
      const tint={night:'#25296066',dusk:'#ff934333',rain:'#36467744',snow:'#ffffff52'}[api.sky()];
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
      const filter={night:'#33336866',dusk:'#ff9d6130',rain:'#30446140',snow:'#defffb38'}[api.sky()];
      if(filter){c.fillStyle=filter;c.fillRect(0,0,800,canvas.height);}
    }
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
    if(document.hidden||clock-stamp<(reduce?95:39)||api.covered())return;stamp=clock;
    const t=reduce?0:clock,now=api.now(),w=api.world(),j=current;
    const p=j?Math.min(1,Math.max(0,(clock-j.start)/j.ms)):0;
    const beat=reduce?0:Math.sin(p*6*Math.PI),lift=Math.abs(beat);
    const hero=api.hero(),bob=Math.sin(t/370)*3;
    c.setTransform(1,0,0,1,0,0);cover(background);
    if(full){
      const shade=c.createLinearGradient(0,260,0,canvas.height);
      shade.addColorStop(0,'#55321600');shade.addColorStop(1,'#44251147');c.fillStyle=shade;c.fillRect(0,260,800,canvas.height-260);
      if(scene!=='farm'){
        const zoom=scene==='pen'?1:scene==='fish'?1.04:1.26;
        c.translate(400*(1-zoom),canvas.height-280*zoom-28);c.scale(zoom,zoom);
      }
    }
    // Keep atmospheric motion behind the work and away from the controls.
    for(let n=0;n<12;n++){
      const a=t/1700+n*2.31,x=(n*191+t/78)%860-30,y=27+n*16+Math.sin(a)*15;
      if(background===3)oval(x,117+y*.74,5+Math.sin(a)*4,1.4,'#fffdddab');
      else if(background===7)oval(x,y,5,2+Math.cos(a),'#ffd6dccf');
      else if(background===4||background===5)oval(x,y,2,2,'#fffce698');
      else if(api.sky()==='rain')stroke(x,(y+t/6)%275,x+4,(y+t/6)%275-12,'#ddedffd1',2);
      else if(api.sky()==='snow')oval(x,(y+t/27)%275,3.6,3.6,'#fffeffdf');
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
    if(scene==='farm'&&full){
      actor(89,369,171);
      w.plots.forEach((f,i)=>{
        const x=264+i%3*208,y=i<3?279:466,ready=f&&f.ready<=now;
        c.drawImage(soil??=WorldArt.tilled(),x-92,y-128,184,126);
        if(!f)return;
        const growth=Math.min(1,(now-f.at)/(f.ready-f.at));
        for(const dx of [-38,38])sprite(item(ready?H.crops[f.crop][0]:'幼苗'),x+dx,y-31,ready?99:58+growth*30,.06*Math.sin(t/450+i));
        if(ready)shine(x,y-122,13+bob);
        else if(f.water!==null)sprite(item('水壶'),x+64,y-44,55);
      });
    }else if(scene==='wood'){
      const ready=w.wood[api.me]<=now;
      sprite(model('oak'),95,258,272);
      actor(ready?268+90*p:320,239,184,lift*.12);
      if(ready){
        for(let n=0;n<3;n++){
          const x=481+n*68,y=230+n%2*26;
          if(!j||p<(n+1)/3)sprite(item('木材'),x,y,93,n*.12);
          else sprite(item('木材'),172+n*36,259-n*11,71);
        }
        if(j){
          sprite(item('斧头'),378+90*p,207,101,-.26+lift*.98);
          for(let n=0;n<9;n++){
            const r=(p*3+n*.07)%1;oval(478+r*(n-3)*28,204-Math.sin(r*Math.PI)*78,5,3,n%2?'#a85a30':'#ffe593');
          }
        }else for(let n=0;n<3;n++)shine(476+n*73,142+n%2*23,8+4*Math.cos(n+t/370));
      }else sprite(item('木材'),458,248,105,.14);
    }else if(scene==='pen'){
      actor(122,249,166,j?lift*.16:0);
      for(let i=0;i<3;i++){
        const feeding=j?.type==='pen'&&j.i===i,ready=w.pens[i]&&w.pens[i]<=now;
        const f=Meadow.gait(i,t,w.pens[i],now,feeding),x=277+i*191+12*Math.sin(t/1100+i),size=[126,211,144][i];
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
      for(let i=0;i<3;i++){
        const a=t/(970+i*138)+i*3.4;
        sprite(animal(i+3),485+102*i+Math.sin(a)*61,212+i*27+12*Math.cos(a),88+Math.sin(t/140)*4,0,Math.cos(a)>0,.82,.84);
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
        if(planted)sprite(item(ripe?H.crops[f.crop][0]:'幼苗'),401+109*i,244+(i%2)*14,size,.045*Math.sin(t/580+i));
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
          if(!cook)sprite(item('木槌'),357,207,100,-.12+lift*.77,true);
          else for(let i=0;i<12;i++){const y=(p*2+i*.13)%1;oval(470+Math.sin(y*6+i)*41,153-y*120,8+8*y,10+6*y,'#ffffff75');}
        }
        sprite(item(cook&&j&&p<.8?'汤锅':k),484,248,147,j ? .07*beat : 0,false,j ? .6+p*.4 : 1);
      }else{
        const town=!(scene in Meadow.structures);
        sprite(api.portrait(scene),510,254,town?246:195,scene==='swing'?bob*.015:0);
        if(scene==='spring')for(let n=0;n<9;n++){
          const a=(t/1350+n/9)%1;oval(510+(n-4)*18*a,196-165*Math.sin(a*Math.PI),4,7,'#d4fcff');
        }
        if(scene==='post'&&w.post.length&&!j)sprite(item('礼盒'),631,251+bob,90);
        if(scene==='swing'||town)shine(614,64+bob,11+bob);
        if(scene==='post'&&j){
          const a=j.type==='send'?p:1-p;
          sprite(item('礼盒'),335+a*159,224-Math.sin(a*Math.PI)*112,81,.18*beat);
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
    full=detail;sample=product;
    const height=detail?520:280;
    if(canvas.height!==height)canvas.height=height;
    if(scene!==k||index!==i)prize=null;
    scene=k;index=i;background=landscapes[k]??(LittleMap.places.some(p=>p[0]===k)?7:undefined);root.hidden=background===undefined;
    if(!root.hidden)Meadow.sheet(background<4?'outdoors':'workshops').catch(()=>{});
    cancelAnimationFrame(raf);stamp=-1000;if(!root.hidden)frame(performance.now());
  }
  return {root,view,set,start(j){current=j;prize=null;},finish(img){current=null;if(img)prize={img,at:performance.now()};},
    dispose(){cancelAnimationFrame(raf);current=prize=null;}};
}
