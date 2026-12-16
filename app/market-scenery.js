// The same painting is used in the street, shop turntable and travel preview.
// Share one download per atlas, including retries, across every visible property.
const shopSheet=(()=>{
  const sheets=new Map();
  return name=>{
    const current=sheets.get(name);
    if(current)return current;
    const img=new Image();
    sheets.set(name,img);
    let attempt=0, timer;
    function request(){
      const dir=attempt===3?'market-art':'light';
      img.src=`${dir}/${name}.webp`+(attempt?'?retry='+attempt:'');
    }
    function retry(){
      clearTimeout(timer);
      if(img.naturalWidth)return;
      attempt=(attempt+1)%4;request();
    }
    img.onload=()=>{clearTimeout(timer);window.removeEventListener('online',retry)};
    img.onerror=()=>{
      if(attempt<3)timer=setTimeout(retry,[350,1100,2400][attempt]);
      else {
        // Keep current listeners alive through a network outage, but allow a
        // later visit to request a fresh sheet even without an online event.
        sheets.delete(name);
        setTimeout(()=>window.removeEventListener('online',retry),60000);
      }
    };
    window.addEventListener('online',retry,{once:true});
    request();return img;
  };
})();
function worldBuilding(t,level){
  const worldSheet=shopSheet('world-shops');
  const canvas=Tables.el('canvas','m-sprite');canvas.width=canvas.height=248;
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  function paint(){
    ctx.clearRect(0,0,248,248);
    const size=worldSheet.naturalWidth/5,base={sea:0,space:8,grove:16}[t.world];
    const part=(i,x,y,w)=>ctx.drawImage(worldSheet,i%5*size,Math.floor(i/5)*size,size,size,x,y,w,w);
    const annex=base+(t.building-base+1+t.art%6)%8;
    if(level>=3)part(annex,0,70,145);
    if(level>=4)part(base+(annex-base+2)%8,106,54,142);
    if(level===5)part(t.building,45,0,158);
    const w=[222,187,230,190,198,196][level];
    part(t.building,level===3?56:(248-w)/2,248-w,w);
    if(level===1||level>=4){
      ctx.fillStyle='#ffed91';ctx.strokeStyle='#9e5b35';ctx.lineWidth=3;
      for(const x of level===1?[44]:[24,223]){
        ctx.beginPath();ctx.moveTo(x,225);ctx.lineTo(x,174);ctx.stroke();
        ctx.beginPath();ctx.roundRect(x-12,160,24,31,12);ctx.fill();ctx.stroke();
      }
    }
    canvas.dispatchEvent(new Event('load'));
  }
  if(worldSheet.complete&&worldSheet.naturalWidth)paint();else {
    ctx.font='145px sans-serif';ctx.fillText('🏠',45,221);
    worldSheet.addEventListener('load',paint,{once:true});
  }
  return canvas;
}
function worldCard(world,id){
  const art=Tables.el('span','m-sprite m-postcards mw-card');
  const symbols={sea:[4,0,5,0,1,4,4,1,5,7,0,6,7,6,3,5],space:[10,8,12,13,9,11,15,13,14,8,14,12,10,8,13,15],grove:[23,16,17,18,20,17,22,18,16,20,17,19,20,16,22,21]};
  art.append(marketSprite('world-shops',symbols[world][id%16]));return art;
}

