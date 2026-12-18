// Small vector sprites keep silhouettes and highlights clear at phone scale.
const MineScenes=(()=>{
  const repeat=(n,paint)=>Array.from({length:n},(_,i)=>paint(i)).join('');
  function svg(box,html){
    const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
    node.setAttribute('viewBox',box);node.setAttribute('aria-hidden','true');node.innerHTML=html;return node;
  }
  const face=`<g fill="#382137" stroke="none"><ellipse cx="28" cy="31" rx="2.5" ry="3.6"/><ellipse cx="43" cy="31" rx="2.5" ry="3.6"/>
    <g fill="white"><circle cx="27.4" cy="29.7" r="1"/><circle cx="42.4" cy="29.7" r="1"/></g>
    <g fill="#ff8586"><ellipse cx="25" cy="36" rx="3.6" ry="2.1"/><ellipse cx="46" cy="36" rx="3.6" ry="2.1"/></g>
    <path d="M33 35q2.5 4 5 0" fill="none" stroke="#602740" stroke-width="2.1"/></g>`;
  const sea=[
    `<circle cx="32" cy="32" r="23" fill="#b89bff"/><circle cx="31" cy="28" r="19" stroke="none" fill="#ffeafa"/><ellipse cx="23" cy="21" rx="8" ry="5" fill="white" stroke="none"/>`,
    `<path fill="#ee7694" d="M8 38Q-3 18 13 21Q11 7 24 12Q32 1 40 12Q54 7 52 22Q67 18 56 38L46 51H18Z"/><path d="M13 23L28 39M24 12L30 34M40 12L35 34M52 23L38 39" stroke="#ffceab"/><circle cx="32" cy="35" r="13" fill="#fff1bf"/><circle cx="27" cy="29" r="4" fill="white" stroke="none"/><path fill="#ffad89" d="M5 38Q32 49 59 38Q53 56 32 56T5 38Z"/>`,
    `<path fill="#674488" d="M32 4L39 15 51 11 49 23 61 29 51 37 54 51 41 49 32 61 24 50 10 54 13 40 2 32 15 23 11 10 25 15Z"/><path d="M19 25Q25 16 35 21" stroke="#b099cf"/>${face}`,
    null,null,
    `<g transform="rotate(24 32 31)"><path d="M22 7H43V15H39V25Q59 40 43 55H20Q5 40 26 25V15H22Z" fill="#afffff"/><path fill="#ffb95b" d="M23 4H42V13H23Z"/><path fill="#38c2de" d="M16 37Q28 44 48 37Q50 51 42 55H22Q15 49 16 37Z"/><path fill="#ffe2a6" d="M25 47V23Q36 19 40 24V47Z"/></g>`,
    null,null,
    `<path fill="none" stroke-width="10" stroke="#693048" d="M30 56L32 9M30 38L15 31L12 19M32 44L48 32L53 15M48 31L42 22M22 33L24 24"/><path fill="none" stroke-width="5" stroke="#ff8491" d="M30 56L32 9M30 38L15 31L12 19M32 44L48 32L53 15M48 31L42 22M22 33L24 24"/>`
  ];
  const space=[
    `<path fill="#ffe058" d="M32 4L41 22L60 25L46 39L49 58L32 49L14 58L18 38L4 25L23 22Z"/><path d="M26 28L31 18M15 29H19" stroke="#ffffde"/>`,
    `<circle cx="32" cy="32" r="27" fill="#f5a452"/><circle cx="30" cy="28" r="23" stroke="none" fill="#ffde86"/><g fill="#f8b458" stroke="none"><circle cx="21" cy="22" r="9"/><circle cx="46" cy="34" r="6"/><circle cx="25" cy="45" r="4"/></g><path d="M12 30Q14 16 25 13" fill="none" stroke="#fff9c4"/>`,
    `<path fill="#7a6699" d="M5 36L12 15 29 6 48 13 58 34 49 50 26 57 12 50Z"/><path fill="#bf9dc4" d="M12 15L30 25 48 13 29 6Z"/><circle fill="#41325d" cx="21" cy="35" r="7"/><circle cx="43" cy="42" r="4" fill="#503976"/>`,
    null,null,
    `<g transform="rotate(-24 32 32)"><path fill="#85e2ff" d="M12 36Q16 3 32 8Q53 10 52 36Z"/><path fill="#d6acf9" d="M3 37Q32 23 61 37Q61 49 32 52Q3 49 3 37Z"/><path stroke="#fff" d="M21 22L27 16"/>${repeat(3,i=>`<circle cx="${15+i*17}" cy="39" r="4" fill="#ffe15b"/>`)}</g>`,
    null,null,
    `<g transform="rotate(31 32 32)"><rect x="3" y="21" width="58" height="23" rx="3" fill="#629cfa"/><path stroke="#b5ffff" d="M13 23V42M50 23V42M4 32H59"/><rect x="22" y="12" width="20" height="39" rx="6" fill="#fff0be"/><circle cx="32" cy="35" r="5" fill="#d87493"/><path d="M24 52H40L32 60Z" fill="#ff9856"/></g>`
  ];
  const forest={
    0:'<path fill="#ec9757" d="M12 26H52Q56 47 32 58Q8 47 12 26Z"/><path fill="#805243" d="M6 28Q14 5 32 11L37 4L40 13Q54 13 58 28Z"/><path d="M20 35L22 43" stroke="#ffda91"/>',
    1:'<path fill="#ec7b28" d="M15 13H49L46 20Q66 37 48 55H16Q-2 37 18 20Z"/><path fill="#ffce3b" d="M10 16Q5 9 16 8H48Q59 8 54 17Q52 20 48 19V37Q40 42 39 32V21Q32 26 25 20H14Z"/><path fill="#fff1ad" d="M21 32H35L41 42L35 51H21L15 42Z"/>',
    2:'<path fill="#975b47" d="M10 15H54L53 43L61 52Q31 61 3 52L11 42Z"/><ellipse cx="32" cy="16" rx="23" ry="10" fill="#fbd198"/><ellipse cx="32" cy="16" rx="12" ry="5" fill="none" stroke="#c08151"/><path d="M19 30L16 47M43 39V49"/>',
    5:'<rect x="21" y="21" width="22" height="36" rx="10" fill="#fff2cc"/><path d="M6 33Q5 7 32 5Q59 7 58 33Q32 41 6 33Z" fill="#ff6566"/><g fill="#fffadb" stroke="none"><circle cx="21" cy="21" r="5"/><circle cx="42" cy="16" r="6"/></g>',
    8:`<path d="M29 27L48 59" stroke="#8eee6f" stroke-width="6"/>${repeat(4,i=>`<path transform="rotate(${i*90} 32 30)" fill="#76ec8c" d="M32 30Q7 12 22 5Q28 2 32 9Q36 2 42 5Q57 12 32 30Z"/>`)}`
  };
  const candy={
    0:'<path d="M10 39Q9 10 32 9T54 39V48Q37 55 10 48Z" fill="#ff6f99"/><path stroke="#ffe7eb" stroke-width="6" d="M21 27L27 20"/>',
    1:'<ellipse cx="32" cy="48" rx="29" ry="9" fill="#fff2ee"/><path fill="#ffd15d" d="M15 15H49L55 44Q34 54 9 44Z"/><path fill="#bf623e" d="M13 19Q9 7 32 7T51 19L45 25L37 21Q31 38 25 22Z"/>',
    2:`<circle cx="32" cy="32" r="26" fill="#c78454"/>${repeat(6,i=>`<circle transform="rotate(${i*60} 32 32)" cx="32" cy="16" r="4" fill="#704142" stroke="none"/>`)}<circle fill="#704142" cx="32" cy="32" r="5"/>`,
    5:'<path fill="#ffc780" d="M12 25H52L32 60Z"/><path fill="#a2ffee" d="M10 25C2 17 16 14 18 14Q31 -7 45 13Q63 21 52 29L44 28Q33 38 26 27Q9 37 10 25Z"/><circle cx="33" cy="6" r="5" fill="#ff4964"/>',
    8:'<path stroke="#fff9e2" stroke-width="7" d="M32 31L47 59"/><circle cx="28" cy="24" r="21" fill="#ff6682"/><path stroke="#fff4c4" stroke-width="5" d="M26 24C38 19 39 39 24 36S9 12 26 10Q43 9 44 26" fill="none"/>'
  };
  const friends=[
    `<g fill="#b7fff8" class="mn-tail"><ellipse cx="33" cy="20" rx="10" ry="16"/><ellipse cx="19" cy="19" rx="9" ry="15"/></g><circle cx="17" cy="37" r="14" fill="#fff55d"/><ellipse cx="37" cy="33" rx="19" ry="17" fill="#aae78a"/><path d="M42 18L49 9M35 16V8"/>`,
    `<path fill="#db6d33" d="M25 52Q-3 52 4 19C15 -7 37 9 24 25Q15 32 17 20Q9 41 29 33Z"/><path fill="#ffac59" d="M21 25L20 9L32 16Q39 12 45 17L55 11L54 26Q66 48 43 52L28 51Q11 45 21 25Z"/><path d="M33 18L34 23M41 18V23"/>`,
    `<path fill="#fff8ed" d="M19 24C4 -5 29 -5 31 19H38C43 -9 60 3 50 24Q68 50 36 51Q4 50 19 24Z"/><path d="M21 11L24 19M48 11L45 19" stroke="#ffa4aa"/>`,
    `<path d="M17 22L2 12L4 34L2 50L18 42H48L62 51L60 32L62 14L48 22Z" fill="#ff869b"/><ellipse cx="33" cy="32" rx="20" ry="22" fill="#ff527b"/><path fill="#a9ed75" d="M21 11L32 13L39 5L41 13L50 16L35 21Z"/>`,
    `<rect x="5" y="10" width="54" height="44" rx="19" fill="#55d8c7"/><circle fill="#fffbca" cx="35" cy="32" r="21"/><path stroke="#75dbc6" stroke-width="5" fill="none" d="M25 24Q41 12 48 30T25 44"/>`,
    `<circle cx="32" cy="34" r="26" fill="#eb8d49"/><path fill="#ffd37e" d="M7 34Q6 6 32 6Q59 6 57 32L49 40Q40 52 33 42L21 47Q8 49 7 34Z"/><ellipse cx="32" cy="20" rx="9" ry="6" fill="#ac6047"/><path stroke="#f05287" d="M20 19L15 23M45 23L50 19"/>`
  ];
  function treasure(id,k){
    const art=({sea,space,forest,candy})[id]?.[k];
    if(art)return svg('0 0 64 64',`<g stroke="#50263a" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round">${art}</g>`);
  }
  function sprite(k){
    if(k===18||k===19){
      const ice=k===19;
      return svg('0 0 64 64',`<g stroke="#53304d" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">
        <path fill="#f9ffff" d="M24 9H40V21Q62 35 49 54Q46 59 32 59T15 54Q2 35 24 21Z"/>
        <path fill="${ice?'#56baff':'#ff883e'}" d="M13 34Q25 29 32 34T51 34Q57 58 37 58H27Q7 58 13 34Z"/>
        <rect x="21" y="4" width="22" height="11" rx="4" fill="${ice?'#87fffb':'#ffe867'}"/>
        <path d="M18 31L23 26" stroke="#bee3ff"/>
        ${ice?`<g stroke="#fff">${repeat(3,i=>`<path transform="rotate(${i*60} 32 40)" d="M32 27V53M29 29L32 32L35 29M29 51L32 48L35 51"/>`)}</g>`:
        '<path fill="#fffd74" stroke="#904124" stroke-width="2" d="M33 22H42L35 35H45L25 55L29 42H20Z"/>'}</g>`);
    }
    let art='';
    if(k>=20)art=friends[k-20];
    else if(k===10){
      art=`<path fill="#925037" d="M7 41Q4 20 16 19C10 7 26 6 28 16L40 17C49 6 60 17 52 24Q65 46 46 51H20Z"/>
        <path fill="#ffdcac" d="M15 45C12 27 25 23 36 24Q56 23 55 41Q43 57 15 45Z"/>
        <path fill="#ffc248" d="M13 24Q14 8 31 8T51 25Q32 21 13 24Z"/><circle cx="35" cy="14" r="8" fill="#fffac7"/>
        <path fill="#ffc491" d="M6 52Q1 39 14 40Q24 41 22 52ZM40 52Q39 38 52 40Q62 41 57 52Z"/>`;
    }else if(k===11){
      art=`<path fill="#dbfff5" d="M25 32Q-5 20 9 8Q19 1 29 29Q36 2 48 10Q57 23 27 34Z"/>
      <path fill="#ffbf34" d="M3 35L12 29Q27 13 48 23Q65 34 51 45Q27 57 12 40Z"/><path fill="#93422f" d="M16 27L22 23L19 45L13 41Z"/>`;
    }else if(k<=14){
      const [body,fin]=[['#ff9d35','#f35829'],['#ffc83f','#fa8844'],['#45ddf2','#5672ec']][k-12];
      art=`<g fill="${fin}"><path class="mn-tail" d="M19 31Q1 12 5 28L4 42Q6 49 19 35Z"/><path d="M19 24Q18 4 42 17L45 24ZM23 40Q19 58 40 47L39 41Z"/></g>`;
      if(k===13)art+=repeat(10,i=>`<path fill="${fin}" transform="rotate(${i*36} 34 32)" d="M29 15L34 6L39 15"/>`);
      art+=`<ellipse fill="${body}" cx="35" cy="32" rx="22" ry="${k===13?20:16}"/>
        <path fill="#fff6c1" stroke="none" d="M17 38Q36 43 54 36Q43 56 17 38"/>
        <path d="M24 21Q19 32 24 43" stroke="${k===12?'white':fin}" stroke-width="6" fill="none"/>
        <path d="M46 21Q53 27 51 35" stroke="white" stroke-width="4" opacity=".72" fill="none"/>`;
    }else{
      const [sphere,shade,band]=[['#ffb16a','#ee6580','#fff6b7'],['#ffdd88','#f08747','#ff83bb'],['#76f4ca','#21acc3','#ddfff2']][k-15];
      art=`<circle fill="${shade}" cx="32" cy="31" r="23"/><circle fill="${sphere}" stroke="none" cx="32" cy="28" r="19"/>
        <path d="M14 20Q28 29 49 16" fill="none" stroke="${band}" stroke-width="5"/>
        <path d="M22 15l4 -2" stroke="white"/>
        ${k===16?`<path fill="${band}" d="M8 31C-17 65 76 37 56 20L56 27Q73 26 17 44Q5 46 8 38Z"/>`:
        `<path fill="${band}" d="M6 22L9 16L14 14L9 11L7 6L4 12L1 14L5 17Z"/><circle cx="52" cy="50" r="5" fill="${band}"/>`}`;
    }
    return svg('0 0 64 64',`<g stroke="#50263a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${art}${face}</g>`);
  }
  function ocean(){
    const coral=`<g fill="none" stroke-linecap="round">
      <path stroke="#117c87" stroke-width="12" d="M6 493Q34 467 9 429T7 351M25 491Q6 440 30 414M32 485Q28 455 48 451"/>
      <path stroke="#ff7c84" stroke-width="8" d="M14 494Q27 446 6 420M17 444Q33 438 30 426M17 465Q1 456 5 442M24 488Q29 471 45 468L50 456"/>
      <path stroke="#ffbf8d" stroke-width="4" d="M6 420l5 9M30 426v5M50 456l-2 6"/></g>`;
    return `<path fill="#fff2bf" d="M0 54Q23 38 50 58L78 68H0M310 65Q375 41 400 45V78H310Z"/>
      <circle cx="350" cy="28" r="16" fill="#fff8c3"/><g fill="#fff" opacity=".78"><path d="M0 28Q8 13 27 17Q35 -4 59 18Q80 18 84 28ZM295 42Q307 32 315 34Q322 15 342 35L373 43Z"/></g>
      <path d="M0 60Q68 52 95 62T259 58T400 55V121H0Z" fill="#49d6d4"/>
      <g transform="translate(25 16)" stroke="#735376" stroke-width="2"><path fill="#fff2d5" d="M0 44L6 9H20L26 44Z"/><path fill="#ff7669" d="M-2 10L12 0L27 10ZM3 29L5 20H22L24 29Z"/></g>
      <path fill="#248d9e" d="M0 60Q14 47 30 52T72 66H0Z"/>
      <path fill="#99503b" stroke="#643653" stroke-width="3" d="M69 66H331L310 98H89Z"/><path stroke="#ffdb8e" stroke-width="6" d="M69 68H331"/>
      ${repeat(2,i=>`<g transform="translate(${91+i*217} 80)" fill="none"><circle stroke="#fff4dc" r="12" stroke-width="7"/><circle r="12" stroke="#ff7044" stroke-dasharray="10 9" stroke-width="7"/></g>`)}
      <path fill="#57e5ee" d="M0 86Q18 76 38 86T76 86T114 86T152 86T190 86T228 86T266 86T304 86T342 86T380 86L400 87V128H0Z" stroke="#dcfff5" stroke-width="4"/>
      <path fill="url(#mn-water)" d="M0 92H400V500H0Z"/>
      <g fill="#aefff6" opacity=".11"><path d="M66 91H90L29 363H0V254ZM130 91H184L20 430ZM250 91H360L139 380Z"/></g>
      ${repeat(27,i=>`<circle class="mn-bubble" style="animation-delay:-${i*.67}s" cx="${i*137%393}" cy="${140+i*53%344}" r="${i%4+1.2}" fill="#c9feff26" stroke="#d8ffff" opacity=".55"/>`)}
      <path fill="#202a63" d="M0 463Q52 450 108 477T236 476T400 452V500H0Z"/>${coral}<g transform="translate(400 76) scale(-1 .85)">${coral}</g>`;
  }
  function sky(){
    return `<ellipse fill="none" cx="203" cy="297" rx="266" ry="97" transform="rotate(-38 203 297)" stroke="#d97cff" opacity=".08" stroke-width="61"/>
      ${repeat(84,i=>`<circle cx="${i*149%399}" cy="${i*i*71%499}" r="${i%3*.44+.5}" fill="#ffeec8" opacity=".67"/>`)}
      ${repeat(12,i=>`<path style="animation-delay:-${i*.4}s" class="mn-star" fill="#fff5b2" transform="translate(${(i*147+10)%399} ${(i*51+12)%467})" d="M0 -6L1 -1 5 0 1 1 0 6 -1 1 -5 0 -1 -1Z"/>`)}
      <circle cx="373" cy="21" r="44" fill="#fdba83"/><path d="M338 12Q362 37 413 38" stroke="#f38592" stroke-width="13" fill="none"/>
      <ellipse cx="373" cy="21" rx="66" ry="12" stroke="#ffeca8" stroke-width="5" transform="rotate(-24 373 21)" fill="none"/>
      <path fill="#bb8cff" opacity=".16" d="M158 108H242V468H158Z"/>
      <path stroke="#facfff" stroke-dasharray="3 8" opacity=".55" d="M158 125V452M242 125V452"/>
      <g stroke="#3a316e" stroke-width="3" stroke-linejoin="round">
        <path fill="#8f89d4" d="M62 64H338L317 88H81Z"/><path fill="#eceaff" d="M62 61H338V71H62Z"/>
        ${repeat(2,i=>`<g transform="translate(${96+206*i} 0)"><path fill="#53cdea" d="M-11 85Q0 138 11 85Z"/><path fill="#fff7ab" d="M-5 86Q0 119 5 86Z"/><rect x="-17" y="70" width="34" height="15" rx="6" fill="#ddc7ff"/></g>`)}
        <path fill="#6edce9" d="M117 75H171V82H117ZM229 75H283V82H229Z"/></g>
      <path fill="#544c94" d="M0 458Q116 471 218 486T400 459V500H0Z"/>
      <path fill="#a680d0" d="M0 471L41 478 78 476 134 490 264 491 339 479 366 482 400 470V500H0Z"/>`;
  }
  function woods(){
    const tree=`<path d="M0 0H48Q2 217 39 465L0 500Z" fill="#482e46"/><path d="M9 45Q21 186 5 293M21 415L14 322" stroke="#835345" stroke-width="7" fill="none"/>
      ${repeat(13,i=>`<ellipse cx="${i%3*12}" cy="${18+i*43}" rx="25" ry="14" transform="rotate(-27 ${i%3*12} ${18+i*43})" fill="${i%2?'#226654':'#378663'}"/>`)}`;
    return `<circle cx="203" cy="33" r="20" fill="#ffffb7"/>
      ${repeat(8,i=>`<path d="M${i*57} 0v490" stroke="#162841" opacity=".25" stroke-width="${i%3*8+9}"/>`)}
      ${tree}<g transform="translate(400) scale(-1 1)">${tree}</g>
      <path d="M12 54Q152 89 388 54L385 77Q253 106 11 78Z" fill="#a45b39" stroke="#482534" stroke-width="4"/>
      <path stroke="#92d764" stroke-width="10" fill="none" d="M10 57Q152 89 391 58"/>
      ${repeat(41,i=>`<circle class="mn-star" style="animation-delay:-${i*.13}s" cx="${i*127%400}" cy="${i*73%473}" r="${1+i%3}" fill="#efff8c"/>`)}
      ${repeat(16,i=>`<circle cx="${i*28}" cy="${487+i%4*6}" r="27" fill="${i%2?'#488966':'#2b624c'}"/>`)}
      ${repeat(9,i=>`<path transform="translate(${i*49} 500)" fill="#7abb6e" d="M0 0Q-17 -5 -15 -22Q2 -18 3 -6Q3 -17 20 -24Q20 -7 0 0"/>`)}`;
  }
  function sweets(){
    const cloud='<path d="M0 31Q2 15 23 19Q38 -15 58 14Q83 7 86 29Q70 42 0 31Z" fill="#fff5f0"/>';
    return `${repeat(9,i=>`<g opacity=".45" transform="translate(${i*157%400-45} ${i*53})">${cloud}</g>`)}
      <path d="M-16 87Q27 7 95 85T224 88T422 25" fill="none" stroke="#ffc0aa" stroke-width="23"/>
      <path d="M-16 87Q27 7 95 85T224 88T422 25" fill="none" stroke="#fff4db" stroke-width="10"/>
      <rect x="52" y="60" width="296" height="33" rx="16" fill="#be6359" stroke="#853553" stroke-width="3"/>
      ${repeat(13,i=>`<circle cx="${65+i*22}" cy="68" r="14" fill="#fff1d1"/>`)}
      ${repeat(28,i=>`<path d="M${i*79%400} ${109+i*139%380}l${i%2?6:-6} 5" stroke="${['#ffee80','#ffa3bd','#a7ffff'][i%3]}" stroke-width="4" stroke-linecap="round" opacity=".62"/>`)}
      ${repeat(7,i=>`<g transform="translate(${i*67-35} ${453+i%3*10}) scale(1.4)">${cloud}</g>`)}
      ${repeat(2,i=>`<g transform="translate(${i?354:-12} 400)" stroke="#864259" stroke-width="3">${candy[8]}</g>`)}`;
  }
  function scene(zone,round){
    const oceanMap=zone==='sea',night=round>=4,late=round>=7;
    const colors=zone==='forest'?(night?['#37428b','#123335']:['#69c996','#112f3a']):
      zone==='candy'?(night?['#ffb9ac','#6a4596']:['#ffaabd','#7656ad']):oceanMap?(late?['#ffc278','#ff808e','#278ca0','#163b72']:night?['#49479e','#ff98a7','#447cbe','#261556']:['#65dbff','#fff7cf','#16a9c4','#193a79']):
      late?['#251947','#892c87']:night?['#172554','#065478']:['#180f50','#513682'];
    const gradient=(id,from,to)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
    const art=svg('0 0 400 500',`<defs>${gradient('mn-sky',...colors)}${oceanMap?gradient('mn-water',...colors.slice(2)):''}</defs>
      <rect width="400" height="${oceanMap?115:500}" fill="url(#mn-sky)"/>${({sea:ocean,space:sky,forest:woods,candy:sweets})[zone]()}`);
    art.classList.add('mn-backdrop');return art;
  }
  return {scene,sprite,treasure};
})();
