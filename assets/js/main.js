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
  /* "Send a packet" contact (2026-12-18). The chooser and the three
     paths are all real markup, so no-JS visitors get the three plain
     mailto forms stacked (noscript.css); here JS just shows one view
     at a time. Delivery is mailto: only — the CSP allows nothing else
     and the site stores nothing — so the sent state says the packet
     is ready in the visitor's email app, never that it arrived. */
  const pkt=$('pkt');
  if(pkt){
    const views=[...pkt.querySelectorAll('[data-pkt-view]')];
    const go=name=>{views.forEach(v=>v.hidden=v.dataset.pktView!==name);pkt.querySelector(`[data-pkt-view="${name}"] .pkt-cmd`)?.focus();};
    pkt.querySelectorAll('[data-pkt-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.pktGo)));
    /* Course Details: reading never selects, selecting never opens,
       and only one description stays open. Real radios underneath,
       so arrow keys and the label work without any of this. */
    const details=[...pkt.querySelectorAll('.pkt-details')];
    details.forEach(btn=>btn.addEventListener('click',()=>{
      const panel=$(btn.getAttribute('aria-controls')),open=btn.getAttribute('aria-expanded')!=='true';
      details.forEach(b=>{b.setAttribute('aria-expanded','false');$(b.getAttribute('aria-controls')).hidden=true;});
      if(!open)return;
      btn.setAttribute('aria-expanded','true');panel.hidden=false;
      if(!window.PortfolioPreferences?.reduced){const h=panel.offsetHeight;panel.animate([{height:'0px',opacity:0,paddingTop:'0px',paddingBottom:'0px'},{height:h+'px',opacity:1}],{duration:190,easing:'ease-out'});}
    }));
    const clockEl=$('pktClock');
    if(clockEl){const day=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Colombo',weekday:'short'}),time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Colombo',hour:'2-digit',minute:'2-digit',hour12:false});const tick=()=>{const n=new Date();clockEl.textContent=`Diyathalawa — ${day.format(n)} ${time.format(n)} (Asia/Colombo)`;};tick();setInterval(tick,20000);}
    const paths={
      studentForm:f=>{const c=f.elements.course.value;return{subject:`[Student · ${c}] Course question from ${f.elements.name.value.trim()}`,detail:`Course: ${c} — already in the message, so I won't ask again.`,lines:[`Course: ${c}`,`Name: ${f.elements.name.value.trim()}`]};},
      institutionForm:f=>{const o=f.elements.organisation.value.trim();return{subject:`[Institution] ${o}`,detail:`Organisation: ${o} — already in the message, so I won't ask again.`,lines:[`Organisation: ${o}`]};},
      researchForm:f=>{const t=f.elements.topic.value.trim();return{subject:`[Research] ${t}`,detail:`Topic: ${t} — already in the message, so I won't ask again.`,lines:[`Topic: ${t}`]};}
    };
    Object.keys(paths).forEach(id=>{
      const form=$(id);if(!form)return;
      const note=form.querySelector('.form-note'),fields=[...form.querySelectorAll('[data-err]')];
      const check=el=>{const box=$(el.id+'Error'),bad=!el.value.trim()||(el.type==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));el.setAttribute('aria-invalid',bad?'true':'false');if(box){box.textContent=bad?el.dataset.err:'';box.hidden=!bad;}return !bad;};
      fields.forEach(el=>el.addEventListener('input',()=>check(el)));
      form.querySelectorAll('input[name="course"]').forEach(r=>r.addEventListener('change',()=>{const e=$('courseError');if(e){e.hidden=true;e.textContent='';}}));
      form.addEventListener('submit',e=>{
        e.preventDefault();if(form.elements.website?.value)return;
        let ok=fields.map(check).every(Boolean);
        if(form.elements.course&&!form.elements.course.value){const err=$('courseError');err.textContent='Pick a course first — Details explains each one.';err.hidden=false;ok=false;if(!form.querySelector('[aria-invalid="true"]')){note.textContent='Pick a course, then try again.';form.querySelector('input[name="course"]').focus();return;}}
        if(!ok){note.textContent='Please fix the highlighted fields, then try again.';form.querySelector('[aria-invalid="true"]')?.focus();return;}
        const p=paths[id](form),body=form.elements.message.value.trim()+'\n\n'+[...p.lines,`Reply email: ${form.elements.email.value.trim()}`].join('\n');
        $('pktSubject').textContent=p.subject;$('pktPayload').textContent=p.detail;go('sent');
        const a=document.createElement('a');a.href='mailto:indrajithbandarasl@gmail.com?subject='+encodeURIComponent(p.subject)+'&body='+encodeURIComponent(body);document.body.append(a);a.click();a.remove();
      });
    });
  }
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
