/* timeline.js — packet trace + year explorer for #credential-timeline.
 *
 * The page ships the finished chart. This script is the only thing that
 * ever hides a bar, and it only does that after it has checked that
 * motion is allowed and that IntersectionObserver exists, so no-JS,
 * reduced motion and a script that fails to load all leave the complete
 * graph on screen. Any error mid-animation restores the finished chart.
 *
 * Honesty rules from the data, kept in the motion itself: the cumulative
 * line only exists from 2021, because 2019–2020 are LinkedIn entries and
 * the two sources aren't added together. The packet therefore crosses
 * the LinkedIn bars on its own and picks the line up at 2021; no line is
 * ever drawn through the prologue. Counts are records, not
 * certifications, and the year panel says so where it matters.
 */
(() => {
  'use strict';
  const section = document.getElementById('credential-timeline');
  const app = document.getElementById('ctl-app');
  if (!section || !app) return;
  const card = section.querySelector('.ctl-card');
  const svg = section.querySelector('.ctl-svg');
  if (!card || !svg) return;

  const reduced = () =>
    (window.PortfolioPreferences && window.PortfolioPreferences.reduced) ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Every number and note below comes from the timeline data already on
     the page (Credly transcript to 17 Nov 2026, LinkedIn record for
     2019–2020). Nothing is fetched and nothing is inferred. */
  const YEARS = [
    { y: 2019, n: 6, cum: null, source: 'LinkedIn', items: [
        'July — Getting Started With Google Analytics 360, the first certificate in the record.',
        'Five more Google certificates that September: Google Analytics for Beginners, Advanced Google Analytics, Introduction to Data Studio, Google Tag Manager Fundamentals and Google Analytics for Power Users.',
        'Digital marketing came first. Networking hadn’t started yet.' ],
      note: 'No cumulative total here: the Credly record doesn’t begin until March 2021, and LinkedIn entries aren’t added to it.' },
    { y: 2020, n: 2, cum: null, source: 'LinkedIn', items: [
        'April — Fundamentals of digital marketing, from Google Digital Garage.',
        'May — SEMrush Social Media Toolkit Exam.',
        'The quietest year on the chart, and still all marketing.' ],
      note: 'No cumulative total here: the Credly record doesn’t begin until March 2021, and LinkedIn entries aren’t added to it.' },
    { y: 2021, n: 18, cum: 18, source: 'Credly', items: [
        '23 March — Introduction to Cybersecurity (Cisco). The turn to networking, and the first record in the Credly transcript.',
        '1 April — Introduction to IoT and Introduction to Packet Tracer followed within days.',
        'IBM issued 11 of the 18 records; Cisco issued 4, Certiprof 2 and IBM-SkillsBuild 1.' ],
      note: '1 of this year’s records has since expired: Certiprof’s Cyber Security Foundation Professional Certificate, in June 2023.' },
    { y: 2022, n: 60, cum: 78, source: 'Credly', items: [
        'May — Networking Essentials opened a burst of 22 records in a single month, including the CCNA course badges. Those are course badges, not CCNA certification.',
        'March — Python for Beginners at the University of Moratuwa. That one sits on LinkedIn, so it isn’t inside the 60.',
        'Cisco issued 17, IBM 10, OPSWAT 9 and The Linux Foundation 8.' ],
      note: '14 of this year’s 60 records have since expired — four Microsoft Advertising, eight OPSWAT, ISC2 Candidate and a Certiprof remote-work certificate. Most of the 18 expired records in the whole set were issued this year.' },
    { y: 2023, n: 81, cum: 159, source: 'Credly', items: [
        'The busiest year of the record: 81 records, more than the two years before it put together.',
        'March — Enterprise Networking, Security and Automation brought the accreditation to teach CCNA. The learner-to-instructor turn; instructor training, not the 200-301 exam.',
        'July — Google Cybersecurity Professional Certificate, finished quickly.',
        'Cisco issued 22, The Linux Foundation 13 and IBM 11.' ],
      note: '3 of this year’s records have since expired: two Fortinet cybersecurity records and Pinterest Advertising Essentials.' },
    { y: 2024, n: 54, cum: 213, source: 'Credly', items: [
        'A Linux Foundation year: 35 of the 54 records came from there.',
        'May 2024 was the busiest single month anywhere in the record, with 23 records.',
        'Cisco issued 6 and Coursera 5. No milestone is annotated for 2024 — the year was volume, not a turning point.' ],
      note: 'Credly marks none of this year’s records expired, but it doesn’t state a status for most records at all, so that isn’t a claim that they’re all current.' },
    { y: 2025, n: 47, cum: 260, source: 'Credly', items: [
        'The record narrows sharply: Cisco issued 31 of the 47, Coursera 10.',
        'September — Aviatrix Multicloud Network Associate, the one record Credly marks active, through September 2028.',
        'March — Cisco’s Academy 1 Year of Service, a service badge rather than a course.',
        'The CCNA course badges were issued again in September and the CCNP ones in October, so those titles count twice in the 280. They’re still course badges, not certifications.' ],
      note: 'Credly marks none of this year’s records expired, and one of them — Aviatrix — is the only record in the set it marks active.' },
    { y: 2026, n: 20, cum: 280, source: 'Credly', items: [
        'March — Getting Ready to Teach IT Support Essentials. By 2026 the record is as much about teaching as learning.',
        '17 November — five Cisco records landed on one day, including Data Center Foundations and four AI records. They’re the last ones in the data.',
        'Only two issuers all year: Cisco 11, Coursera 9.' ],
      note: '2026 is a partial year — the data ends on 17 November 2026 — so the shorter bar isn’t a decline.' },
  ];
  const byYear = new Map(YEARS.map(d => [d.y, d]));
  const els = (sel) => [...svg.querySelectorAll(sel)];
  const bars = els('.ctl-bar'), vals = els('.ctl-val'), cums = els('.ctl-cum'),
        dots = els('.ctl-dot'), miles = els('.ctl-mile');
  const line = svg.querySelector('.ctl-line'), glow = svg.querySelector('.ctl-line-glow');
  const packet = svg.querySelector('.ctl-packet');
  const halo = packet && packet.querySelector('.ctl-packet__halo');
  const centre = (el) => +el.getAttribute('x') + +el.getAttribute('width') / 2;

  /* ---------- year explorer ---------- */
  svg.classList.add('is-interactive');
  const controls = document.createElement('div');
  controls.className = 'ctl-controls';
  const group = document.createElement('div');
  group.className = 'ctl-years';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Show one year of the credentials timeline');
  const panel = document.createElement('div');
  panel.className = 'ctl-panel';
  panel.id = 'ctl-panel';
  panel.setAttribute('aria-live', 'polite');
  panel.innerHTML = '<p class="ctl-panel__hint">$ pick a year — the dashed ones are the LinkedIn prologue, before Credly starts</p>';

  const buttons = YEARS.map(d => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ctl-year' + (d.cum === null ? ' ctl-year--li' : '');
    b.textContent = d.y;
    b.dataset.year = d.y;
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-controls', 'ctl-panel');
    b.setAttribute('aria-label', d.cum === null
      ? `${d.y}, ${d.n} LinkedIn entries`
      : `${d.y}, ${d.n} Credly records, ${d.cum} cumulatively`);
    b.addEventListener('click', () => select(d.y, true));
    group.append(b);
    return b;
  });

  let selected = null;
  function select(year, scroll) {
    const d = byYear.get(year);
    if (!d) return;
    if (selected === year) { /* pressing the same year puts the chart back */
      selected = null;
      svg.removeAttribute('data-selected');
      bars.concat(miles).forEach(e => e.classList.remove('is-selected'));
      buttons.forEach(b => b.setAttribute('aria-pressed', 'false'));
      panel.innerHTML = '<p class="ctl-panel__hint">$ pick a year — the dashed ones are the LinkedIn prologue, before Credly starts</p>';
      return;
    }
    selected = year;
    svg.dataset.selected = year;
    bars.concat(miles).forEach(e => e.classList.toggle('is-selected', +e.dataset.year === year));
    buttons.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.year === year)));
    panel.innerHTML =
      `<div class="ctl-panel__head"><h3 class="ctl-panel__year">${d.y}</h3>` +
      `<dl class="ctl-panel__stats">` +
      `<div><dt>${d.cum === null ? 'Entries' : 'Records'}</dt><dd>${d.n}</dd></div>` +
      `<div><dt>Cumulative</dt><dd>${d.cum === null ? '—' : d.cum}</dd></div>` +
      `<div><dt>Source</dt><dd>${d.source}</dd></div></dl></div>` +
      `<ul class="ctl-panel__list">${d.items.map(i => `<li>${i}</li>`).join('')}</ul>` +
      `<p class="ctl-panel__note">${d.note}</p>`;
    /* On a phone the chart scrolls inside its card, so bring the picked
       bar into that window instead of leaving it off to the side. */
    if (scroll && card.scrollWidth > card.clientWidth + 1) {
      const bar = bars.find(e => +e.dataset.year === year);
      if (bar) {
        const scale = svg.getBoundingClientRect().width / 800;
        card.scrollTo({ left: Math.max(0, centre(bar) * scale - card.clientWidth / 2),
                        behavior: reduced() ? 'auto' : 'smooth' });
      }
    }
  }
  bars.forEach(b => b.addEventListener('click', () => select(+b.dataset.year, false)));
  group.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const b = buttons[Math.max(0, Math.min(buttons.length - 1, next))];
    b.focus();
    if (selected !== +b.dataset.year) select(+b.dataset.year, true);
  });

  const replay = document.createElement('button');
  replay.type = 'button';
  replay.className = 'ctl-replay';
  replay.textContent = '$ replay --trace';
  replay.setAttribute('aria-label', 'Replay the packet trace animation');
  controls.append(group);
  if (!reduced()) controls.append(replay); /* no replay to offer when motion is off */
  app.append(controls, panel);

  /* ---------- the trace ---------- */
  if (reduced() || !('IntersectionObserver' in window) || !line || !packet) return;

  /* Packet waypoints: over the two LinkedIn bar tops, then the real
     cumulative dots. The line itself is only drawn from 2021. */
  const route = bars.slice(0, 2).map(b => [centre(b), +b.getAttribute('y')])
    .concat(dots.map(d => [+d.getAttribute('cx'), +d.getAttribute('cy')]));
  const cumPoints = route.slice(2);
  const segLen = cumPoints.slice(1).map((p, i) =>
    Math.hypot(p[0] - cumPoints[i][0], p[1] - cumPoints[i][1]));
  const lineLen = segLen.reduce((a, b) => a + b, 0);
  const TRAVEL = 2300, GROW = 520, POP = 400, TOTAL = 2950;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const outCubic = (t) => 1 - Math.pow(1 - t, 3);
  const backOut = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  let raf = 0, running = false, follow = true;
  ['pointerdown', 'wheel', 'touchstart'].forEach(t =>
    card.addEventListener(t, () => { follow = false; }, { passive: true }));

  function packetAt(x) {
    for (let i = 1; i < route.length; i++) {
      if (x <= route[i][0] || i === route.length - 1) {
        const [x0, y0] = route[i - 1], [x1, y1] = route[i];
        return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0));
      }
    }
    return route.at(-1)[1];
  }
  function drawnTo(x) { /* line length up to the packet, so the tip sits under it */
    if (x <= cumPoints[0][0]) return 0;
    let done = 0;
    for (let i = 1; i < cumPoints.length; i++) {
      if (x >= cumPoints[i][0]) { done += segLen[i - 1]; continue; }
      return done + segLen[i - 1] * (x - cumPoints[i - 1][0]) / (cumPoints[i][0] - cumPoints[i - 1][0]);
    }
    return lineLen;
  }
  function finish() {
    cancelAnimationFrame(raf);
    running = false;
    replay.disabled = false;
    card.classList.remove('is-armed');
    bars.concat(dots, miles).forEach(e => { e.style.transform = ''; });
    vals.concat(cums).forEach(e => {
      e.style.opacity = '';
      const d = byYear.get(+e.dataset.year);
      e.textContent = e.classList.contains('ctl-cum') ? d.cum : d.n;
    });
    [line, glow].forEach(e => { if (e) { e.style.strokeDasharray = ''; e.style.strokeDashoffset = ''; } });
    packet.style.opacity = '0';
    if (halo) { halo.setAttribute('r', '11'); halo.style.opacity = ''; }
  }
  function arm() {
    card.classList.add('is-armed');
    [line, glow].forEach(e => { if (e) { e.style.strokeDasharray = lineLen; e.style.strokeDashoffset = lineLen; } });
  }
  function run() {
    if (running) return;
    running = true;
    follow = true;
    replay.disabled = true;
    arm();
    if (card.scrollWidth > card.clientWidth + 1) card.scrollLeft = 0;
    const started = new Map();
    let elapsed = 0, last = performance.now();
    const frame = (now) => {
      try {
        /* Clamped delta: a background tab pauses the trace instead of
           making it jump to the end when the visitor comes back. */
        elapsed += Math.min(50, now - last);
        last = now;
        const t = clamp(elapsed / TRAVEL);
        const eased = 0.62 * t + 0.38 * (t * t * (3 - 2 * t));
        const x = route[0][0] + (route.at(-1)[0] - route[0][0]) * eased;
        packet.style.transform = `translate(${x}px, ${packetAt(x)}px)`;
        const fade = elapsed < 160 ? elapsed / 160
          : elapsed > TOTAL - 350 ? clamp((TOTAL - elapsed) / 350) : 1;
        packet.style.opacity = fade;
        if (halo) {
          const landed = clamp((elapsed - TRAVEL) / 450);
          halo.setAttribute('r', String(11 + 3 * Math.sin(elapsed / 180) + 16 * landed));
          halo.style.opacity = String(0.28 * (1 - landed * 0.8));
        }
        const off = lineLen - drawnTo(x);
        line.style.strokeDashoffset = off;
        if (glow) glow.style.strokeDashoffset = off;
        const since = (key, at) => {
          if (x < at && elapsed < TRAVEL) return null;
          if (!started.has(key)) started.set(key, elapsed);
          return elapsed - started.get(key);
        };
        bars.forEach((bar, i) => {
          const s = since('b' + i, centre(bar) - 20);
          if (s === null) return;
          const p = outCubic(clamp(s / GROW));
          bar.style.transform = `scaleY(${p})`;
          const d = byYear.get(+bar.dataset.year);
          vals[i].style.opacity = clamp(s / 160);
          vals[i].textContent = Math.round(d.n * p);
        });
        dots.forEach((dot, i) => {
          const s = since('d' + i, +dot.getAttribute('cx') - 2);
          if (s === null) return;
          dot.style.transform = `scale(${Math.max(0, backOut(clamp(s / POP)))})`;
          const d = byYear.get(+dot.dataset.year);
          const prev = i ? byYear.get(+dots[i - 1].dataset.year).cum : 0;
          cums[i].style.opacity = clamp(s / 160);
          cums[i].textContent = Math.round(prev + (d.cum - prev) * outCubic(clamp(s / 460)));
        });
        miles.forEach((m, i) => {
          const s = since('m' + i, +m.getAttribute('cx'));
          if (s !== null) m.style.transform = `scale(${Math.max(0, backOut(clamp(s / POP)))})`;
        });
        if (follow && card.scrollWidth > card.clientWidth + 1) {
          const scale = svg.getBoundingClientRect().width / 800;
          card.scrollLeft = Math.max(0, x * scale - card.clientWidth * 0.62);
        }
        if (elapsed < TOTAL) raf = requestAnimationFrame(frame);
        else finish();
      } catch { finish(); }
    };
    raf = requestAnimationFrame(frame);
  }

  try {
    arm();
    const io = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); run(); } /* once, not per scroll */
    }, { threshold: 0.25 });
    io.observe(card);
    replay.addEventListener('click', run);
    window.addEventListener('beforeprint', () => { io.disconnect(); finish(); });
    /* Turning motion off in preferences shouldn't leave a hidden chart. */
    window.addEventListener('portfolio:preferences', () => {
      if (reduced()) { io.disconnect(); finish(); replay.remove(); }
    });
  } catch { finish(); }
})();
