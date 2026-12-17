/* ===== roadmap.js ===== */
document.addEventListener('DOMContentLoaded', () => {
  const summary = document.getElementById('github-live-summary');
  const languages = document.getElementById('github-live-languages');
  const projects = document.getElementById('github-recent-projects');
  if (!summary || !languages || !projects) return;

  const base = 'https://api.github.com/users/indrajithbandara';
  const CACHE_KEY = 'ib_github_stats_v1';
  const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

  /* Dated fallback snapshot, verified against the GitHub API on
     2026-12-16. Shown only when live data and cache are both
     unavailable, and always labelled with its date. */
  const SNAPSHOT = {
    date: '16 Dec 2026',
    profile: { public_repos: 46, followers: 1469, following: 9 },
    sampleSize: 46,
    stars: 3,
    languages: [['HTML', 9], ['Python', 4], ['Kotlin', 1], ['TypeScript', 1], ['JavaScript', 1], ['C#', 1], ['CSS', 1]],
    projects: [
      ['nettrace-sentry-agent', 'NetTrace: a deterministic network-planning agent traced with Sentry Agent Tracing (DEV Sentry Challenge submission)', '2026-12-16', 'Python', 'https://github.com/indrajithbandara/nettrace-sentry-agent'],
      ['Privacy-Lock-App', 'Offline-first open-source Android app lock — PIN + biometric, no internet permission, no tracking. Kotlin + Jetpack Compose.', '2026-12-14', 'Kotlin', 'https://github.com/indrajithbandara/Privacy-Lock-App'],
      ['portfolio-thedevxyz-redirect', 'Public repository', '2026-12-03', 'HTML', 'https://github.com/indrajithbandara/portfolio-thedevxyz-redirect'],
      ['digital-business-card', 'A premium, privacy-focused, interactive digital business card for Indrajith Bandara.', '2026-11-27', 'HTML', 'https://github.com/indrajithbandara/digital-business-card'],
      ['link-shortener', 'Public repository', '2026-11-27', 'HTML', 'https://github.com/indrajithbandara/link-shortener'],
      ['portfolio-gooddev-redirect', 'Public repository', '2026-11-27', 'HTML', 'https://github.com/indrajithbandara/portfolio-gooddev-redirect']
    ]
  };

  const get = async url => {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw Error('GitHub API unavailable');
    return r.json();
  };
  function element(tag, text) { const e = document.createElement(tag); e.textContent = text; return e; }
  function render(container, title, rows, note) {
    container.replaceChildren(element('h3', title));
    for (const [label, value] of rows) container.append(element('p', label + ': ' + value));
    if (note) container.append(element('p', note));
  }
  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Number.isFinite(parsed.savedAt)) return null;
      return parsed;
    } catch { return null; }
  }
  function writeCache(patch) {
    try {
      const current = readCache() || {};
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ...current, ...patch, savedAt: Date.now() }));
    } catch { /* storage unavailable: live rendering still works */ }
  }
  function cacheNote(savedAt) {
    const when = new Date(savedAt);
    return 'Cached · ' + when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function renderProfile(u, note) {
    render(summary, 'GitHub profile',
      [['Public repositories', u.public_repos], ['Followers', u.followers], ['Following', u.following]], note);
    const f = document.getElementById('ghFollowers');
    if (f) f.textContent = u.followers;
  }
  async function profile() {
    const cached = readCache();
    if (cached?.profile && Date.now() - cached.savedAt < CACHE_TTL_MS) {
      renderProfile(cached.profile, cacheNote(cached.savedAt));
      return;
    }
    try {
      const u = await get(base);
      if (![u.public_repos, u.followers, u.following].every(Number.isFinite)) throw Error();
      const data = { public_repos: u.public_repos, followers: u.followers, following: u.following };
      writeCache({ profile: data });
      renderProfile(data);
    } catch {
      if (cached?.profile) renderProfile(cached.profile, cacheNote(cached.savedAt));
      else renderProfile(SNAPSHOT.profile, 'Snapshot · ' + SNAPSHOT.date + ' (live data unavailable)');
    }
  }

  function renderRepos(data, note) {
    render(languages, 'Recently updated public repositories',
      [['Sample size', data.sampleSize], ['Stars in sample', data.stars], ...data.languages], note);
    projects.replaceChildren();
    for (const [name, description, updated, language, url] of data.projects) {
      let u;
      try {
        u = new URL(url);
        if (u.protocol !== 'https:' || u.hostname !== 'github.com' || !u.pathname.startsWith('/indrajithbandara/')) continue;
      } catch { continue; }
      const card = element('article', '');
      card.className = 'project-card';
      const a = element('a', 'Repository and documentation');
      a.href = u.href; a.rel = 'noopener noreferrer'; a.target = '_blank';
      card.append(element('h3', name), element('p', description),
        element('p', 'Updated: ' + updated + ' · ' + language), a);
      projects.append(card);
    }
    if (!projects.children.length) projects.textContent = 'No public project results available.';
  }
  async function repos() {
    const cached = readCache();
    if (cached?.repos && Date.now() - cached.savedAt < CACHE_TTL_MS) {
      renderRepos(cached.repos, cacheNote(cached.savedAt));
      return;
    }
    try {
      const raw = await get(base + '/repos?per_page=100&sort=updated&direction=desc&type=owner');
      if (!Array.isArray(raw)) throw Error();
      const pub = raw.filter(r => r.private === false && r.owner?.login === 'indrajithbandara');
      const counts = new Map();
      for (const r of pub) if (!r.fork && r.language) counts.set(r.language, (counts.get(r.language) || 0) + 1);
      const data = {
        sampleSize: pub.length,
        stars: pub.reduce((n, r) => n + (Number.isFinite(r.stargazers_count) ? r.stargazers_count : 0), 0),
        languages: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8),
        projects: pub.filter(r => !r.fork).slice(0, 6).map(r => [
          r.name, r.description || 'Public repository',
          r.updated_at?.slice(0, 10) || 'Unavailable',
          r.language || 'Language unavailable', r.html_url
        ])
      };
      writeCache({ repos: data });
      renderRepos(data);
    } catch {
      if (cached?.repos) renderRepos(cached.repos, cacheNote(cached.savedAt));
      else renderRepos(SNAPSHOT, 'Snapshot · ' + SNAPSHOT.date + ' (live data unavailable)');
    }
  }

  function whenVisible(target, callback) {
    if (!target || !('IntersectionObserver' in window)) { callback(); return; }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); callback(); }
    }, { rootMargin: '350px' });
    io.observe(target);
  }
  whenVisible(summary, profile);
  whenVisible(languages, repos);
});

;
/* ===== credentials.js ===== */
document.addEventListener('DOMContentLoaded', () => {
  const $=id=>document.getElementById(id), grid=$('cd-grid'), status=$('cd-status'); if(!grid)return;
  const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n;};
  const states={active:'Active',expired:'Expired','no-expiration':'No expiration',unavailable:'Status unavailable'};
  const safe=(value,host)=>{try{const u=new URL(value);return u.protocol==='https:'&&u.hostname===host?u.href:null;}catch{return null;}};
  const link=(url,label)=>{const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  async function load(){status.textContent='Loading credentials…';
  try {
    const dataset=await (window.PortfolioData?window.PortfolioData.credentials():fetch('credential-directory.json').then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();})),data=dataset.records.map(r=>({...r,year:r.issueDate.slice(0,4)}));
    const fields={'cd-issuer':'issuer','cd-org':'authorizingOrganization','cd-year':'year','cd-topic':'domains','cd-state':'status','cd-type':'type'};
    const values=key=>[...new Set(data.flatMap(r=>r[key]??['Unavailable']))].sort();
    for(const [id,key] of Object.entries(fields))for(const v of key==='status'?Object.keys(states):values(key))$(id).add(new Option(key==='status'?states[v]:v,v));
    const count=key=>data.filter(r=>r.status===key).length;
    $('cd-stats').replaceChildren(); /* drop loading skeletons */
    for(const [label,value] of [['Transcript records',data.length],['Public Credly count',dataset.publicCredentialCount??'Unavailable'],['Active',count('active')],['Expired',count('expired')],['No expiration',count('no-expiration')],['Status unavailable',count('unavailable')],['Distinct issuer names',values('issuer').length],['Inferred domains',values('domains').length]]){const box=el('div',null,'cd-stat');box.append(el('strong',value),el('span',label));$('cd-stats').append(box);}
    $('cd-sync').textContent='Transcript snapshot: '+dataset.transcriptDate+' · Last successful public-wallet snapshot: '+(dataset.lastSuccessfulSync?.slice(0,10)??'Not available')+' · External cards excluded: '+(dataset.otherPublicCredentialCount??'Unavailable')+' · Validity reflects observed data; issued alone does not imply active.';
    for(const [label,key] of [['Credentials by year','year'],['Top issuers','issuer'],['Knowledge domains (inferred)','domains'],['Credential status','status']]){const section=el('section',null,'cd-chart');section.append(el('h3',label));const counts=values(key).map(v=>[v,data.filter(r=>Array.isArray(r[key])?r[key].includes(v):r[key]===v).length]);counts.sort(key==='year'?(a,b)=>b[0].localeCompare(a[0]):(a,b)=>b[1]-a[1]);const shown=counts.slice(0,key==='issuer'?8:30),max=Math.max(1,...shown.map(x=>x[1]));for(const [name,n] of shown){const row=el('div',null,'cd-bar-row'),text=key==='status'?states[name]:name,meter=el('progress');meter.max=max;meter.value=n;meter.setAttribute('aria-label',text+': '+n);row.append(el('span',text),el('strong',n),meter);section.append(row);}$('cd-analytics').append(section);}
    const latest=el('section',null,'cd-chart');latest.append(el('h3','Latest transcript records'));for(const r of [...data].sort((a,b)=>b.issueDate.localeCompare(a.issueDate)).slice(0,5))latest.append(el('p',r.issueDate+' · '+r.title));$('cd-analytics').append(latest);
    let page=1,filtered=[],compact=false,print=false;const size=18,ids=['cd-search',...Object.keys(fields),'cd-sort'],params=new URLSearchParams(location.search);
    for(const id of ids){const v=params.get(id);if(v!==null&&($(id).tagName==='INPUT'||[...$(id).options].some(o=>o.value===v)))$(id).value=v;}
    const dialog=$('cd-dialog');
    function details(r){const body=$('cd-detail');body.replaceChildren(el('h2',r.title),el('p','Issuer: '+r.issuer),el('p','Authorizing organization: '+(r.authorizingOrganization??'Unavailable')),el('p','Issued: '+r.issueDate),el('p','Expiration: '+(r.expirationDate??'Unavailable')),el('p',states[r.status]),el('p','Type: '+(r.type??'Unavailable')),el('p','Domains (inferred): '+r.domains.join(', ')),el('p',r.description??'Description unavailable'),el('p','Skills: '+(r.skills.join(', ')||'Unavailable')),el('p','Source: '+r.source));const url=safe(r.verificationUrl,'www.credly.com');if(url)body.append(link(url,'Verify on Credly'));const deep=el('a','Open shareable credential page','btn btn--outline');deep.href='platform.html#credential/'+encodeURIComponent(r.id);body.append(deep);dialog.showModal();}
    function card(r){const item=el('article',null,'cd-card'),top=el('div',null,'cd-card-top'),img=safe(r.badgeImage,'images.credly.com');if(img){const image=el('img',null,'cd-badge');image.src=img;image.alt='Official badge for '+r.title;image.loading='lazy';image.width=72;image.height=72;image.addEventListener('error',()=>image.replaceWith(el('span','Credential','cd-badge-fallback')),{once:true});top.append(image);}else top.append(el('span','Credential','cd-badge-fallback'));top.append(el('span',states[r.status],'cd-tag'));item.append(top,el('h3',r.title),el('p',r.issuer,'cd-issuer-name'));if(r.authorizingOrganization)item.append(el('p','Authorized by '+r.authorizingOrganization));item.append(el('time','Issued '+r.issueDate),el('p','Expiration: '+(r.expirationDate??'Unavailable'),'cd-note'),el('p',r.domains.join(' · '),'cd-note'));const url=safe(r.verificationUrl,'www.credly.com');if(url)item.append(link(url,'Verify credential'));else item.append(el('span','Individual verification unavailable','cd-note'));const btn=el('button','Credential details','btn btn--outline');btn.type='button';btn.addEventListener('click',()=>details(r));item.append(btn);return item;}
    function render(){const q=$('cd-search').value.trim().toLowerCase().split(/\s+/).filter(Boolean),sort=$('cd-sort').value;filtered=data.filter(r=>Object.entries(fields).every(([id,key])=>!$(id).value||(Array.isArray(r[key])?r[key].includes($(id).value):(r[key]??'Unavailable')===$(id).value))&&q.every(w=>[r.title,r.issuer,r.authorizingOrganization,...r.domains].join(' ').toLowerCase().includes(w))).sort((a,b)=>sort==='az'?a.title.localeCompare(b.title):sort==='old'?a.issueDate.localeCompare(b.issueDate):b.issueDate.localeCompare(a.issueDate));const pages=Math.max(1,Math.ceil(filtered.length/size));page=Math.max(1,Math.min(page,pages));grid.replaceChildren(...(print?filtered:filtered.slice((page-1)*size,page*size)).map(card));grid.classList.toggle('cd-compact',compact);if(!filtered.length)grid.append(el('p','No matching credentials. Try changing the filters.','cd-empty'));status.textContent=filtered.length?'Showing '+((page-1)*size+1)+'–'+Math.min(page*size,filtered.length)+' of '+filtered.length+' records':'0 matching records';$('cd-page').textContent='Page '+page+' of '+pages;$('cd-prev').disabled=page===1;$('cd-more').disabled=page===pages;$('cd-export').disabled=!filtered.length;const target=new URL(location.href);for(const id of ids){target.searchParams.delete(id);if($(id).value&&!(id==='cd-sort'&&$(id).value==='new'))target.searchParams.set(id,$(id).value);}if(ids.some(id=>target.searchParams.has(id)))target.hash='#badges';history.replaceState(null,'',target);if(!print)$('credential-directory').dispatchEvent(new Event('portfolio:credentials-render',{bubbles:true}));}
    for(const id of ids)$(id).addEventListener(id==='cd-search'?'input':'change',()=>{page=1;render();});$('cd-reset').addEventListener('click',()=>{for(const id of ids)$(id).value=id==='cd-sort'?'new':'';page=1;render();});$('cd-prev').addEventListener('click',()=>{page--;render();});$('cd-more').addEventListener('click',()=>{page++;render();});$('cd-view').addEventListener('click',()=>{compact=!compact;$('cd-view').setAttribute('aria-pressed',String(compact));$('cd-view').textContent=compact?'Card view':'Compact view';render();});
    function download(content,type,name){const url=URL.createObjectURL(new Blob([content],{type})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    $('cd-export').addEventListener('click',()=>{const quote=v=>{let s=String(v??'');if(/^[\s\uFEFF]*[=+@\-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};download('\uFEFF'+[['Title','Issuer','Authorizing organization','Issued','Expiration','Status','Inferred domains','Verification link'],...filtered.map(r=>[r.title,r.issuer,r.authorizingOrganization,r.issueDate,r.expirationDate,states[r.status],r.domains.join('; '),r.verificationUrl])].map(row=>row.map(quote).join(',')).join('\r\n'),'text/csv;charset=utf-8','credentials-filtered.csv');});$('cd-json').addEventListener('click',()=>download(JSON.stringify(dataset,null,2),'application/json','public-credentials.json'));$('cd-print').addEventListener('click',()=>window.print());window.addEventListener('beforeprint',()=>{print=true;render();});window.addEventListener('afterprint',()=>{print=false;render();});render();
  }catch(error){status.textContent='Credential directory unavailable. Please visit the public Credly profile.';}
  }
  if(location.hash==='#badges'||new URLSearchParams(location.search).has('cd-search')||!('IntersectionObserver' in window))load();
  else{status.textContent='The credential directory loads as you approach this section.';const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();load();}},{rootMargin:'350px'});io.observe(document.getElementById('badges'));}
});

