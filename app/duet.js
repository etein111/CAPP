// One visible canvas: the room never sees an empty prop plane or a half-dressed pair.
// Coordinates are relative to the middle of the two pets' feet in world space.
function mountDuet(stage,actors,finished){
  let current;
  function cancel(){
    if(!current)return;
    const {canvas,frame,timeout,sprites}=current;
    current=null;
    clearTimeout(timeout);cancelAnimationFrame(frame);
    for(const node of actors)node.style.removeProperty('visibility');
    canvas.remove();canvas.width=canvas.height=0;
    for(const sprite of sprites||[])sprite.canvas.width=sprite.canvas.height=0;
  }
  function play({event,pair,points,cx,cy,size,arrival,stopped}){
    cancel();
    const canvas=document.createElement('canvas'),run=current={event,canvas};
    canvas.className='duet-stage';canvas.setAttribute('aria-hidden','true');
    const scale=size/190,order=points[0][0]<=points[1][0]?[0,1]:[1,0];
    const cast=order.map((p,i)=>{
      const role=p?'dog':'cat',pet=pair[role].pose.split('-')[0];
      return {p,pet,role,side:i?1:-1,x:(points[p][0]-cx)/scale,y:(points[p][1]-cy)/scale};
    });
    // Include the actual starting and returning poses too. A vertical approach
    // can put the lower pet's feet below the normal 70-unit prop margin.
    const left=Math.floor(Math.min(-280,...cast.map(a=>a.x-110)));
    const top=Math.floor(Math.min(-330,...cast.map(a=>a.y-180)));
    const width=Math.ceil(Math.max(280,...cast.map(a=>a.x+110)))-left;
    const height=Math.ceil(Math.max(70,...cast.map(a=>a.y+56)))-top;
    Object.assign(canvas.style,{left:(cx+left*scale)/1024*100+'%',top:(cy+top*scale)/1536*100+'%',
      width:width*scale/1024*100+'%',height:height*scale/1536*100+'%'});
    const scene=event.room*3+event.index,lead=cast[0].role===event.by?-1:1;
    const highlight=[.49,.36,.43, .42,.52,.56, .46,.36,.48, .48,.45,.52, .48,.35,.57][scene];
    function end(){if(current===run){cancel();finished()}}
    async function prepare(){
      run.key=Wardrobe.outfitKey;
      const request=run.pending=Promise.all(cast.map(a=>Wardrobe.duet(a.pet,a.p,stopped)));
      try{
        const sprites=await request;
        if(current===run&&request===run.pending)run.sprites=sprites;
      }catch(error){if(request===run.pending)throw error}
    }
    async function begin(){
      await Promise.all([arrival,prepare()]);
      if(current!==run)return;
      // Loading the shared closet can finish while the characters walk in.
      while(run.key!==Wardrobe.outfitKey){await prepare();if(current!==run)return}
      clearTimeout(run.timeout);
      canvas.width=2*width;canvas.height=2*height;
      const c=canvas.getContext('2d');
      if(!c)return end();
      canvas.addEventListener('contextlost',end,{once:true});
      c.setTransform(2,0,0,2,-2*left,-2*top);c.lineJoin=c.lineCap='round';
      const draw=duetPainter(c,cast,scene,lead);
      let start,next=0;
      function tick(now){
        if(current!==run)return;
        if(document.hidden||!stage.getClientRects().length)return end();
        start??=now;
        const t=stopped?highlight:(now-start)/4300;
        if(t>=1)return end();
        if(now>=next){
          next=now+30;
          if(run.key!==Wardrobe.outfitKey)prepare().catch(end);
          try{
            c.clearRect(left,top,width,height);
            draw(t,run.sprites,now);
          }catch(error){end();console.error(error);return}
          if(!canvas.isConnected){
            stage.append(canvas);
            for(const node of actors)node.style.visibility='hidden';
          }
        }
        if(stopped)run.timeout=setTimeout(end,2400);
        else run.frame=requestAnimationFrame(tick);
      }
      run.frame=requestAnimationFrame(tick);
    }
    run.timeout=setTimeout(end,5500);
    begin().catch(end);
  }
  return {play,cancel,get active(){return current?.event}};
}

