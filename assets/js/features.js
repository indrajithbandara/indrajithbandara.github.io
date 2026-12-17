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
  document.addEventListener('keydown', e => {
    if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '?') { e.preventDefault(); window.PortfolioShell?.open?.(); return; }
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
      help: 'Commands: whoami · about · skills · projects · teaching · contact · socials · cv · now · clear\nShortcuts: Ctrl+K palette · g then p/c/s… jump · ? help',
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
    print('guest@indrajith:~$ help', 'cmd');
    print(answers.help);
    const history = []; let histAt = -1;
    const run = raw => {
      const cmd = raw.trim().toLowerCase().replace(/^\$\s*/, '');
      print('guest@indrajith:~$ ' + raw, 'cmd');
      if (!cmd) return;
      history.unshift(raw); histAt = -1;
      if (cmd === 'clear') { termOut.textContent = ''; return; }
      const key = cmd.split(/\s+/)[0].replace('./', '');
      if (answers[key]) print(answers[key]);
      else print(`command not found: ${key} — type "help" for available commands`);
    };
    termForm.addEventListener('submit', e => {
      e.preventDefault(); run(termInput.value); termInput.value = '';
    });
    termInput.addEventListener('keydown', e => {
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
    articles.append(srOnly('Loading latest articles…'));
    for (let i = 0; i < 3; i++) { const c = document.createElement('div'); c.className = 'blog-card skeleton-card'; c.append(skel('skeleton--card', 4)); articles.append(c); }
  }
  const cdGrid = document.getElementById('cd-grid');
  if (cdGrid && !cdGrid.children.length) {
    for (let i = 0; i < 6; i++) { const c = document.createElement('div'); c.className = 'skeleton-card'; c.append(skel('skeleton--card', 3)); cdGrid.append(c); }
  }
  const contrib = document.getElementById('contribGraph');
  if (contrib && !contrib.querySelector('.contrib-grid, svg, canvas')) {
    const grid = document.createElement('div');
    grid.className = 'skeleton skeleton--contrib';
    grid.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 52 * 4; i++) grid.append(document.createElement('span'));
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
    if (results) new MutationObserver(decorate).observe(results, { childList: true });
  }
});