;
/* ===== motion.js ===== */
/* Quiet Precision Motion System + Restored Original Terminal Typing + Kinetic Editorial Typography */
document.addEventListener('DOMContentLoaded', () => {
  const reduce = window.PortfolioPreferences?.motionQuery || matchMedia('(prefers-reduced-motion: reduce)');
  const seen = new WeakSet();
  const pending = new Set();

  /* Only major display headings, signature hairlines, and key cards animate once on reveal; no ordinary paragraphs or full-section shifts. */
  const original = '[data-aos],.hero__content,.section__title,.cd-card,.cd-stat';
  const selector = original + ',.platform-view > h2,.bento-card,.project-card,.rec-card';
  const signature = '#skills,#experience,#education,#projects,#achievements,#recommendations,.platform-view';

  /* Restored Original Terminal Typing Experience (from pre-PR #15 main) */
  const terminal = document.getElementById('terminalBody');
  let typingStarted = false;
  let stopTyping = () => {};

  function typeTerminal() {
    const sequence = [['typedName', 0, 720], ['typedRole', 850, 1050]].map(([id, delay, duration]) => {
      const source = document.getElementById(id)?.querySelector('span');
      if (!source) return null;
      const visual = document.createElement('span');
      visual.className = 'terminal-typed';
      visual.setAttribute('aria-hidden', 'true');
      source.classList.add('terminal-source');
      source.after(visual);
      return { source, visual, text: source.textContent, delay, duration, last: -1 };
    }).filter(Boolean);
    if (!sequence.length || !terminal) return;
    terminal.classList.add('terminal-animate');
    let frame;
    const start = performance.now();
    stopTyping = () => {
      cancelAnimationFrame(frame);
      for (const { source, visual } of sequence) {
        source.classList.remove('terminal-source');
        visual.remove();
      }
      terminal.classList.remove('terminal-animate');
    };
    function tick(now) {
      const elapsed = now - start;
      if (reduce.matches || elapsed >= 3200 || !terminal.isConnected) {
        stopTyping();
        return;
      }
      for (const item of sequence) {
        const n = Math.floor(item.text.length * Math.max(0, Math.min(1, (elapsed - item.delay) / item.duration)));
        if (n !== item.last) {
          item.visual.textContent = item.text.slice(0, n);
          item.last = n;
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    setTimeout(stopTyping, 3300);
  }

  const typingObserver = terminal && 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        if (typingStarted || reduce.matches || !entries.some(e => e.isIntersecting && e.intersectionRatio >= 0.4)) return;
        typingStarted = true;
        typingObserver.disconnect();
        /* Sequence after the kinetic hero title (~720ms) so the two
           animations do not compete in the first seconds. */
        setTimeout(() => { if (!reduce.matches) typeTerminal(); }, 780);
      }, { threshold: 0.4 })
    : null;
  if (!reduce.matches && terminal) typingObserver?.observe(terminal);

  /* Kinetic Editorial Typography: accessible letter & word flow on short hero display heading only. */
  function initKineticHeadings() {
    if (reduce.matches) return;
    const heroTitle = document.querySelector('.hero__title');
    if (heroTitle && !heroTitle.dataset.ktReady) {
      heroTitle.dataset.ktReady = '1';
      const fullText = heroTitle.textContent.replace(/\s+/g, ' ').trim();
      if (fullText) heroTitle.setAttribute('aria-label', fullText);
      let charIdx = 0;
      let wordIdx = 0;
      const walk = node => {
        for (const child of [...node.childNodes]) {
          if (child.nodeType === 3) {
            const parts = child.textContent.split(/(\s+)/);
            const frag = document.createDocumentFragment();
            for (const part of parts) {
              if (!part) continue;
              if (/^\s+$/.test(part)) {
                frag.append(document.createTextNode(part));
              } else if (wordIdx === 0 && part.length <= 14) {
                const wordWrap = document.createElement('span');
                wordWrap.className = 'kt-word-group';
                wordWrap.setAttribute('aria-hidden', 'true');
                for (const ch of part) {
                  const cs = document.createElement('span');
                  cs.className = 'kt-char';
                  cs.style.setProperty('--kt-c', String(charIdx++));
                  cs.textContent = ch;
                  wordWrap.append(cs);
                }
                wordIdx++;
                frag.append(wordWrap);
              } else {
                const span = document.createElement('span');
                span.className = 'kt-word';
                span.setAttribute('aria-hidden', 'true');
                span.style.setProperty('--kt-i', String(wordIdx++));
                span.textContent = part;
                frag.append(span);
              }
            }
            child.replaceWith(frag);
          } else if (child.nodeType === 1 && child.tagName !== 'BR') {
            walk(child);
          }
        }
      };
      walk(heroTitle);
      heroTitle.classList.add('kt-hero-ready');
    }
  }
  initKineticHeadings();

  /* Restored count-up for headline stats (280 / 29 / 13 and achievement
     numbers). The real value stays in the DOM for screen readers and
     no-JS; only an aria-hidden copy animates, once, when scrolled into
     view. Reduced-motion and hidden-tab visitors see the final number. */
  const counterStops = [];
  function countUp(el) {
    const raw = el.textContent.trim(); const target = Number(raw.replace(/[^0-9]/g, '')); const suffix = raw.endsWith('+') ? '+' : ''; const grouped = raw.includes(',');
    if (!Number.isInteger(target) || target <= 1) return;
    const source = document.createElement('span');
    source.className = 'motion-count-source';
    source.textContent = el.textContent;
    const display = document.createElement('span');
    display.className = 'motion-count-display';
    display.setAttribute('aria-hidden', 'true');
    display.textContent = '1';
    el.textContent = '';
    el.classList.add('motion-count');
    el.append(source, display);
    const duration = Math.min(1600, Math.max(900, 700 + target * 3));
    let frame;
    const start = performance.now();
    const finish = () => {
      cancelAnimationFrame(frame);
      el.classList.remove('motion-count');
      el.textContent = (grouped ? target.toLocaleString('en-US') : String(target)) + suffix;
    };
    counterStops.push(finish);
    const tick = now => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.max(1, Math.round(target * eased)); display.textContent = (grouped ? v.toLocaleString('en-US') : String(v)) + (p >= 1 ? suffix : '');
      if (p < 1 && !reduce.matches && el.isConnected) frame = requestAnimationFrame(tick);
      else finish();
    };
    frame = requestAnimationFrame(tick);
  }
  const counterSelector = '.stat__num, .achieve-card__num, .bento-num, .cd-stat strong';
  const counted = new WeakSet();
  const counterObserver = (!reduce.matches && 'IntersectionObserver' in window)
    ? new IntersectionObserver(entries => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          counterObserver.unobserve(e.target);
          if (!document.hidden) countUp(e.target);
        }
      }, { threshold: 0.4 })
    : null;
  function observeCounters(scope = document) {
    if (!counterObserver) return;
    scope.querySelectorAll(counterSelector).forEach(el => {
      if (!counted.has(el)) { counted.add(el); counterObserver.observe(el); }
    });
  }
  observeCounters();

  /* Quiet Precision once-only reveal observer. */
  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          observer.unobserve(e.target);
          pending.delete(e.target);
          if (seen.has(e.target)) continue;
          seen.add(e.target);
          if (reduce.matches || document.hidden) continue;
          const el = e.target;
          el.classList.add('motion-seen');
          if (el.matches(signature)) {
            el.classList.add('cinematic-signature-seen');
            continue;
          }
          if (scrollY < 16 && el.matches(original)) continue;
          if (el.closest('.premium-skill')) continue;
          el.classList.add('motion-enter');
          setTimeout(() => el.classList.remove('motion-enter'), 700);
        }
      }, { threshold: 0.12 })
    : null;

  function observe(scope = document) {
    if (!observer || reduce.matches) return;
    for (const el of pending) {
      if (!el.isConnected) {
        observer.unobserve(el);
        pending.delete(el);
      }
    }
    const targets = [
      ...(scope.matches?.(selector + ',' + signature) ? [scope] : []),
      ...scope.querySelectorAll(selector + ',' + signature)
    ];
    for (const el of targets) {
      if (!seen.has(el) && !pending.has(el)) {
        pending.add(el);
        observer.observe(el);
      }
    }
  }
  observe();
  document.addEventListener('portfolio:credentials-render', e => { observe(e.target); observeCounters(e.target); });

  if ('MutationObserver' in window) {
    const dynamic = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1) observe(node);
        }
      }
    });
    for (const root of document.querySelectorAll('#platform-view,#blog,#github-stats')) {
      dynamic.observe(root, { childList: true, subtree: true });
    }
  }

  /* Per-section motion styles (2026-12-16): each major section gets one
     distinct once-only reveal when it scrolls into view. CSS lives at the
     end of style.css under .sec-motion-in; this only sets the stagger
     index (--i) and flips the class. Reduced motion never triggers it. */
  const secMotion = {
    overview: ['.bento-card'],
    skills: ['.premium-skill'],
    experience: ['.timeline__item'],
    certifications: ['.cert-card', '.partner-pill'],
    education: ['.timeline__item'],
    'github-stats': ['.ghstats__grid .project-card', '#github-recent-projects .project-card'],
    projects: ['.project-card'],
    services: ['.teaching-card'],
    teaching: ['.teaching-card'],
    blog: ['.blog__grid .project-card'],
    recommendations: ['.rec-card']
  };
  function triggerSecMotion(section) {
    for (const sel of secMotion[section.id] || []) {
      section.querySelectorAll(sel).forEach((el, i) => el.style.setProperty('--i', String(i)));
    }
    section.classList.add('sec-motion-in');
  }
  const secObserver = (!reduce.matches && 'IntersectionObserver' in window)
    ? new IntersectionObserver(entries => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          secObserver.unobserve(e.target);
          if (!reduce.matches && !document.hidden) triggerSecMotion(e.target);
        }
      }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' })
    : null;
  if (secObserver) {
    for (const id of Object.keys(secMotion)) {
      const section = document.getElementById(id);
      if (section) secObserver.observe(section);
    }
  }

  /* Packet Trace signature motion: one packet routes down a rail at the
     left edge, lighting a node at each section — a traceroute of the
     page. Replaces the old Spatial Scroll Navigator. Decorative only:
     aria-hidden, pointer-events none, hidden under reduced motion. */
  const trackedSections = [...document.querySelectorAll('main section[id], .hero[id]')];
  /* A node for every real section, in DOM order. Major stops keep the
     larger ring; the rest get a quiet dot, so the rail reads as a
     traceroute of the whole page instead of skipping most of it.
     Positions are measured from the sections themselves and measured
     again whenever the page height changes — the credentials
     directory alone grows the page by thousands of pixels after it
     loads, and a rail laid out once at DOMContentLoaded ends up
     pointing at sections that have long since moved. */
  const traceStops = trackedSections;
  const traceMajor = new Set(['home','about','skills','badges','credential-timeline','projects','blog','recommendations','contact']);
  let traceFill = null, tracePacket = null, traceHop = null, traceNodes = [], hopTimer = 0;
  let traceTops = [], traceMax = 1, traceRail = null, traceCurrent = -1, traceDelivered = false;
  if (traceStops.length >= 4 && !document.querySelector('.platform-shell')) {
    const trace = document.createElement('div');
    trace.className = 'packet-trace';
    trace.setAttribute('role', 'navigation');
    trace.setAttribute('aria-label', 'Page sections, as a packet trace');
    traceRail = trace;
    const track = document.createElement('div');
    track.className = 'packet-trace__track';
    traceFill = document.createElement('div');
    traceFill.className = 'packet-trace__fill';
    tracePacket = document.createElement('div');
    tracePacket.className = 'packet-trace__packet';
    trace.append(track, traceFill);
    traceNodes = traceStops.map((sec, i) => {
      const n = document.createElement('a');
      n.className = 'packet-trace__node' + (traceMajor.has(sec.id) ? '' : ' packet-trace__node--minor');
      n.href = '#' + sec.id;
      n.dataset.id = sec.id;
      const title = (sec.querySelector('h1,h2')?.textContent || sec.id).replace(/\s+/g, ' ').trim();
      n.setAttribute('aria-label', 'Hop ' + (i + 1) + ' of ' + traceStops.length + ': ' + title);
      n.title = 'hop ' + String(i + 1).padStart(2, '0') + ' · ' + sec.id;
      /* Async sections can still be growing while the browser travels,
         which lands a plain anchor thousands of pixels short. Travel,
         then correct once if the target has moved under us. */
      n.addEventListener('click', e => {
        e.preventDefault();
        history.pushState(null, '', '#' + sec.id);
        const go = behavior => sec.scrollIntoView({ behavior, block: 'start' });
        go(reduce.matches ? 'auto' : 'smooth');
        [700, 1600].forEach(t => setTimeout(() => {
          /* Sections carry scroll-margin-top for the fixed header, so a
             correct landing sits at that offset, not at y=0. Read it from
             the section instead of hard-coding a second copy here. */
          const want = parseFloat(getComputedStyle(sec).scrollMarginTop) || 0;
          if (location.hash === '#' + sec.id && Math.abs(sec.getBoundingClientRect().top - want) > 80) go(reduce.matches ? 'auto' : 'smooth');
        }, t));
      });
      trace.append(n);
      return n;
    });
    /* A little traffic on the wire: four faint dots drifting down the
       rail on a pure CSS transform loop. Hidden under reduced motion,
       paused while the tab is in the background. */
    for (let i = 0; i < 4; i++) {
      const d = document.createElement('div');
      d.className = 'packet-trace__traffic';
      d.setAttribute('aria-hidden', 'true');
      d.style.animationDelay = (i * -3.7) + 's';
      d.style.animationDuration = (13 + i * 2.5) + 's';
      trace.append(d);
    }
    document.addEventListener('visibilitychange', () => {
      trace.classList.toggle('is-paused', document.hidden);
    });
    trace.append(tracePacket);
    traceHop = document.createElement('div');
    traceHop.className = 'packet-trace__hop';
    traceHop.setAttribute('aria-hidden', 'true');
    document.body.append(trace, traceHop);
  }
  /* Layout position, not the painted one: reveal animations transform
     cards around, and getBoundingClientRect would bake a mid-animation
     offset into the rail. */
  function traceDocTop(el) {
    let y = 0;
    for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
    return y;
  }
  function layoutTrace() {
    if (!traceNodes.length) return;
    traceMax = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    if (traceRail) traceRail.style.setProperty('--rail-h', traceRail.clientHeight + 'px');
    traceTops = traceStops.map(sec => traceDocTop(sec));
    traceStops.forEach((sec, i) => {
      const y = Math.min(Math.max(0, traceTops[i] - innerHeight * 0.35), traceMax);
      traceNodes[i].dataset.y = y;
      traceNodes[i].style.top = ((y / traceMax) * 100) + '%';
    });
  }
  let traceLayoutRaf = 0;
  function queueTraceLayout() {
    if (traceLayoutRaf) return;
    traceLayoutRaf = requestAnimationFrame(() => {
      traceLayoutRaf = 0;
      const before = traceMax;
      layoutTrace();
      if (traceMax !== before || true) updateScrollProgress();
    });
  }
  let scrollRaf = 0;
  function updateScrollProgress() {
    scrollRaf = 0;
    if (!tracePacket) return;
    /* The rail is inset from both ends of the viewport, so the packet
       travels the rail's own height — never off the top or the bottom. */
    const railH = traceRail ? traceRail.clientHeight : innerHeight;
    const railTop = traceRail ? traceRail.offsetTop : 0;
    const p = Math.min(1, Math.max(0, scrollY / traceMax));
    traceFill.style.height = '100%';
    traceFill.style.transform = 'scaleY(' + p + ')';
    tracePacket.style.transform = 'translate(-50%,-50%) translateY(' + (p * railH) + 'px)';
    traceHop.style.transform = 'translateY(-50%) translateY(' + (railTop + p * railH) + 'px)';
    /* The section actually on screen: the last one whose anchor the
       scroll has passed, using the same measured tops as the nodes. */
    let current = 0;
    traceTops.forEach((top, i) => {
      if (scrollY >= top - innerHeight * 0.35 - 4) current = i;
    });
    traceNodes.forEach((n, i) => {
      n.classList.toggle('is-reached', scrollY >= (+n.dataset.y) - 4);
      n.classList.toggle('is-active', i === current);
    });
    /* The label speaks when the packet actually arrives at a new hop,
       then gets out of the way — it doesn't ride the whole scroll. */
    if (current !== traceCurrent) {
      const first = traceCurrent === -1;
      traceCurrent = current;
      traceHop.textContent = 'hop ' + String(current + 1).padStart(2, '0') + ' · ' + trackedSections[current].id + ' ✓';
      if (!first && scrollY > 40) {
        traceHop.classList.add('is-visible');
        clearTimeout(hopTimer);
        hopTimer = setTimeout(() => traceHop.classList.remove('is-visible'), 1400);
      }
    }
    /* End of the route: the whole line lights and hands over to the
       footer's own "packet delivered ✓" moment. */
    const delivered = p >= 0.995;
    if (delivered !== traceDelivered) {
      traceDelivered = delivered;
      traceRail?.classList.toggle('is-delivered', delivered);
      if (delivered) {
        traceHop.textContent = 'packet delivered ✓';
        traceHop.classList.add('is-visible');
        clearTimeout(hopTimer);
        hopTimer = setTimeout(() => traceHop.classList.remove('is-visible'), 2200);
        const dest = document.querySelector('.footer__destination');
        if (dest && !reduce.matches) {
          dest.classList.remove('packet-pop');
          void dest.offsetWidth;
          dest.classList.add('packet-pop');
        }
      }
    }
  }
  window.addEventListener('scroll', () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollProgress);
  }, { passive: true });
  window.addEventListener('resize', queueTraceLayout);
  window.addEventListener('load', queueTraceLayout);
  window.addEventListener('portfolio:preferences', queueTraceLayout);
  if (document.fonts?.ready) document.fonts.ready.then(queueTraceLayout).catch(() => {});
  /* Async content — credentials directory, GitHub stats and graph,
     Latest Writing, images, the text-size control — all change the
     page height after first paint. Watching the body catches every
     one of them without polling, and the rAF queue above keeps a
     burst of changes down to a single re-measure. */
  if (traceNodes.length && 'ResizeObserver' in window) {
    new ResizeObserver(queueTraceLayout).observe(document.body);
  }
  layoutTrace();
  updateScrollProgress();

  /* Zen Reading Mode (for recommendations, articles, case studies & long descriptions). */
  const zenSupported = Boolean(document.querySelector('.recommendations-page, .platform-shell, #blog, #recommendations'));
  if (zenSupported) {
    const ZEN_KEY = 'portfolio_zen_reading';
    const SCALE_KEY = 'portfolio_zen_scale';
    let scale = 1; try { scale = Number(localStorage.getItem(SCALE_KEY) || '1'); } catch {}
    if (![1, 1.1, 1.2].includes(scale)) scale = 1;

    const bar = document.createElement('div');
    bar.className = 'zen-toolbar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Zen Reading Mode controls');

    const dec = document.createElement('button');
    dec.type = 'button';
    dec.className = 'zen-btn';
    dec.textContent = 'A-';
    dec.setAttribute('aria-label', 'Decrease reading font size');

    const inc = document.createElement('button');
    inc.type = 'button';
    inc.className = 'zen-btn';
    inc.textContent = 'A+';
    inc.setAttribute('aria-label', 'Increase reading font size');

    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'zen-btn zen-btn--exit';
    exit.textContent = 'Exit Zen';
    exit.setAttribute('aria-label', 'Exit Zen Reading Mode');

    bar.append(dec, inc, exit);
    document.body.append(bar);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'zen-toggle';
    trigger.textContent = 'Zen Read';
    trigger.setAttribute('aria-pressed', 'false');

    const mountTarget = document.querySelector('.rec-controls') || document.querySelector('.platform-header-actions') || document.querySelector('#recommendations .section__head');
    if (mountTarget) mountTarget.append(trigger);

    function setZen(active, focusExit = false) {
      document.documentElement.dataset.zen = active ? 'true' : 'false';
      document.documentElement.style.setProperty('--zen-scale', String(scale));
      trigger.setAttribute('aria-pressed', String(active));
      trigger.textContent = active ? 'Zen Active' : 'Zen Read';
      try { localStorage.setItem(ZEN_KEY, active ? '1' : '0'); } catch {}
      if (active && focusExit) exit.focus();
    }

    function stepScale(delta) {
      const steps = [1, 1.1, 1.2];
      const idx = Math.max(0, Math.min(steps.length - 1, steps.indexOf(scale) + delta));
      scale = steps[idx];
      document.documentElement.style.setProperty('--zen-scale', String(scale));
      try { localStorage.setItem(SCALE_KEY, String(scale)); } catch {}
    }

    trigger.addEventListener('click', () => setZen(document.documentElement.dataset.zen !== 'true', true));
    exit.addEventListener('click', () => { setZen(false); trigger.focus(); });
    dec.addEventListener('click', () => stepScale(-1));
    inc.addEventListener('click', () => stepScale(1));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && document.documentElement.dataset.zen === 'true') {
        setZen(false);
        trigger.focus();
      }
    });
    try {
      try { if (localStorage.getItem(ZEN_KEY) === '1') setZen(true); } catch {}
    } catch {}
  }


  /* Terminal command headings (2026-12-16): every .eyebrow that reads
     like a shell command gets syntax colours, a blinking caret and a
     fast once-only typewriter reveal on scroll into view. The full
     text stays in aria-label; visual spans are aria-hidden. Chars are
     visibility:hidden until revealed, so layout space is reserved and
     nothing shifts. No-JS / reduced-motion shows the plain heading. */
  const termStops = [];
  function tokeniseHeading(el) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!/^(\$|~\/|\.\/|\/)/.test(text)) return null;
    const dot = el.querySelector('.eyebrow__dot');
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', text);
    const frag = document.createDocumentFragment();
    if (dot) frag.append(dot);
    const chars = [];
    const addToken = (token, cls) => {
      const span = document.createElement('span');
      span.className = cls;
      span.setAttribute('aria-hidden', 'true');
      for (const ch of token) {
        const c = document.createElement('span');
        c.className = 'term-char';
        c.textContent = ch;
        span.append(c);
        chars.push(c);
      }
      frag.append(span);
    };
    const addSpace = () => {
      const c = document.createElement('span');
      c.className = 'term-char';
      c.setAttribute('aria-hidden', 'true');
      c.textContent = ' ';
      frag.append(c);
      chars.push(c);
    };
    let seenCmd = false;
    text.split(' ').forEach((token, i) => {
      if (i) addSpace();
      if (token === '$') { addToken(token, 'term-prompt'); return; }
      if (/^-{1,2}[a-z]/i.test(token)) { addToken(token, 'term-flag'); return; }
      const prefix = token.match(/^(\.\/|~\/|\/)/);
      if (!seenCmd) {
        seenCmd = true;
        if (prefix && token.length > prefix[0].length) {
          addToken(prefix[0], 'term-prompt');
          addToken(token.slice(prefix[0].length), token.startsWith('~/') ? 'term-path' : 'term-cmd');
        } else {
          addToken(token, 'term-cmd');
        }
        return;
      }
      if (token === 'log' && /^\$ git /.test(text)) { addToken(token, 'term-cmd'); return; }
      addToken(token, 'term-path');
    });
    const caret = document.createElement('span');
    caret.className = 'term-caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.textContent = ' \u258c';
    frag.append(caret);
    el.textContent = '';
    el.append(frag);
    el.classList.add('term-heading');
    return { el, chars, caret, done: false };
  }
  const termHeadings = [...document.querySelectorAll('.eyebrow')]
    .map(tokeniseHeading).filter(Boolean);
  function finishHeading(h) {
    if (h.done) return;
    h.done = true;
    h.chars.forEach(c => c.classList.add('on'));
    h.el.append(h.caret);
  }
  function typeHeading(h) {
    if (h.done) return;
    if (reduce.matches || document.hidden || !('IntersectionObserver' in window)) {
      finishHeading(h);
      return;
    }
    const duration = Math.min(750, Math.max(280, h.chars.length * 16));
    const start = performance.now();
    let frame;
    const stop = () => { cancelAnimationFrame(frame); finishHeading(h); };
    termStops.push(stop);
    const tick = now => {
      const p = Math.min(1, (now - start) / duration);
      const n = Math.floor(h.chars.length * p);
      for (let i = 0; i < n; i++) h.chars[i].classList.add('on');
      const next = h.chars[n];
      if (next) next.parentNode.insertBefore(h.caret, next);
      if (p < 1 && !reduce.matches && h.el.isConnected) frame = requestAnimationFrame(tick);
      else finishHeading(h);
    };
    frame = requestAnimationFrame(tick);
  }
  if (reduce.matches || !('IntersectionObserver' in window)) {
    termHeadings.forEach(finishHeading);
  } else {
    const termObserver = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        termObserver.unobserve(e.target);
        const h = termHeadings.find(t => t.el === e.target);
        if (h) typeHeading(h);
      }
    }, { threshold: 0.35 });
    termHeadings.forEach(h => termObserver.observe(h.el));
    termStops.push(() => termObserver.disconnect());
  }

  /* Reduced-motion live toggle handling. */
  reduce.addEventListener('change', () => {
    if (reduce.matches) {
      observer?.disconnect();
      typingObserver?.disconnect();
      pending.clear();
      stopTyping();
      counterStops.splice(0).forEach(stop => stop());
      termStops.splice(0).forEach(stop => stop());
      termHeadings.forEach(finishHeading);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      document.querySelectorAll('.motion-enter,.terminal-animate').forEach(el => {
        el.classList.remove('motion-enter', 'terminal-animate');
      });
      secObserver?.disconnect();
      document.querySelectorAll('.sec-motion-in').forEach(el => el.classList.remove('sec-motion-in'));
    } else {
      observe();
      if (!typingStarted && terminal) typingObserver?.observe(terminal);
    }
  });

  /* Active section indicator in navigation & Spatial Scroll Navigator. */
  if ('IntersectionObserver' in window) {
    const links = [...document.querySelectorAll('.nav__link[href^="#"]')];
    const sections = trackedSections.length ? trackedSections : links.map(a => document.getElementById(a.hash.slice(1))).filter(Boolean);
    const active = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) {
          for (const a of links) {
            if (a.hash === '#' + e.target.id) a.setAttribute('aria-current', 'location');
            else a.removeAttribute('aria-current');
          }
        }
      }
    }, { rootMargin: '-18% 0px -65% 0px' });
    sections.forEach(s => active.observe(s));
  }
});

