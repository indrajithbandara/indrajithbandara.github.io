/* Quiet Precision Motion System + Restored Original Terminal Typing + Kinetic Editorial Typography */
document.addEventListener('DOMContentLoaded', () => {
  const reduce = window.PortfolioPreferences?.motionQuery || matchMedia('(prefers-reduced-motion: reduce)');
  const seen = new WeakSet();
  const pending = new Set();

  /* Only major display headings, signature hairlines, and key cards animate once on reveal; no ordinary paragraphs or full-section shifts. */
  const original = '[data-aos],.hero__content,.section__title';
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
  const counterSelector = '.stat__num, .achieve-card__num, .bento-num';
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
    explore: ['.bento-card'],
    skills: ['.premium-skill'],
    experience: ['.timeline__item'],
    badges: ['.cc'],
    education: ['.timeline__item'],
    'github-stats': ['.ghstats__grid .project-card', '#github-recent-projects .project-card'],
    projects: ['.project-card'],
    services: ['.teaching-card'],
    teaching: ['.teaching-card'],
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

  /* Packet Trace: one packet routes down a rail at the left edge,
     lighting a node at each section — a traceroute of the page. */
  let trackedSections = [...document.querySelectorAll('main section[id], .hero[id]')];
  /* Pages built without section ids (tools, films, lab, games…) get the
     same calm packet motion from their real structure instead: the h1,
     visible h2 headings and tool cards are the hops. Short pages with
     fewer than three stops keep no rail — nothing to trace, no crowding
     beside interactive tools or the game board. */
  if (trackedSections.length < 3) {
    trackedSections = [...document.querySelectorAll(
      'main h1, main h2:not(.sr-only), main .tool-card')];
    trackedSections.forEach((el, i) => { if (!el.id) el.id = 'hop-' + (i + 1); });
  }
  /* The footer is the destination hop: without it the packet travelled
     past the last section node down an empty stretch of rail. */
  const traceFooter = document.querySelector('footer#footer');
  if (traceFooter) trackedSections.push(traceFooter);
  /* A node for every real section, in DOM order. Major stops keep the
     larger ring; the rest get a quiet dot, so the rail reads as a
     traceroute of the whole page instead of skipping most of it.
     Positions are measured from the sections themselves and measured
     again whenever the page height changes — the credentials
     directory alone grows the page by thousands of pixels after it
     loads, and a rail laid out once at DOMContentLoaded ends up
     pointing at sections that have long since moved. */
  const traceStops = trackedSections;
  const traceMajor = new Set(['home','top','about','teaching','skills','badges','credential-timeline','research','explore','projects','recommendations','contact','footer']);
  let traceFill = null, tracePacket = null, traceHop = null, traceNodes = [], hopTimer = 0;
  let traceTops = [], traceMax = 1, traceRail = null, traceCurrent = -1, traceDelivered = false;
  if (traceStops.length >= 3) {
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
      const title = (sec.querySelector?.('h1,h2,h3')?.textContent || sec.textContent || sec.id).replace(/\s+/g, ' ').trim();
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
    /* Anchor each hop to the heading the visitor reads, not the section
       box: section padding (84px desktop / 52px mobile since the spacing
       rhythm landed) otherwise puts the packet on the node well before
       the heading arrives. The hero anchors to the page top and the
       footer to its 'packet delivered' line, so the packet starts and
       ends exactly on a node. */
    traceTops = traceStops.map((sec, i) => {
      if (i === 0) return 0;
      const anchor = sec.id === 'footer'
        ? sec.querySelector('.footer__destination') || sec
        : sec.querySelector('h1,h2') || sec;
      return traceDocTop(anchor);
    });
    const railH = traceRail.clientHeight, dots = traceStops.map((sec, i) => {
      const y = Math.min(Math.max(0, traceTops[i] - innerHeight * 0.35), traceMax);
      traceNodes[i].dataset.y = y;
      return y / traceMax * railH;
    });
    /* Dots stay where their sections are, but their links can't:
       crowded sections land 15px apart and 24px targets (WCAG 2.5.8)
       must not overlap. Pool-adjacent-violators spreads each cluster
       the least total distance; --dot puts the dot back exactly. */
    const gap = Math.min(24.5, railH / (dots.length - 1)), blocks = [];
    dots.forEach((c, i) => {
      let b = { s: c - i * gap, n: 1 };
      while (blocks.length && blocks.at(-1).s / blocks.at(-1).n >= b.s / b.n) {
        const p = blocks.pop(); b = { s: b.s + p.s, n: b.n + p.n };
      }
      blocks.push(b);
    });
    let i = 0;
    blocks.forEach(b => { for (let k = 0; k < b.n; k++, i++) {
      const top = b.s / b.n + i * gap;
      traceNodes[i].style.top = '0px';
      traceNodes[i].style.transform = 'translate(-50%, calc(-50% + ' + top + 'px))';
      traceNodes[i].style.setProperty('--dot', dots[i] - top + 'px');
    }});
  }
  let traceLayoutRaf = 0;
  function queueTraceLayout() {
    if (traceLayoutRaf) return;
    traceLayoutRaf = requestAnimationFrame(() => {
      traceLayoutRaf = 0;
      layoutTrace();
      updateScrollProgress();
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
        traceHop.textContent = 'end of the route ✓';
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
