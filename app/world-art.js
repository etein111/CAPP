// Small reusable illustrations, baked once per scene. Ground tiles use world
// coordinates so seams stay continuous when the camera changes districts.
const WorldArt=(()=>{
  function paper(w,h,draw,ratio=1){
    const c=document.createElement('canvas');c.width=w*ratio;c.height=h*ratio;
    const b=c.getContext('2d');b.scale(ratio,ratio);b.lineCap=b.lineJoin='round';
    const fill=(f,s,n=2)=>{if(f){b.fillStyle=f;b.fill();}if(s){b.lineWidth=n;b.strokeStyle=s;b.stroke();}};
    const oval=(x,y,w,h,f,s,n)=>{b.beginPath();b.ellipse(x,y,w,h,0,0,7);fill(f,s,n);};
    const line=(pts,s,n,f)=>{b.beginPath();for(let i=0;i<pts.length;i+=2)b.lineTo(pts[i],pts[i+1]);fill(f,s,n);};
    const box=(x,y,w,h,r,f,s,n)=>{b.beginPath();b.roundRect(x,y,w,h,r);fill(f,s,n);};
    const gradient=(y,h,...colors)=>{const g=b.createLinearGradient(0,y,0,y+h);colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g;};
    draw(b,oval,line,box,gradient);return c;
  }
  function seed(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);}
  const coast=x=>1050+Math.sin(x/165)*39+Math.cos(x/74)*12;
  function terrain(tx,ty,snow){
    return paper(540,480,(b,o,l,r,g)=>{
      b.translate(-tx,-ty);const random=seed(642);
      b.fillStyle=g(0,1040,...(snow?['#c2e2e2','#f7f8ef','#cce6ee']:['#8cc989','#c3df81','#a4d88b']));b.fillRect(0,0,2160,1440);
      for(let i=0;i<370;i++)o(random()*2160,random()*1080,15+random()*88,8+random()*25,i%2?'#fff68d22':'#50934d12');
      for(let i=0;i<1450;i++){
        const x=random()*2160,y=random()*1070;if(x<tx-12||x>tx+550||y<ty-10||y>ty+490)continue;
        l([x-5,y-3,x,y,x+2,y-6],snow?'#a8d4d7':'#7bb966aa',2);
        if(i%5===1){o(x+4,y-6,4,3,'#fffce7');o(x+4,y-7,1.8,1.8,'#ffb24a');}
      }
      // Sandstone paths and a brick plaza.
      const roads=[[0,595,2160,595],[1080,420,1080,1110],[340,257,340,953,1080,953],[1480,315,1480,910,2120,910],[1490,396,2110,396],[1800,400,1800,900],[1500,755,2070,755]];
      for(const [s,n] of [['#85ab5c60',110],['#f6d093',101],['#ffe3af',90]])for(const road of roads)l(road,s,n);
      o(1080,603,212,93,'#fbd6a0','#ecba7b',5);o(1080,603,194,78,'#ffe4b5','#fff6ce',4);
      for(let i=0;i<380;i++){
        const x=random()*2160,y=560+random()*70;
        r(x,y,5+random()*17,5,2,i%2?'#ecb77a55':'#fff8da88');
      }
      for(let i=0;i<3;i++){
        const poly=[-5,1450];for(let x=-5;x<=2170;x+=10)poly.push(x,coast(x)+i*17);
        l([...poly,2170,1450],['#bd9453','#fff6d7','#d0f7ed'][i],5,['#ffe3a4','#a1e5d4',g(1030,410,'#6fdbd7','#47b4cb','#4e93bf')][i]);
      }
      for(let i=0;i<490;i++){
        const x=random()*2160,y=1092+random()*360;if(y>coast(x)+40)l([x,y,x+6,y+2,x+random()*25+8,y-1],i%4?'#ffffff55':'#2085a533',2+random()*2);
      }
      for(let i=0;i<11;i++)r(990,1000+i*19,180,20,4,i%2?'#e8a86d':'#ffcb84','#a96a49',2.5);
      for(const x of [990,1170])for(const y of [1010,1100,1190]){r(x-10,y-10,20,32,7,'#bf7552','#a16142');o(x,y-9,11,7,'#ffe5a6','#a16142');}
      // Fenced garden, orchard and pasture.
      for(const [a,z,y] of [[685,925,453],[1230,1420,453],[660,930,828],[1240,1420,828],[60,266,858],[408,622,858],[50,265,434]]){
        for(const h of [12,29])r(a,y+h,z-a,10,3,'#ffe5bc','#bd8659');
        for(let x=a;x<z;x+=46){r(x,y,13,46,5,'#ffefd2','#b78157');r(x+3,y+5,4,32,2,'#fffdf1');}
      }
    });
  }
  function tree(type){
    const colors=[['#598f55','#87bc49','#bedd5e','#ebf686'],['#ba6063','#f58889','#ffabb2','#ffdbcf'],['#3e8964','#64b67b','#99d476','#d4ee80'],['#689696','#b1d6ce','#ddf4f1','#fffdf7']][type];
    return paper(164,194,(b,o,l,r,g)=>{
      o(84,174,59,15,'#426e483e');l([75,115,67,173,92,173,87,107], '#855039',7,'#b97843');
      l([79,128,77,164],'#e7a963',6);
      const rand=seed(353+type);
      for(const [x,y,w] of [[80,94,63],[37,100,32],[125,100,32],[58,67,47],[111,71,44],[82,48,41]]){
        o(x,y,w,w*.87,g(y-w,w*1.8,...colors.slice(0,3).reverse()),colors[0],2.8);
        for(let j=0;j<13;j++){
          const a=rand()*6.28,d=rand();o(x+Math.cos(a)*w*d*.8,y+Math.sin(a)*w*d*.66-7,3+rand()*8,3+rand()*4,colors[2+(j%3===0?1:0)]+'bb');
        }
      }
      if(!type||type===1)for(let j=0;j<8;j++){
        const x=26+rand()*111,y=65+rand()*55;o(x,y,7,7,type?'#fff7eb':'#ff7960',type?'#ef9997':'#c35d3d');o(x-2,y-2,2,2,'white');
      }
    },1.25);
  }
  function decoration(k){
    return paper(180,166,(b,o,l,r,g)=>{
      const ink='#915736',wood='#d99658';o(90,144,82,16,'#41633a3a');
      if(k==='post'){
        r(81,77,18,71,6,wood,ink,4);r(29,34,121,70,30,'#cf5656',ink,4);
        r(28,34,83,71,28,g(34,69,'#ffa990','#f36f62'),ink,4);
        r(42,58,54,11,5,'#783f36');r(45,64,48,31,4,'#fffbed',ink);
        l([46,65,69,82,92,65],ink,2);o(69,81,5,5,'#f06b62');
        l([125,75,125,10,153,10,153,29,125,29],ink,5,'#ffe391');o(125,77,6,6,'#ffdf79',ink);
      }else if(k==='hive'){
        for(const x of [47,120])r(x,104,16,46,5,wood,ink,4);
        for(let i=0;i<3;i++)r(28,47+i*26,123,29,5,i%2?'#ffcc65':'#fff2af',ink,3);
        l([13,46,90,8,167,46,13,46],ink,5,'#f08955');r(73,98,35,26,12,ink);
        r(53,118,77,11,5,'#f8b855',ink);o(90,73,15,15,'#ffab44',ink,3);
        for(const x of [84,96])o(x,72,2,3,ink);
      }else if(k==='glass'){
        r(15,63,150,79,8,'#b5e4d7','#5c8e86',4);
        l([10,63,90,10,170,63,10,63],'#5c8e86',5,'#e0fff8');
        for(let x=29;x<161;x+=32){
          o(x,125,13,19,'#77ac52');o(x,108,8,8,'#ff9190');
          l([x-11,81,x+2,70],'#f5fffb',4);l([x+14,64,x+14,139],'#fff8e9',4);
        }
        r(72,77,36,65,5,'#81b8b0','#fff8e9',5);o(99,108,4,4,'#ffe98d');
      }else if(k==='swing'){
        for(const x of [33,147])for(const a of [-1,1]){
          l([x,30,x+a*20,144],ink,13);l([x,30,x+a*20,144],wood,8);
        }
        for(const x of [49,131])l([x,36,x,113],'#865630',4);
        r(38,106,104,19,8,'#ed8970',ink,3);r(10,27,160,17,8,'#ffbc6f',ink,3);
        for(let i=0;i<8;i++){o(18+20*i,28,14,11,'#7fad47');o(23+20*i,29,7,7,'#ffd4c7');}
      }else if(k==='spring'){
        for(const [x,y,w] of [[90,126,81],[90,79,48],[90,44,26]]){
          r(x-9,y-36,18,36,9,'#faf1dc',ink);o(x,y+9,w,w*.31,'#cc9882',ink);o(x,y,w,w*.31,'#fff9df',ink);o(x,y,w-9,w*.21,'#63d5ed');
          for(const a of [-1,1])l([x+a*13,y-6,x+a*14,y+20],'#bcf8ff',6);
        }
      }else if(k==='mill'){
        l([46,141,60,52,120,52,134,141,46,141],ink,4,'#ffe7af');l([34,59,90,14,146,59,34,59],ink,4,'#dc6863');
        r(75,103,30,39,12,wood,ink);b.translate(90,72);b.rotate(.48);
        for(let i=0;i<4;i++){b.rotate(Math.PI/2);r(-9,-70,18,54,4,'#fff9dc',ink);l([0,0,0,-68],ink,3);}o(0,0,11,11,'#ffa254',ink);
      }else if(k==='bed'){
        r(6,42,168,111,32,'#905438','#805037',4);r(6,31,168,108,32,g(36,100,'#b77445','#dc975e'),'#f8d599',6);
        for(let i=0;i<4;i++)l([29,52+22*i,149,52+22*i],'#8c4a3255',7);
      }else if(k==='lamp'){
        r(81,50,18,100,9,'#a35c42',ink,4);r(62,22,56,60,14,'#fff7bb',ink,6);
        l([50,30,90,0,130,30,50,30],ink,4,'#557e75');o(90,55,14,18,'#ffd56c');
      }else if(k==='sign'){
        r(82,68,16,82,5,wood,ink);l([23,40,137,40,166,68,137,96,23,96,23,40],ink,4,'#fff1be');
        for(const a of [65,98])l([a,55,a+15,67,a,79],ink,8);
      }else{
        for(let i=0;i<9;i++){
          const x=16+i*18,y=123-Math.sin(i*2)*9;
          o(x,y,15,18,'#6baf5c','#568744');for(let j=0;j<5;j++)o(x+Math.cos(j*1.26)*8,y-12+Math.sin(j*1.26)*8,6,6,i%2?'#ffacb4':'#fffce2');o(x,y-12,5,5,'#ffbb38');
        }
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
  return {paper,terrain,tree,shop,symbol,decoration,coast,horizon,rod};
})();