;
/* ===== main.js ===== */
/* Portfolio shell: accessible navigation, local theme, and email handoff. */
document.addEventListener('DOMContentLoaded',()=>{
  const $=id=>document.getElementById(id),root=document.documentElement;
  const year=$('year');if(year)year.textContent=new Date().getFullYear();
  const clock=$('localTime');if(clock){const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Colombo',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});const tick=()=>{try{clock.textContent=fmt.format(new Date());}catch{clock.textContent='';}};let timer=null;const start=()=>{tick();if(!timer)timer=setInterval(tick,1000);};const stop=()=>{if(timer){clearInterval(timer);timer=null;}};document.addEventListener('visibilitychange',()=>document.hidden?stop():start());start();}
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

;
/* ===== platform-data.js ===== */
/* Public, locally indexed portfolio data. No tokens or arbitrary endpoints. */
(()=>{
  const owner='indrajithbandara',site='https://indrajithbandara.is-a.dev/';
  const sections=[
    ['About','Professional profile · networking, cybersecurity, artificial intelligence and cloud computing','index.html#about'],['Skills','Technical skills and independent professional learning','index.html#skills'],['Professional focus','Cisco instruction and advisory work as described in the public Credly profile; independent professional development','index.html#experience'],['Education','NVQ Level 4 Computer Network Technician · Technical College, Bandarawela · 2019 training','index.html#education'],['Credentials','Historical transcript records, public badge verification and filters','index.html#badges'],['Projects','Portfolio and open-source project showcase','platform.html#projects'],['Teaching','Instructor development and technology education','index.html#teaching'],['Achievements','Professional learning and vocational qualifications','index.html#achievements'],['Articles','Public technical articles and DEV Community','platform.html#research'],['Recommendations','Voices of My Professional Network','recommendations/'],['Contact','Professional contact and collaboration','platform.html#contact'],['Privacy','Privacy and security notice','index.html#privacy'],['Dashboard','Professional statistics and evidence','platform.html#dashboard'],['Learning journey','Credential history and vocational milestones','platform.html#journey'],['Knowledge graph','Inferred domains, issuer and credential relationships','platform.html#graph'],['Skills matrix','Evidence-based skill categories','platform.html#skills'],['Issuers','Issuer directory and credential collections','platform.html#issuers'],['Release center','Public GitHub release information','platform.html#releases'],['Activity','Chronological public learning and project activity','platform.html#activity'],['Digital business card','Public professional links, QR and vCard','platform.html#card'],['Changelog','Public website changes','platform.html#changelog'],['Terminal','Simulated portfolio commands','platform.html#terminal']
  ].map(([title,description,url])=>({kind:'Section',title,description,url}));
  const milestones=[{date:'2019',title:'Computer Network Technician training',description:'Technical College, Bandarawela · NVQ Level 4 vocational training',source:'Confirmed vocational qualification',url:'index.html#education'},{date:'2020-10-02',title:'NVQ Level 4 assessment',description:'Computer Network Technician assessment',source:'Confirmed vocational qualification',url:'index.html#education'},{date:'2026-11-13',title:'NVQ Level 4 certificate received',description:'Certificate physically collected at Technical College, Bandarawela',source:'Confirmed vocational qualification',url:'index.html#education'},{date:'2026-11-25',title:'Portfolio motion and credential modernization',description:'Public source, quality validation and GitHub Pages deployment',source:'Public GitHub PR #4 and #5',url:'https://github.com/indrajithbandara/indrajithbandara.github.io/pull/5'}];
  const projectInfo=[{name:'Portfolio Website',slug:'indrajithbandara.github.io',description:'Professional technology portfolio and public credential directory.',problem:'Present professional learning and public work with transparent evidence.',objectives:'Accessible, fast, trustworthy portfolio.',stack:'HTML, CSS, Vanilla JavaScript, GitHub Pages',architecture:'Static pages, public JSON, browser-side rendering and public API integrations.',status:'Published website',features:'Credential search, analytics, exports, responsive interface and motion system.',security:'Strict CSP, safe DOM rendering, no public access tokens.',limitations:'Credential status reflects source data; public APIs can be unavailable.',web:site},{name:'Undisturbed',slug:'undisturbed',description:'Android app tracking protection project in development.',problem:'App tracking and privacy concerns.',objectives:'Explore app-level privacy protection.',stack:'Android; implementation details are not asserted here.',architecture:'Not independently validated; public documentation only if available.',status:'In development',features:'Project scope: app tracking protection. Core protection functionality is not independently validated.',security:'Privacy and protection claims require functional validation.',limitations:'No production-readiness claim.'},{name:'Privacy Lock',slug:'Privacy-Lock-App',description:'Privacy-focused Android project.',problem:'Protect access to apps and personal privacy.',objectives:'Explore privacy controls and app protection.',stack:'Android; implementation details are not asserted here.',architecture:'Public repository documentation where available.',status:'Development / validation',features:'No unverified feature or release claim.',security:'Protection and authentication require independent validation.',limitations:'Production status not independently established.'}];
  const by=(items,key)=>items.reduce((out,r)=>{for(const v of [].concat(r[key]??[]))out.set(v,(out.get(v)||0)+1);return out;},new Map());
  const sorted=(m)=>[...m].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0])));
  function safeExternal(value,hosts){try{const u=new URL(value);return u.protocol==='https:'&&hosts.includes(u.hostname)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
  const idLink=id=>'platform.html#credential/'+encodeURIComponent(id),issuerLink=issuer=>'platform.html#issuer/'+encodeURIComponent(issuer);
  let credentialsPromise;
  let dashboardPromise;
  function dashboard(){return dashboardPromise??=fetch('dashboard-summary.json',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Dashboard data unavailable');return r.json();}).catch(e=>{dashboardPromise=null;throw e;});}
  function credentials(){return credentialsPromise??=fetch('credential-directory.json',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Credential data unavailable');return r.json();}).then(d=>{if(!Array.isArray(d.records))throw Error('Invalid credential data');return d;}).catch(e=>{credentialsPromise=null;throw e;});}
  const cache=new Map(),inflight=new Map();
  function cacheRead(key){if(cache.has(key))return cache.get(key);try{const v=JSON.parse(sessionStorage.getItem('ib-public-v1-'+key));if(v&&Number.isFinite(v.at)&&v.data!==undefined)return v;}catch{}return null;}
  function cached(key,url,validate){const old=cacheRead(key);if(old&&Date.now()-old.at<600000)return Promise.resolve({...old,source:'cached public snapshot'});if(inflight.has(key))return inflight.get(key);const p=fetch(url,{signal:AbortSignal.timeout(8000),credentials:'omit'}).then(r=>{if(!r.ok)throw Error('Public API '+r.status);return r.json();}).then(raw=>{const value={data:validate(raw),at:Date.now()};cache.set(key,value);try{sessionStorage.setItem('ib-public-v1-'+key,JSON.stringify(value));}catch{}return {...value,source:'live public API'};}).catch(e=>old?{...old,source:'stale public cache (API unavailable)'}:{data:null,at:null,source:'API unavailable',error:e.message}).finally(()=>inflight.delete(key));inflight.set(key,p);return p;}
  function repos(){return cached('repos','https://api.github.com/users/'+owner+'/repos?type=owner&sort=updated&per_page=100',raw=>{if(!Array.isArray(raw))throw Error('Invalid repository response');return raw.filter(r=>r.private===false&&r.owner?.login?.toLowerCase()===owner&&typeof r.name==='string'&&/^[\w.-]+$/.test(r.name)&&safeExternal(r.html_url,['github.com'])&&new URL(r.html_url).pathname.toLowerCase()==='/'+owner+'/'+r.name.toLowerCase()).map(r=>({name:r.name,description:r.description||'',url:r.html_url,stars:Number(r.stargazers_count)||0,forks:Number(r.forks_count)||0,language:r.language||null,updated:r.updated_at||null,fork:!!r.fork,archived:!!r.archived}));});}
  function profile(){return cached('profile','https://api.github.com/users/'+owner,raw=>{if(raw.login?.toLowerCase()!==owner||![raw.public_repos,raw.followers,raw.following].every(Number.isFinite))throw Error('Invalid profile response');return {publicRepos:raw.public_repos,followers:raw.followers,following:raw.following};});}
  function articles(){return cached('articles','https://dev.to/api/articles?username='+owner+'&per_page=40',raw=>{if(!Array.isArray(raw))throw Error('Invalid article response');return raw.filter(a=>safeExternal(a.url,['dev.to'])&&typeof a.title==='string').map(a=>({title:a.title,description:a.description||'',url:a.url,published:a.published_at||null,tags:Array.isArray(a.tag_list)?a.tag_list:[],minutes:Number.isFinite(a.reading_time_minutes)?a.reading_time_minutes:null}));});}
  async function releases(repo){const list=await repos();const selected=list.data?.find(r=>r.name===repo);if(!selected)return {data:null,source:'Repository not confirmed public'};return cached('release-'+repo,'https://api.github.com/repos/'+owner+'/'+encodeURIComponent(repo)+'/releases?per_page=30',raw=>{if(!Array.isArray(raw))throw Error('Invalid release response');return raw.filter(r=>!r.draft&&safeExternal(r.html_url,['github.com'])&&new URL(r.html_url).pathname.toLowerCase().startsWith('/'+owner+'/'+repo.toLowerCase()+'/releases/')).map(r=>({title:r.name||r.tag_name,tag:r.tag_name,date:r.published_at||null,prerelease:!!r.prerelease,notes:String(r.body||'').slice(0,12000),url:r.html_url,repo}));});}
  const normalize=s=>String(s??'').normalize('NFKC').toLowerCase();
  const normalizedIndex=new WeakMap();
function search(items,query,limit=50){const terms=normalize(query).trim().split(/\s+/).filter(Boolean);const popular=['Go to','Command'];if(!terms.length)return [...items].sort((a,b)=>(popular.indexOf(a.kind)<0?9:popular.indexOf(a.kind))-(popular.indexOf(b.kind)<0?9:popular.indexOf(b.kind))).slice(0,limit);const fuzzy=(term,text)=>{if(text.includes(term))return 3;let i=0;for(const ch of text){if(ch===term[i])i++;if(i===term.length)return 1;}return 0;};return items.map(item=>{let cached=normalizedIndex.get(item);if(!cached){cached={title:normalize(item.title),hay:normalize([item.title,item.description,item.kind,item.keywords].join(' '))};normalizedIndex.set(item,cached);}const {title,hay}=cached;let score=0;for(const t of terms){const inTitle=fuzzy(t,title),inHay=fuzzy(t,hay);if(!inHay)return{item,score:0};score+=inTitle*4+inHay;if(title.startsWith(t))score+=3;}if(item.kind==='Go to'||item.kind==='Command')score+=1;return{item,score};}).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title)).slice(0,limit).map(x=>x.item);}
  async function index(){const d=await credentials().catch(()=>null);return [...sections,...(d?.records||[]).map(r=>({kind:'Credential',title:r.title,description:r.issuer+' · '+r.issueDate,keywords:[r.description,r.authorizingOrganization,...r.domains,...r.skills].join(' '),url:idLink(r.id)})),...projectInfo.map(r=>({kind:'Project',title:r.name,description:r.description,url:'platform.html#project/'+encodeURIComponent(r.slug)})),...milestones.map(r=>({kind:'Milestone',title:r.title,description:r.description,url:r.url}))];}
  async function remoteIndex(){const [r,a]=await Promise.all([repos(),articles()]);return [...(r.data||[]).map(x=>({kind:'Public repository',title:x.name,description:x.description,keywords:x.language,url:'platform.html#project/'+encodeURIComponent(x.name)})),...(a.data||[]).map(x=>({kind:'Article',title:x.title,description:x.description,keywords:x.tags.join(' '),url:x.url}))];}
  window.PortfolioData={owner,site,sections,milestones,projectInfo,by,sorted,safeExternal,idLink,issuerLink,credentials,dashboard,repos,profile,articles,releases,search,index,remoteIndex};
})();

;
/* ===== skills.js ===== */
/* Public evidence, not proficiency ratings. Shared homepage and platform view. */
(()=>{
  const definitions=[
    ['Computer Networking','Computer Networking',/\b(networking|network technician|packet tracer|routing|switching)\b/i,'network','Network foundations, routing and switching.'],
    ['Cisco Technologies',null,/\b(cisco|ccna|ccnp|devnet|packet tracer)\b/i,'network','Cisco networking and DevNet learning.'],
    ['Cybersecurity','Cybersecurity',null,'shield','Security foundations, network and API security.'],
    ['Ethical Hacking',null,/\b(ethical hack(?:ing|er)?|penetration testing|pentest(?:ing)?)\b/i,'shield','Security education and authorized testing concepts.'],
    ['Artificial Intelligence','Artificial Intelligence',null,'spark','AI foundations and applied learning.'],
    ['Generative AI','Generative AI',null,'spark','Generative models and responsible AI learning.'],
    ['AI Agents',null,/\b(agentic|ai agents?|autonomous agents?)\b/i,'spark','Agent-oriented AI learning and professional interest.'],
    ['Cloud Computing','Cloud Computing',null,'cloud','Cloud platforms and infrastructure.'],
    ['Software Development','Software Development',null,'code','Programming and development learning, including Python, JavaScript, C and C++.'],
    ['Linux',null,/\blinux\b/i,'code','Linux systems and command-line learning.'],
    ['DevOps','DevOps',null,'cloud','Automation and deployment concepts.'],
    ['Open Source Technologies','Linux and Open Source',/\bopen.source\b/i,'code','Open-source tools and public development.'],
    ['IT Support','IT Support',null,'network','Technical support and troubleshooting.'],
    ['Digital Transformation',null,/\bdigital transformation\b/i,'cloud','Digital transformation and technology enablement.']
  ];
  const paths={network:'M4 5h16v9H4z M8 19h8 M12 14v5 M8 9h8',shield:'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6',spark:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',cloud:'M6 18a4 4 0 1 1 0-8 6 6 0 0 1 11-2 5 5 0 0 1 1 10z',code:'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 4l-4 16'};
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  function icon(type){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','skill-icon');p.setAttribute('d',paths[type]);svg.append(p);return svg;}
  function link(text,url){const a=el('a',text);a.href=url;return a;}
  const matches=(r,domain,pattern)=>(domain&&r.domains.includes(domain))||(pattern&&pattern.test([r.title,r.issuer,...r.skills].join(' ')));
  async function mount(target){const D=window.PortfolioData;if(!D)return;const cards=el('div',null,'premium-skills-grid');const notice=el('p','Credential counts are overlapping matches from the public transcript, not proficiency scores. Bar length shows relative record count, not proficiency.','skills-evidence-note');const fragments=[];for(const [name,domain,pattern,type,desc] of definitions){const d=el('details',null,'premium-skill'),s=el('summary'),heading=el('span',null,'skill-heading'),count=el('span','Evidence loading…','skill-count'),line=el('span',null,'skill-accent-line'),body=el('div',null,'skill-evidence');d.dataset.category=type;heading.append(icon(type),el('span',name));line.setAttribute('aria-hidden','true');s.append(heading,count,line);body.append(el('p',desc),el('p','Loading related records…'));d.append(s,body);cards.append(d);fragments.push({d,count,body,domain,pattern,name,desc});}target.replaceChildren(notice,cards);
    if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('skill-in-view');observer.unobserve(entry.target);}},{threshold:.15});for(const {d} of fragments)observer.observe(d);}else for(const {d} of fragments)d.classList.add('skill-in-view');
    try{const dataset=await D.credentials();const all=fragments.map(f=>dataset.records.filter(r=>matches(r,f.domain,f.pattern)));const max=Math.max(1,...all.map(r=>r.length));fragments.forEach((f,i)=>{const line=f.d.querySelector('.skill-accent-line');if(line)line.style.width=(all[i].length?Math.max(4,Math.round(all[i].length/max*100)):0)+'%';});for(const [fi,f] of fragments.entries()){const records=all[fi];f.count.textContent=records.length+' related records';let done=false;function draw(){if(done||!f.d.open)return;done=true;f.body.replaceChildren(el('p',f.desc));if(!records.length)f.body.append(el('p','Professional interest; no directly matched transcript record.'));else{const ul=el('ul');for(const r of records.slice(0,5)){const li=el('li');li.append(link(r.title,D.idLink(r.id)));const url=D.safeExternal(r.verificationUrl,['www.credly.com']);if(url){const v=link('Verify',url);v.rel='noopener noreferrer';li.append(document.createTextNode(' · '),v);}ul.append(li);}f.body.append(ul);if(records.length>5){const q=f.domain?'?cd-topic='+encodeURIComponent(f.domain):'?cd-search='+encodeURIComponent(f.name);f.body.append(link('Browse credential directory','index.html'+q+'#badges'));}}if(['Software Development','Open Source Technologies','DevOps','Cybersecurity'].includes(f.name))f.body.append(link('Explore related project case studies','platform.html#projects'));}f.d.addEventListener('toggle',draw);draw();}}catch{for(const f of fragments){f.count.textContent='Evidence unavailable';f.body.replaceChildren(el('p',f.desc),link('Public credential profile','https://www.credly.com/users/indrajithbandara'));}}
  }
  window.PortfolioSkills={mount};document.addEventListener('DOMContentLoaded',()=>{const target=document.querySelector('#premium-skills');if(!target)return;if('IntersectionObserver' in window){const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();mount(target);}},{rootMargin:'240px'});io.observe(target);}else mount(target);});
})();

