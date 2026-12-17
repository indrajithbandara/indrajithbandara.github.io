/* Portfolio shell: accessible navigation, local theme, and email handoff. */
document.addEventListener('DOMContentLoaded',()=>{
  const $=id=>document.getElementById(id),root=document.documentElement;
  const year=$('year');if(year)year.textContent=new Date().getFullYear();
  const clock=$('localTime');if(clock){const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Colombo',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});const tick=()=>{try{clock.textContent=fmt.format(new Date());}catch{clock.textContent='';}};let timer=null;const start=()=>{tick();if(!timer)timer=setInterval(tick,1000);};const stop=()=>{if(timer){clearInterval(timer);timer=null;}};let seen=false;const live=()=>clock.classList.toggle('live',seen&&!document.hidden);if('IntersectionObserver'in window)new IntersectionObserver(e=>{seen=e[0].isIntersecting;live();}).observe(clock);else seen=true;document.addEventListener('visibilitychange',()=>{document.hidden?stop():start();live();});start();live();}
  const nav=$('nav'),toggle=$('navToggle'),links=$('navLinks'),top=$('backToTop');
  function closeNav(){links?.classList.remove('is-open');toggle?.setAttribute('aria-expanded','false');}
  if(toggle&&links){toggle.addEventListener('click',()=>{const open=links.classList.toggle('is-open');toggle.setAttribute('aria-expanded',String(open));});links.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeNav));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&links.classList.contains('is-open')){closeNav();toggle.focus();}});}
  function scroll(){nav?.classList.toggle('is-scrolled',scrollY>12);top?.classList.toggle('is-visible',scrollY>480);}
  let queued=false;scroll();window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(()=>{scroll();queued=false;});}},{passive:true});top?.addEventListener('click',()=>window.scrollTo({top:0,behavior:window.PortfolioPreferences?.reduced?'auto':'smooth'}));
  const theme=$('themeToggle');
  function syncTheme(){theme?.setAttribute('aria-pressed',String(root.getAttribute('data-theme')==='light'));const pref=window.PortfolioPreferences?.theme||'dark';theme?.setAttribute('title','Theme: '+pref+' (click to change)');theme?.setAttribute('aria-label','Theme: '+pref+'. Activate to change theme');}
  syncTheme();window.addEventListener('portfolio:preferences',syncTheme);
  theme?.addEventListener('click',()=>{const P=window.PortfolioPreferences;if(!P)return;const order=['dark','light','system'];P.setTheme(order[(order.indexOf(P.theme)+1)%3]);});
  const form=$('contactForm'),note=$('formNote');if(form&&note){const errs={name:'Please enter your name.',email:'Please enter a valid email address.',message:'Please write a short message.'};const check=f=>{const el=form.elements[f],box=$(f+'Error'),bad=!el.value.trim()||(f==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));el.setAttribute('aria-invalid',bad?'true':'false');if(box){box.textContent=bad?errs[f]:'';box.hidden=!bad;}return !bad;};['name','email','message'].forEach(f=>form.elements[f]?.addEventListener('input',()=>check(f)));form.addEventListener('submit',e=>{e.preventDefault();if(form.elements.website?.value)return;const ok=['name','email','message'].map(check);if(ok.includes(false)){note.textContent='Please fix the highlighted fields, then try again.';form.querySelector('[aria-invalid="true"]')?.focus();return;}note.textContent='✓ Your email app will open. Send the message there to complete delivery.';const subject=encodeURIComponent('Portfolio inquiry from '+form.elements.name.value.trim()),body=encodeURIComponent(form.elements.message.value.trim()+'\n\nReply email: '+form.elements.email.value.trim());location.href='mailto:indrajithbandarasl@gmail.com?subject='+subject+'&body='+body;});}
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  const copyEmailStatus = document.getElementById('copyEmailStatus');
  if (copyEmailBtn) {
    let copyTimer;
    copyEmailBtn.addEventListener('click', async () => {
      const email = copyEmailBtn.getAttribute('data-copy-email') || 'me@indrajithbandara.is-a.dev';
      let copied = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(email);
          copied = true;
        }
      } catch (_) {
        copied = false;
      }
      if (!copied) {
        try {
          const input = document.createElement('input');
          input.value = email;
          input.setAttribute('readonly', '');
          input.style.position = 'fixed';
          input.style.opacity = '0';
          document.body.appendChild(input);
          input.select();
          copied = document.execCommand('copy');
          document.body.removeChild(input);
        } catch (_) {
          copied = false;
        }
      }
      clearTimeout(copyTimer);
      if (copied) {
        copyEmailBtn.classList.add('is-copied');
        copyEmailBtn.textContent = 'Copied';
        if (copyEmailStatus) copyEmailStatus.textContent = 'Email copied to clipboard.';
      } else if (copyEmailStatus) {
        copyEmailStatus.textContent = 'Copy unavailable — use the email link.';
      }
      copyTimer = setTimeout(() => {
        copyEmailBtn.classList.remove('is-copied');
        copyEmailBtn.textContent = 'Copy email';
        if (copyEmailStatus) copyEmailStatus.textContent = '';
      }, 2800);
    });
  }
});
