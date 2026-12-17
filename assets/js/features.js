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