;
/* ===== platform-shell.js ===== */
/* Shared keyboard UI, local search, preferences, reading progress and PWA. */
document.addEventListener('DOMContentLoaded',()=>{
  const D=window.PortfolioData,P=window.PortfolioPreferences;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const button=(text,fn,cls='btn btn--outline')=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
  function mark(node,text,query){const t=String(text??''),q=query.trim().split(/\s+/).find(Boolean);if(!q){node.textContent=t;return;}const lower=t.toLowerCase(),needle=q.toLowerCase();let start=0,i;while((i=lower.indexOf(needle,start))>=0){node.append(document.createTextNode(t.slice(start,i)),el('mark',t.slice(i,i+q.length)));start=i+q.length;}node.append(document.createTextNode(t.slice(start)));}
  function navigate(url){if(/^https:\/\//.test(url)){const safe=D.safeExternal(url,['github.com','dev.to','www.credly.com','www.linkedin.com','indrajithbandara.is-a.dev']);if(safe)location.href=safe;}else if(url==='recommendations/')location.href=url;else if(/^(?:index|platform)\.html(?:[#?][^\s]*)?$/.test(url))location.href=url;}
  const progress=el('progress',null,'reading-progress');progress.max=100;progress.value=0;progress.setAttribute('aria-hidden','true');document.body.prepend(progress);
  const platformTop=document.body.classList.contains('platform-page')?button('↑',()=>window.scrollTo({top:0,behavior:P.reduced?'auto':'smooth'}),'back-to-top'):null;if(platformTop){platformTop.setAttribute('aria-label','Back to top');document.body.append(platformTop);}
  let queued=false;function readProgress(){queued=false;const total=document.documentElement.scrollHeight-innerHeight;progress.value=total>0?Math.max(0,Math.min(100,scrollY/total*100)):100;platformTop?.classList.toggle('is-visible',scrollY>480);}
  function schedule(){if(!queued){queued=true;requestAnimationFrame(readProgress);}}window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);if('ResizeObserver' in window)new ResizeObserver(schedule).observe(document.body);schedule();
  const dialog=el('dialog',null,'platform-palette');dialog.id='command-palette';dialog.setAttribute('aria-labelledby','palette-title');const title=el('h2','Command palette');title.id='palette-title';const close=button('Close',()=>dialog.close());const head=el('div',null,'palette-head');head.append(title,close);
  const label=el('label','Search commands or public portfolio information');label.htmlFor='palette-input';const input=el('input');input.type='search';input.id='palette-input';input.placeholder='Try: cybersecurity, credentials, projects, light';input.autocomplete='off';input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls','palette-results');input.setAttribute('aria-expanded','true');const help=el('p','Use ↑ and ↓ to select, Enter to open, Escape to close.','platform-note');const result=el('div',null,'palette-results');result.id='palette-results';result.setAttribute('role','listbox');result.setAttribute('aria-label','Search results');const state=el('p',null,'platform-note');state.setAttribute('role','status');dialog.append(head,label,input,help,state,result);document.body.append(dialog);
  const commands=[...D.sections.map(s=>({...s,kind:'Go to',action:()=>navigate(s.url)})),...['dark','light','system'].map(v=>({kind:'Command',title:'Theme: '+v,description:'Set color preference',action:()=>P.setTheme(v)})),...['system','full','reduce'].map(v=>({kind:'Command',title:'Motion: '+v,description:'Set animation preference',action:()=>P.setMotion(v)})),...['default','phosphor','amber','solarized'].map(v=>({kind:'Command',title:'Scheme: '+v,description:'Set terminal colour scheme',action:()=>P.setScheme&&P.setScheme(v)})),{kind:'Go to',title:'Interactive Terminal',description:'Type commands',action:()=>navigate('index.html#terminal')},{kind:'Go to',title:'Now',description:'What I am doing now',action:()=>navigate('index.html#now')},{kind:'Go to',title:'CV',description:'cat cv.txt',action:()=>navigate('index.html#cv')},{kind:'Command',title:'Guided tour',description:'Ten stops through the portfolio — Esc leaves at any point',action:()=>{if(window.PortfolioTour)setTimeout(()=>window.PortfolioTour.start(),0);else location.href='index.html#terminal';}},{kind:'Go to',title:'Credential timeline',description:'How the learning grew, year by year',action:()=>navigate('index.html#credential-timeline')},{kind:'Command',title:'Search credentials',description:'Open the Digital Credentials Center',action:()=>navigate('index.html#badges')}];
  let local=[],remote=[],loaded=false,loading=false,active=0,rows=[],lastFocus=null;
  function render(){const q=input.value.trim();rows=D.search([...commands,...local.filter(x=>x.kind!=='Section'),...remote],q,35);result.replaceChildren();active=0;state.textContent=loading?'Loading public index…':`${rows.length} result${rows.length===1?'':'s'}${rows.length===35?' (first 35)':''}`;input.removeAttribute('aria-activedescendant');if(!rows.length)state.textContent='No matching results. Try a credential title, issuer or command.';rows.forEach((row,i)=>{const b=el('div',null,'palette-result');b.id='palette-option-'+i;b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===active));b.addEventListener('click',()=>activate(i));const title=el('strong'),description=el('span');mark(title,row.title,q);mark(description,row.description||row.kind,q);b.append(el('small',row.kind,'platform-tag'),title,description);if(i===active)b.classList.add('is-current');result.append(b);});if(rows.length)input.setAttribute('aria-activedescendant','palette-option-0');}
  function select(i){if(!rows.length)return;active=Math.max(0,Math.min(rows.length-1,i));[...result.children].forEach((b,n)=>{b.classList.toggle('is-current',n===active);b.setAttribute('aria-selected',String(n===active));});input.setAttribute('aria-activedescendant','palette-option-'+active);result.children[active]?.scrollIntoView({block:'nearest'});}
  function activate(i){const row=rows[i];if(!row)return;dialog.close();if(row.action)row.action();else navigate(row.url);}
  async function open(query=''){if(!dialog.open){lastFocus=document.activeElement;dialog.showModal();}input.value=query;render();input.focus();if(!loaded&&!loading){loading=true;render();try{local=await D.index();render();remote=await D.remoteIndex();}finally{loaded=true;loading=false;render();}}}
  dialog.addEventListener('close',()=>{lastFocus?.focus?.();});input.addEventListener('input',render);input.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dialog.close();}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(active+(e.key==='ArrowDown'?1:-1));}else if(e.key==='Enter'){e.preventDefault();activate(active);}});
  document.querySelectorAll('[data-open-palette]').forEach(b=>b.addEventListener('click',()=>open()));document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();dialog.open?dialog.close():open();}});window.PortfolioShell={open,mark,navigate};
  const offline=document.querySelector('#offline-status');function connectivity(){if(offline){offline.textContent=navigator.onLine?'':'Offline · cached public content only';offline.hidden=navigator.onLine;}}window.addEventListener('online',connectivity);window.addEventListener('offline',connectivity);connectivity();
  const install=document.getElementById('install-app'),ihelp=document.getElementById('install-help');let prompt=null;const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);if(install&&!standalone&&isIOS)install.hidden=false;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;if(install&&!standalone)install.hidden=false;});install?.addEventListener('click',async()=>{if(!prompt){if(ihelp){ihelp.hidden=false;ihelp.textContent='On iPhone/iPad: tap Share, then “Add to Home Screen”.';}return;}const current=prompt;prompt=null;install.hidden=true;await current.prompt();});window.addEventListener('appinstalled',()=>{prompt=null;if(install)install.hidden=true;if(ihelp)ihelp.hidden=true;});
  /* Service worker registration and automatic updates live in preferences.js, which every page loads. */
});

