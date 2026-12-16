// Theme IDs are stable save-file values. Draw once in the 288px rig, then warp
// with the underlying pose. Full-length portraits use the pet's own idle face.
const ThemeSkins=(()=>{
  const ink='#593935',milk='#fff6e3',gold='#ffcf5d',navy='#264260',red='#e85251',
    moss='#86d781',pine='#43ac6c',lime='#ccfa68',black='#38394b',purple='#514782',lilac='#ad92ed';
  const colors={5:[milk,navy,red],6:[black,'#8786a6',lime],7:[moss,pine,'#fff0ab'],8:[purple,lilac,gold],
    9:['#d69356','#fff1be','#ffc038'],10:['#fb8093','#fff8e4','#a9ce76'],11:['#fff1d8','#e7bd98','#84c9da'],
    12:['#94ca88','#fffdec','#f8a8ab'],13:['#8d80da','#8ce2f4','#ffc0ee'],14:['#435999','#84bfdc','#ffce68']};
  const details={
    5:['棒球小子','弧檐队帽','条纹球衣','旋转棒球','双线球裤 · 红底钉鞋 · 小熊捕手套'],
    6:['高街套装','耳机冷帽','工装卫衣','电光节拍','斜挎小包 · 多袋工装裤 · 厚底球鞋'],
    7:['恐龙睡衣','小龙兜帽','恐龙连体服','破壳彩蛋','奶黄肚皮 · 小肉垫 · 卷卷尾巴'],
    8:['星月魔法师','星月尖帽','夜空斗篷','星屑微光','星纹披风 · 系带短靴 · 月牙法杖'],
    9:['蜂蜜小熊','小熊软帽','蜂糖背带裤','嗡嗡蜜蜂','圆耳绒帽 · 蜂蜜罐 · 奶糖熊掌'],
    10:['莓莓甜点师','草莓厨师帽','奶油花围裙','草莓雨','蓬松厨师帽 · 甜心围裙 · 手打蛋器'],
    11:['云朵小羊','卷角绒帽','羊绒连体衣','棉花云','焦糖卷角 · 湖蓝蝴蝶结 · 毛绒蹄靴'],
    12:['铃兰花仙','花苞冠','铃兰花裙','花瓣风','嫩叶发冠 · 层叠花瓣裙 · 透光蝶翼'],
    13:['深海水母','水母软伞','极光泡泡裙','梦幻泡泡','珍珠伞帽 · 海浪裙摆 · 渐变飘带'],
    14:['星轨邮差','羽翼邮帽','夜航制服','飞行信笺','星徽大檐帽 · 斜挎邮包 · 金边短靴']
  };
  // source pivot, scale, chin contour. The upper mask follows the original ears.
  const heads={
    cat:[136,152,.94,'M56 152 Q57 194 133 198 Q220 200 219 146 L217 120 L205 43 H63Z'],
    samoyed:[138,106,.94,'M59 126Q67 161 131 158Q198 158 219 120L228 8H52Z'],
    tusong:[161,122,.94,'M78 129Q79 174 139 174Q211 181 247 135V32H78Z'],
    pig:[145,109,.96,'M61 123Q72 167 144 165Q219 166 229 119V22H61Z']
  };
  // The original idle illustrations have different eye lines (draw_motion.POSES).
  // Rotate the hood around the face, not around the tip of the hat. The same
  // transform is used by still thumbnails and the first frame of each loop.
  const idleAxis={cat:[95,2],samoyed:[76,-29],tusong:[96,-18],pig:[149,0]};
  function hoodAnchor(id,body,anchor,landmarks){
    const [pet,action]=id.split('-');
    if(action!=='idle'){
      // Authored anchors already account for pose-specific offsets, e.g. the
      // backpack pose. Preserve that placement while aligning the brim.
      if(!landmarks?.[2])return anchor;
      const [x,y,,scale]=anchor;
      return [x,y,Math.atan2(landmarks[5]-landmarks[3],landmarks[4]-landmarks[2]),scale];
    }
    const [dx,dy]=idleAxis[pet],angle=Math.atan2(dy,dx);
    const [a,b]=heads[pet],portrait=full(id,body);
    const x=portrait?144:a,y=portrait?115:b;
    const lift=y-anchor[1];
    return [x+lift*Math.sin(angle),y-lift*Math.cos(angle),angle,anchor[3]];
  }
  // Elevated crowns leave space for the eyes and handheld props. Low poses
  // squash the crown vertically instead of pushing the brim down the face.
  const crowns={
    'samoyed-school':[136,44,-.23,.56], 'tusong-school':[163,51,-.1,1],
    'samoyed-idle':[125,41,-.16,1], 'tusong-idle':[159,63,-.13,1],
    'cat-toilet':[110,44,0,.85], 'samoyed-toilet':[107,43,0,.87],
    'pig-toilet':[112,41,0,.87], 'tusong-toilet':[119,50,0,.95],
    'pig-eat':[141,40,0,.94], 'samoyed-eat':[138,48,0,.98],
    'pig-school':[151,46,-.05,.97], 'tusong-work':[153,95,-.1,.99],
    'cat-sleep':[108,72,-.22,.94], 'samoyed-sleep':[101,66,-.16,.99]
  };
  // Additional joints for props that can project beyond the torso. For dinner
  // the bowl hides the chest; the shoes and sleeves are still fully visible.
  const feet={
    'cat-eat':[[102,209],[171,209]],'samoyed-eat':[[102,210],[165,211]],
    'tusong-eat':[[127,212],[194,210]],'pig-eat':[[110,220],[175,221]],
    'samoyed-school':[[76,211],[161,218]],'tusong-school':[[91,210],[161,213]],'pig-school':[[119,215],[182,214]],
    'cat-game':[[110,216],[195,214]],'tusong-game':[[138,214],[206,213]],'pig-game':[[114,223],[176,222]],
    'cat-toilet':[[68,181],[126,181]],'samoyed-toilet':[[75,183],[129,182]],
    'tusong-toilet':[[95,192],[146,192]],'pig-toilet':[[79,188],[125,188]]
  };
  function studio(c){
    c.lineJoin=c.lineCap='round';
    function shape(d,fill,width=3.5,line=ink){
      const path=typeof d==='string'?new Path2D(d):d;
      if(fill){c.fillStyle=fill;c.fill(path)}
      if(width){c.lineWidth=width;c.strokeStyle=line;c.stroke(path)}
    }
    function dot(x,y,w,h,color,line=0){const p=new Path2D();p.ellipse(x,y,w,h,0,0,7);shape(p,color,line)}
    function at(x,y,s,r,fn){c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);fn();c.restore()}
    function mirror(fn){for(const side of [-1,1]){c.save();c.scale(side,1);fn(side);c.restore()}}
    function stroke(d,color,width=2.5){shape(d,null,width,color)}
    function star(x,y,k){at(x,y,k,0,()=>shape('M0 -13L4 -5L13 -4L7 3L8 12L0 8L-9 12L-7 3L-13 -4L-4 -5Z',gold,2))}
    function logo(i){
      if(i===5){dot(0,0,12,12,milk,2);stroke('M-8 -8Q1 0 -8 9M8 -8Q-1 0 8 9M-8 -4l5 -2M-8 3l5 2M8 -4l-5 -2M8 3l-5 2',red,1.8)}
      if(i===6)shape('M2 -15L-12 2H-3L-7 15L12 -4H3L9 -15Z',lime,2.4);
      if(i===7){dot(0,1,10,13,'#fff4bf',2.5);dot(-4,-4,3,4,moss);dot(4,3,4,4,moss);dot(-4,8,2,2,moss)}
      if(i===8)star(0,0,1);
      if(i===9){
        mirror(()=>dot(6,-7,5,7,'#e6fcff',1.7));
        dot(0,2,12,8,gold,2.5);stroke('M-3 -5v14M3 -5V9',ink,3);dot(8,1,1.6,2,ink);
      }
      if(i===10){
        shape('M0 13C-24 -2 -8 -14 0 -8C9 -15 23 -2 0 13Z','#ff576f',2.4);
        shape('M-9 -9L-4 -13L0 -10L6 -13L9 -8L1 -5Z',moss,1.7);
        dot(-4,-1,1.4,2,milk);dot(3,3,1.4,2,milk);
      }
      if(i===11)shape('M-9 7C-19 6 -16 -7 -9 -5C-6 -16 8 -15 9 -4C18 -6 19 8 9 7Z','white',2.4);
      if(i===12){
        for(let n=0;n<5;n++)at(0,0,1,n*1.257,()=>dot(0,-8,5,6,'#ffbdd1',1.6));
        dot(0,0,5,5,gold,1.8);
      }
      if(i===13){dot(0,0,12,12,'#b9effdcc',2.2);stroke('M-7 -3Q-6 -7 0 -8','white',3);dot(5,5,3,2,'#fdaeea')}
      if(i===14){shape('M-14 -9H14V9H-14Z',milk,2.5);stroke('M-13 -8L0 2L13 -8',ink,2);dot(0,1,3,3,red)}
    }
    // Shallow brims keep both eyes clear when the motion mesh tilts the face.
    function boutiqueHat(i){
      const [a,b,d]=colors[i];
      if(i===9){
        mirror(()=>{dot(51,-29,21,21,a,4);dot(51,-29,12,12,b,2)});
        shape('M-72 16C-68 -60 66 -60 72 16Q0 -3 -72 16Z',a,4);
        dot(0,-9,21,13,b,2.5);dot(0,-13,6,4,ink);
        mirror(()=>{dot(25,-18,3.6,5,ink);stroke('M0 -9Q5 0 10 -8',ink,2.3)});
        at(53,-8,.86,.4,()=>logo(i));
      }else if(i===10){
        shape('M-49 0C-94 -6 -68 -52 -41 -40C-36 -65 -7 -61 7 -48C23 -62 49 -55 47 -34C81 -40 78 4 49 5Z',b,4);
        stroke('M-40 -25l8 17M-9 -33l2 18M31 -25l-5 18','#f3ccae',4);
        shape('M-56 -10Q0 -24 56 -10L55 12Q0 2 -55 12Z',a,4);
        stroke('M-50 1Q0 -9 49 1',milk,3);at(31,-6,1.48,.29,()=>logo(i));
      }else if(i===11){
        shape('M-60 13Q-95 -5 -65 -24Q-61 -48 -37 -40Q-22 -62 0 -43Q27 -59 39 -36Q67 -43 68 -18Q93 -5 57 14Q38 23 24 9Q4 20 -13 7Q-36 22 -46 9Z',a,4);
        mirror(()=>{dot(65,3,21,20,b,4);stroke('M52 10C38 -16 83 -21 76 5C73 16 56 11 62 1L67 0',ink,3)});
        stroke('M-25 -21q5 -14 20 -8M11 -13q14 5 18 -7',b,4);
      }else if(i===12){
        mirror(side=>{
          shape('M0 6Q9 -41 62 -41Q62 -9 32 1Q57 -11 75 -1Q49 20 4 11Z',a,3.6);
          stroke('M9 4L47 -27','#52865b',3);
          at(51,3,.79,side*.32,()=>logo(i));
          at(24,-8,1.12,.14,()=>logo(i));
        });
        shape('M-15 -8Q-15 -53 0 -48Q16 -49 14 -9Z',d,3);at(0,-6,1.4,0,()=>logo(i));
      }else if(i===13){
        mirror(()=>{stroke('M61 -8C98 12 56 34 85 50',ink,10);stroke('M61 -8C98 12 56 34 85 50',d,5);dot(85,51,6,6,b,2)});
        shape('M-73 4C-71 -71 68 -71 73 4Q65 25 44 10Q23 23 0 9Q-22 24 -43 9Q-62 25 -73 4Z',b,4);
        shape('M-42 9Q-41 -45 0 -48Q42 -44 44 10Q19 22 0 9Q-23 23 -42 9Z','#bdb5f9',2.6);
        dot(-17,-24,12,6,'#fff');dot(-30,-13,4,4,'#fff');dot(25,-14,6,6,d);
        for(let n=-3;n<=3;n++)dot(n*19,7,4,4,milk,1.6);
      }else{
        shape('M-52 1Q-91 -33 -29 -40Q10 -55 56 -31Q82 -14 50 2Z',a,4);
        shape('M-53 -8Q0 -20 55 -8L54 6H-52Z',d,3);
        shape('M-48 4Q0 -7 53 4Q40 24 3 15Q-36 21 -48 4Z',a,3.7);
        mirror(()=>shape('M5 -14L39 -26Q42 -16 30 -15Q28 -5 11 -7Z',milk,2.6));
        star(0,-13,1.25);
      }
    }
    function hat(i){
      if(i>=9)return boutiqueHat(i);
      if(i===5){
        shape('M-68 5C-74 -59 48 -68 60 -4L41 14Q-6 1 -68 18Z',navy,4.5);
        shape('M-20 5Q-21 -37 1 -40Q44 -39 49 1Z',milk,3);
        dot(-2,-42,8,4,red,3);dot(-39,-17,3,3,milk);
        shape('M-16 6Q61 -13 83 12Q90 24 55 23Q16 11 -16 15Q-31 11 -16 6Z',red,4);
        stroke('M22 8Q62 5 75 15','#ffab8c',3);
        stroke('M5 -8L5 -30L17 -30Q30 -28 23 -20Q20 -16 6 -17',red,6);
        dot(-48,1,10,10,red,2);stroke('M-52 1h8M-48 -3v8',milk,2);
      }else if(i===6){
        shape('M-66 6Q-75 -50 3 -46Q74 -42 65 10Z',black,4);
        for(let j=-3;j<=3;j++)stroke(`M${j*16} -3l${-j*4} -28`,'#62637c',3);
        shape('M-70 -10Q0 -24 71 -9L69 16Q0 5 -69 17Z','#64627d',4);
        shape('M-18 -13L20 -13L19 8H-18Z',black,2);at(1,-3,.62,0,()=>logo(6));
        mirror(()=>{
          shape('M47 -22Q85 -16 84 41L75 42Q75 1 49 -10Z',lime,3);
          shape('M69 19Q95 11 94 44Q94 74 71 68Q55 58 69 19Z',black,4);
          stroke('M81 29Q91 39 81 57',lime,5);
        });
      }else if(i===7){
        // A stuffed hood: soft crest behind the crown, chin opening in front.
        shape('M-44 -30Q-54 -61 -16 -42Q-1 -79 15 -43Q49 -64 45 -28Z','#ffbc69',3.8);
        shape('M-69 81C-99 74 -107 4 -68 -23C-36 -46 34 -49 69 -20C107 11 95 75 72 81Q61 83 64 68C79 23 48 13 1 13C-45 13 -78 22 -64 65Q-59 83 -69 81Z',moss,4);
        mirror(()=>{
          stroke('M75 66Q89 42 82 21','#65c371',7);
          dot(74,14,8,6,'#59b965');dot(80,27,4,4,'#59b965');
          dot(34,-24,17,18,'#fffeef',3.6);dot(30,-26,7.3,8.8,ink);dot(28,-29,2.7,3,'white');
          shape('M23 12Q32 49 42 14Z',milk,3.2);
        });
        shape('M-63 5C-65 -17 -40 -20 -17 -15Q0 -11 17 -15C44 -22 69 -11 62 10Q58 24 34 18Q8 12 -21 17Q-63 27 -63 5Z','#a6e68e',3.8);
        mirror(()=>{
          dot(17,0,3.4,4.7,'#518f53');dot(44,6,10,5,'#ffae91');
          stroke('M41 4l-2 4M47 4l-2 4','#ffdfae',1.7);
        });
        stroke('M-51 -6Q-46 -10 -37 -9','#e3f9b5',3.4);
        stroke('M-8 7Q0 13 8 7',ink,2.5);
      }else{
        shape('M-57 6Q-17 -23 -32 -51Q6 -61 29 -28L58 4Z',purple,4);
        shape('M-45 -7Q-9 -23 45 -10L51 5H-56Z',lilac,3);
        shape('M-87 14Q-80 -3 -18 -3Q80 -4 86 19Q80 30 50 22Q-6 10 -49 21Q-92 33 -87 14Z',purple,4);
        stroke('M-75 15Q3 -8 76 16',gold,3);
        star(-32,-48,.78);star(15,1,1.16);star(-55,8,.45);
        stroke('M65 21v20',gold,3);star(65,42,.69);
        shape('M-9 -39Q-15 -24 4 -28Q-14 -12 -9 -39Z',gold,1);
      }
    }
    function shoe(i){
      const [base,trim,accent]=colors[i];
      if(i===9||i===11){
        dot(0,0,20,16,base,3.5);dot(0,5,10,6,trim,2);
        for(let n=-1;n<=1;n++)dot(n*9,-5,3.5,3.5,trim,1.6);return;
      }
      if(i===7){
        dot(0,0,21,17,moss,3.5);dot(0,4,10,7,'#ffcf8c',2);
        for(let j=-1;j<=1;j++)dot(j*10,-6+Math.abs(j)*2,3.5,4,milk,1.6);
      }else{
        shape('M-17 -14L16 -14L19 9Q1 16 -24 11Q-30 3 -18 -4Z',i===5?red:base);
        shape('M-25 5Q-1 9 19 5L19 13Q-4 18 -25 13Z',i===8?gold:milk,2.7);
        stroke('M-13 -7l11 3M-16 -2l11 3',i===5?milk:accent,3);
        if(i===6)stroke('M6 -7l8 7',lime,4);
        if(i===8)star(7,-6,.56);
      }
    }
    function back(i){
      if(i>=9){
        if(i===12)mirror(()=>{
          shape('M32 18C57 -68 117 -58 97 -11Q90 8 68 16C110 8 99 62 58 46L27 30Z','#caeff4ec',4);
          stroke('M46 16L84 -19M42 22L79 34','#fffef2',5);dot(87,-22,6,8,milk);
        });
        if(i===13)mirror(()=>{
          for(let n=0;n<2;n++){
            const ribbon=`M${36+n*12} -10q${44+n*12} 5 26 32t${12+n*20} 38`;
            stroke(ribbon,ink,12);stroke(ribbon,n?'#85e1f6':'#ffbadb',6);
          }
        });
        if(i===14)shape('M-48 3L-84 -36Q-95 -24 -81 -7Q-96 -8 -92 4L-53 36Z',milk);
        return;
      }
      if(i===7){
        shape('M51 18Q43 -8 67 0Q67 -19 84 -10Q86 -31 101 -21L99 19Z','#ffbc69',3.6);
        shape('M17 17Q73 29 99 -24C105 -39 122 -22 115 3Q107 47 44 47Q18 45 17 17Z',moss,4);
        stroke('M47 39Q94 38 105 5','#ffefa7',7);dot(75,18,6,5,pine);dot(89,10,4,4,pine);
      }else if(i===8){
        shape('M-42 -39Q-71 19 -104 35Q-72 70 -36 54L42 54Q92 64 102 30Q72 29 45 -38Z',lilac,4);
        stroke('M-91 35Q-65 57 -21 42M40 44Q69 55 91 35',gold,4);star(-65,24,.74);star(63,27,.89);
      }else if(i===5){
        at(-57,-18,.94,.48,()=>{
          shape('M-6 47L-13 -44Q-13 -62 1 -62Q15 -62 14 -44L6 47Z','#cc8146',4);
          stroke('M-6 -49L-4 -7','#ffcf83',4);stroke('M-7 21L7 21M-7 12L7 12',red,4);
        });
      }else{
        shape('M-43 32Q-105 27 -91 -21L-78 -55Q-73 -70 -55 -63Q-41 -61 -44 -43Z','#77758f',4);
        stroke('M-73 -48L-82 -8',lime,5);dot(-83,-19,7,7,black,3);dot(-69,-55,7,7,black,3);
      }
    }
    // Seated onesie has its own silhouette instead of sleeves over a jacket.
    function hatchling(){
      shape('M-36 -47C-54 -34 -76 19 -50 42C-30 58 32 59 54 39Q76 13 36 -47Z',moss,4);
      dot(0,12,39,38,'#fff1b3',3.4);
      stroke('M-34 8Q0 15 34 8M-31 24Q0 31 31 24','#edc77a',3);
      mirror(()=>{
        at(44,41,1.12,.43,()=>shoe(7));
        shape('M53 -16C74 11 46 29 31 14Q17 2 37 -13',moss,3.8);
        dot(45,2,6,5,'#65c371');
        for(let n=0;n<3;n++)dot(30+n*7,9+n*3,3.3,3.8,milk,1.7);
      });
      // Tiny snap at the throat.
      dot(0,-7,6,6,'#ffbc69',2.3);dot(-1,-9,2,1.6,milk);
    }
    function suit(i,pet){
      const [base,trim,accent]=colors[i];
      const fur={cat:'#fff8ed',samoyed:'#fff5ec',tusong:'#ffc480',pig:'#ffd0bd'}[pet];
      at(144,180,1,0,()=>{
        back(i);
        if(i===7){hatchling();return}
        mirror(()=>{
          shape('M2 11L44 8L44 44L5 44Z',i===5?milk:i===6?'#73768c':base);
          if(i===5)stroke('M33 12V44M39 14V44',red,2.6);
          if(i===6){shape('M21 16h27v20H21Z','#474b60',2.6);stroke('M23 22h23',lime,3)}
          at(25,48,1,0,()=>{c.scale(-1,1);shoe(i)});
        });
        mirror(()=>{
          shape('M29 -32Q58 -32 70 3L48 14L25 -13Z',i===5?navy:base);
          shape('M45 3L66 -7L72 6L51 16Z',accent,3);
          dot(65,14,15,14,fur,3.5);
          stroke('M61 26l1 -5M69 26l1 -5',ink,2.1);
          dot(67,9,5,2.5,'#ffffff75');
        });
        const coat='M-36 -40Q-53 -17 -48 14Q-34 27 0 24Q30 28 49 15Q53 -20 34 -40Z';
        shape(coat,base,4);
        if(i>=9){
          if(i===9){
            mirror(()=>shape('M19 -31H35L29 5H14Z',trim,3));
            shape('M-32 -8H32L39 27Q0 36 -39 27Z',accent,3);
            mirror(()=>dot(24,-2,4,4,milk,2));
            at(-61,21,.95,-.18,()=>{
              shape('M-17 -14Q-34 5 -19 21H19Q34 5 17 -14Z','#d48642');
              shape('M-21 -16H21V-5Q13 -11 10 2Q6 13 0 -2Q-7 -7 -21 -6Z',gold,2.4);
              stroke('M-21 -16H21',milk,4);
            });
          }else if(i===10){
            shape('M-26 -31L-15 -1H15L26 -31L38 -26L29 -1L49 28Q38 39 28 30Q14 42 0 32Q-17 43 -29 31Q-38 40 -48 28L-28 -1L-39 -25Z',trim,3.4);
            at(71,-3,1,.45,()=>{
              stroke('M0 7V40',ink,10);stroke('M0 7V40',base,5);
              shape('M0 6C-45 -43 43 -43 0 6Z',milk,3);stroke('M0 -27V5',ink,2);
            });
          }else if(i===11){
            shape('M-39 -17C-67 -15 -64 16 -48 15Q-46 41 -23 31Q-6 48 10 34Q33 46 40 25Q67 25 55 1Q66 -23 34 -17Z',base,3);
            mirror(()=>shape('M0 -1Q29 -24 27 -2Q29 21 0 4Z',accent,3));
          }else if(i===12){
            mirror(()=>shape('M0 -17Q34 -9 45 -21L65 26Q43 47 10 23Z',base,3));
            for(const j of [-1,1,0])at(j*19,7,.92,-j*.44,()=>shape('M0 -23Q-38 15 -1 39Q37 16 0 -23Z',trim,3));
          }else if(i===13){
            shape('M-36 -19Q-62 1 -61 24Q-48 46 -28 26Q-7 51 11 30Q31 45 42 30Q64 36 61 18Q54 -6 33 -21Z',trim,3.6);
            stroke('M-53 14q13 13 26 0q13 13 26 0q13 13 26 0q13 13 26 0',base,5);
            for(let n=-2;n<=2;n++)dot(n*19,25,4,4,accent,2);
          }else{
            stroke('M-37 -21L37 27',ink,13);stroke('M-37 -21L37 27','#d49656',8);
            at(44,21,1,-.16,()=>{
              shape('M-27 -16H24V18Q0 26 -26 17Z','#b87144',3);
              shape('M-27 -16H24V-3L0 7L-27 -3Z','#f0b675',2.5);star(0,3,.64);
            });
          }
          at(0,i===9||i===10?13:0,.92,0,()=>logo(i));
        }else if(i===5){
          for(let j=-3;j<=3;j++)stroke(`M${j*12} -21v36`,'#efada0',1.6);
          stroke('M-26 -27L0 -8L26 -27M0 -8V22',navy,4);stroke('M-44 12Q0 23 44 12',navy,5);
          dot(0,1,2,2,milk);dot(0,10,2,2,milk);at(22,-2,.89,0,()=>logo(i));
          at(-67,8,1,-.26,()=>{
            shape('M-13 19C-35 1 -26 -18 -18 -14Q-18 -31 -7 -22Q-1 -35 6 -22Q18 -26 15 -4Q35 -18 22 10Q12 30 -13 19Z','#bf673b');
            stroke('M-15 -11L-11 -2M-6 -17L-5 -7M5 -17V-7','#f4ad63',3);at(3,3,.95,0,()=>logo(5));
          });
        }else if(i===6){
          shape('M-48 11Q0 23 48 11V23Q0 35 -48 23Z',trim,3);
          stroke('M-30 -31L33 12',lime,10);
          at(15,3,1,-.23,()=>{shape('M-25 -11Q0 -16 25 -10V12Q0 20 -25 11Z','#7367b3');stroke('M-20 -5H19',milk,2);at(3,3,.63,0,()=>logo(6))});
          stroke('M-26 -17V-1M-18 -16V-5',milk,3);
        }else{
          shape('M-37 -33L0 -12L37 -33L51 21L0 30L-52 21Z',purple);
          stroke('M-47 16L0 24L45 16M0 -9V20',gold,3);star(0,-7,1);star(-26,6,.61);star(24,9,.42);
          at(72,-11,1,.21,()=>{
            stroke('M0 -33V55',ink,10);stroke('M0 -33V55','#fab958',5);
            shape('M2 -66Q-14 -44 21 -42Q11 -18 -13 -36Q-29 -57 2 -66Z',gold);star(11,-57,.77);
            dot(1,24,9,7,fur,2.5);
          });
        }
      });
    }
    function actionCloth(id,i,[,,,,x,y,path]){
      const [base,trim,accent]=colors[i];
      const shapePath=new Path2D(path);
      if(!/-(sleep|toilet|bath|cook|hotpot|lesson|workout|chores|miss|shopping|drowsy|subway|cold)$/.test(id)){
        // Composite the complete accessory behind the pet, not each stroke in reverse.
        const accessory=document.createElement('canvas');accessory.width=accessory.height=288;
        const rear=studio(accessory.getContext('2d'));
        rear.at(id.endsWith('school')?154:142,174,.96,0,()=>rear.back(i));
        c.save();c.globalCompositeOperation='destination-over';c.drawImage(accessory,0,0);c.restore();
      }
      shape(shapePath,base);
      c.save();c.clip(shapePath);
      if(i===5){
        for(let j=50;j<255;j+=10)stroke(`M${j} 100v143`,'#eca192',1.8);
        stroke(`M${x-38} ${y-21}L${x} ${y}l38 -21`,navy,6);
      }else if(i===6){
        for(let j=-40;j<260;j+=30)stroke(`M${j} 240l132 -140`,trim,6);
        stroke(`M0 ${y-50}l285 100`,lime,6);
      }else if(i===7){
        dot(x,y,27,33,accent,2);stroke(`M${x-22} ${y+9}q22 8 44 0`,'#ebbb67',3);
        for(let j=0;j<240;j+=23)dot(j,y-12,4,5,pine);
      }else if(i>=9){
        stroke(`M${x-50} ${y-14}q50 20 100 0`,trim,9);
        if(i===9||i===10)mirrorStraps();
        else if(i===14)stroke(`M${x-36} ${y-26}l72 52`,accent,7);
        else for(let j=-2;j<=2;j++)dot(x+j*17,y+14,10,8,i===11?base:trim,2);
        function mirrorStraps(){for(const n of [-1,1])stroke(`M${x+n*30} ${y-35}l${-n*18} 60`,trim,8)}
      }else{
        for(let j=63;j<250;j+=29)star(j,y+(j%3-1)*13,.44);
        stroke(`M${x-70} ${y+18}q70 -33 139 0`,gold,2);
      }
      shape(shapePath,null,8,'#512f3a32');c.restore();
      if(!/-(miss|drowsy|cold)$/.test(id))at(x,y,id.endsWith('sleep')?1.12:.79,0,()=>logo(i));
      const small=id.startsWith('pig-')||id.endsWith('-game');
      feet[id]?.forEach(([u,v],index)=>at(u,v,small ? .63 : .85,0,()=>{if(index)c.scale(-1,1);shoe(i)}));
    }
    return {at,hat,back,suit,logo,actionCloth,shape};
  }
  function full(id,body){return body>=5&&id.endsWith('-idle')}
  function base(c,art,id,body){
    if(!full(id,body)){c.drawImage(art,0,0,288,288);return}
    const pet=id.split('-')[0],[x,y,s,mask]=heads[pet];
    const {suit,shape}=studio(c);suit(body,pet);
    c.save();c.translate(144,115);c.scale(s,s);c.translate(-x,-y);
    const path=new Path2D(mask);c.save();c.clip(path);c.drawImage(art,0,0,288,288);c.restore();
    // Close the bottom of the face where the original chin meets the body.
    shape(mask.split('L')[0].split('V')[0],null,4);c.restore();
  }
  function layers(c,id,[head,body,fx],rig,t,onlyFx,landmarks){
    if(onlyFx&&fx<5)return;
    const {at,hat,logo,actionCloth}=studio(c);
    if(onlyFx){
      if(fx===7){
        const y=/-(subway|miss|shopping)$/.test(id)?69:157;
        at(32,y+4*Math.sin(t),.98,.18*Math.sin(t),()=>logo(7));
        at(258,57+5*Math.cos(t),.73,-.24,()=>logo(7));
        return;
      }
      if(fx>=5)for(let i=0;i<3;i++)at([28,253,48][i], [119,76,49][i]+9*Math.sin(t+2*i),.58+.19*Math.cos(t+i),fx===5?t:.24*Math.sin(t),()=>logo(fx));
      return;
    }
    if(body>=5&&!full(id,body))actionCloth(id,body,rig);
    if(head>=5){
      const [x,y,r,s]=rig;
      const daily=/-(bath|cook)$/.test(id);
      const fallback=daily?[id.startsWith('cat')?133:141,53,0,.93]:[x,y,r*.012,Math.min(1,s+.1)];
      const anchor=full(id,body)?[144,63,-.045,1]:(crowns[id]||fallback);
      const [u,v,angle,k]=head===7?hoodAnchor(id,body,anchor,landmarks):anchor;
      const height=head>=7?64:50;
      const safeHeight=v-(id.endsWith('school')?11:5)-Math.abs(angle)*32;
      at(u,v,k,angle,()=>{c.scale(1,Math.min(1,Math.max(.32,safeHeight/(height*k))));hat(head)});
    }
  }
  function eye(id,body,x,y){
    if(!full(id,body))return [x,y];
    const [a,b,s]=heads[id.split('-')[0]];return [144+(x-a)*s,115+(y-b)*s];
  }
  return {details,base,layers,eye,full,headProfile:pet=>heads[pet]};
})();