// Draw scenery once per world, never during animation. The road and verge tile
// every four plots; only the distant panorama uses the slower camera curve.
const marketScenery=(()=>{
  const cache=new Map();
  const repeat=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
  const url=svg=>`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 550" preserveAspectRatio="none">${svg}</svg>`)}")`;
  function build(world){
    const sea=world==='sea',space=world==='space';
    const [sky,light,ground,path,edge,shade]=sea?['#0889c6','#91f7ef','#54bfc1','#ffdda4','#efa977','#269ba9']:space?['#25215f','#b69bea','#71679e','#d8c8fb','#a993dd','#544783']:['#35938c','#fff49f','#93ce6d','#ffe4a4','#dbb775','#589859'];
    const fade=(id,a,b)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    const dot=(x,y,r,color)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
    const star=(x,y,k)=>`<path transform="translate(${x} ${y}) scale(${k})" d="M0 -13 Q1 -1 10 0 Q1 1 0 13 Q-1 1 -10 0 Q-1 -1 0 -13" fill="#fff6b7"/>`;
    let horizon='';
    if(sea){
      horizon+=repeat(9,i=>`<path d="M${i*133} 0 l-145 260 h${30+i%3*22} l105 -260" fill="white" opacity=".14"/>`);
      horizon+=repeat(24,i=>`<g transform="translate(${(i*157+44)%875} ${50+i*71%131}) scale(${.4+i%4*.17})"><path d="M0 0 Q13 -17 36 0 Q13 17 0 0 L-11 9 V-9Z" fill="${['#ff9161','#ffdc67','#328bc0'][i%3]}"/><path d="M10 -7 Q6 0 10 7" stroke="white" stroke-width="4" fill="none"/>${dot(26,-2,2,'#653659')}</g>`);
    }else if(space){
      horizon+=`<g transform="rotate(-18 295 120)">${dot(295,120,69,'#f0a57f')}<path d="M237 84 Q284 104 357 94 M231 132 Q277 148 357 137" fill="none" stroke="#ffdca3" stroke-width="14"/><path d="M228 105 C111 109 193 151 295 145 S468 105 362 105" stroke="#ffe6b3" stroke-width="10" fill="none"/></g>${dot(682,72,35,'#cd91df')}${dot(673,64,29,'#ffd1cf')}`;
      horizon+=repeat(4,i=>`<path d="M${150+183*i} 70l-95 48 82-48" fill="#ffffff9c"/>`);
    }else{
      horizon+=repeat(10,i=>`<path d="M${i*109} -5 q${i%2?90:-80} 85 20 242" fill="none" stroke="#467c61" stroke-width="${20+i%4*9}" opacity=".65"/>`);
      horizon+=repeat(48,i=>dot(i*19,i*31%62-15,36+i%3*12,['#348560','#58b554','#a5d65d'][i%3]));
      horizon+=repeat(7,i=>`<g transform="translate(${112*i+41} ${80+i*37%46})"><path d="M0 -140V0" stroke="#735a49" stroke-width="3"/>${dot(0,0,18,'#ffe87555')}${dot(0,0,11,'#ffd75c')}${dot(-2,-2,7,'#fff7a2')}</g>`);
    }
    horizon+=repeat(84,i=>i%7?dot(i*71%900,i*47%200,1+i%3,'#ffffff99'):star(i*71%900,i*47%200,1));
    const skyArt=url(`${fade('s',sky,light)}<rect width="900" height="218" fill="url(#s)"/>${horizon}`);
    function border(y){
      return repeat(18,i=>{
        const x=i*50+25,h=y+i*17%15;
        let plant;
        if(space)plant=`<path d="M-25 0L-19 -22 -7 -15 2 -39 12 -16 19 -26 25 0" fill="${i%2?'#7adefe':'#e7b5ff'}" stroke="#655496" stroke-width="3"/><path d="M2 -36L-2 -5 11 -16" fill="white" opacity=".64"/>`;
        else if(sea)plant=`<path d="M0 0v-40 M0 -16q-17 -1 -17 -14 M0 -24q14 -2 14 -21 M-16 -26v-14" fill="none" stroke-linecap="round" stroke="${['#ff8c89','#ffcf73','#9c83df','#49c2a4'][i%4]}" stroke-width="9"/>`;
        else plant=`${dot(0,-16,23,'#409769')}${dot(-13,-22,14,'#72b648')}${dot(10,-26,10,'#abd850')}${dot(0,-16,6,'#ffe6df')}${dot(-5,-9,6,'#ffbaaa')}${dot(5,-9,6,'#ffe0b7')}${dot(0,-11,3,'#ffce43')}`;
        return `<g transform="translate(${x} ${h})">${plant}${dot(-14,0,13,ground)}${dot(11,-2,16,shade)}</g>`;
      });
    }
    const road=url(`${fade('r',ground,light)}${border(213)}<rect y="204" width="900" height="346" fill="url(#r)"/>
      <rect y="316" width="900" height="172" fill="${edge}"/>`+repeat(4,j=>repeat(10,i=>`<rect x="${i*100-(j%2)*50+1}" y="${320+j*41}" width="98" height="39" rx="${space?5:16}" fill="${path}"/><path d="M${i*100-(j%2)*50+15} ${326+j*41}h51" stroke="white" stroke-width="3" opacity=".37"/>`))+
      repeat(2,j=>`<path d="M0 ${317+j*165}h900" stroke="${shade}" stroke-width="6"/>`+repeat(36,i=>dot(i*25+12,317+j*165,2,'#fff5bd'))));
    const verge=url(`${border(523)}<rect y="529" width="900" height="21" fill="${shade}"/>`);
    return {skyArt,road,verge};
  }
  return (area,world,bay,street,garden)=>{
    if(!cache.has(world))cache.set(world,build(world));
    const {skyArt,road,verge}=cache.get(world);
    if(!bay){area.style.backgroundImage=skyArt;return;}
    area.style.setProperty('--panorama',skyArt);
    bay.style.backgroundImage=skyArt;street.style.backgroundImage=road;garden.style.backgroundImage=verge;
    street.style.clipPath='none';
    for(let i=0;i<9;i++){
      const mote=Tables.el('i','mw-mote');mote.style.left=3+11*i+'%';mote.style.animationDelay=-(i*1.76)+'s';
      mote.style.top=11+(i*17)%43+'%';bay.append(mote);
    }
  };
})();