;
/* ===== articles.js ===== */
document.addEventListener("DOMContentLoaded", function () {
  const container = document.getElementById("articles-container");
  if (!container) return;
  const status = message => { container.textContent = message; };
  const CACHE_KEY="ib-dev-articles-cache-v1";
  function render(articles,note){
      if (!Array.isArray(articles) || !articles.length) { status("No articles found."); return false; }
      container.textContent = "";
      articles.forEach(article => {
        const card = document.createElement("div");
        card.className = "project-card";
        const info = document.createElement("div");
        info.className = "book-info";
        const title = document.createElement("h3");
        title.textContent = article.title || "";
        const description = document.createElement("p");
        description.className = "article-excerpt";
        description.textContent = article.description || "";
        const date = document.createElement("p");
        date.textContent = article.published_at ? article.published_at.slice(0, 10) : "Publication date unavailable";
        info.append(title, date, description);
        try {
          const url = new URL(article.url);
          if (url.protocol === "https:" && url.hostname === "dev.to") {
            const link = document.createElement("a");
            link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer";
            link.className = "btn btn--outline"; link.textContent = "Read on DEV.to";
            info.appendChild(link);
          }
        } catch (_) {}
        card.appendChild(info); container.appendChild(card);
      });
      if(note){const n=document.createElement("p");n.className="contrib-note";n.textContent=note;container.appendChild(n);}
      return true;
  }
  function load(){
    let cached=null;
    try{cached=JSON.parse(localStorage.getItem(CACHE_KEY)||"null");}catch(_){}
    if(cached&&cached.articles)render(cached.articles,"Cached "+cached.date+" · refreshing…");
    else status("Loading latest articles…");
    fetch("https://dev.to/api/articles?username=indrajithbandara&per_page=3",{signal:AbortSignal.timeout(8000)})
    .then(response => { if (!response.ok) throw Error("Feed unavailable"); return response.json(); })
    .then(articles => {
      if(render(articles)){
        try{localStorage.setItem(CACHE_KEY,JSON.stringify({date:new Date().toISOString().slice(0,10),articles:articles.map(a=>({title:a.title,description:a.description,published_at:a.published_at,url:a.url}))}));}catch(_){}
      }
    }).catch(() => {
      if(cached&&cached.articles)render(cached.articles,"Snapshot · "+cached.date+" (live data unavailable)");
      else status("Unable to load articles right now. Read them on DEV Community: dev.to/indrajithbandara");
    });}
  status('Latest articles load when this section is visible.');
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load();}},{rootMargin:'400px'});observer.observe(container);}else load();
});


