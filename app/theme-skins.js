// Theme IDs are stable save-file values. Draw once in the 288px rig, then warp
// with the underlying pose. Full-length portraits use the pet's own idle face.
const ThemeSkins=(()=>{
  const ink='#593935',milk='#fff6e3',gold='#ffcf5d',navy='#264260',red='#e85251',
    moss='#86d781',pine='#43ac6c',lime='#ccfa68',black='#38394b',purple='#514782',lilac='#ad92ed';
  const colors={5:[milk,navy,red],6:[black,'#8786a6',lime],7:[moss,pine,'#fff0ab'],8:[purple,lilac,gold]};
  const details={
    5:['棒球小子','弧檐队帽','条纹球衣','旋转棒球','双线球裤 · 红底钉鞋 · 小熊捕手套'],
    6:['高街套装','耳机冷帽','工装卫衣','电光节拍','斜挎小包 · 多袋工装裤 · 厚底球鞋'],
    7:['恐龙睡衣','小龙兜帽','恐龙连体服','破壳彩蛋','奶黄肚皮 · 小肉垫 · 卷卷尾巴'],
    8:['星月魔法师','星月尖帽','夜空斗篷','星屑微光','星纹披风 · 系带短靴 · 月牙法杖']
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
    }
    function hat(i){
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
        if(i===5){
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
      if(!/-(sleep|toilet|bath|cook|hotpot|lesson|chores|miss|shopping|drowsy|subway|cold)$/.test(id)){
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
      const height=head===8||head===7?64:50;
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