function duetPainter(c,cast,scene,lead){
  const ink='#774739',milk='#fff9e7',pink='#ff8593',gold='#ffd263',mint='#8fdfc6',blue='#8bd4ef',lilac='#b8a2ea';
  const {sin,cos,PI,abs}=Math,tau=PI*2;
  const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const paths=new Map();
  function group(x,y,rot,scale,draw){
    if(scale<.001)return;
    c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,scale);draw();c.restore();
  }
  function paint(p,fill,width=3,line=ink){
    if(typeof p==='string'){
      if(!paths.has(p))paths.set(p,new Path2D(p));p=paths.get(p);
    }
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(width){c.lineWidth=width;c.strokeStyle=line;c.stroke(p)}
  }
  function oval(x,y,w,h,fill,l=0,line=ink){
    const p=new Path2D();p.ellipse(x,y,w,h,0,0,tau);paint(p,fill,l,line);
  }
  function stroke(x,y,u,v,w,color){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=color;c.stroke();
  }
  function heart(x,y,s,color=pink,angle=0){
    group(x,y,angle,s,()=>{
      paint('M0 15C-34 -3 -12 -24 0 -10C12 -24 34 -3 0 15Z',color,2.5,'#b95655');
      oval(-8,-7,3,2,milk);
    });
  }
  function star(x,y,s,r=0,color=gold){
    group(x,y,r,s,()=>{
      paint('M-4 -12Q0 -23 5 -12L8 -7L16 -5Q22 -3 13 5L11 8L12 15Q12 21 0 14Q-14 21 -12 12L-11 7Q-25 -4 -15 -5L-7 -7Z',color,2.2,'#b47536');
      oval(-4,-5,3,2,milk);
    });
  }
  function twinkle(x,y,r){
    group(x,y,0,r,()=>paint('M0 -12Q2 -1 9 0Q2 2 0 12Q-2 2 -9 0Q-2 -2 0 -12Z',milk,1.8,'#e69e4c'));
  }
  function burst(x,y,t,r=50){
    if(t<=0||t>=1)return;
    for(let i=0;i<9;i++){
      const a=i*tau/9,d=18+r*(1-(1-t)**2);
      group(x+d*cos(a),y+d*sin(a),a,sin(PI*t)**.6,()=>{
        if(i%3)stroke(-5,0,7,0,5,i%2?milk:gold);else star(0,0,.46,a);
      });
    }
  }
  function paw(side,x,y,angle=0,s=1){
    const pet=cast[side<0?0:1].pet;
    group(x,y,angle,s,()=>{
      paint('M-16 4C-20 -16 -9 -16 -5 -13Q1 -20 7 -13Q20 -14 16 5C15 22 -13 22 -16 4Z',
        pet==='pig'?'#ffdbd4':pet==='tusong'?'#ffdfb4':milk,3.6);
      oval(0,4,7,5,'#f4a396');for(const k of [-1,0,1])oval(k*8,k?-4:-7,2.6,3,'#f4a396');
    });
  }
  function bubble(x,y,r){
    group(x,y,0,r,()=>{
      oval(0,0,19,19,'#a4e8ff78',2.2,'#559cb6');
      paint('M-14 -3Q-12 -12 -4 -14',null,4,'white');oval(5,-13,2,2,'white');
      paint('M-7 13Q6 19 14 6',null,4,'#ffcadf');
    });
  }
  function flower(x,y,s,color){
    group(x,y,0,s,()=>{
      for(let i=0;i<5;i++)oval(9*sin(i*tau/5),9*cos(i*tau/5),7,7,color,2,'#ae6552');
      oval(0,0,6,6,gold,2);
    });
  }
  function pillow(x,y,r,color){
    group(x,y,r,1,()=>{
      paint('M-34 -14Q-48 -38 -24 -24Q0 -32 25 -23Q47 -36 35 -13Q40 0 34 13Q48 35 23 23Q0 31 -24 23Q-47 36 -35 12Q-42 0 -34 -14Z',color,3.6);
      paint('M-29 -12Q-23 -21 17 -19M-30 13Q0 27 28 14',null,3,milk);heart(0,0,.85,milk);
    });
  }
  function glass(x,y,r,color){
    group(x,y,r,1,()=>{
      paint('M-20 -23L-15 21Q0 29 15 21L20 -23Z',milk);
      paint('M-16 -12Q-5 -8 16 -12L12 18Q0 23 -12 18Z',color,0);
      paint('M-5 -5L3 -37L14 -42',null,5,ink);paint('M-5 -5L3 -37L14 -42',null,3,pink);
      oval(-14,-24,11,11,gold,2);stroke(-23,-24,-5,-24,2,milk);stroke(-14,-33,-14,-15,2,milk);
      oval(7,3,4,4,milk);oval(-6,12,3,3,milk);
    });
  }
  function bouquet(x,y,r){
    group(x,y,r,1,()=>{
      paint('M-32 -20L-10 36L7 42L32 -18Z','#fec69a');
      for(const side of [-1,1])group(side*24,-17,side*.9,1,()=>paint('M0 10Q-22 -6 1 -29Q18 -15 0 10Z',mint));
      flower(-19,-20,1.05,pink);flower(0,-37,1,milk);flower(18,-19,1.16,lilac);flower(0,-13,.88,'#ffad88');
      paint('M-24 0L4 16L24 0L8 34L-10 30Z',milk);heart(0,20,.69);
    });
  }
  function umbrella(){
    paint('M0 -267V-249',null,8,ink);
    paint('M-172 -172Q-161 -243 0 -258Q157 -251 172 -172Q130 -202 88 -173Q44 -201 0 -173Q-44 -201 -88 -173Q-131 -202 -172 -172Z',pink,4);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      paint('M0 -258Q76 -246 88 -173Q43 -201 0 -173Z',milk);
      for(let i=0;i<3;i++)oval(103+18*i,-215+8*i,5,5,milk);
      c.restore();
    }
    heart(0,-223,1.13);
  }
  // Direct each participant separately. Offset and squash are in the sprite's
  // own space, so the idle animation, costume and shadow travel as a unit.
  return (t,sprites,now)=>{
    const phase=(a,b)=>clamp((t-a)/(b-a)),ease=(a,b)=>smooth(phase(a,b));
    const arc=(a,b)=>sin(PI*phase(a,b)),hold=(a,b,d,e)=>ease(a,b)*(1-ease(d,e));
    const fade=hold(0,.07,.93,1),mix=hold(.01,.19,.81,.99),props=hold(.1,.26,.76,.91);
    const wave=sin(t*tau*3),beat=abs(wave),squeeze=hold(.23,.39,.64,.8);
    const clap=arc(.23,.47)+arc(.5,.74),pass=ease(.28,.64),flip=phase(.29,.72);
    const travel=scene===13?phase(.19,.81):0;
    c.save();c.globalAlpha=fade;
    const glow=c.createRadialGradient(0,-86,10,0,-86,205);
    glow.addColorStop(0,'#fff4baca');glow.addColorStop(1,'#fff4ba00');
    oval(0,-86,230,210,glow);
    if(scene===11){
      c.save();c.globalAlpha=props;
      for(let i=0;i<28;i++){
        const y=-320+((t*920+101*i)%350),x=-208+(i*117)%430;
        if(y<-230||Math.abs(x)>167)stroke(x,y,x-6,y+15,3,'#a0ddf9');
      }
      group(0,-220*(1-props),.036*wave,props,umbrella);c.restore();
    }
    if(scene===4||scene===5){
      const night=c.createRadialGradient(0,-134,30,0,-134,211);
      night.addColorStop(0,'#735b9ed9');night.addColorStop(1,'#70549000');
      oval(0,-134,230,203,night);
      group(-117,-209,-.4,props,()=>paint('M7 -26C-32 -27 -31 31 7 25Q20 24 26 13C-4 18 -9 -12 7 -26Z','#ffe293',3,'#fffbe5'));
    }
    for(let i=0;i<9;i++){
      const a=PI*(.04+i*.116),r=props*(.7+.4*sin(i+tau*t*2));
      twinkle(185*cos(a),-40-185*sin(a)+wave*5,r);
    }
    c.restore();
    const bodies=cast.map(({side,x,y,pet})=>{
      const first=side===lead;
      let gap=79,lift=0,lean=0,shift=0,stretch=0;
      switch(scene){
        case 0:gap-=24*squeeze;lean=.15*squeeze;lift=6*beat*squeeze;break;
        case 1:gap-=10*clap;lift=26*clap;lean=.11*clap;stretch=.08*clap;break;
        case 2:shift=23*wave;lift=abs(sin(t*tau*4+side*.65))*30;lean=side*.19*wave;break;
        case 3:lean=.24*wave*side;lift=15*Math.max(0,side*wave);break;
        case 4:gap-=15*props;lean=.12*props;lift=-3*props;stretch=-.035*props;break;
        case 5:lift=32*arc(.44,.68);lean=-.11*arc(.18,.46)+.16*arc(.5,.84);break;
        case 6:lean=first ? .16*props : .21*squeeze;gap-=10*squeeze;lift=first?0:8*abs(sin(t*36))*arc(.54,.85);break;
        case 7:lean=.11*clap;lift=9*clap;break;
        case 8:lean=first ? .17*cos(flip*tau) : -.16*sin(PI*flip);lift=first?12*arc(.22,.4):17*arc(.62,.81);break;
        case 9:gap=first?137-82*ease(.14,.45)+14*ease(.65,.87):66;lift=first?beat*20:25*arc(.32,.58);lean=.16*squeeze;break;
        case 10:lean=first ? .18*arc(.19,.56) : .22*arc(.55,.86);lift=first?0:18*arc(.42,.63);break;
        case 11:gap=63;shift=9*wave;lift=9*Math.max(0,side*wave);lean=.06;break;
        case 12:lean=first ? .14*arc(.18,.55) : -.12*wave;lift=first?0:17*arc(.48,.71);break;
        case 13:lift=20*Math.max(0,side*lead*cos(travel*tau));lean=.16*side*lead*cos(travel*tau);break;
        case 14:lean=first ? .18*squeeze : .1*sin(t*37)*squeeze;gap-=10*squeeze;break;
      }
      const u=x*(1-mix)+(side*gap+shift)*mix,v=y*(1-mix)-lift*mix;
      const facing=(pet==='cat'?1:-1)*side;
      const squash=mix*(stretch+.022*wave);
      oval(u,y*(1-mix)+2,53-lift*.36,10,'#8a44312f');
      return {u,v,side,angle:-side*lean*mix,sx:facing*(1-squash*.6),sy:1+squash};
    });
    bodies.forEach(({u,v,angle,sx,sy},i)=>{
      const sprite=sprites[i];
      sprite.draw?.(now);
      c.save();c.translate(u,v);c.rotate(angle);c.scale(sx,sy);
      c.drawImage(sprite.canvas,-95,-152,190,190);c.restore();
    });
    c.save();c.globalAlpha=props;
    const two=fn=>{for(const body of bodies)fn(body)};
    const sparks=()=>{
      for(let i=0;i<5;i++){
        const q=(i*.22+t*1.7)%1;
        heart((i-2)*34+sin(9*q)*7,-152-94*q,sin(q*PI)*.82,i%2?pink:'#ffb9a0',.32*wave);
      }
    };
    switch(scene){
      case 0:
        two(({u,side})=>paw(side,u*.42,-29-6*beat,-side*.42,.94));
        heart(0,-36,1.25+.18*beat);sparks();break;
      case 1:
        two(({u,side,v})=>paw(side,u-side*(29+26*clap),v-32-39*clap,-side*.46,1.18));
        burst(0,-112,(t-.35)*7);burst(0,-112,(t-.62)*7);star(0,-189,.75+.45*clap,wave*.2);break;
      case 2:
        for(let i=0;i<6;i++){
          const q=(t*2+i*.179)%1;
          group((i%2?1:-1)*(118+q*52),-60-158*q,.28*wave,sin(PI*q),()=>{
            paint('M-6 9V-14L14 -19V4',null,5,ink);paint('M-5 -9L12 -13',null,4,pink);
            oval(-12,10,8,6,pink,3);oval(8,5,8,6,mint,3);
          });
        }
        two(({u,v,side})=>paw(side,u+side*58,v-55-side*26*wave,.5*side));
        heart(23*wave,-180-22*beat,.95);break;
      case 3:
        two(({u,side})=>{
          const swing=Math.max(0,side*wave);
          pillow(u-side*(19+35*swing),-27-27*swing,side*(.27-.83*swing),side>0?lilac:pink);
        });
        for(let i=0;i<9;i++){
          const q=(t*1.7+i/9)%1;
          group((i%2?1:-1)*(22+133*q),-50-135*sin(q*PI),q*7+i,sin(q*PI),()=>{
            paint('M-9 6Q-12 -8 10 -10Q10 9 -9 6Z',milk,1.8,'#b88063');stroke(-11,10,4,-5,1.8,'#cd9c7a');
          });
        }break;
      case 4:
        group(0,-2+60*(1-props)+2*wave,0,1,()=>{
          paint('M-134 19Q-129 -52 -75 -40Q0 -31 75 -40Q131 -51 134 19Q0 44 -134 19Z','#a099df',4);
          for(let i=-3;i<=3;i++){
            stroke(31*i,-27,34*i,20,11,'#ffd9e452');
            if(i%2)star(i*30,1,.61,.21);else heart(i*30,2,.64,milk);
          }
          paint('M-125 -20Q-122 -51 -71 -44Q0 -36 71 -44Q122 -50 125 -20Q0 -28 -125 -20Z',milk);
        });
        for(let i=0;i<3;i++)group(43+24*i,-165-i*22-5*wave,.14*i,.73+i*.15,()=>paint('M-10 -9H9L-8 8H11',null,5,milk));break;
      case 5:{
        const q=ease(.19,.55),x=148*(1-q),y=-56-(1-q)*180-32*arc(.28,.55);
        for(let i=1;i<7;i++)twinkle(x+10*i,y-i*8,(1-i/7)*(1-q));
        star(x,y,1.4+.16*wave,(1-q)*6.2);burst(0,-53,(t-.53)*4,76);
        two(({side})=>paw(side,side*30,-22-8*arc(.43,.66),side*.38));break;
      }
      case 6:{
        const q=hold(.21,.48,.57,.78);
        group(lead*(43-69*q),-37-22*q,.22*wave,1,()=>{
          stroke(lead*37,18,0,0,9,ink);stroke(lead*37,18,0,0,4,mint);
          oval(0,0,17,8,milk,3);
          group(0,-12,0,1-ease(.49,.56),()=>{
            paint('M0 13Q-30 -14 0 -13Q28 -14 0 13Z','#ff6d69');
            paint('M-14 -10L-4 -19L1 -15L6 -20L14 -10Z',mint,2);
            oval(-5,-4,2,2,milk);oval(4,0,2,2,milk);
          });paw(lead,lead*41,21,0,.9);
        });
        if(t>.53)heart(-lead*80,-179,arc(.53,.9)*1.23);break;
      }
      case 7:
        two(({side})=>{
          const x=side*(48-26*clap),y=-40-28*clap;
          glass(x,y,-side*.24*clap,side<0?'#ff9d70':'#88d9ac');paw(side,x+18*side,y+16,.2,.78);
        });
        burst(0,-94,(t-.35)*7);burst(0,-94,(t-.62)*7);break;
      case 8:{
        const x=lead*45*(1-2*flip),y=-42-166*sin(PI*flip);
        two(({side})=>group(side*45,-27,side*(side===lead ? .4*arc(.23,.38) : -.22*arc(.67,.79)),1,()=>{
          if(side===lead){stroke(0,0,side*56,4,11,ink);stroke(side*31,2,side*55,4,6,'#e89a5c')}
          paint('M-42 -5Q-38 13 0 13Q38 13 42 -5Z',side===lead?'#85989f':mint);
          oval(0,-5,42,8,milk,3);
        }));
        group(x,y,tau*flip,1,()=>{
          oval(0,0,32,11,'#e08841',3);oval(0,-6,32,10,gold,3);
          paint('M-12 -8L3 -14L15 -7L-1 -2Z',milk,2);
        });burst(x,-48,(t-.71)*6);break;
      }
      case 9:
        for(let i=0;i<3;i++){
          const q=phase(.12+i*.07,.34+i*.07);
          oval(lead*(175-27*i+15*q),-16*q,17*sin(q*PI),10*sin(q*PI),milk);
        }
        group(lead*18,-38,.35*wave,1,()=>{
          paint('M0 -8V16H12M0 8H9',null,10,ink);paint('M0 -8V16H12M0 8H9',null,5,gold);heart(0,-18,1.05);
        });
        paw(-lead,-18*lead,-33,-lead*.36);sparks();break;
      case 10:
        bouquet(lead*(43-86*pass),-36-21*sin(PI*pass),lead*(pass-.5)*.7);
        two(({side})=>paw(side,side*(40+20*abs(pass-(side===lead?0:1))),-19,side*.38,.76));
        for(let i=0;i<7;i++){
          const q=(t*1.3+i/7)%1;
          group(156*sin(i*2+q),-219+200*q,q*6+i,sin(q*PI),()=>oval(0,0,5,10,i%2?pink:milk,1,'#e99996'));
        }break;
      case 11:
        paint('M0 -184V-28Q-1 -8 17 -22',null,9,ink);paint('M0 -184V-28Q-1 -8 17 -22',null,4,gold);
        two(({side})=>paw(side,side*15,-48+side*7,side*.27,.86));
        for(let i=0;i<7;i++){
          const q=(t*3+i/7)%1;oval((i%2?1:-1)*(130+i*10),6-i*2,24*q,6*q,null,2,'#fff9df');
        }break;
      case 12:
        group(lead*13,-86+wave*5,lead*.36,1,()=>{
          stroke(0,12,0,55,9,ink);stroke(0,12,0,55,4,gold);oval(0,0,16,16,'#c7ffff52',5,'#e27685');
        });
        for(let i=0;i<12;i++){
          const q=(t*1.52+i/12)%1;
          const x=lead*(6-q*(60+i*10))+12*sin(i+q*8),y=-87-155*q;
          if(q<.86)bubble(x,y,(.48+i%3*.32)*smooth(6*q));else burst(x,y,(q-.86)*7,15);
        }break;
      case 13:{
        const x=lead*58*cos(travel*tau),y=-42-116*abs(sin(travel*tau));
        group(x,y,.27*wave,1,()=>{
          c.scale((travel>.5?1:-1)*lead,1);
          paint('M-30 -3Q-17 5 -6 -6C-14 -39 30 -39 22 -7Q38 22 2 20Q-30 20 -30 -3Z',gold,3.4);
          oval(14,-16,3,4,ink);oval(25,-8,9,4,'#ff935b',2);oval(-6,7,12,6,'#ffe8a2',2);
        });
        for(let i=-3;i<=3;i++)bubble(32*i,-9+wave*4*cos(i),.44+.23*cos(2*i+wave));break;
      }
      case 14:
        for(let i=-3;i<=3;i++)bubble(-lead*68+i*16,-43+wave*3*cos(i),.68+.18*cos(i));
        group(lead*(15-58*squeeze+12*wave),-46-8*sin(t*36),.29*wave,1,()=>{
          paint('M-29 -20Q0 -27 29 -20L33 21Q0 31 -32 21Z',mint);
          paint('M-25 9Q0 15 26 9',null,5,milk);flower(0,-5,.66,milk);paw(lead,lead*24,13,.4,.8);
        });
        if(t>.55)for(let i=-1;i<=1;i++)twinkle(-lead*87+i*46,-166-20*cos(i),arc(.55,.9)*1.45);
        break;
    }
    c.restore();
  };
}