;
/* ===== features.js ===== */
/* Terminal feature set (2026-12-17): boot sequence, command palette,
   keyboard shortcuts, interactive terminal, contribution graph,
   colour-scheme picker wiring, output-print reveal. Vanilla JS. */
(() => {
  const reduced = () => window.PortfolioPreferences?.reduced ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- colour scheme picker ---------- */
  const schemeSelect = $('#schemeSelect');
  if (schemeSelect) {
    schemeSelect.value = document.documentElement.dataset.scheme || 'default';
    schemeSelect.addEventListener('change', () => {
      window.PortfolioPreferences?.setScheme?.(schemeSelect.value);
    });
  }

  /* ---------- sections registry (palette + shortcuts) ---------- */
  const targets = [
    ['home', 'Home'], ['overview', 'Platform Architecture'], ['terminal', 'Interactive Terminal'],
    ['about', 'About'], ['now', 'Now'], ['skills', 'Technical Skills'],
    ['experience', 'Professional Focus'], ['certifications', 'Credentials & Learning'],
    ['education', 'Education'], ['badges', 'Digital Credentials Center'],
    ['github-stats', 'GitHub Statistics'], ['projects', 'Featured Projects'],
    ['services', 'Work With Me'], ['teaching', 'Teaching & Training'],
    ['achievements', 'Achievements'], ['blog', 'Latest Writing'],
    ['recommendations', 'Voices of My Professional Network'], ['cv', 'CV'],
    ['social', 'Connect With Me'], ['privacy', 'Privacy & Security'], ['contact', 'Contact']
  ].filter(([id]) => document.getElementById(id));
  const pages = [
    ['platform.html', 'Technology Platform'], ['research/', 'Research'],
    ['recommendations/', 'All Recommendations'], ['feeds/', 'Feeds & Subscriptions']
  ];
  const go = href => {
    if (href.startsWith('#')) {
      document.querySelector(href)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' });
      history.replaceState(null, '', href);
    } else location.href = href;
  };

  /* Command palette already exists in platform-shell.js (Ctrl+K,
     Search button, focus return). Reuse it; do not duplicate. */
  /* ---------- keyboard shortcuts ---------- */
  const shortcutMap = { h: '#home', a: '#about', s: '#skills', p: '#projects', w: '#blog', c: '#contact', t: '#terminal', n: '#now', g: '#github-stats', r: '#recommendations' };
  let pendingG = 0;
  const typing = () => {
    const el = document.activeElement;
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' || el.isContentEditable);
  };

  /* ---------- 12. keyboard shortcuts help dialog (2026-12-17) ---------- */
  let shortcutsDialog = null, shortcutsReturn = null;
  const shortcutLabels = { h: 'Home', a: 'About', s: 'Technical Skills', p: 'Featured Projects', w: 'Latest Writing', c: 'Contact', t: 'Interactive Terminal', n: 'Now', g: 'GitHub Statistics', r: 'Voices of My Professional Network' };
  const openShortcuts = () => {
    if (!shortcutsDialog) {
      const mk = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
      const dialog = mk('dialog', null, 'shortcuts-dialog');
      dialog.id = 'shortcuts-help';
      dialog.setAttribute('aria-labelledby', 'shortcuts-title');
      dialog.setAttribute('aria-describedby', 'shortcuts-note');
      const head = mk('div', null, 'palette-head');
      const title = mk('h2', '$ shortcuts --help'); title.id = 'shortcuts-title';
      const close = mk('button', 'Close', 'btn btn--outline'); close.type = 'button';
      close.addEventListener('click', () => dialog.close());
      head.append(title, close);
      const note = mk('p', 'Shortcuts never run while you are typing in a form, the search box or the terminal.', 'shortcuts-note');
      note.id = 'shortcuts-note';
      const row = (keys, what) => {
        const li = mk('li', null, 'shortcuts-row');
        const k = mk('span', null, 'shortcuts-keys');
        keys.forEach((key, i) => { if (i) k.append(mk('span', ' + ', 'shortcuts-plus')); k.append(mk('kbd', key)); });
        li.append(k, mk('span', what));
        return li;
      };
      const group = (name, rows) => {
        const h = mk('h3', name, 'shortcuts-group');
        const ul = mk('ul', null, 'shortcuts-list');
        rows.forEach(r => ul.append(row(r[0], r[1])));
        return [h, ul];
      };
      dialog.append(head, note,
        ...group('Anywhere on the page', [
          [['Ctrl', 'K'], 'Command palette — search sections, credentials and commands (⌘K on a Mac)'],
          [['?'], 'This keyboard shortcuts help'],
          [['Esc'], 'Close this help, the palette, or the mobile menu']
        ]),
        ...group('Jump to a section — press g, then a letter', Object.keys(shortcutMap)
          .filter(k => document.querySelector(shortcutMap[k]))
          .map(k => [['g', k], shortcutLabels[k] || shortcutMap[k]])),
        ...group('Inside the command palette', [
          [['↑'], 'Previous result'], [['↓'], 'Next result'],
          [['Enter'], 'Open the selected result'], [['Esc'], 'Close the palette']
        ]),
        ...group('Inside the interactive terminal', [
          [['↑'], 'Previous command you typed'], [['↓'], 'Next command you typed'],
          [['Tab'], 'Complete the command you are typing — Tab again lists the matches. An empty prompt, or text that matches nothing, never traps Tab, so you can always tab away.']
        ]),
        mk('p', 'Theme, colour scheme and motion have no keyboard shortcut on purpose — use the header controls, or type “Theme: light”, “Scheme: phosphor” or “Motion: reduce” in the command palette (Ctrl+K).', 'shortcuts-note'));
      dialog.addEventListener('close', () => shortcutsReturn?.focus?.());
      dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
      document.body.append(dialog);
      shortcutsDialog = dialog;
    }
    if (!shortcutsDialog.open) { shortcutsReturn = document.activeElement; shortcutsDialog.showModal(); }
    shortcutsDialog.querySelector('button')?.focus();
  };
  document.querySelectorAll('[data-shortcuts-help]').forEach(b => b.addEventListener('click', openShortcuts));
  document.addEventListener('keydown', e => {
    if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '?') { e.preventDefault(); openShortcuts(); return; }
    if (pendingG && Date.now() - pendingG < 1200) {
      const dest = shortcutMap[e.key.toLowerCase()];
      pendingG = 0;
      if (dest && document.querySelector(dest)) { e.preventDefault(); go(dest); }
      return;
    }
    if (e.key.toLowerCase() === 'g') pendingG = Date.now();
  });

  /* ---------- interactive terminal ---------- */
  const termOut = $('#itermOut'), termForm = $('#itermForm'), termInput = $('#itermInput');
  if (termOut && termForm && termInput) {
    const answers = {
      help: 'Commands: whoami · about · skills · projects · teaching · contact · socials · cv · now · ls · history · logo · tour · clear …and a few hidden ones, if you go looking.\nTab completes a command (Tab again lists the matches) · ↑/↓ recall earlier commands.\nShortcuts: Ctrl+K palette · g then p/c/s… jump · ? keyboard shortcuts',
      whoami: 'Indrajith Bandara — Cisco Instructor Trainer · Academy Support Center Manager (Sri Lanka)',
      about: 'Sri Lankan technology educator: networking, cybersecurity, AI, cloud, Linux, open source. Around 7,000 students have taken my courses since 21 Dec 2023.',
      skills: 'Computer Networking · Cisco Technologies · Cybersecurity · Ethical Hacking · AI Agents · Cloud · Linux · DevOps (see Technical Skills section)',
      projects: 'Undisturbed (in development) · Privacy Lock (Kotlin, PIN/fingerprint) · NetIntel AI (in development) · Portfolio Website — see Featured Projects',
      teaching: 'Cisco Networking Academy instructor since Dec 2022; Instructor Trainer since May 2024. Free courses via community groups.',
      contact: 'Use the contact section below, or email me@indrajithbandara.is-a.dev',
      socials: 'GitHub github.com/indrajithbandara · LinkedIn /in/indrajithbandara · DEV.to/indrajithbandara · Credly /users/indrajithbandara',
      cv: 'CV summary is in the CV section — PDF: assets/cv/Indrajith-Bandara-CV.pdf',
      now: 'Teaching Cisco courses · building Privacy Lock · transparency/RTI research · writing on DEV.to (see Now section)',
      sudo: 'Nice try. This portfolio runs on least privilege. 😄',
      ls: 'about/ skills/ projects/ teaching/ writing/ recommendations/ contact/'
    };
    const print = (text, cls) => {
      const line = document.createElement('div');
      if (cls) line.className = cls;
      line.textContent = text;
      termOut.append(line);
      termOut.scrollTop = termOut.scrollHeight;
    };
    /* ---- site-17 A, items 1-4: autocomplete, history, greeting, logo ----
       Only the documented commands complete. The easter eggs stay hidden,
       because listing them on Tab would spoil the joke. */
    const COMMANDS = ['help', 'whoami', 'about', 'skills', 'projects',
      'teaching', 'contact', 'socials', 'cv', 'now', 'ls', 'history',
      'logo', 'banner', 'tour', 'clear'];
    /* Pure, so it can be tested outside a browser. Returns null when Tab
       should keep its normal job: an empty prompt, a space already typed
       (arguments don't complete), or nothing matches. That null is what
       stops the terminal trapping keyboard users. */
    /* iterm-complete:start */
    const completeCommand = (value, commands) => {
      const lead = value.match(/^\s*\$\s*/)?.[0] || '';
      const word = value.slice(lead.length);
      if (!word || /\s/.test(word)) return null;
      const typed = word.toLowerCase().replace(/^\.\//, '');
      if (!typed) return null;
      const matches = commands.filter(c => c.startsWith(typed));
      if (!matches.length) return null;
      if (matches.length === 1) return { value: lead + matches[0] + ' ', matches };
      let prefix = matches[0];
      for (const m of matches) while (!m.startsWith(prefix)) prefix = prefix.slice(0, -1);
      return { value: lead + prefix, matches, extended: prefix.length > typed.length };
    };
    const greetingForHour = hour => hour >= 5 && hour < 12 ? 'Good morning'
      : hour >= 12 && hour < 17 ? 'Good afternoon'
      : hour >= 17 && hour < 21 ? 'Good evening' : 'Up late, or up early?';
    /* iterm-complete:end */
    /* The clock is Indrajith's, not the visitor's, and the line says so
       rather than pretending to know where anyone is. */
    const welcome = () => {
      try {
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit',
          hourCycle: 'h23', weekday: 'short'
        }).formatToParts().map(p => [p.type, p.value]));
        const hour = Number(parts.hour) % 24;
        return `${greetingForHour(hour)} — it's ${parts.weekday} ${parts.hour}:${parts.minute} in Sri Lanka (Asia/Colombo), whatever time it is where you are.`;
      } catch (_) {
        return 'Welcome. This terminal couldn’t read a clock just now, so no fake greeting.';
      }
    };
    const LOGO = [
      '    #  #####  ####       #  #',
      '   #     #    #   #     #    #',
      '  #      #    ####     #      #',
      '   #     #    #   #   #      #',
      '    #  #####  ####   #      #',
      '',
      '  <IB/>  Indrajith Bandara',
      '  networking · cybersecurity · teaching — packets delivered ✓'
    ].join('\n');
    /* A screen reader shouldn't have to sit through a wall of hashes, so
       the art is hidden from it and a plain label takes its place. */
    const printLogo = () => {
      const line = document.createElement('div');
      const label = document.createElement('span');
      label.className = 'sr-only';
      label.textContent = '<IB/> — Indrajith Bandara. Networking, cybersecurity, teaching.';
      const art = document.createElement('pre');
      art.className = 'iterm__ascii';
      art.setAttribute('aria-hidden', 'true');
      art.textContent = LOGO;
      line.append(label, art);
      termOut.append(line);
      termOut.scrollTop = termOut.scrollHeight;
    };
    const history = []; let histAt = -1;
    const showHistory = arg => {
      if (arg === '-c' || arg === 'clear') {
        history.length = 0; histAt = -1;
        print('History cleared. It only ever lived in this tab — nothing was stored or sent anywhere.');
        return;
      }
      if (arg) { print('usage: history          list this session’s commands\n       history -c       forget them'); return; }
      if (!history.length) {
        print('No commands yet this session, so there’s nothing to list. Try "help", "projects" or "logo" — then come back. (The history command itself isn’t recorded, and none of this leaves your browser.)');
        return;
      }
      /* Stored newest-first for the ↑ key; people read oldest-first. */
      print([...history].reverse()
        .map((c, i) => String(i + 1).padStart(4) + '  ' + c).join('\n') +
        '\n\n↑/↓ recall these · "history -c" forgets them');
    };
    print(welcome());
    print('guest@indrajith:~$ help', 'cmd');
    print(answers.help);
    const run = raw => {
      const cmd = raw.trim().toLowerCase().replace(/^\$\s*/, '');
      print('guest@indrajith:~$ ' + raw, 'cmd');
      if (!cmd) return;
      const key = cmd.split(/\s+/)[0].replace('./', '');
      /* `history` isn't recorded, the way HISTIGNORE works in a real
         shell. Otherwise it could never honestly report an empty list. */
      if (key === 'history') { showHistory(cmd.split(/\s+/).slice(1).join(' ')); return; }
      history.unshift(raw.trim()); histAt = -1;
      if (cmd === 'clear') { termOut.textContent = ''; return; }
      if (key === 'tour') { if (!window.PortfolioTour?.start()) print('tour: the guided tour didn’t load, so nothing’s starting. Ctrl+K still jumps anywhere.'); else print('Starting the guided tour — ten hops, about a minute. Esc leaves at any stop.'); return; }
      if (key === 'logo' || key === 'banner') { printLogo(); return; }
      /* 13. easter eggs (2026-12-17): playful, harmless, nothing here
         touches a real system — this is a static page pretending. */
      const eggs = {
        'sudo hire-me': 'Permission granted — well, almost. I can’t sign a contract from a static page,\nbut the contact section below reaches a real human. Packet forwarded. ✓',
        'sudo make-coffee': 'HTTP 418: I’m a teapot. Sri Lankan tea, obviously. 🍵',
        'ping indrajith': 'PING indrajith (Diyathalawa, Sri Lanka)\n64 bytes from indrajith: icmp_seq=1 ttl=64 time=teaching\n64 bytes from indrajith: icmp_seq=2 ttl=64 time=still teaching\n0% packet loss. He usually replies — try the contact section.',
        coffee: 'No coffee here. Tea country. 🍵 Try “sudo make-coffee” if you insist.',
        tea: 'Ceylon tea, brewed properly, no shortcuts. Some things shouldn’t be automated. 🍵',
        exit: 'There’s no exit — this terminal is a web page. The footer has a “Back to top” though. 😄',
        logout: 'You were never logged in. Guest access, least privilege, as it should be.',
        'whoami --fun': 'Network plumber by day, packet poet by night. Still Indrajith, just with better latency.',
        'rm -rf /': 'Absolutely not. Backups exist, but we are not testing them today. 😄',
        traceroute: 'traceroute to a good conversation\n 1  this page\n 2  the contact section\n 3  Indrajith — destination reached ✓',
        uptime: 'Teaching since 21 Dec 2023, and still counting. Load average: students, students, students.',
        '42': 'The answer, yes. The question was probably about subnetting.'
      };
      const egg = eggs[cmd] || (cmd.startsWith('ping ') ? eggs['ping indrajith'] : null) ||
        (cmd.startsWith('rm ') ? eggs['rm -rf /'] : null) ||
        (cmd.startsWith('traceroute') ? eggs.traceroute : null);
      if (egg) print(egg);
      else if (key === 'sudo' && cmd !== 'sudo') print('sudo: ' + cmd.slice(5).trim() + ': not in the sudoers file. This incident will be reported to nobody. 😄');
      else if (answers[key]) print(answers[key]);
      else print(`command not found: ${key} — type "help" for available commands`);
    };
    termForm.addEventListener('submit', e => {
      e.preventDefault(); run(termInput.value); termInput.value = '';
    });
    /* Tab completion. The first Tab extends what you've typed as far as
       the matches agree; a second Tab, when there's nothing left to
       extend, lists them. Shift+Tab, an empty prompt, a cursor that
       isn't at the end and text that matches nothing all fall through to
       the browser, so nobody gets stuck in here. Touch keyboards have no
       Tab to lose, and the chips below still cover them. */
    let tabPending = null;
    termInput.addEventListener('input', () => { tabPending = null; });
    termInput.addEventListener('keydown', e => {
      if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (termInput.selectionStart !== termInput.value.length ||
            termInput.selectionStart !== termInput.selectionEnd) return;
        const done = completeCommand(termInput.value, COMMANDS);
        if (!done) return;
        e.preventDefault();
        if (done.matches.length > 1 && !done.extended) {
          if (tabPending === termInput.value) {
            print('guest@indrajith:~$ ' + termInput.value, 'cmd');
            print(done.matches.join('  '));
            tabPending = null;
          } else tabPending = termInput.value;
          return;
        }
        tabPending = null;
        termInput.value = done.value;
        return;
      }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (histAt < history.length - 1) termInput.value = history[++histAt] || ''; }
      if (e.key === 'ArrowDown') { e.preventDefault(); histAt = Math.max(-1, histAt - 1); termInput.value = histAt < 0 ? '' : history[histAt]; }
    });
    $$('.iterm__chip').forEach(chip =>
      chip.addEventListener('click', () => { run(chip.dataset.cmd); termInput.focus(); }));
  }

  /* ---------- contribution graph (cached, honest fallback) ---------- */
  const contrib = $('#contribGraph');
  if (contrib) {
    const KEY = 'ib-contrib-cache-v1';
    const render = (data, note) => {
      const days = data.contributions || [];
      if (!days.length) return false;
      const total = data.total?.lastYear ?? days.reduce((a, d) => a + (d.count || 0), 0);
      const grid = document.createElement('div');
      grid.className = 'contrib-grid';
      grid.setAttribute('role', 'img');
      grid.setAttribute('aria-label', `GitHub contribution graph: ${total} contributions in the last year`);
      for (const d of days) {
        const cell = document.createElement('span');
        cell.className = 'contrib-cell';
        cell.dataset.level = String(Math.min(4, Math.max(0, d.level || 0)));
        cell.title = `${d.date}: ${d.count} contribution${d.count === 1 ? '' : 's'}`;
        grid.append(cell);
      }
      contrib.innerHTML = '';
      const scroll = document.createElement('div');
      scroll.className = 'contrib-scroll'; scroll.append(grid);
      const p = document.createElement('p');
      p.className = 'contrib-note';
      p.textContent = `${total} contributions in the last year · ${note}`;
      contrib.append(scroll, p);
      return true;
    };
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
    if (cached?.data) render(cached.data, 'cached ' + cached.date);
    const load = () => fetch('https://github-contributions-api.jogruber.de/v4/indrajithbandara?y=last',
      { signal: AbortSignal.timeout(8000) })
      .then(r => { if (!r.ok) throw Error('unavailable'); return r.json(); })
      .then(data => {
        const date = new Date().toISOString().slice(0, 10);
        try { localStorage.setItem(KEY, JSON.stringify({ date, data })); } catch (_) {}
        render(data, 'source: public GitHub profile via github-contributions-api · ' + date);
      })
      .catch(() => { /* fallback link card stays in the HTML */ });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => {
        if (es.some(e => e.isIntersecting)) { io.disconnect(); load(); }
      }, { rootMargin: '400px' });
      io.observe(contrib);
    } else load();
  }

  /* ---------- command-execute output reveal ---------- */
  if (!reduced() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) {
        e.target.classList.add('output-in'); io.unobserve(e.target);
      }
    }, { threshold: 0.12 });
    $$('main section[id]').forEach(s => io.observe(s));
  }
})();

