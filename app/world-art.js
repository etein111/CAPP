// Small reusable illustrations, baked once per scene. Ground tiles use world
// coordinates so seams stay continuous when the camera changes districts.
const WorldArt=(()=>{
  function paper(w,h,draw,ratio=1){
    const c=document.createElement('canvas');c.width=w*ratio;c.height=h*ratio;
    // These canvases are immutable source textures, never display surfaces.
    const b=c.getContext('2d',{willReadFrequently:true});b.scale(ratio,ratio);b.lineCap=b.lineJoin='round';
    const fill=(f,s,n=2)=>{if(f){b.fillStyle=f;b.fill();}if(s){b.lineWidth=n;b.strokeStyle=s;b.stroke();}};
    const oval=(x,y,w,h,f,s,n)=>{b.beginPath();b.ellipse(x,y,w,h,0,0,7);fill(f,s,n);};
    const line=(pts,s,n,f)=>{b.beginPath();for(let i=0;i<pts.length;i+=2)b.lineTo(pts[i],pts[i+1]);fill(f,s,n);};
    const box=(x,y,w,h,r,f,s,n)=>{b.beginPath();b.roundRect(x,y,w,h,r);fill(f,s,n);};
    const gradient=(y,h,...colors)=>{const g=b.createLinearGradient(0,y,0,y+h);colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g;};
    draw(b,oval,line,box,gradient);return c;
  }
  function seed(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);}
  const coast=x=>1050+Math.sin(x/165)*39+Math.cos(x/74)*12;
  const turf=[['#7db858','#91c95d','#a0d264','#b0db72'],['#bbdbdd','#cbe7e6','#d9efeb','#ebf5ef'],['#70ac59','#7cbe60','#8bca61','#a0d26b'],['#b2a04b','#c6b154','#debf67','#edcd77'],['#7fac85','#93bd8d','#aacb98','#c4d9ae']]
    .map(colors=>colors.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))));
  let grass;
  // A four-unit pixel grid anchored to world coordinates keeps tile edges aligned.
  function pasture(b,tx,ty,snow,season=0){
    const rand=seed(175+tx*13+ty*83);
    function block(x,y,w,h,color){b.fillStyle=color;b.fillRect(x,y,w,h);}
    // Paint the 4x4 cells as single pixels in one reusable strip. Thousands of
    // individual fillRect calls used to stall the first step into each district.
    grass??=paper(135,120,()=>{}).getContext('2d');
    const colors=turf[snow?1:season?season+1:0],pixels=grass.createImageData(135,120),rgba=pixels.data;
    let p=0;
    for(let y=ty;y<Math.min(ty+480,1100);y+=4)for(let x=tx;x<tx+540;x+=4){
      const band=Math.sin(x/44+y/73)+Math.sin(y/27-x/120)+.36*Math.sin(x/12+y/9)+rand()*.36;
      const rgb=colors[band<-.85?0:band<.15?1:band<1.34?2:3];
      rgba[p++]=rgb[0];rgba[p++]=rgb[1];rgba[p++]=rgb[2];rgba[p++]=255;
    }
    grass.putImageData(pixels,0,0);
    b.save();b.imageSmoothingEnabled=false;b.drawImage(grass.canvas,tx,ty,540,480);b.restore();
    const dots=seed(701);
    for(let i=0;i<3200;i++){
      const x=Math.floor(dots()*540)*4,y=Math.floor(dots()*270)*4;
      if(x<tx-16||x>tx+550||y<ty-8||y>ty+496)continue;
      block(x,y,8,4,snow?'#afd0db':'#71ae49');block(x-4,y-4,4,4,snow?'#fff':'#cbe979');
      if(i%3)block(x+8,y-4,4,4,snow?'#fff':'#d6ef7f');
      if(i%11===0){
        const petals=snow?'#ffffff':['#ffbdd1','#fff5ce','#ff884b','#fffdf1'][season];
        block(x+4,y-12,4,12,petals);block(x,y-8,12,4,petals);block(x+4,y-8,4,4,'#ed893e');
      }
    }
  }
  function farmView(){
    return paper(800,520,(b,o,l,r,g)=>{
      pasture(b,0,0,false);pasture(b,540,0,false);pasture(b,0,480,false);pasture(b,540,480,false);
      b.fillStyle=g(0,132,'#77ccea','#fff5ce');b.fillRect(0,0,800,132);
      for(const x of [70,340,647]){
        b.fillStyle='#fffbe3';b.fillRect(x,32,92,8);b.fillRect(x+14,22,58,16);b.fillRect(x+32,14,24,12);
      }
      for(let x=0;x<800;x+=8){
        const h=8*Math.round(7+3*Math.cos(x/64)+Math.sin(x/18));
        b.fillStyle='#77b79c';b.fillRect(x,h,8,136-h);
        b.fillStyle='#4e956b';b.fillRect(x,88+8*Math.round(Math.sin(x/19)),8,48);
        b.fillStyle='#82b851';b.fillRect(x,104+8*Math.round(Math.sin(x/35)),8,32);
      }
      for(const y of [106,128])r(-5,y,810,11,2,'#f4ae58','#784326',4);
      for(let x=15;x<800;x+=72){r(x,92,18,58,4,'#d78341','#784326',4);r(x,92,18,10,3,'#ffda81');}
      for(const [k,x,y,size] of [['oak',-42,173,208],['mill',35,166,166],['oak',690,172,182],['fence',-22,505,166]])b.drawImage(Meadow.model(k),x,y-size,size,size);
    });
  }
  function tilled(){
    return paper(156,116,b=>{
      const rand=seed(432);
      const box=(x,y,w,h,c)=>{b.fillStyle=c;b.fillRect(x,y,w,h);};
      for(const [d,color] of [[0,'#734024'],[4,'#a3552d'],[8,'#d37a3d']]){
        box(12+d,12+d,132-2*d,104-2*d,color);box(4+d,20+d,148-2*d,88-2*d,color);
      }
      for(let i=0;i<4;i++){
        const y=20+i*20;
        box(12,y,132,12,'#9d4f2b');box(16,y,124,4,'#773e27');box(16,y+12,124,4,'#f19a52');
        for(let j=0;j<18;j++)box(16+4*Math.floor(rand()*30),y+4*Math.floor(rand()*4),4,4,j%2?'#b65c32':'#e68b46');
      }
      for(const x of [0,136])for(const y of [12,96]){
        box(x,y,20,12,'#63913c');box(x+4,y-8,4,16,'#98c544');box(x+12,y-4,8,12,'#b8dd5e');
      }
    });
  }
  function terrain(tx,ty,snow,season){
    return paper(540,480,(b,o,l,r,g)=>{
      b.translate(-tx,-ty);const random=seed(642);
      const inside=(x,y,w,h)=>x+w>=tx&&x-w<=tx+540&&y+h>=ty&&y-h<=ty+480;
      pasture(b,tx,ty,snow,season);
      // Sandstone paths and a brick plaza.
      const roads=[[340,402,340,516,557,516,690,595,2160,595],[1080,420,1080,1110],[340,953,1080,953],[1480,315,1480,910,2120,910],[1490,396,2110,396],[1800,400,1800,900],[1500,755,2070,755]];
      for(const [s,n] of [['#608c3f',108],['#b88645',101],['#efae61',94],['#ffd084',80]])for(const road of roads)l(road,s,n);
      const gravel=seed(377);
      for(const road of roads)for(let i=2;i<road.length;i+=2){
        const dx=road[i]-road[i-2],dy=road[i+1]-road[i-1],length=Math.hypot(dx,dy);
        for(let j=0;j<length;j+=4){
          const drift=gravel()*88-44;
          const x=4*Math.floor((road[i-2]+(dx*j-dy*drift)/length)/4),y=4*Math.floor((road[i-1]+(dy*j+dx*drift)/length)/4);
          if(!inside(x,y,12,8))continue;
          b.fillStyle=j%12?'#edac64':'#ffe5a6';b.fillRect(x,y,8,4);
          if(j%20===0){b.fillStyle='#d79252';b.fillRect(x+4,y+4,4,4);}
        }
      }
      o(1080,603,212,93,'#fbd6a0','#ecba7b',5);o(1080,603,194,78,'#ffe4b5','#fff6ce',4);
      for(let i=0;i<380;i++){
        const x=690+random()*1470,y=560+random()*70,w=5+random()*17;
        if(inside(x,y,w,5))r(x,y,w,5,2,i%2?'#ecb77a55':'#fff8da88');
      }
      if(ty>=960){
        for(let i=0;i<3;i++){
          const poly=[-5,1450];for(let x=-5;x<=2170;x+=10)poly.push(x,coast(x)+i*17);
          l([...poly,2170,1450],['#bd9453','#fff6d7','#d0f7ed'][i],5,['#ffe3a4','#a1e5d4',g(1030,410,'#6fdbd7','#47b4cb','#4e93bf')][i]);
        }
        for(let i=0;i<490;i++){
          const x=random()*2160,y=1092+random()*360;
          if(y<=coast(x)+40)continue;
          const end=x+random()*25+8,width=2+random()*2;
          if(inside(x,y,36,5))l([x,y,x+6,y+2,end,y-1],i%4?'#ffffff55':'#2085a533',width);
        }
        for(let i=0;i<11;i++)r(990,1000+i*19,180,20,4,i%2?'#e8a86d':'#ffcb84','#a96a49',2.5);
        for(const x of [990,1170])for(const y of [1010,1100,1190]){r(x-10,y-10,20,32,7,'#bf7552','#a16142');o(x,y-9,11,7,'#ffe5a6','#a16142');}
      }
      // The farm lane ends at the gate. Only narrow grass aisles cross the beds.
      r(39,573,579,283,33,snow?'#e0ecdb':'#91bd4e',snow?'#adcfcb':'#89b457',5);
      for(const x of [235,425])l([x,577,x,849],snow?'#fff9':'#cadd73',23);
      l([54,706,604,706],snow?'#fff9':'#cadd73',22);
      for(const x of [235,425])for(let y=586;y<846;y+=27){
        o(x+3*Math.sin(y),y,7,5,snow?'#fcfffa':'#f6efbd','#bfb57d',1);
      }
      for(const x of [39,607])for(let y=581;y<850;y+=49){
        if(y===679)continue;
        r(x,y,10,47,5,'#de934c','#83462b');r(x-2,y-4,14,23,5,'#ffbe69','#954e30');
      }
      // Fenced garden, orchard and pasture.
      for(const [a,z,y] of [[685,925,453],[1230,1420,453],[660,930,828],[1240,1420,828],[60,266,858],[408,622,858],[50,265,434]]){
        if(!inside((a+z)/2,y,(z-a)/2+16,50))continue;
        for(const h of [12,29])r(a,y+h,z-a,10,3,'#de934c','#83462b');
        for(let x=a;x<z;x+=46){r(x,y,13,46,5,'#ffbe69','#954e30');r(x+3,y+5,4,32,2,'#ffde96');}
      }
    });
  }
  function horizon(water){
    return paper(540,440,(b,o,l,r,g)=>{
      const rand=seed(1701);
      b.fillStyle=water?g(0,440,'#4e93bf','#5fbad4','#96e0e2'):g(0,440,'#77c9e9','#f2fae0');
      b.fillRect(0,0,540,440);
      if(water){
        for(let i=0;i<156;i++){
          const x=rand()*540,y=rand()*440;
          l([x-9,y,x,y+2,x+12,y],'#fffc',rand()*2);
        }
        for(const [x,y] of [[79,120],[370,215],[220,390]]){
          l([x-34,y,x+34,y,x+24,y+13,x-24,y+13,x-34,y],'#975947',3,'#ed8360');
          l([x,y,x,y-63,x-31,y-8,x,y-8],'#c59160',3,'#fff9e2');
          l([x+6,y-48,x+6,y-9,x+28,y-9,x+6,y-48],'#bd715a',3,'#ffceb3');
        }
      }else{
        o(414,187,51,51,'#fff7bf','#ffec92',7);
        for(const [x,y] of [[90,95],[275,310],[470,229],[161,204]]){
          for(let i=-2;i<=2;i++)o(x+i*27,y,29,39-9*Math.abs(i),'#fffefa');
        }
        for(let j=0;j<2;j++)for(let x=-20;x<=610;x+=88)o(x,450,104,46+rand()*59,j?'#8cc989':'#99d2ab');
      }
    });
  }
  function rod(){
    return paper(140,168,(b,o,l)=>{
      for(const [s,n] of [['#724a33',8],['#f1b360',4]])l([12,58,68,14,97,7,112,10],s,n);
      l([112,10,112,143],'#fff8dc',2);o(24,55,8,8,'#e76b57','#754534',3);
      o(112,152,23,7,null,'#d0f9fa',2);o(112,143,7,13,'#fff9da','#8d5449');
      o(112,138,7,8,'#ff6d55');
    },1.5);
  }
  function symbol(s){return paper(96,96,b=>{b.font='72px "Apple Color Emoji","Noto Color Emoji",sans-serif';b.textAlign='center';b.textBaseline='middle';b.fillText(s,48,53);});}
  function shop(image,index){return paper(180,192,(b,o)=>{
    const side=image.naturalWidth/5;o(90,176,82,13,'#426e483b');
    b.drawImage(image,index%5*side,Math.floor(index/5)*side,side,side,0,1,180,180);
  },1.5);}
  const plants=new Map(),soils=new Map();
  function soil(f,snow){
    const wet=f&&f.water!==null,fed=f?.fed,key=[!!wet,!!fed,snow].join('-');
    if(!soils.has(key))soils.set(key,paper(156,116,(b,o,l,r)=>{
      b.drawImage(tilled(),0,0,156,116);
      if(wet){r(7,8,142,99,5,'#51263270');for(let n=0;n<5;n++)r(16+n*26,23+n%3*21,13,4,1,'#bfe7f2b3');}
      if(snow)for(let x=8;x<143;x+=16)r(x,3,17,6+(x%3)*2,3,'#f5feff');
      if(fed)b.drawImage(Meadow.item('肥料'),115,69,37,37);
    }));return soils.get(key);
  }
  // Each plant keeps its own leaf shape, fruit colour and silhouette at map scale.
  function crop(i,stage){
    const key=10*i+stage;
    if(!plants.has(key))plants.set(key,paper(80,80,(b,o,l,r)=>{
      const color=['#ffd75e','#fc8c29','#ff5963','#fffef2','#ed4530','#ff9bcd','#8bcf63','#ff9b29','#ffdc82'][i];
      const tree=i===5||i===8,vine=i===6||i===7,h=stage===1?33:tree?65:vine?40:51;
      const pixel=(x,y,w,z,c)=>{b.fillStyle=c;b.fillRect(Math.round(x/4)*4,Math.round(y/4)*4,w,z);};
      o(40,70,30,6,'#562f2544');
      if(tree){r(20,54,40,21,6,'#ce713d','#7b4027',3);r(16,52,48,8,3,'#ffa15d','#7b4027',3);}
      const base=tree?54:68,top=Math.max(6,70-h);
      for(const side of [-1,1]){
        const dx=vine?20:i===0?8:i===1?12:16;
        for(let y=base;y>=top;y-=4)pixel(36+side*(base-y)/(base-top)*dx,y,8,6,tree?'#875438':'#367438');
        for(let n=0;n<(stage===1?1:3);n++){
          const x=40+side*(dx+n*3),y=top+n*10;
          pixel(x-10,y,20,12,'#377034');pixel(x-6,y-4,12,12,i===0?'#b6ce42':'#82c844');pixel(x-4,y-4,8,4,'#c8e776');
        }
        pixel(36+side*dx,top-4,i===0?8:12,stage===1?8:12,color);
      }
      if(i===1)pixel(33,56,16,12,color);
      if(stage===3)b.drawImage(Meadow.item(Homestead.crops[i][0]),8,5,66,66);
    },1));return plants.get(key);
  }
  return {paper,farmView,tilled,crop,soil,terrain,shop,symbol,coast,horizon,rod};
})();
