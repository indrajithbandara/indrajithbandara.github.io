/* tour.js — "$ tour --guided": an eleven-stop packet trace through the
   portfolio, in real page order. A non-modal caption card scrolls to
   each section and says, in one or two lines, why it's worth a look.

   Deliberately NOT a modal and NOT a focus trap: the page stays
   scrollable, Tab walks straight out of the card, and Esc, "Skip
   tour" or the x all end it immediately. Nothing is stored and the
   tour never starts on its own — it runs only when a visitor asks
   (the terminal's `tour` command, a footer button, or the palette).

   Kept out of home.js on purpose; see INTEGRATION.md for the three
   small hooks that connect it. Colours come only from the existing
   variables in tour.css, so dark, the warm light theme and every
   colour scheme just work. */
(() => {
  'use strict';

  /* Stops follow the DOM order of index.html. Key sections only:
     overview, experience, education, github-stats,
     services, achievements, social, cv and privacy are passed on the
     way and named in captions where that helps, because a 21-stop
     tour is a chore and nobody finishes one. Captions repeat only
     claims the page itself already makes. */
  const STOPS = [
    ['home', '$ status --online', 'Start here',
      'This is Indrajith Bandara, a Sri Lankan technology educator working in networking, cybersecurity, cloud and AI. The tour takes about a minute, and you can leave at any stop.'],
    ['terminal', '$ ./terminal --interactive', 'A terminal that answers back',
      'Type help, whoami or logo, complete commands with Tab, and recall earlier ones with the arrow keys. Ctrl+K opens the command palette from anywhere on the page.'],
    ['about', '$ cat about.md', 'About',
      'The short version of the story, including the teaching work that started in December 2023. Around 7,000 students have taken his courses since then.'],
    ['now', '$ cat now.md', 'What he’s doing now',
      'Current teaching, building and research, kept separate from the permanent biography so it can change without rewriting the record.'],
    ['skills', '$ ./scan --skills', 'Technical skills, with evidence',
      'Skills are grouped by credential evidence rather than self-scored bars. Open a card to see what actually sits behind each topic.'],
    ['badges', '$ cat credentials --story', 'From learning it to teaching it',
      'Eight entries carry the arc of 280 Credly transcript records, from the 2022 CCNA courses to the credentials for teaching them. Course badges say so, expired ones stay labelled, and the full searchable directory has its own page.'],
    ['credential-timeline', '$ git log --credentials --stat', 'How the learning grew',
      'It started with Google Analytics in 2019, turned to networking in March 2021, and peaked at 81 records in 2023. Pick a year to see what was actually earned in it.'],
    ['projects', '$ ls ./projects --tree', 'Featured projects',
      'Privacy Lock for Android, plus Undisturbed and NetIntel AI in development. The GitHub statistics just above this section load live from the public profile.'],
    ['teaching', '$ ./teach --impact', 'Teaching and training',
      'Cisco Networking Academy instructor since December 2022 and Instructor Trainer since May 2024, with free courses run through community groups.'],
    ['recommendations', '$ ls ~/professional-recommendations', 'Voices of his professional network',
      'Recommendations from students and colleagues, quoted in full with dates. Latest writing sits just above this section if you’d rather read articles.'],
    ['contact', '$ ./connect --with-me', 'Destination reached',
      'The form opens your own email application — this static site has no backend and collects nothing. The CV section is a little further up if you need the paper version.']
  ];

  const reduced = () => window.PortfolioPreferences?.reduced ??
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  let card = null, stops = [], at = 0;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* A fixed 72px header sits over the page, and sections carry only
     52px of top padding on a phone, so scrollIntoView would tuck
     every eyebrow underneath the nav. Aim a little higher instead. */
  const scrollTo = section => {
    const nav = document.getElementById('nav');
    const offset = (nav ? nav.getBoundingClientRect().height : 72) + 8;
    const y = section.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, y), behavior: reduced() ? 'auto' : 'smooth' });
  };

  function render() {
    const [id, cmd, title, text] = stops[at];
    const section = document.getElementById(id);
    document.querySelector('.tour-current')?.classList.remove('tour-current');
    section.classList.add('tour-current');
    card.querySelector('.tour__cmd').textContent = cmd;
    card.querySelector('.tour__title').textContent = title;
    card.querySelector('.tour__text').textContent = text;
    card.querySelector('.tour__hop').textContent =
      `hop ${String(at + 1).padStart(2, '0')}/${String(stops.length).padStart(2, '0')} · ${id}`;
    /* Packet-trace dots: decorative, because eleven extra tab stops
       would punish keyboard visitors. The hop counter above says
       the same thing in words. */
    [...card.querySelector('.tour__dots').children].forEach((d, i) => {
      d.classList.toggle('is-done', i < at);
      d.classList.toggle('is-here', i === at);
    });
    const back = card.querySelector('[data-tour="back"]');
    const next = card.querySelector('[data-tour="next"]');
    back.disabled = at === 0;
    next.textContent = at === stops.length - 1 ? 'Finish ✓' : 'Next →';
    next.setAttribute('aria-label', at === stops.length - 1
      ? 'Finish the tour here' : `Next stop: ${stops[at + 1][2]}`);
    if (at > 0) back.setAttribute('aria-label', `Back to: ${stops[at - 1][2]}`);
    history.replaceState(null, '', '#' + id);
    scrollTo(section);
  }

  /* Ending the tour leaves the visitor exactly where they are. Focus
     goes to the current section's heading, never back to the button
     that opened the tour — returning focus to a terminal near the
     top would yank someone away from the contact section they just
     chose to stop at. */
  function end() {
    if (!card) return;
    const section = document.getElementById(stops[at]?.[0]);
    document.removeEventListener('keydown', onKey, true);
    card.remove();
    card = null;
    document.querySelector('.tour-current')?.classList.remove('tour-current');
    document.body.classList.remove('tour-open');
    const heading = section?.querySelector('h1, h2');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
      heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true });
    }
  }

  const step = d => {
    if (d > 0 && at === stops.length - 1) { end(); return; }
    const nextAt = Math.min(stops.length - 1, Math.max(0, at + d));
    if (nextAt === at) return;
    at = nextAt;
    render();
  };

  function onKey(e) {
    /* A modal dialog (palette, shortcuts help, credential details)
       owns the keyboard while it's open, including Esc. */
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { e.preventDefault(); end(); return; }
    /* Arrow keys steer the tour only while focus is inside the card.
       Anywhere else they keep their normal job of scrolling, and the
       g-jump shortcuts in features.js still work too — Next simply
       scrolls back to the route. */
    if (!card?.contains(document.activeElement)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  }

  function start() {
    if (card) { card.querySelector('[data-tour="next"]').focus(); return true; }
    stops = STOPS.filter(([id]) => document.getElementById(id));
    if (stops.length < 2) return false;
    at = 0;

    /* Starting from inside the hamburger menu shouldn't leave the
       menu hanging open over the first stop. */
    document.getElementById('navLinks')?.classList.remove('is-open');
    document.getElementById('navToggle')?.setAttribute('aria-expanded', 'false');

    card = el('div', 'tour');
    card.setAttribute('role', 'region');
    card.setAttribute('aria-label', 'Guided tour of this portfolio');

    const bar = el('div', 'tour__bar');
    ['r', 'y', 'g'].forEach(c => bar.append(el('span', 'terminal__dot terminal__dot--' + c)));
    bar.append(el('span', 'tour__bar-title', 'guest@indrajith — tour --guided'));
    const close = el('button', 'tour__close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close the guided tour');
    close.addEventListener('click', end);
    bar.append(close);

    /* The caption block is the live region, so a screen reader hears
       the new stop without focus having to move off Next. */
    const body = el('div', 'tour__body');
    body.setAttribute('aria-live', 'polite');
    body.append(el('p', 'tour__cmd'), el('h2', 'tour__title'), el('p', 'tour__text'));

    const dots = el('p', 'tour__dots');
    dots.setAttribute('aria-hidden', 'true');
    stops.forEach(() => dots.append(el('span')));

    const foot = el('div', 'tour__foot');
    const back = el('button', 'btn btn--outline tour__btn', '← Back');
    const next = el('button', 'btn btn--solid tour__btn', 'Next →');
    const skip = el('button', 'tour__skip', 'Skip tour');
    back.type = next.type = skip.type = 'button';
    back.dataset.tour = 'back';
    next.dataset.tour = 'next';
    back.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    skip.addEventListener('click', end);
    foot.append(back, next, skip);

    card.append(bar, body, el('p', 'tour__hop'), dots, foot);
    document.body.append(card);
    document.body.classList.add('tour-open');
    document.addEventListener('keydown', onKey, true);
    render();
    /* Focus lands on Next so Enter walks the whole route. It isn't
       trapped there: Shift+Tab and Tab both leave the card. */
    next.focus({ preventScroll: true });
    return true;
  }

  /* Discoverable entry points (footer button, and anything else
     carrying the attribute). The terminal command and the palette
     entry call PortfolioTour.start() directly. */
  /* The loader in home.js owns the buttons, since this file only arrives when someone asks for the tour. */

  window.PortfolioTour = { start, end, get open() { return Boolean(card); } };
})();