/* Footer packet-trace: packet dot runs along the signature name,
   letters light up as it passes, then the delivered tick pops. */
(() => {
  const reduce = window.PortfolioPreferences?.motionQuery || matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches || !('IntersectionObserver' in window)) return;
  const name = document.querySelector('.footer__signature-name');
  if (!name || name.dataset.packetTrace) return;
  name.dataset.packetTrace = '1';
  const text = name.textContent.trim();
  name.setAttribute('role', 'img');
  name.setAttribute('aria-label', text);
  const frag = document.createDocumentFragment();
  const letters = [];
  for (const ch of text) {
    const s = document.createElement('span');
    s.className = 'packet-letter';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = ch === ' ' ? '\u00a0' : ch;
    frag.append(s);
    letters.push(s);
  }
  const dot = document.createElement('span');
  dot.className = 'footer__packet-dot';
  dot.setAttribute('aria-hidden', 'true');
  frag.append(dot);
  name.textContent = '';
  name.append(frag);
  let raf = 0;
  const finish = () => {
    cancelAnimationFrame(raf);
    dot.classList.remove('is-tracing');
    letters.forEach(l => l.classList.remove('is-lit'));
  };
  reduce.addEventListener?.('change', () => { if (reduce.matches) finish(); });
  const run = () => {
    if (reduce.matches || document.hidden) return;
    const duration = 1150;
    const start = performance.now();
    dot.classList.add('is-tracing');
    const tick = now => {
      const p = Math.min(1, (now - start) / duration);
      const idx = Math.min(letters.length - 1, Math.floor(p * letters.length));
      for (let i = 0; i <= idx; i++) letters[i].classList.add('is-lit');
      const el = letters[idx];
      const x = el.offsetLeft + el.offsetWidth / 2;
      dot.style.transform = 'translateX(' + x + 'px)';
      if (p < 1 && !reduce.matches) { raf = requestAnimationFrame(tick); return; }
      dot.classList.remove('is-tracing');
      const dest = document.querySelector('.footer__destination');
      if (dest) dest.classList.add('packet-pop');
      setTimeout(() => letters.forEach(l => l.classList.remove('is-lit')), 300);
    };
    raf = requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      run();
    }
  }, { threshold: 0.4 });
  io.observe(name);
})();
/* ===== Items 7-10 enhancements (2026-12-17) ===== */
document.addEventListener('DOMContentLoaded', () => {
  const reduced = () => window.PortfolioPreferences?.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 8. Loading skeletons (removed automatically when real content replaces them) */
  const skel = (cls, lines) => {
    const wrap = document.createElement('div');
    wrap.className = 'skeleton ' + cls;
    wrap.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < lines; i++) {
      const bar = document.createElement('span');
      bar.className = 'skeleton__bar' + (i === 0 ? ' skeleton__bar--title' : '');
      wrap.append(bar);
    }
    return wrap;
  };
  const srOnly = text => { const s = document.createElement('span'); s.className = 'sr-only'; s.textContent = text; return s; };
  ['github-live-summary', 'github-live-languages'].forEach(id => {
    const el = document.getElementById(id);
    if (el && /Loading/.test(el.textContent)) el.replaceChildren(srOnly(el.textContent.trim()), skel('skeleton--card', 4));
  });
  const articles = document.getElementById('articles-container');
  if (articles && !articles.children.length) {
    articles.textContent = ''; /* the "loads when visible" line shouldn't sit beside the skeletons */
    articles.append(srOnly('Loading latest articles…'));
    for (let i = 0; i < 3; i++) { const c = document.createElement('div'); c.className = 'project-card skeleton-card skeleton-card--article'; c.append(skel('skeleton--card', 5)); articles.append(c); }
  }
  /* Reserve the space the real content will take (2026-12-17 audit).
     The directory renders 8 stats and a page of 18 cards; six short
     skeletons meant the page grew by thousands of pixels under anyone
     already reading below it. Counts and heights (features.css) now
     match the real cards at phone and desktop widths, and the empty
     containers reserve the same space before this script runs. */
  const cdStats = document.getElementById('cd-stats');
  if (cdStats && !cdStats.children.length) {
    for (let i = 0; i < 8; i++) { const c = document.createElement('div'); c.className = 'cd-stat skeleton-card skeleton-card--stat'; c.append(skel('skeleton--card', 2)); cdStats.append(c); }
  }
  const cdGrid = document.getElementById('cd-grid');
  if (cdGrid && !cdGrid.children.length) {
    for (let i = 0; i < 18; i++) {
      const c = document.createElement('div');
      c.className = 'cd-card skeleton-card skeleton-card--credential';
      const top = document.createElement('div'); top.className = 'cd-card-top';
      const badge = document.createElement('span'); badge.className = 'skeleton__badge'; badge.setAttribute('aria-hidden', 'true');
      top.append(badge); c.append(top, skel('skeleton--card', 6)); cdGrid.append(c);
    }
  }
  const ghProjects = document.getElementById('github-recent-projects');
  if (ghProjects && !ghProjects.children.length) {
    ghProjects.append(srOnly('Loading recent repositories…'));
    for (let i = 0; i < 6; i++) { const c = document.createElement('div'); c.className = 'project-card skeleton-card skeleton-card--repo'; c.append(skel('skeleton--card', 5)); ghProjects.append(c); }
  }
  const contrib = document.getElementById('contribGraph');
  if (contrib && !contrib.querySelector('.contrib-grid, svg, canvas')) {
    const grid = document.createElement('div');
    grid.className = 'skeleton skeleton--contrib';
    grid.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 52 * 7; i++) grid.append(document.createElement('span'));
    contrib.append(grid);
    const mo = new MutationObserver(() => {
      if (contrib.querySelector('.contrib-grid, svg, canvas') || /unavailable|Snapshot/i.test(contrib.textContent)) { grid.remove(); mo.disconnect(); }
    });
    mo.observe(contrib, { childList: true, subtree: true });
    setTimeout(() => { grid.remove(); mo.disconnect(); }, 20000);
  }

  /* 9. Back-to-top: scroll-progress ring + packet dot */
  document.querySelectorAll('.back-to-top').forEach(btn => {
    if (btn.querySelector('.btt-ring')) return;
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ring.setAttribute('class', 'btt-ring');
    ring.setAttribute('viewBox', '0 0 44 44');
    ring.setAttribute('aria-hidden', 'true');
    ring.innerHTML = '<circle class="btt-ring__track" cx="22" cy="22" r="19"></circle><circle class="btt-ring__progress" cx="22" cy="22" r="19"></circle><circle class="btt-ring__packet" r="3"></circle>';
    btn.prepend(ring);
  });
  const updateRing = () => {
    const total = document.documentElement.scrollHeight - innerHeight;
    const p = total > 0 ? Math.min(1, Math.max(0, scrollY / total)) : 0;
    document.querySelectorAll('.btt-ring__progress').forEach(c => {
      const len = 2 * Math.PI * 19;
      c.style.strokeDasharray = String(len);
      c.style.strokeDashoffset = String(len * (1 - p));
    });
    document.querySelectorAll('.btt-ring__packet').forEach(dot => {
      const a = -Math.PI / 2 + p * 2 * Math.PI;
      dot.setAttribute('cx', String(22 + 19 * Math.cos(a)));
      dot.setAttribute('cy', String(22 + 19 * Math.sin(a)));
    });
  };
  let ringQueued = false;
  const queueRing = () => { if (!ringQueued) { ringQueued = true; requestAnimationFrame(() => { ringQueued = false; updateRing(); }); } };
  addEventListener('scroll', queueRing, { passive: true });
  addEventListener('resize', queueRing);
  updateRing();

  /* 7. Palette polish: grouped headings + helpful empty state + popular first */
  const palette = document.getElementById('command-palette');
  if (palette) {
    const input = palette.querySelector('#palette-input');
    const results = palette.querySelector('#palette-results');
    const decorate = () => {
      if (!results) return;
      const options = [...results.querySelectorAll('.palette-result')];
      results.querySelectorAll('.palette-group').forEach(g => g.remove());
      if (!options.length) {
        if (input && input.value.trim() && !results.querySelector('.palette-empty')) {
          const empty = document.createElement('p');
          empty.className = 'palette-empty';
          empty.textContent = 'No matches for "' + input.value.trim() + '". Try: projects, credentials, cybersecurity, contact, light.';
          results.append(empty);
        }
        return;
      }
      let lastKind = null;
      options.forEach(opt => {
        const kind = opt.querySelector('.platform-tag')?.textContent || 'Results';
        if (kind !== lastKind) {
          const head = document.createElement('p');
          head.className = 'palette-group';
          head.textContent = kind;
          head.setAttribute('aria-hidden', 'true');
          opt.before(head);
          lastKind = kind;
        }
      });
    };
    if (results) {
      /* decorate() edits the same children it watches, so pause the
         observer while it runs or it retriggers itself forever. */
      const obs = new MutationObserver(() => { obs.disconnect(); decorate(); obs.observe(results, { childList: true }); });
      obs.observe(results, { childList: true });
    }
  }
});

