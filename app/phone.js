// Open the paired home only after verifying the device on this origin.
async function phoneSession(ready) {
  const dialog=document.getElementById('phone'), form=dialog.querySelector('form');
  const input=form.querySelector('input'), error=form.querySelector('[data-error]');
  const help=document.getElementById('install-help'), guide=dialog.querySelector('section');
  const title=dialog.querySelector('h2'), standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
  const params=new URLSearchParams(location.hash.slice(1));
  const invite=params.get('pair');
  if (invite) history.replaceState(null,'','/?app=1');
  if ('serviceWorker' in navigator && location.protocol==='https:') {
    navigator.serviceWorker.register('/sw.js').catch(()=>{});
  }
  if (params.has('join') || location.protocol==='file:' ||
      (!invite && !location.hostname.endsWith('.ts.net') && !new URLSearchParams(location.search).has('app'))) {
    return ready('');
  }
  const installHeaders={Authorization:'Bearer install'};
  async function check(code) {
    const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),10000);
    try {
      const r=await fetch('/api/pair',{method:code?'POST':'GET',headers:installHeaders,body:code||undefined,
        cache:'no-store',signal:abort.signal});
      if(r.status===401) return null;
      if(!r.ok) throw Error();
      return (await r.json()).me;
    }finally{clearTimeout(timer);}
  }
  function ask(message){
    title.textContent='回到我们的小窝';
    error.textContent=message;form.hidden=false;
    if(!dialog.open)dialog.showModal();
  }
  dialog.oncancel=e=>{if(!form.hidden)e.preventDefault();};
  dialog.querySelector('[data-done]').onclick=()=>dialog.close();
  help.onclick=()=>dialog.showModal();
  async function open(code){
    const submit=form.querySelector('button');
    submit.disabled=true;
    try {
      const role=await check(code);
      if(!role)return ask(code?'配对码有误或已过期，请在 Mac 上重新打开手机测试。':'');
      if(code && (await check())!==role)return ask('无法保存身份，请使用 Safari 打开专属链接并允许 Cookie。');
      form.hidden=true;
      dialog.close();
      if(!standalone){
        help.hidden=false;guide.hidden=false;
        title.textContent=role==='cat'?'三花，欢迎回家':'萨摩耶，欢迎回家';
        if(code){
          const pin=document.createElement('strong');
          pin.textContent=code.match(/.{4}/g).join(' ');
          guide.querySelector('[data-code]').replaceChildren('如果从桌面打开时需要配对，请输入：',pin);
          dialog.showModal();
        }
      }
      ready('phone-'+role);
    } catch {
      ask('还没连上。请确认 Tailscale 已连接，Mac 上的小窝正在运行。');
    } finally { submit.disabled=false; }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const value=input.value.toUpperCase().replace(/[\s-]/g,'');
    if(!/^[A-Z2-7]{12}$/.test(value))return ask('请输入 12 位配对码，字母不分大小写。');
    open(value);
  };
  if(invite && !/^[A-Z2-7]{12}$/.test(invite))return ask('配对链接不完整，请输入你的配对码。');
  await open(invite);
}
