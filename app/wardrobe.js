// One registration per pose, regardless of how many pieces are in the closet.
// [hat pivot x/y, angle, scale, badge x/y, visible cloth contour]. Units: 288px.
const Wardrobe=(()=>{
  const rig={
    'pig-idle':[146,53,0,1,145,179,'M94 155Q146 178 196 155L195 190Q145 207 94 190Z'],
    'pig-work':[138,87,-3,1,151,189,'M75 178Q123 193 165 181L153 209Q136 185 110 192L80 187Z'],
    'pig-game':[145,52,0,.85,144,201,'M91 185Q106 208 134 193L156 193Q180 209 195 183L198 202Q169 228 97 209Z'],
    'pig-calligraphy':[139,77,0,1,138,198,'M101 177Q149 189 184 178L186 198Q156 191 155 218H111Z'],
    'pig-school':[152,53,-6,1,171,171,'M141 155Q176 157 196 145Q186 169 200 180L154 193L136 182Z'],
    'pig-sleep':[143,68,-6,1,164,192,'M86 201Q88 181 110 172L138 161L175 154Q197 172 213 154Q257 193 232 214Q85 241 86 201Z'],
    'pig-eat':[145,42,1,.89,110,167,'M103 146L136 151Q108 162 116 191L87 187Z'],
    'pig-cook':[104,70,-12,.65,139,171,'M110 155Q139 166 167 156L159 183L120 181Z'],
    'tusong-idle':[161,71,-7,1,178,187,'M140 174Q176 181 211 165Q207 187 178 205Z'],
    'tusong-work':[155,105,-7,1,133,190,'M110 184L155 192Q131 192 126 212L102 216Z'],
    'tusong-game':[153,69,2,.88,114,185,'M97 169L124 173Q110 198 127 214L100 212Z'],
    'tusong-calligraphy':[153,84,1,1,151,202,'M117 183Q157 194 190 184L151 216Z'],
    'tusong-school':[161,60,-8,.95,181,164,'M148 149Q188 155 213 141L189 181Z'],
    'tusong-sleep':[132,66,-9,1,161,199,'M85 210Q89 179 117 174Q148 184 168 171L193 175Q213 172 212 165Q251 178 242 211Q231 232 94 222Z'],
    'tusong-eat':[152,56,-6,.95,130,185,'M117 158L151 159Q126 180 132 197L107 203Z'],
    'tusong-cook':[107,65,-12,.62,162,170,'M134 156L188 155L187 185L139 184Z'],

    'cat-idle':[136,99,-4,1,133,197,'M78 190Q134 207 197 190L189 199Q144 194 133 215Q121 195 78 201Z'],
    'cat-work':[151,88,-4,1,118,187,'M85 172Q116 185 152 179L145 192Q119 185 111 208L92 202L85 222Q48 223 66 201Z'],
    'cat-game':[136,51,-4,.82,92,179,'M82 159Q96 169 107 168Q91 173 98 191L112 198Q95 201 92 222Q59 213 82 159Z'],
    'samoyed-idle':[125,51,-13,1,155,173,'M108 156Q151 163 194 141Q205 160 201 192L176 193L167 190L145 190L132 199L117 195Q96 180 84 199Q76 181 108 156Z'],
    'samoyed-school':[151,42,-15,.82,186,154,'M144 140Q188 144 217 130Q217 152 192 174Z'],
    'samoyed-calligraphy':[145,67,4,1,144,191,'M110 171Q145 183 187 170Q205 185 206 206Q180 193 159 222L126 222Z'],
    'cat-sleep':[109,77,-14,.96,191,202,'M99 212Q102 199 116 189L130 181Q162 190 162 162Q233 116 257 190Q268 220 229 220Q87 236 99 212Z'],
    'samoyed-sleep':[98,68,-12,1,182,197,'M97 213Q99 196 119 183L126 176Q160 185 161 152Q233 118 257 195Q266 224 225 221Q95 232 97 213Z'],
    'cat-eat':[138,39,1,.86,137,213,'M115 205Q139 212 157 204L152 224H119Z'],
    'samoyed-eat':[140,45,-1,.87,176,156,'M165 152L198 145L196 170L181 164Z'],
    'cat-cook':[97,61,-18,.66,134,165,'M101 150Q131 160 167 154L154 181L110 176Z'],
    'samoyed-cook':[96,62,-18,.66,128,164,'M99 148Q132 159 163 152L148 180L108 175Z'],
    'cat-bath':[166,60,12,.65,146,202,'M54 176Q144 195 232 176L221 206Q214 229 161 228H118Q61 230 54 176Z'],
    'samoyed-bath':[169,61,10,.65,135,145,'M105 134Q136 140 165 134Q153 158 135 162Q119 157 105 134Z'],
    'cat-toilet':[110,41,0,.88,102,143,'M76 133Q103 148 131 133L130 156Q104 169 77 156Z'],
    'samoyed-toilet':[104,40,0,.86,102,144,'M76 133Q103 148 131 133L130 156Q104 169 77 156Z']
  };
  for(const pet of ['pig','tusong']){
    rig[pet+'-bath']=[177,70,12,.65,...rig['cat-bath'].slice(4)];
    rig[pet+'-toilet']=[118,46,0,.86,103,152,'M70 140Q97 158 137 140L136 165Q106 180 70 164Z'];
  }
  // Shared body contours leave the camera, chopsticks and book in front.
  for(const [pet,dx,dy,angle] of [['cat',0,-5,1],['samoyed',-6,0,-8],['tusong',-2,4,-5],['pig',0,-1,0]]){
    rig[pet+'-outing']=[111+dx,69+dy,angle-6,.83,142,171,
      'M72 156Q109 174 156 158L152 184L157 203L141 206L144 182L127 172L86 169L77 184L78 200L71 197Z'];
    rig[pet+'-hotpot']=[148+dx,52+dy,angle+4,.84,154,156,
      'M93 141Q145 161 195 142L185 160L166 166L130 164L128 146L109 148Z'];
    rig[pet+'-lesson']=[142+dx,58+dy,angle-3,.84,144,162,
      'M106 149Q142 166 191 146L184 166Q162 167 145 173Q128 168 112 168Z'];
    // Keep the props above the costume: trace around paws, bag handles,
    // commuter's phone, the plush and the mug instead of painting over them.
    rig[pet+'-chores']=[150+dx,59+dy,angle-6,.84,149,178,
      'M110 152Q149 165 184 151Q173 168 192 179L197 204Q154 217 106 205L104 180Q117 169 110 152Z'];
    rig[pet+'-miss']=[147+dx,62+dy,angle+8,.84,150,214,
      'M94 162L101 148L108 151L101 161ZM182 155L190 161L184 163ZM122 199L143 220L166 199L168 206L157 215L131 215L120 206Z'];
    rig[pet+'-shopping']=[141+dx,55+dy,angle-3,.84,144,178,
      'M101 146Q144 165 187 147L194 167L184 170L181 207Q140 217 106 207L103 171L95 169Z'];
    rig[pet+'-drowsy']=[122+dx,79+dy,angle-13,.82,143,183,
      'M116 176Q153 174 183 154L187 169Q161 161 153 188L128 188Q128 180 116 176Z'];
    rig[pet+'-subway']=[142+dx,64+dy,angle+4,.83,141,181,
      'M99 153Q130 165 164 159L155 165Q151 185 188 169L187 188L181 205Q154 215 124 209L123 173L95 171Z'];
    rig[pet+'-workout']=[141+dx,55+dy,angle-3,.84,144,178,
      'M106 148Q144 166 182 148L187 181L191 204Q144 218 97 204L101 181Z'];
    rig[pet+'-cold']=[141+dx,58+dy,angle-3,.84,101,179,
      'M93 165Q103 169 119 171Q99 174 101 192L90 195ZM168 172L183 169L191 192L189 193Q184 175 168 172Z'];
  }
  const palettes=[null,['#ff98a2','#ffdfcc','#90c98d'],['#7fc9e7','#d7f6ff','#ff866a'],['#b6a1ed','#ffedce','#ffca5e'],['#85d9bd','#dcf6d8','#ffcd54']];
  const ink='#654336',cream='#fff9e9';
  function costume(c,id,[head,body,fx],t=0,onlyFx=false,landmarks){
    if(head>=5||body>=5||fx>=5)ThemeSkins.layers(c,id,[head,body,fx],rig[id],t,onlyFx,landmarks);
    const [x,y,angle,s,bx,by,path]=rig[id];
    c.lineJoin=c.lineCap='round';
    function paint(p,color,w=3,stroke=ink){
      if(typeof p==='string')p=new Path2D(p);
      if(color){c.fillStyle=color;c.fill(p)}
      if(w){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p)}
    }
    function oval(x,y,w,h,f,l=0){const p=new Path2D();p.ellipse(x,y,w,h,0,0,7);paint(p,f,l)}
    function badge(i,x,y,size){
      c.save();c.translate(x,y);c.scale(size,size);
      if(i===1){
        paint('M0 12C-25 -3 -9 -15 0 -7C10 -16 24 -2 0 12Z','#ff647c',2);
        paint('M-8 -8L0 -13L8 -8L0 -4Z','#91c877',1.8);
        oval(-4,0,1.6,2,cream);oval(3,3,1.6,2,cream);
      }else if(i===2){
        paint('M0 10Q-16 3 -12 -5Q-9 -13 0 -6Q10 -14 13 -5Q15 3 0 10Z','#ff8a7f',2);
        oval(-6,-4,2,1.5,cream);
      }else paint('M0 -13L4 -5L13 -4L7 3L8 12L0 8L-9 12L-7 3L-13 -4L-4 -5Z','#ffd363',2);
      c.restore();
    }
    if(body&&body<5&&!onlyFx){
      const [main,light,trim]=palettes[body],shape=new Path2D(path);
      c.save();c.clip(shape);paint(shape,main,0);
      if(body===1){
        c.fillStyle='#fff5dd66';
        for(let i=0;i<288;i+=17){c.fillRect(i,0,7,288);c.fillRect(0,i,288,7)}
      }else if(body===2||body===4){
        for(let i=0;i<300;i+=14)paint(`M0 ${i}q148 25 288 -11`,null,4,light);
      }else{
        for(let i=0;i<290;i+=18)for(let j=110;j<245;j+=16)oval(i+(j%32?6:0),j,2,2,light);
      }
      paint(shape,null,10,'#6c384526');c.restore();paint(shape,null,3.2);
      const covered=/-(miss|drowsy|cold)$/.test(id);
      if(body===2&&!covered){
        c.save();c.translate(bx,by);paint('M0 0Q-23 -14 -18 6L-14 9L0 3L14 9Q24 -12 0 0Z',trim,2);c.restore();
      }
      if(!covered)badge(body,bx,by,id.endsWith('sleep')?1.15:.78);
    }
    if(head&&head<5&&!onlyFx){
      c.save();if(ThemeSkins.full(id,body))c.translate(144,69);else c.translate(x,y);c.rotate(angle*Math.PI/180);c.scale(s,s);
      const [main,light,trim]=palettes[head===4?1:head];
      if(head===3){
        for(const sign of [-1,1]){
          c.save();c.scale(sign,1);paint('M4 -12C1 -50 36 -51 22 -12Z',cream,3.4);
          paint('M10 -15Q15 -37 20 -33Q24 -29 16 -15Z','#ffbfbc',0);c.restore();
        }
        paint('M-39 2C-39 -24 36 -29 39 2Q0 16 -39 2Z',main,3.7);
        paint('M-31 0Q0 8 30 0',null,3,light);badge(3,0,-4,.95);
      }else if(head===2){
        paint('M-36 -6C-65 -33 58 -39 35 -6L30 4H-29Z',cream,3.7);
        paint('M-34 -9Q0 -3 34 -9L31 4Q0 13 -31 4Z',main,3);
        paint('M-6 -18Q0 -22 6 -18',null,4,main);badge(2,1,-2,.82);
      }else{
        paint('M-39 -2C-47 -30 28 -41 40 -9Q44 9 7 9Q-34 11 -39 -2Z',head===4?'#fa6e76':main,3.6);
        paint('M-34 0Q0 7 34 -3Q34 16 -31 10Z',light,2.6);
        paint('M-18 -23Q-10 -34 -4 -29Q0 -38 7 -30Q16 -34 22 -24L8 -23L4 -18L-3 -22L-12 -18Z',trim,2.8);
        for(const [u,v] of [[-25,-11],[-11,-7],[7,-11],[22,-9]])oval(u,v,2,3,cream);
      }
      c.restore();
    }
    if(fx&&fx<5&&onlyFx){
      for(let i=0;i<3;i++)badge(fx,[35,244,54][i], [111,87,64][i]+6*Math.sin(t+i*2),.55+.19*Math.cos(t+i));
    }
  }
  // Bilinear interpolation of a 25 x 25 inverse displacement field. Each vertex
  // is in eighths of a pixel. Cloth and fur are sampled together, never on two clocks.
  function warp(src,out,grid,index){
    const start=6+index*1250;
    for(let y=0;y<288;y++){
      const v=(y%12)/12,base=start+Math.floor(y/12)*50;
      const delta=i=>(grid[i]*(1-v)+grid[i+50]*v)/8;
      let dx=delta(base),dy=delta(base+1);
      for(let x=0;x<288;x+=12){
        const j=base+x/6+2,nx=delta(j),ny=delta(j+1);
        for(let k=0;k<12;k++){
          const u=k/12,px=Math.round(x+k-dx-(nx-dx)*u),py=Math.round(y-dy-(ny-dy)*u);
          out[y*288+x+k]=px<0||py<0||px>=288||py>=288?0:src[py*288+px];
        }
        dx=nx;dy=ny;
      }
    }
  }
  // The stock warp fades near the edge of the fur. A hood extends beyond it,
  // so extrapolate the eye line's rotation into that region. Blend back into
  // the original grid at the jaw to keep paw and prop motion independent.
  function hoodMotion(id,body,data){
    const source=new Int8Array(data.buffer);
    if(!data[2])return source; // sleeping: the ears twitch, the head does not turn
    const [lx,ly]=ThemeSkins.eye(id,body,data[2],data[3]);
    const [rx,ry]=ThemeSkins.eye(id,body,data[4],data[5]);
    const cx=(lx+rx)/2,cy=(ly+ry)/2,dx=rx-lx,dy=ry-ly;
    const grid=source.slice();
    const clamp=v=>Math.max(-127,Math.min(127,Math.round(v)));
    for(let frame=0;frame<data[1];frame++){
      const start=6+frame*1250;
      function sample(x,y,axis){
        const col=Math.floor(x/12),row=Math.floor(y/12),u=x/12-col,v=y/12-row;
        const i=start+2*(row*25+col)+axis;
        return (source[i]*(1-u)+source[i+2]*u)*(1-v)+(source[i+50]*(1-u)+source[i+52]*u)*v;
      }
      const ax=sample(lx,ly,0),ay=sample(lx,ly,1),bx=sample(rx,ry,0),by=sample(rx,ry,1);
      const turn=((by-ay)*dx-(bx-ax)*dy)/(dx*dx+dy*dy);
      for(let y=0;y<=cy+42;y+=12)for(let x=0;x<=288;x+=12){
        const i=start+2*(y/12*25+x/12);
        const amount=Math.max(0,Math.min(1,(cy+42-y)/38,(119-Math.abs(x-cx))/24));
        grid[i]=clamp(source[i]*(1-amount)+amount*((ax+bx)/2-turn*(y-cy)));
        grid[i+1]=clamp(source[i+1]*(1-amount)+amount*((ay+by)/2+turn*(x-cx)));
      }
    }
    return grid;
  }
  const grids=new Map();
  function motion(id){
    if(!grids.has(id))grids.set(id,fetch(`motion/${id}.rig`).then(async r=>{
      const g=new Uint8Array(await r.arrayBuffer());
      if(!r.ok||g[0]!==1||!g[1]||g.length!==6+1250*g[1])throw Error(id);
      return g;
    }).catch(()=>{grids.delete(id);return null}));
    return grids.get(id);
  }
  const active=new Map(),keys=new WeakMap();
  // A modal leaves the room laid out beneath it. A layout box alone does
  // not mean a sprite is visible (especially when writing a chat message).
  function visible(node){
    if(document.hidden||!node?.isConnected||document.querySelector('dialog[open]')&&!node.closest('dialog[open]'))return false;
    const r=node.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.bottom>=0&&r.top<innerHeight&&r.right>=0&&r.left<innerWidth;
  }
  let timer;
  function tick(){
    const now=performance.now();
    for(const [img,draw] of active){
      if(!img.isConnected)active.delete(img);
      else if(visible(img.nextElementSibling))draw(now);
    }
    if(!active.size){clearInterval(timer);timer=null}
  }
  // Build the complete sprite off screen. The caller decides when to swap it in.
  async function compose(id,look,still,together=false){
    const art=new Image();art.src=`light/${id}.webp`;
    // Only the hood needs the rig header for paused action previews. Idle
    // thumbnails use their source eye line and never wait on animation data.
    const track=look[0]===7&&!id.endsWith('-idle');
    const pending=(still&&!track)||location.protocol==='file:'?null:motion(id);
    await art.decode();
    const landmarks=track?await pending:null;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=288;
    canvas.className='dressed';canvas.setAttribute('aria-hidden','true');
    const c=canvas.getContext('2d',{willReadFrequently:true});
    ThemeSkins.base(c,art,id,look[1]);costume(c,id,look,0,false,landmarks);
    // In a duet the inner edge of each sprite crosses the partner's face.
    // Keep the costume's floating accents on the outer edge only, before mirroring.
    function accents(t){
      if(together){
        c.save();c.beginPath();c.rect(id==='cat-idle'?144:0,0,144,288);c.clip();
      }
      costume(c,id,look,t,true);
      if(together)c.restore();
    }
    const sprite={canvas};
    if(still||!pending){accents(0);return sprite}
    const src=c.getImageData(0,0,288,288);
    accents(0);
    // The optional rig can arrive late. Keep the dressed still until that frame.
    let data,draw;
    pending.then(grid=>{data=grid});
    sprite.draw=now=>{
      if(!data)return;
      draw??=animate(c,id,look,data,src,accents);
      draw(now);
    };
    return sprite;
  }
  function animate(c,id,look,data,base,accents){
    const src=new Uint32Array(base.data.buffer);
    const grid=look[0]===7?hoodMotion(id,look[1],data):new Int8Array(data.buffer);
    const result=c.createImageData(288,288),out=new Uint32Array(result.data.buffer);
    let blink=src;
    if(data[2]&&!id.endsWith('-drowsy')){
      c.putImageData(base,0,0);
      for(const i of [2,4]){
        const [x,y]=ThemeSkins.eye(id,look[1],data[i],data[i+1]);
        const radius=id.startsWith('pig-')?7:9;
        c.save();c.beginPath();c.ellipse(x,y,radius,10,0,0,7);c.clip();
        c.drawImage(c.canvas,x+radius,y-10,1,20,x-radius,y-10,radius*2,20);c.restore();
        c.beginPath();c.moveTo(x-6,y-1);c.quadraticCurveTo(x,y+4,x+6,y-1);c.strokeStyle=ink;c.lineWidth=3;c.stroke();
      }
      blink=new Uint32Array(c.getImageData(0,0,288,288).data.buffer);
    }
    let last=-1;
    return now=>{
      const i=Math.floor(now/83)%data[1];
      if(i===last)return;
      last=i;
      warp(i===data[1]-9||i===data[1]-8?blink:src,out,grid,i);
      c.putImageData(result,0,0);accents(i*2*Math.PI/data[1]);
    };
  }
  async function dress(img,id,look,still){
    const key=[id,...look,still].join(':');
    if(keys.get(img)===key)return;
    keys.set(img,key);
    let sprite;
    if(rig[id]&&look.some(Boolean)){
      try{sprite=await compose(id,look,still)}
      catch{if(keys.get(img)===key)keys.delete(img);return}
      if(!img.isConnected||keys.get(img)!==key)return;
    }
    active.delete(img);
    if(img.nextElementSibling?.classList.contains('dressed'))img.nextElementSibling.remove();
    img.classList.toggle('undercoat',!!sprite);
    if(!sprite)return;
    img.after(sprite.canvas);
    if(sprite.draw){
      active.set(img,sprite.draw);timer??=setInterval(tick,83);
    }
  }
  let looks=[[0,0,0],[0,0,0]],paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function refresh(){
    for(const img of document.querySelectorAll('#both-now img[data-motion],.wg-people img[data-motion],.house-actor img.pet-sprite')){
      const id=img.closest('.house-actor')?.dataset.pose||img.dataset.motion?.replace(/-(loop|still)$/,'');
      if(id)dress(img,id,looks[Number(!!img.closest('.pup,[data-person="dog"],.editor[data-role="dog"]'))],paused||!!img.dataset.motion?.endsWith('-still'));
    }
  }
  document.querySelector('#both-now').addEventListener('motionchange',e=>{paused=e.detail;refresh()});
  function sample(pet,i,look=[i,i,0]){
    const canvas=document.createElement('canvas'),art=new Image(),id=pet+'-idle';
    canvas.width=canvas.height=288;canvas.setAttribute('aria-hidden','true');
    art.onload=()=>{
      const c=canvas.getContext('2d');ThemeSkins.base(c,art,id,i);costume(c,id,look);
    };
    art.src=`light/${id}.webp`;return canvas;
  }
  return {warp,costume,sample,refresh,visible,update(l){looks=[0,1].map(p=>Living.look(l,p));refresh()},
    duet(pet,p,still){return compose(pet+'-idle',looks[p],still,true)},
    get outfitKey(){return looks.join(':')},
    preview(img,id,look){if(paused)img.src=`light/${id}.webp`;dress(img,id,look,paused)}};
})();