/* Scheme cycle button (2026-12-17): the terminal-dots circle in the
   header. One source of truth, PortfolioPreferences.setScheme
   (localStorage + theme-color chrome); the menu dropdown, this button
   and the command palette stay in sync via portfolio:preferences. */
(() => {
  const btn = document.getElementById('schemeCycle');
  if (!btn) return;
  const order = ['default', 'phosphor', 'amber', 'solarized'];
  const names = { default: 'Default', phosphor: 'Phosphor', amber: 'Amber', solarized: 'Solarized' };
  const select = document.getElementById('schemeSelect');
  const current = () => {
    const v = window.PortfolioPreferences?.scheme ||
      document.documentElement.dataset.schemePreference || 'default';
    return order.includes(v) ? v : 'default';
  };
  const sync = () => {
    const v = current(), next = order[(order.indexOf(v) + 1) % order.length];
    btn.setAttribute('aria-label', 'Terminal colour scheme: ' + names[v] + '. Activate for ' + names[next]);
    btn.setAttribute('title', 'Scheme: ' + names[v] + ' — tap for ' + names[next]);
    btn.dataset.scheme = v;
    if (select && select.value !== v) select.value = v;
  };
  btn.addEventListener('click', () => {
    const v = current();
    window.PortfolioPreferences?.setScheme?.(order[(order.indexOf(v) + 1) % order.length]);
    sync();
  });
  window.addEventListener('portfolio:preferences', sync);
  sync();
})();

/* ===== site-17 A, item 15: Konami packet rain =====
   ↑ ↑ ↓ ↓ ← → ← → B A, anywhere you aren't typing. Packets fall for
   about four seconds, then the canvas is removed outright. Reduced
   motion gets a plain message instead, because an easter egg isn't
   worth making anyone dizzy. Nothing here loads, stores or sends
   anything, and the canvas never takes pointer events. */
(() => {
  /* konami:start */
  const SEQUENCE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown',
    'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  /* Pure matcher: feed it the progress so far and a key, get the new
     progress. A wrong key doesn't always mean starting over — the
     second ↑ of a fresh attempt may already be under your fingers. */
  const konamiStep = (at, key) => {
    const k = String(key).toLowerCase();
    if (k === SEQUENCE[at]) return at + 1;
    return k === SEQUENCE[0] ? 1 : 0;
  };
  /* konami:end */
  const reduced = () => window.PortfolioPreferences?.reduced ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = 0, active = null;

  const stop = () => {
    if (!active) return;
    cancelAnimationFrame(active.raf);
    clearTimeout(active.timer);
    active.nodes.forEach(n => n.remove());
    document.removeEventListener('visibilitychange', active.onHide);
    active = null;
  };

  const note = text => {
    const el = document.createElement('p');
    el.className = 'konami-note';
    el.setAttribute('role', 'status');
    el.textContent = text;
    document.body.append(el);
    return el;
  };

  const rain = () => {
    stop();
    if (reduced()) {
      const el = note('Packet rain unlocked — held back, because you asked for reduced motion. 0% packet loss. ✓  (Esc dismisses this.)');
      active = { raf: 0, nodes: [el], onHide: () => {},
        timer: setTimeout(stop, 6000) };
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.className = 'packet-rain';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    const say = note('Packet rain. Esc stops it.');
    say.classList.add('sr-only');
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); say.remove(); return; }
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = innerWidth, h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);
    const css = getComputedStyle(document.documentElement);
    const accent = css.getPropertyValue('--accent').trim() || '#79CDA5';
    const dim = css.getPropertyValue('--text-dim').trim() || '#A5A5A5';
    /* Capped by width, and capped outright: a wide monitor shouldn't
       get three times the work for the same joke. */
    const count = Math.max(24, Math.min(90, Math.round(w / 16)));
    const packets = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * -h,
      v: 140 + Math.random() * 260, len: 10 + Math.random() * 26,
      head: Math.random() < 0.75
    }));
    let last = performance.now();
    const state = { raf: 0, nodes: [canvas, say], timer: 0,
      onHide: () => { if (document.hidden) stop(); } };
    active = state;
    document.addEventListener('visibilitychange', state.onHide);
    const frame = now => {
      if (active !== state) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const p of packets) {
        p.y += p.v * dt;
        if (p.y - p.len > h) { p.y = -20; p.x = Math.random() * w; }
        ctx.strokeStyle = dim; ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.moveTo(p.x, p.y - p.len); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillStyle = p.head ? accent : dim;
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      }
      state.raf = requestAnimationFrame(frame);
    };
    state.raf = requestAnimationFrame(frame);
    state.timer = setTimeout(stop, 4000);
  };

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && active) { stop(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) { at = 0; return; }
    const el = document.activeElement;
    /* Arrows belong to the terminal's history and to form fields while
       you're in one, so the code only counts outside them. */
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' || el.isContentEditable)) { at = 0; return; }
    at = konamiStep(at, e.key);
    if (at === SEQUENCE.length) { at = 0; rain(); }
  });
})();
