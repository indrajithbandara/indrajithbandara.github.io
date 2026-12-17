/* Local presentation preferences. Runs before styles to prevent a theme flash. */
(()=>{
  const root=document.documentElement,systemTheme=matchMedia('(prefers-color-scheme: light)'),systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const read=(key,allowed,fallback)=>{try{const v=localStorage.getItem(key);return allowed.includes(v)?v:fallback;}catch{return fallback;}};
  let theme=read('ib-theme',['dark','light','system'],'dark'),motion=read('ib-motion',['system','full','reduce'],'system'),scheme=read('ib-scheme',['default','phosphor','amber','solarized'],'default');
  const effectiveTheme=()=>theme==='system'?(systemTheme.matches?'light':'dark'):theme;
  const reduced=()=>motion==='reduce'||(motion==='system'&&systemMotion.matches);
  const chromeColors={default:{dark:'#000000',light:'#F7F3EA'},phosphor:{dark:'#020a04',light:'#eef7ee'},amber:{dark:'#0d0700',light:'#fdf6e9'},solarized:{dark:'#002b36',light:'#fdf6e3'}};
  function syncChrome(){let m=document.querySelector('meta[name="theme-color"]');if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m);}m.content=chromeColors[scheme][effectiveTheme()];}
  function apply(){syncChrome();if(effectiveTheme()==='light')root.dataset.theme='light';else delete root.dataset.theme;root.dataset.motion=reduced()?'reduce':'full';root.dataset.themePreference=theme;if(scheme==='default')delete root.dataset.scheme;else root.dataset.scheme=scheme;root.dataset.schemePreference=scheme;root.dataset.motionPreference=motion;window.dispatchEvent(new Event('portfolio:preferences'));}
  function save(key,value){try{localStorage.setItem(key,value);}catch{}}
  window.PortfolioPreferences={get theme(){return theme;},get motion(){return motion;},get scheme(){return scheme;},setScheme(v){if(!['default','phosphor','amber','solarized'].includes(v))return;scheme=v;save('ib-scheme',v);apply();},get reduced(){return reduced();},get effectiveTheme(){return effectiveTheme();},setTheme(v){if(!['dark','light','system'].includes(v))return;theme=v;save('ib-theme',v);apply();},setMotion(v){if(!['system','full','reduce'].includes(v))return;motion=v;save('ib-motion',v);apply();},motionQuery:{get matches(){return reduced();},addEventListener(type,listener){if(type==='change')window.addEventListener('portfolio:preferences',listener);}}};
  systemTheme.addEventListener('change',apply);systemMotion.addEventListener('change',apply);apply();
})();
