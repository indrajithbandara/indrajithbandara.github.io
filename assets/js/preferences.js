/* Local presentation preferences. Runs before styles to prevent a theme flash. */
(()=>{
  const root=document.documentElement,systemTheme=matchMedia('(prefers-color-scheme: light)'),systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const read=(key,allowed,fallback)=>{try{const v=localStorage.getItem(key);return allowed.includes(v)?v:fallback;}catch{return fallback;}};
  let lang=read('ib-lang',['en','si'],'en');if(lang==='si')root.lang='si';
  let theme=read('ib-theme',['dark','light','system'],'dark'),motion=read('ib-motion',['system','full','reduce'],'system'),scheme=read('ib-scheme',['default','phosphor','amber','solarized'],'default'),textSize=read('ib-text-size',['90','100','110','120'],'100');
  const effectiveTheme=()=>theme==='system'?(systemTheme.matches?'light':'dark'):theme;
  const reduced=()=>motion==='reduce'||(motion==='system'&&systemMotion.matches);
  const chromeColors={default:{dark:'#000000',light:'#F7F3EA'},phosphor:{dark:'#020a04',light:'#eef7ee'},amber:{dark:'#0d0700',light:'#fdf6e9'},solarized:{dark:'#002b36',light:'#fdf6e3'}};
  function syncChrome(){let m=document.querySelector('meta[name="theme-color"]');if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m);}m.content=chromeColors[scheme][effectiveTheme()];}
  function apply(){syncChrome();if(effectiveTheme()==='light')root.dataset.theme='light';else delete root.dataset.theme;root.dataset.motion=reduced()?'reduce':'full';root.dataset.themePreference=theme;if(scheme==='default')delete root.dataset.scheme;else root.dataset.scheme=scheme;root.dataset.schemePreference=scheme;root.dataset.motionPreference=motion;root.dataset.textSize=textSize;root.style.setProperty('--font-scale',String(Number(textSize)/100));window.dispatchEvent(new Event('portfolio:preferences'));}
  function save(key,value){try{localStorage.setItem(key,value);}catch{}}
  window.PortfolioPreferences={get theme(){return theme;},get motion(){return motion;},get scheme(){return scheme;},setScheme(v){if(!['default','phosphor','amber','solarized'].includes(v))return;scheme=v;save('ib-scheme',v);apply();},get textSize(){return textSize;},setTextSize(v){if(!['90','100','110','120'].includes(v))return;textSize=v;save('ib-text-size',v);apply();},get reduced(){return reduced();},get effectiveTheme(){return effectiveTheme();},setTheme(v){if(!['dark','light','system'].includes(v))return;theme=v;save('ib-theme',v);apply();},setMotion(v){if(!['system','full','reduce'].includes(v))return;motion=v;save('ib-motion',v);apply();},motionQuery:{get matches(){return reduced();},addEventListener(type,listener){if(type==='change')window.addEventListener('portfolio:preferences',listener);}}};
  /* Sri Lanka daypart for the ambient hero tint. Colombo is UTC+5:30 all
     year (no DST), so plain arithmetic beats Intl here. Set before paint,
     then re-arm at each boundary for visitors who stay across one. */
  const day=()=>{const h=(Date.now()/36e5+5.5)%24,b=[5,9,17,20];root.dataset.day=h<5||h>=20?'night':h<9?'dawn':h<17?'day':'dusk';setTimeout(day,(((b.find(x=>x>h)??29)-h)*36e5)+500);};
  day();
  systemTheme.addEventListener('change',apply);systemMotion.addEventListener('change',apply);apply();
})();

/* Automatic updates. This file loads on every public page, so the worker is
   registered here and nowhere else. Cached pages still paint instantly; when
   a new version takes control the page reloads itself once, unless the
   visitor is in the middle of something, in which case it asks instead. */
