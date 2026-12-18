// The same scene description drives WebGL and a canvas fallback for older phones.
const LittleMap=(()=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const districts=[['庭院',1080,600],['小镇',1790,570],['农场',340,520],['湖畔',1080,1080]];
  const district=([x,y])=>y>985?3:x<665?2:x>1450?1:0;
  // key, title, foot x/y, width, optional door y offset
  const places=[['home','我们的小窝',1080,480,282],['tree','纪念树',799,478,170],['wood','拾木场',741,765,137],
    ['craft','木作坊',1353,481,158],['kitchen','小厨房',1301,752,157],['post','庭院信箱',922,780,98],
    ['farm','田园农场',336,389,178],['pen','牧场',536,407,134],['bee','蜂房',126,404,105],
    ['fish','垂钓栈桥',1080,1197,105,-48],['closet','服装店',1580,341,163],['game','游戏厅',1802,330,182],
    ['box','扭蛋屋',2016,341,162],['store','家具城',1581,581,155],['memory','回忆图书馆',1802,575,173],
    ['chat','咖啡馆',2017,581,150],['mail','小镇邮局',1580,824,152],['florist','花店',1802,821,159],['cafe','甜品店',2014,821,150],
    ['swing','双人秋千',1100,847,162],['spring','星泉喷池',1760,974,115]];
  const plots=Array.from({length:6},(_,i)=>[140+i%3*190,692+Math.floor(i/3)*154]);
  const passable=([x,y])=>x>=52&&x<=2108&&y>=243&&y<=(x>=1005&&x<=1155?1160:WorldArt.coast(x)-30)&&
    !plots.some(([a,b])=>Math.abs(x-a)<85&&y>b-124&&y<b+8)&&
    !places.some(([key,,a,b,w])=>key!=='fish'&&Math.abs(x-a)<w*.42&&y>b-w*.44&&y<b+8);
  // Snap to a walkable cell and find a short path around shops. No per-frame pathfinding.
  const grid=new Map();
  function prepareGrid(){
    if(grid.size)return;
    for(let y=260;y<=1160;y+=20)for(let x=60;x<=2100;x+=20)if(passable([x,y]))grid.set(y*3000+x,[x,y]);
  }
  function nearest(point){
    const snapped=Math.round(point[1]/20)*60000+Math.round(point[0]/20)*20;
    if(grid.has(snapped))return snapped;
    let key,best=Infinity;
    for(const [k,xy] of grid){const d=(xy[0]-point[0])**2+(xy[1]-point[1])**2;if(d<best){best=d;key=k;}}
    return key;
  }
  function path(from,to){
    const root=nearest(from),end=nearest(to),prev=new Map([[root,null]]),q=[root];
    for(let i=0;i<q.length&&!prev.has(end);i++){
      const k=q[i];
      for(const dx of [0,20,-20])for(const dy of [0,60000,-60000]){
        const n=k+dx+dy;
        if(!prev.has(n)&&grid.has(n)&&grid.has(k+dx)&&grid.has(k+dy)){prev.set(n,k);q.push(n);}
      }
    }
    const points=[];
    for(let k=end;k!=null&&k!==root&&prev.has(k);k=prev.get(k))points.unshift(grid.get(k));
    return points.length?points:[grid.get(root)];
  }
  function route(a,to){
    if(!a.steps.length)a.stride=0;
    a.steps=path(a.xy,to);
    a.remaining=a.steps.reduce((sum,pt,i)=>sum+dist(i?a.steps[i-1]:a.xy,pt),0);
  }
  function advance(a,dt){
    if(!a.steps.length)return;
    // Ease from a run into a walk by distance, regardless of grid diagonals
    // or refresh rate. Keep a nonzero final speed so arrival always fires.
    const pace=clamp((a.remaining-235)/330,0,1);
    const speed=(.31+.33*pace*pace*(3-2*pace))*(.45+.55*Math.min(1,a.remaining/46));
    let span=dt*speed;
    const moved=Math.min(a.remaining,span);
    a.stride+=moved;
    a.remaining-=moved;
    while(a.steps.length&&span>0){
      const pt=a.steps[0],n=dist(a.xy,pt);
      if(Math.abs(a.xy[0]-pt[0])>.1)a.flip=pt[0]<a.xy[0];
      if(n<=span){a.xy=a.steps.shift();span-=n;}
      else{a.xy=a.xy.map((v,i)=>v+(pt[i]-v)*span/n);break;}
    }
  }
  let pending;
  function load(){
    if(!pending)pending=new Promise(resolve=>{
      const script=document.createElement('script');script.src='pixi.js?v=7.4.3';
      script.onload=()=>resolve(window.PIXI);script.onerror=()=>resolve(null);document.head.append(script);
      setTimeout(()=>resolve(window.PIXI),4500);
    });return pending;
  }
  function renderer(root,P){
    const canvas=()=>document.createElement('canvas');
    let ratio=Math.min(2,devicePixelRatio||1),samples=0,misses=0;
    let surface=canvas(),renderer,stage,context,w,h;
    try{
      if(P&&P.utils.isWebGLSupported()){
        renderer=new P.Renderer({view:surface,resolution:ratio,backgroundColor:0xaedc92,antialias:false,powerPreference:'low-power'});
        stage=new P.Container();
      }
    }catch{surface=canvas();}
    if(!renderer)context=surface.getContext('2d');
    surface.dataset.engine=renderer?'webgl':'canvas';root.prepend(surface);
    const pool=[],textures=new Map();let used=0;
    function start(width,height,elapsed){
      // Measure only consecutive motion frames. Ignore idle throttling, pauses
      // and steady 30 Hz low-power mode. Lower the backing scale at most once
      // per outing so the GPU never reallocates at every start and stop.
      if(!elapsed||elapsed>100){samples=misses=0;}
      else if(ratio>1.5){
        samples++;
        if(elapsed>23)misses++;
        if(samples===24){
          if(misses>=6&&misses<samples){
            ratio=1.5;w=0;
            if(renderer)renderer.resolution=ratio;
          }
          samples=misses=0;
        }
      }
      if(w!==width||h!==height){
        w=width;h=height;
        if(renderer)renderer.resize(w,h);else{surface.width=w*ratio;surface.height=h*ratio;context.scale(ratio,ratio);}
      }
      if(context){context.fillStyle='#afe2e7';context.fillRect(0,0,w,h);}
      used=0;
    }
    function sprite(src,x,y,width,height,flip=false,alpha=1){
      if(!src)return;
      if(context){context.save();context.globalAlpha=alpha;context.translate(x,y);if(flip)context.scale(-1,1);context.drawImage(src,-width/2,-height,width,height);context.restore();return;}
      if(!textures.has(src))textures.set(src,P.Texture.from(src));
      const s=pool[used]??(pool[used]=stage.addChild(new P.Sprite()));used++;
      const texture=textures.get(src);
      if(s.texture!==texture){s.texture=texture;s.anchor.set(.5,1);}
      s.visible=true;s.x=x;s.y=y;
      const sx=(flip?-1:1)*width/src.width,sy=height/src.height;
      if(s.scale.x!==sx||s.scale.y!==sy)s.scale.set(sx,sy);
      s.alpha=alpha;
    }
    function finish(){
      if(renderer){for(let i=used;i<pool.length;i++)pool[i].visible=false;renderer.render(stage);}
    }
    function dispose(){
      stage?.destroy({children:true});for(const t of textures.values())t.destroy(true);renderer?.destroy();surface.remove();
    }
    function warm(src){
      if(!renderer||textures.has(src))return;
      const texture=P.Texture.from(src);
      textures.set(src,texture);renderer.texture.bind(texture.baseTexture);
    }
    return {start,sprite,finish,dispose,warm,refresh(src){textures.get(src)?.baseTexture.update();}};
  }
  async function mount(root,api){
    const cache=new Map(),pins=new Map(),fingers=new Map();
    let render,preparing=true,preload;
    function cached(key,draw){if(!cache.has(key))cache.set(key,draw());return cache.get(key);}
    let season=Homestead.season(api.now());
    const tileKey=(x,y,snow)=>`land${x}/${y}/${snow}/${season}`;
    const ground=(x,y,snow)=>cached(tileKey(x,y,snow),()=>WorldArt.terrain(x,y,snow,season));
    const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let me=api.me,cam=[1080,600],follow=true,overview=false,zoom=1,w,h,z,ox,oy,travel,raf,stamp=0,disposed=false,artKey='',peerKey='',target=null;
    let settling=false,viewChanged=true,wasMoving=false;
    const roles=['cat','dog'],actors=roles.map((role,p)=>({xy:[p?1140:1020,600],steps:[],p,role,until:0}));
    // Build ground while the engine downloads. Upload at most one ready
    // tile per frame; a fast cache hit never has to wait for this queue.
    const snowy=api.sky()==='snow',tiles=[[540,480],[1080,480],[540,0],[1080,0],[540,960],[1080,960]],ready=[];
    function prepare(){
      if(!preparing||!root.isConnected)return;
      const start=performance.now();
      while(tiles.length&&performance.now()-start<4){
        const [x,y]=tiles.shift();
        ready.push(ground(x,y,snowy));
      }
      if(render&&ready.length)render.warm(ready.shift());
      if(tiles.length||render&&ready.length)preload=requestAnimationFrame(prepare);
    }
    preload=requestAnimationFrame(prepare);
    const engine=load().then(P=>{
      if(!preparing||!root.isConnected)return;
      render=renderer(root,P);
      if(!tiles.length&&ready.length)preload=requestAnimationFrame(prepare);
    });
    try{
      const assets=Promise.all([engine,Meadow.load()]);
      dress();prepareGrid();
      await assets;
    }catch(e){render?.dispose();throw e;}
    finally{preparing=false;cancelAnimationFrame(preload);}
    if(!root.isConnected){render?.dispose();return;}
    const {model,animal,item,detail}=Meadow;
    const signs=document.createElement('div');signs.className='wo-signs';root.append(signs);
    const emoji=s=>cached(s,()=>WorldArt.symbol(s));
    const px=x=>x*z+ox,py=y=>y*z+oy;
    function pin(id,text,x,y,cls='',action){
      let n=pins.get(id);
      if(!n){
        n=document.createElement(action?'button':'span');n.className='wo-pin '+cls;n.dataset.spot=id;
        if(action){n.type='button';n.onclick=action;}
        (cls==='person'?root:signs).append(n);pins.set(id,n);
      }
      if(n.hidden)n.hidden=false;n.used=true;if(n.textContent!==text)n.textContent=text;
      // All stationary shop signs pan in one compositor layer.
      const dx=cls==='person'?px(x):x*z,dy=cls==='person'?py(y):y*z;
      if(n.dx===dx&&n.dy===dy)return;
      n.dx=dx;n.dy=dy;
      n.style.transform=`translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px) translate(-50%,-50%)`;
    }
    function dress(){
      const pair=api.pair(),key=Wardrobe.outfitKey+roles.map(r=>pair[r].pose.split('-')[0]).join('/');
      if(key===artKey)return;
      artKey=key;
      actors.forEach(a=>{
        const id=pair[a.role].pose.split('-')[0];
        Wardrobe.duet(id,a.p,still).then(sprite=>{
          if(!disposed&&key===artKey){a.art=sprite.canvas;a.animate=sprite.draw;}
        }).catch(()=>{artKey='';});
      });
    }
    function move(point,arrival){
      overview=false;follow=true;const a=actors[me];a.until=0;route(a,point);
      travel=arrival;target=a.steps.at(-1);api.publish([...target,0]);
    }
    function visit(key,i){
      const place=places.find(p=>p[0]===key);
      const landscape=Meadow.landscapes[key];
      if(landscape!==undefined&&key!=='farm')Meadow.sheet(Meadow.backdrop(landscape)).catch(()=>{});
      if(key==='plot')return move([plots[i][0],plots[i][1]+16],()=>api.visit(key,i));
      if(place)move([key==='pen'?343:place[2],place[3]+(place[5]??48)],()=>api.visit(key));
    }
    function go(i){move([districts[i][1],districts[i][2]]);}
    function active(p){const t=api.pair().trails?.[roles[p]];return t&&api.now()-t[3]<75000?t:null;}
    function meet(){
      const trail=active(1-me);
      if(!trail)return api.visit('invite');
      move([trail[0]+(trail[0]>2000?-84:84),trail[1]],()=>wave(1));
    }
    const duration=kind=>Meadow.cue(kind)?.[1]??(kind===5?12000:3000);
    function wave(kind){
      const a=actors[me];a.gesture=kind;a.until=api.now()+duration(kind);
      api.publish([...(a.steps.at(-1)||a.xy).map(Math.round),kind]);
    }
    function update(dt){
      const other=actors[1-me],trail=active(other.p);
      if(trail&&peerKey!==trail.join(':')){
        if(!peerKey){other.xy=trail.slice(0,2);other.steps=[];}
        else if(dist(other.steps.at(-1)||other.xy,trail)>.1)route(other,trail);
        peerKey=trail.join(':');other.gesture=trail[2];other.until=trail[3]+duration(trail[2]);
      }else if(!trail&&peerKey){peerKey='';other.steps=[];}
      for(const a of actors)advance(a,still?Infinity:dt);
      const own=actors[me];
      if(!root.inert&&!own.steps.length&&target){target=null;const done=travel;travel=null;done?.();}
      const previous=cam,oldZoom=z;
      if(follow)cam=own.xy.slice();
      settling=false;
      if(overview){cam=[1080,720];z=Math.min(w/2160,h/1440);}
      else{
        z=Math.max(w/2160,h/1440,Math.min(w/640,h/760)*zoom);
        cam[0]=clamp(cam[0],w/z/2,2160-w/z/2);cam[1]=clamp(cam[1],h/z/2,1440-h/z/2);
        if(follow&&!still&&z===oldZoom&&!root.inert&&dist(previous,cam)>.3){
          // A short time-based follow smooths grid corners without changing
          // the actual path, touch coordinates or arrival time.
          const lag=Math.exp(-dt/62);
          cam=cam.map((v,i)=>v+(previous[i]-v)*lag);settling=true;
        }
      }
      ox=w/2-cam[0]*z;oy=h/2-cam[1]*z;
      const free=api.freeHeight();
      if(free&&follow&&!overview)oy=clamp(free*.58-cam[1]*z,h-1440*z-(api.fishing()?h*.48:0),0);
    }
    const grove=[];
    for(let i=0;i<54;i++)grove.push([i%27*84+(i<27?0:38),i<27?140+i%3*18:219+i%4*10,142+i%4*12,i%4===0?1:2]);
    for(const x of [23,657,1430,2140])for(let i=0;i<8;i++)if(i!==3&&i!==4&&!((x===657||x===23)&&i>=5))grove.push([x+(i%2)*20,294+i*94,114+i%3*17,i%3]);
    for(const x of [232,1264,1340,1530,1960,2060])grove.push([x,980+Math.sin(x)*21,125,Math.floor(x/23)%3]);
    const visible=(x,y,size)=>px(x+size/2)>-2&&px(x-size/2)<w+2&&py(y)>-2&&py(y-size)<h+2;
    function frame(t){
      if(disposed)return;
      raf=requestAnimationFrame(frame);
      if(api.inside()||document.hidden){stamp=0;return;}
      // Follow the display clock during movement, including the other player.
      // Only throttle the idle map and scenery behind an open sheet.
      const moving=viewChanged||settling||actors.some(a=>a.steps.length);
      if(stamp&&t-stamp<(root.inert?60:moving?0:still?95:31))return;
      if(api.covered()){stamp=0;return;}
      w=root.clientWidth;h=root.clientHeight;if(!w||!h)return;
      const elapsed=stamp&&wasMoving&&moving&&!root.inert?t-stamp:0;
      wasMoving=moving&&!root.inert;
      viewChanged=false;
      const now=api.now(),world=api.state(),sky=api.sky(),snow=sky==='snow';
      season=Homestead.season(now);
      update(stamp?Math.min(65,t-stamp):16);stamp=t;dress();if(disposed)return;
      if(still)t=0;
      const pan=`translate3d(${ox.toFixed(2)}px,${oy.toFixed(2)}px,0)`;
      if(signs.position!==pan)signs.style.transform=signs.position=pan;
      render.start(w,h,elapsed);const draw=[],built=n=>Homestead.has(world,n);
      for(const n of pins.values())n.used=false;
      function add(src,x,y,width,height=width,depth=y,flip=false,alpha=1){
        if(visible(x,y,Math.max(width,height)))draw.push({depth,args:[src,px(x),py(y),width*z,height*z,flip,alpha]});
      }
      if(py(0)>0)render.sprite(cached('sky',()=>WorldArt.horizon(false)),w/2,py(0)+1,w,py(0)+1);
      if(py(1440)<h)render.sprite(cached('ocean',()=>WorldArt.horizon(true)),w/2,h,w,h-py(1440)+1);
      // Look a few steps ahead. A new column can expose three tiles in
      // the same frame, so prepare at most one just outside the leading edge.
      const ahead=follow&&!overview&&actors[me].steps[0];
      const lookX=ahead?110*Math.sign(ahead[0]-cam[0]):0;
      const lookY=ahead?110*Math.sign(ahead[1]-cam[1]):0;
      let prepared=false;
      for(let x=0;x<2160;x+=540)for(let y=0;y<1440;y+=480){
        const left=px(x),top=py(y),right=px(x+540),bottom=py(y+480);
        if(left>w||top>h||right<0||bottom<0){
          if(ahead&&!prepared&&left<w+lookX&&right>lookX&&top<h+lookY&&bottom>lookY&&!cache.has(tileKey(x,y,snow))){
            render.warm(ground(x,y,snow));prepared=true;
          }
          continue;
        }
        const tile=ground(x,y,snow);
        render.sprite(tile,px(x+270),py(y+480),540*z+1,480*z+1);
      }
      for(const [x,y,size,i] of grove){
        if(!visible(x,y,size*1.2))continue;
        const behind=actors.some(a=>(a.p===me||peerKey)&&Math.abs(a.xy[0]-x)<size*.55&&a.xy[1]<y&&a.xy[1]>y-size);
        add(snow?detail(7):i===2?model('oak'):detail(i===1?8:9),x,y,size,size*1.06,y,false,behind ? .38 : 1);
      }
      for(const [x,y] of [[880,496],[1190,490],[1382,845],[1527,407],[1875,392],[1970,662],[102,899],[547,899],[914,1100]])if(visible(x,y,107))add(detail(y>1050?11:x%2?4:10),x,y,107,88);
      for(const x of [271,638,1447,1846,2036])if(visible(x,1139,104))add(detail(11),x,1135+Math.sin(t/750+x)*4,94,88,1);
      for(const x of [665,1420,1675,1910])for(const y of [538,693])if(visible(x,y,91))add(detail(5),x,y,80,91);
      for(const x of [883,1278])add(detail(6),x,574,86,78,574,x===883);
      if(built('花篱'))for(let x=705;x<1420;x+=122)if(Math.abs(x-1080)>125)add(model('fence'),x,864,130,120);
      if(built('玻璃温室'))add(model('glass'),147,938,119);
      const urgent=api.priority();
      for(const [key,label,x,y,width] of places){
        if(!visible(x,y,width*1.3))continue;
        const exists=key==='bee'?built('小蜂箱'):key==='swing'||key==='spring'?built(label):true;
        if(key==='bee')add(animal(6),x+Math.sin(t/500)*36,y-(exists?83:48)+Math.cos(t/300)*9,50,48,500,Math.cos(t/500)>0);
        if(!exists){
          if(!overview)pin(key,'＋ '+label,x,y-15,'site',()=>api.preview(key));continue;
        }
        const cell=key==='farm'&&built('风车磨坊')?'mill':key;
        const size=key==='tree'?Math.min(213,146+world.tree.reduce((a,b)=>a+b)*4):width;
        const img=Meadow.facade(key)||model(cell);
        if(key!=='fish'&&key!=='tree'){
          if(sky==='rain')add(cached('puddle',()=>WorldArt.paper(94,24,(b,o)=>{o(47,12,45,10,'#83c9ccbb');o(40,10,25,4,null,'#edfffb',2);})),x+54,y+17,75,20,y-10);
          if(sky==='night')add(cached('light',()=>WorldArt.paper(86,80,(b,o)=>{for(let r=40;r>1;r-=6)o(43,40,r,r,'#ffcd552c');})),x+size*.17,y-size*.18,54,54,y);
          if(snow)add(cached('eaves',()=>WorldArt.paper(94,18,(b,o)=>{for(let n=0;n<7;n++)o(12+12*n,9,11,5+n%4,'#f5ffff');})),x,y-size*.73,size*.48,size*.09,y);
        }
        if(key==='fish')add(img,x+172,y+Math.sin(t/560)*5,146,155);
        else add(img,x,y,size,size*img.height/img.width,y-9);
        if(!overview&&z>.37)pin(key,(urgent?.key===key?urgent.icon+' ':'')+label,x,key==='fish'?y-198:y-size*.91,'shop',()=>api.preview(key));
      }
      plots.forEach(([x,y],i)=>{
        if(!visible(x,y,160))return;
        const f=world.plots[i];add(WorldArt.soil(f,snow),x,y,154,116,1);
        if(f){
          const mature=f.ready<=now,stage=mature?3:now-f.at>(f.ready-f.at)/2?2:1;
          for(const n of [-1,0,1])add(WorldArt.crop(f.crop,stage),x+n*40,y-42+Math.sin(t/500+i+n)*2,stage*12+25,stage*12+25,2);
          if(!overview&&z>.37)pin('plot'+i,(world.plan?.plot===i&&!world.plan.done?'⚑ ':'')+(mature?'收获':f.water===null?'浇水':Math.ceil((f.ready-now)/1000)+'s'),x,y-93,'grow',()=>field(i));
        }
      });
      for(let i=0;i<3;i++){
        if(!visible(433+i*76,475,142))continue;
        const frame=Meadow.gait(i,t,world.pens[i],now),size=[61,91,63][i];
        const x=433+i*76+10*Math.sin(t/1800+i),y=466+Math.sin(t/900+i)*5;
        add(animal(i,frame),x,y-(frame===1?6:0),size,size,y,Math.cos(t/1800+i)>0);
        if(world.pens[i]&&world.pens[i]<=now)add(item(Homestead.animals[i][2]),x,y-size*.8,32,32,y+1);
      }
      for(let i=0;i<14;i++){
        if(!visible(145+i*147,1342,180))continue;
        const x=145+i*147+Math.sin(t/1670+i*4)*54,y=1300+42*Math.cos(i+t/1400);
        add(animal(i%4?3:i%8?4:5),x,y,62+Math.sin(t/180+i)*4,53,1,Math.cos(t/1670+i*4)>0,.84);
      }
      if(target)add(emoji('📍'),target[0],target[1]-7,43,43,3);
      const apart=peerKey?dist(actors[0].xy,actors[1].xy):Infinity;
      for(const a of actors){
        if(a.p!==me&&!peerKey)continue;
        const [x,y]=a.xy,walking=a.steps.length>0;
        // The outfit already has a complete still. Stagger the first two
        // animation updates instead of warping both during texture upload.
        if(a.animate&&visible(x,y,145)&&t-(a.last??=t+a.p*41)>82){a.animate(t);render.refresh(a.art);a.last=t;}
        const greeting=a.until>now&&a.gesture;
        const stride=walking?(1-Math.cos(a.stride*Math.PI/48))*.5*Math.min(1,a.remaining/35):0;
        const bounce=greeting?Math.abs(Math.sin(t/147))*(greeting>=10?5:12):Math.sin(t/480)*2+stride*10;
        const offset=(a.p?1:-1)*Math.max(0,(74-apart)/2);
        if(greeting===5&&built('双人秋千')&&dist(a.xy,[1100,895])<80){
          const lift=Math.sin((still?0:now)/290)*11;
          add(a.art,1100+(a.p?32:-32),821-lift,82,82,850,a.p===1);
          add(emoji('💗'),1100,739-lift,39,39,851);
          continue;
        }
        add(cached('shadow',()=>WorldArt.paper(100,25,(b,o)=>o(50,13,48,11,'#63442747'))),x+offset,y+6,88,20,y-1);
        add(a.art,x+offset,y+8-bounce,122-stride*2,122+stride*2,y,a.flip);
        const cue=Meadow.cue(greeting);
        if(cue){
          const d=still?0:Math.abs(Math.sin(t/145));
          add(item(cue[3]),x+offset+(a.flip?-57:57),y-24-d*21,51,51,y+2,a.flip);
          if(!overview)pin('work'+a.p,cue[2]+'…',x+offset,y-129,'person');
        }
        const line=world.lines[a.p];
        if(line&&y>1090&&Homestead.bite(line,now)!=='gone'){
          const dip=Homestead.bite(line,now)==='bite'?10:0;
          add(cached('rod',WorldArt.rod),x+offset+(a.p?86:-86),y+80+dip+Math.sin(t/270)*4,140,168,y+1,!a.p);
        }
        if(greeting&&greeting<5)add(emoji(['','💗','👋','🌸','🎵'][greeting]),x+offset+26,y-112-bounce,45,45,y+1);
        if(!overview&&!cue&&greeting!==5&&visible(x,y,140))pin(a.role,a.p===me?'我':api.pair()[a.role].name,x+offset,y+21,'person');
        if(overview&&a.p===me)pin(a.role,'我',x+offset,y-135,'person');
      }
      if(overview)districts.forEach(([name,x,y],i)=>pin('region'+i,name,x,y+130,'region',()=>go(i)));
      for(const n of pins.values())if(!n.used&&!n.hidden)n.hidden=true;
      draw.sort((a,b)=>a.depth-b.depth);for(const n of draw)render.sprite(...n.args);render.finish();
      api.locate(district(actors[me].xy),peerKey?district(actors[1-me].xy):-1,overview);
    }
    function field(i){api.preview('plot',i);}
    function tap(x,y){
      const at=[(x-ox)/z,(y-oy)/z];
      if(overview){if(at[0]>=0&&at[1]>=0&&at[0]<=2160&&at[1]<=1440)move(at);return;}
      const spot=places.find(([, ,a,b,size])=>Math.abs(at[0]-a)<size*.45&&at[1]<=b&&at[1]>=b-size*.92);
      if(spot)return api.preview(spot[0]);
      if(at[1]>410&&at[1]<474&&at[0]>380&&at[0]<624)return api.preview('pen');
      const plot=plots.findIndex(([a,b])=>Math.abs(at[0]-a)<78&&at[1]<b&&at[1]>b-118);
      if(plot!==-1)return field(plot);
      if(at[1]>WorldArt.coast(at[0]))return api.preview('fish');
      move(at);
    }
    function scale(n){viewChanged=true;overview=false;zoom=clamp(zoom*n,.75,1.7);}
    let down,dragged=false;
    root.onpointerdown=e=>{
      if(e.target.closest('button'))return;
      root.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);
      down=[e.clientX,e.clientY];dragged=fingers.size>1;
    };
    root.onpointermove=e=>{
      if(!fingers.has(e.pointerId))return;
      const last=fingers.get(e.pointerId),pt=[e.clientX,e.clientY],before=[...fingers.values()];fingers.set(e.pointerId,pt);
      if(!dragged&&dist(pt,down)<6)return;
      dragged=true;
      if(fingers.size===2){scale(dist(...fingers.values())/Math.max(1,dist(...before)));return;}
      if(!overview){viewChanged=true;follow=false;cam=cam.map((v,i)=>v-(pt[i]-last[i])/z);}
    };
    root.onpointercancel=e=>{fingers.delete(e.pointerId);dragged=true;};
    root.onpointerup=e=>{
      if(!fingers.delete(e.pointerId)||dragged)return;
      const b=root.getBoundingClientRect();tap(e.clientX-b.left,e.clientY-b.top);
    };
    root.onwheel=e=>{e.preventDefault();scale(e.deltaY<0?1.1:.9);};
    raf=requestAnimationFrame(frame);
    if(api.restore){const r=api.restore;cam=r.cam;zoom=r.zoom;follow=r.follow;overview=r.overview;actors[me].xy=r.xy;}
    api.publish([...actors[me].xy.map(Math.round),0]);
    return {visit,meet,go,wave,scale,overview(){viewChanged=true;overview=!overview;follow=true;},center(){viewChanged=true;follow=true;overview=false;zoom=1;},
      snapshot:()=>({cam:cam.slice(),zoom,follow,overview,xy:actors[me].xy.slice()}),art(p=me){dress();return actors[p].art;},cancelArrival(){travel=null;},
      pulse(){const a=actors[me];api.publish([...(a.steps.at(-1)||a.xy).map(Math.round),a.until>api.now()?a.gesture:0]);},
      dispose(){disposed=true;cancelAnimationFrame(raf);render.dispose();cache.clear();}};
  }
  return {mount,districts,district,places};
})();
