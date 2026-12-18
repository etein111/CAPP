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
  function terrain(tx,ty,snow){
    return paper(540,480,(b,o,l,r,g)=>{
      b.translate(-tx,-ty);const random=seed(642);
      b.fillStyle=g(0,1040,...(snow?['#c2e2e2','#f7f8ef','#cce6ee']:['#8cc989','#c3df81','#a4d88b']));b.fillRect(0,0,2160,1440);
      // Advance the same seeded sequence even outside the current tile.
      const inside=(x,y,w,h)=>x+w>=tx&&x-w<=tx+540&&y+h>=ty&&y-h<=ty+480;
      for(let i=0;i<370;i++){
        const x=random()*2160,y=random()*1080,w=15+random()*88,h=8+random()*25;
        if(inside(x,y,w,h))o(x,y,w,h,i%2?'#fff68d22':'#50934d12');
      }
      for(let i=0;i<1450;i++){
        const x=random()*2160,y=random()*1070;if(x<tx-12||x>tx+550||y<ty-10||y>ty+490)continue;
        l([x-5,y-3,x,y,x+2,y-6],snow?'#a8d4d7':'#7bb966aa',2);
        if(i%5===1){o(x+4,y-6,4,3,'#fffce7');o(x+4,y-7,1.8,1.8,'#ffb24a');}
      }
      // Sandstone paths and a brick plaza.
      const roads=[[340,402,340,516,557,516,690,595,2160,595],[1080,420,1080,1110],[340,953,1080,953],[1480,315,1480,910,2120,910],[1490,396,2110,396],[1800,400,1800,900],[1500,755,2070,755]];
      for(const [s,n] of [['#85ab5c60',110],['#f6d093',101],['#ffe3af',90]])for(const road of roads)l(road,s,n);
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
      r(39,573,579,283,33,snow?'#e0ecdb':'#b5d674',snow?'#adcfcb':'#89b457',5);
      for(const x of [235,425])l([x,577,x,849],snow?'#fff9':'#e4e398',23);
      l([54,706,604,706],snow?'#fff9':'#e4e398',22);
      for(const x of [235,425])for(let y=586;y<846;y+=27){
        o(x+3*Math.sin(y),y,7,5,snow?'#fcfffa':'#f6efbd','#bfb57d',1);
      }
      for(const x of [39,607])for(let y=581;y<850;y+=49){
        if(y===679)continue;
        r(x,y,10,47,5,'#ffe5bc','#bd8659');r(x-2,y-4,14,23,5,'#ffefd2','#b78157');
      }
      // Fenced garden, orchard and pasture.
      for(const [a,z,y] of [[685,925,453],[1230,1420,453],[660,930,828],[1240,1420,828],[60,266,858],[408,622,858],[50,265,434]]){
        if(!inside((a+z)/2,y,(z-a)/2+16,50))continue;
        for(const h of [12,29])r(a,y+h,z-a,10,3,'#ffe5bc','#bd8659');
        for(let x=a;x<z;x+=46){r(x,y,13,46,5,'#ffefd2','#b78157');r(x+3,y+5,4,32,2,'#fffdf1');}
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
  return {paper,terrain,shop,symbol,coast,horizon,rod};
})();