(()=>{
  if(!('serviceWorker' in navigator)||location.protocol==='file:')return;
  const hadController=!!navigator.serviceWorker.controller;
  let handled=false,lastCheck=0;
  const KEY='ib-update-reload';
  const store=(v)=>{try{if(v===undefined)return +sessionStorage.getItem(KEY)||0;sessionStorage.setItem(KEY,String(v));}catch{return 0;}};
  function busy(){
    if(document.querySelector('dialog[open]'))return true;
    const a=document.activeElement;
    if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return true;
    /* Typed-but-unsent work counts even after the field loses focus. */
    return [...document.querySelectorAll('#pkt input,#pkt textarea,.iterm__form input,textarea')].some(f=>f.type!=='hidden'&&f.value&&f.value.trim());
  }
  function prompt(){
    if(document.getElementById('sw-update'))return;
    const bar=document.createElement('div');bar.id='sw-update';bar.className='sw-update';bar.setAttribute('role','status');
    const text=document.createElement('span');text.textContent='$ new version ready';
    const go=document.createElement('button');go.type='button';go.textContent='Refresh';go.addEventListener('click',()=>{store(Date.now());location.reload();});
    const later=document.createElement('button');later.type='button';later.textContent='Later';later.setAttribute('aria-label','Dismiss update prompt');later.addEventListener('click',()=>bar.remove());
    bar.append(text,go,later);document.body.append(bar);
    /* Compact corner toast (2027-01-02): it must not sit over the hero
       CTAs, so it dismisses itself after ~8s. Hovering or focusing it
       pauses the clock; the footer's update button stays as the
       persistent way to refresh afterwards. */
    let timer=setTimeout(()=>bar.remove(),8000);
    const pause=()=>clearTimeout(timer);
    const resume=()=>{pause();timer=setTimeout(()=>bar.remove(),8000);};
    bar.addEventListener('pointerenter',pause);
    bar.addEventListener('pointerleave',resume);
    bar.addEventListener('focusin',pause);
    bar.addEventListener('focusout',resume);
    const footer=document.getElementById('update-app');if(footer){footer.hidden=false;footer.addEventListener('click',()=>{store(Date.now());location.reload();},{once:true});}
  }
  function apply(){
    if(handled)return;handled=true;
    /* Show the calm update bar instead of force-reloading mid-session,
       which can flash or black-screen on mobile connections. */
    prompt();
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController)apply();});
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.type==='CONTENT_UPDATED')apply();});
  function start(){
    navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(reg=>{
      const check=()=>{const now=Date.now();if(now-lastCheck<30000)return;lastCheck=now;reg.update().catch(()=>{});};
      check();
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check();});
      window.addEventListener('online',check);
      addEventListener('pageshow',check);
      setInterval(()=>{if(document.visibilityState==='visible')check();},5*60000);
    }).catch(()=>{});
  }
  const defer=()=>{if('requestIdleCallback'in window)requestIdleCallback(start,{timeout:3500});else setTimeout(start,1500);};
  if(document.readyState==='complete')defer();else window.addEventListener('load',defer);
})();

/* Old homepage anchors (2026-12-18). The homepage used to hold 21
   sections; the detail now lives on /about/, /work/ and /writing/,
   but links to /#skills and friends are out in the world — in feeds,
   in other people's posts, in bookmarks. This runs before paint on
   the homepage only, and forwards each moved anchor to the section
   itself, not just its new page. history is replaced, so Back goes
   where the visitor came from instead of bouncing through here. */
(() => {
  if (!/^\/(index\.html)?$/.test(location.pathname)) return;
  const moved = {
    overview: '/#explore', blog: '/writing/',
    now: '/about/#now', skills: '/about/#skills',
    experience: '/about/#experience', education: '/about/#education',
    achievements: '/about/#achievements', social: '/about/#social',
    cv: '/about/#cv', privacy: '/about/#privacy',
    'github-stats': '/work/#github-stats', projects: '/work/#projects',
    services: '/work/#services'
  };
  const go = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (moved[id]) location.replace(moved[id]);
  };
  go();
  addEventListener('hashchange', go);
})();
