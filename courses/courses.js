/* courses.js — shared chrome for /courses/: language, safe local
   storage, data loading and the small DOM helpers every navigator page uses.
   No tracking, no external scripts, no innerHTML. Anything saved here
   (compare tray, personal roadmap) stays in this browser and is validated
   against an allowlist before it's trusted again. */
(() => {
  'use strict';
  const root = document.documentElement;

  /* ---------- language ----------
     The credentials pattern, with the audit's two improvements: <html lang>
     follows the toggle, and an unset courses key reads the other sections'
     keys as a hint (reading is safe; we never write to another section). */
  const readKey = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const writeKey = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  let lang = readKey('ib-courses-lang');
  if (lang !== 'en' && lang !== 'si') {
    const hint = ['ib-lab-lang', 'ib-cred-lang', 'ib-writing-lang'].map(readKey).find(v => v === 'si' || v === 'en');
    const q = new URLSearchParams(location.search).get('lang');
    lang = (q === 'si' || q === 'en') ? q : (hint || 'en');
  }
  function applyLang(next, announce = true) {
    lang = next === 'si' ? 'si' : 'en';
    root.dataset.coursesLang = lang;
    root.lang = lang;
    document.querySelectorAll('[data-courses-lang-btn]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.coursesLangBtn === lang)));
    if (announce) window.dispatchEvent(new CustomEvent('courses:lang', { detail: { lang } }));
  }
  applyLang(lang, false);
  document.addEventListener('DOMContentLoaded', () => applyLang(lang, false));

  const T = {
    en: {
      notConfirmed: 'Not confirmed', hours: h => `${h} hours`, hoursUnknown: 'Hours not confirmed',
      examSeparate: 'EXAM FEE SEPARATE', beta: 'BETA / RESTRICTED — NOT GENERALLY OPEN',
      badgeYes: 'Digital badge: yes', badgeUnknown: 'Digital badge: not confirmed',
      certUnknown: 'Completion certificate: not confirmed',
      badgeNote: 'A course badge is not a certification, and it is not a passed exam.',
      selfPaced: 'Self-paced', instructorLed: 'Instructor-led', modeUnknown: 'Delivery mode not confirmed',
      levelUnknown: 'Level not confirmed', details: 'Course details', compare: 'Compare',
      inCompare: 'In compare ✓', bookmark: 'Bookmark', bookmarked: 'Bookmarked ✓',
      official: 'Official course page ↗', officialCatalog: 'Official catalog (no course page verified) ↗',
      course: 'Course', certification: 'Certification / milestone', career: 'Career destination', choice: 'A choice to make',
      moneyHere: 'Money may appear here', freeRoute: 'Free route',
      previous: '← Previous', next: 'Next →', connections: 'Connections', comesFrom: 'Comes after', leadsTo: 'Leads to',
      selectNode: 'Choose any node to see what it is, what comes before it and where it leads.',
      loadFail: 'The course data could not be loaded. The static category and course pages below still work — nothing here needs an account, and a reload usually fixes a dropped connection.',
      loading: 'Loading the verified catalogue…',
      courses: n => n === 1 ? '1 course' : `${n} courses`,
      stages: n => `${n} stages`, nodes: n => `${n} nodes`,
      verified: d => `Last verified ${d}`,
      statuses: { bookmarked: 'Bookmarked', planned: 'Planned', 'in-progress': 'In progress', completed: 'Completed' },
      clearStatus: 'Remove',
      compareFull: 'Compare holds three courses. Remove one before adding another.',
      compareTray: n => `${n} of 3 in compare`, openCompare: 'Open compare', clear: 'Clear',
      showMore: n => `Show more (${n} remaining)`, showAll: 'Show all',
      results: (n, total) => `${n} of ${total} courses`,
      noResults: 'No course matches that combination. Try removing a filter — the catalogue itself is not hiding anything from you.',
      activeFilters: 'Active filters', reset: 'Reset filters',
      readiness: { 'entry-direction': 'A realistic entry direction', 'experienced-role': 'An experienced role — courses alone will not get you hired into it', 'supporting-skill': 'A supporting skill, not a job on its own', 'not-prepared-here': 'Not prepared by this catalogue' },
      thin: 'thin — read the warning', gap: 'no generally available course', tooThin: 'too thin for a pathway',
      pathwayPage: 'Open the full pathway page',
      expandHint: 'Tap a card to expand it. Every connection is written in words inside the card.',
      freeModeOn: 'Free Learning Mode is on. Free courses stay bright; paid, academy-based and unconfirmed fees dim, but no prerequisite is hidden.',
      whereMoney: 'Where money appears in this pathway',
      noMoney: 'No course in this pathway has a confirmed fee. A related certification exam, where one exists, is still a separate cost.',
      examMoney: 'Certification exams are separate from course fees, including after free courses.',
      selfReported: 'This roadmap is self-reported and stored only in this browser. It is not synced with Cisco, it needs no registration, and marking a course complete here does not award a badge or a certification.',
    },
    si: {
      notConfirmed: 'තහවුරු වී නැත', hours: h => `පැය ${h}`, hoursUnknown: 'පැය ගණන තහවුරු වී නැත',
      examSeparate: 'විභාග ගාස්තුව වෙනමයි', beta: 'BETA / සීමිතයි — පොදුවේ විවෘත නැත',
      badgeYes: 'Digital badge: තිබේ', badgeUnknown: 'Digital badge: තහවුරු වී නැත',
      certUnknown: 'අවසන් කිරීමේ සහතිකය: තහවුරු වී නැත',
      badgeNote: 'පාඨමාලා badge එකක් යනු certification එකක් නොවේ. එය සමත් වූ විභාගයක් ද නොවේ.',
      selfPaced: 'Self-paced', instructorLed: 'ගුරුවරයෙකු මෙහෙයවන', modeUnknown: 'ලබා දෙන ආකාරය තහවුරු වී නැත',
      levelUnknown: 'මට්ටම තහවුරු වී නැත', details: 'පාඨමාලා විස්තර', compare: 'සසඳන්න',
      inCompare: 'සැසඳීමට එක් කර ඇත ✓', bookmark: 'සලකුණු කරන්න', bookmarked: 'සලකුණු කර ඇත ✓',
      official: 'නිල පාඨමාලා පිටුව ↗', officialCatalog: 'නිල catalog එක (පාඨමාලා පිටුවක් තහවුරු වී නැත) ↗',
      course: 'පාඨමාලාව', certification: 'Certification / සන්ධිස්ථානය', career: 'වෘත්තීය ගමනාන්තය', choice: 'ගත යුතු තීරණයක්',
      moneyHere: 'මෙතැන මුදල් වැය විය හැක', freeRoute: 'නොමිලේ මාර්ගය',
      previous: '← පෙර', next: 'ඊළඟ →', connections: 'සම්බන්ධතා', comesFrom: 'මෙය එන්නේ', leadsTo: 'මෙය යොමු කරන්නේ',
      selectNode: 'ඕනෑම node එකක් තෝරන්න. එය කුමක්ද, ඊට පෙර ඇත්තේ කුමක්ද, එය යොමු කරන්නේ කොතැනටදැයි ඔබට පෙනේ.',
      loadFail: 'පාඨමාලා දත්ත පූරණය කළ නොහැකි විය. පහත ඇති ස්ථාවර කාණ්ඩ සහ පාඨමාලා පිටු තවමත් වැඩ කරයි. මෙහි කිසිවකට ගිණුමක් අවශ්‍ය නැත. පිටුව නැවත පූරණය කිරීමෙන් බොහෝ විට මෙය හරි යයි.',
      loading: 'තහවුරු කළ catalog එක පූරණය වෙමින්…',
      courses: n => `පාඨමාලා ${n}`,
      stages: n => `අදියර ${n}`, nodes: n => `nodes ${n}`,
      verified: d => `අවසන් වරට තහවුරු කළේ ${d}`,
      statuses: { bookmarked: 'සලකුණු කර ඇත', planned: 'සැලසුම් කර ඇත', 'in-progress': 'කරමින් සිටී', completed: 'අවසන් කර ඇත' },
      clearStatus: 'ඉවත් කරන්න',
      compareFull: 'සැසඳීමට පාඨමාලා තුනක් පමණි. තවත් එකක් එක් කිරීමට පෙර එකක් ඉවත් කරන්න.',
      compareTray: n => `සැසඳීමට ${n} / 3`, openCompare: 'සැසඳීම විවෘත කරන්න', clear: 'හිස් කරන්න',
      showMore: n => `තවත් පෙන්වන්න (ඉතිරි ${n})`, showAll: 'සියල්ල පෙන්වන්න',
      results: (n, total) => `පාඨමාලා ${total}න් ${n}`,
      noResults: 'එම සංයෝජනයට ගැළපෙන පාඨමාලාවක් නැත. පෙරහනක් ඉවත් කර බලන්න. Catalog එක ඔබෙන් කිසිවක් සඟවන්නේ නැත.',
      activeFilters: 'යොදා ඇති පෙරහන්', reset: 'පෙරහන් ඉවත් කරන්න',
      readiness: { 'entry-direction': 'යථාර්ථවාදී ආරම්භක දිශාවකි', 'experienced-role': 'අත්දැකීම් අවශ්‍ය තනතුරකි — පාඨමාලා පමණකින් එය නොලැබේ', 'supporting-skill': 'සහායක කුසලතාවකි, තනිවම රැකියාවක් නොවේ', 'not-prepared-here': 'මෙම catalog එකෙන් සූදානම් නොවේ' },
      thin: 'සිහින්ය — අනතුරු ඇඟවීම කියවන්න', gap: 'පොදුවේ ලබා ගත හැකි පාඨමාලාවක් නැත', tooThin: 'pathway එකකට වඩා සිහින්ය',
      pathwayPage: 'සම්පූර්ණ pathway පිටුව විවෘත කරන්න',
      expandHint: 'කාඩ් එකක් තට්ටු කර එය විවෘත කරන්න. සෑම සම්බන්ධතාවක්ම කාඩ් එක ඇතුළත වචන වලින් ලියා ඇත.',
      freeModeOn: 'Free Learning Mode ක්‍රියාත්මකයි. නොමිලේ පාඨමාලා පැහැදිලිව පෙනේ. ගෙවීම් ඇති, academy හරහා යන සහ ගාස්තුව තහවුරු නොවූ ඒවා අඳුරු වේ. එහෙත් කිසිම පූර්ව අවශ්‍යතාවක් සඟවන්නේ නැත.',
      whereMoney: 'මෙම pathway එකේ මුදල් වැය වන්නේ කොතැනද',
      noMoney: 'මෙම pathway එකේ කිසිම පාඨමාලාවකට තහවුරු කළ ගාස්තුවක් නැත. අදාළ certification විභාගයක් තිබේ නම්, එය තවමත් වෙනම වියදමකි.',
      examMoney: 'Certification විභාග පාඨමාලා ගාස්තු වලින් වෙනමය. නොමිලේ පාඨමාලාවකින් පසුව වුවත් එය එසේමය.',
      selfReported: 'මෙම roadmap එක ඔබම සටහන් කළ එකක් වන අතර එය ගබඩා වන්නේ මෙම browser එකේ පමණි. එය Cisco සමඟ සමමුහුර්ත නොවේ, ලියාපදිංචියක් අවශ්‍ය නැත, මෙහි පාඨමාලාවක් අවසන් කළ බවට සලකුණු කිරීමෙන් badge එකක් හෝ certification එකක් නොලැබේ.',
    },
  };
  const COST_CODE = { free: 'FREE', paid: 'PAID', 'academy-based': 'ACADEMY-BASED', 'free-option-available': 'FREE OPTION AVAILABLE', 'fee-not-confirmed': 'FEE NOT CONFIRMED' };

  /* ---------- safe local storage (versioned, allowlisted) ---------- */
  const STATUS = ['bookmarked', 'planned', 'in-progress', 'completed'];
  const slugOk = v => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,90}$/.test(v);
  function readJSON(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v && v.v === 1 ? v : fallback; }
    catch { return fallback; }
  }
  const store = {
    compare() { const d = readJSON('ib-courses-compare', { v: 1, ids: [] }); return Array.isArray(d.ids) ? d.ids.filter(slugOk).slice(0, 3) : []; },
    setCompare(ids) { writeKey('ib-courses-compare', JSON.stringify({ v: 1, ids: [...new Set(ids.filter(slugOk))].slice(0, 3) })); window.dispatchEvent(new Event('courses:store')); },
    roadmap() {
      const d = readJSON('ib-courses-roadmap', { v: 1, items: {} }); const out = {};
      if (d.items && typeof d.items === 'object') for (const [k, v] of Object.entries(d.items)) if (slugOk(k) && STATUS.includes(v)) out[k] = v;
      return out;
    },
    setStatus(id, status) {
      const items = store.roadmap();
      if (status && STATUS.includes(status) && slugOk(id)) items[id] = status; else delete items[id];
      writeKey('ib-courses-roadmap', JSON.stringify({ v: 1, items }));
      window.dispatchEvent(new Event('courses:store'));
    },
  };

  /* ---------- DOM helpers (textContent throughout) ---------- */
  function el(tag, text, cls) { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; }
  function link(href, text, cls) { const a = el('a', text, cls); a.href = href; return a; }
  function extLink(url, text, cls) {
    let ok = false; try { const u = new URL(url); ok = u.protocol === 'https:' && /(^|\.)(netacad\.com|cisco\.com|credly\.com|lpi\.org|comptia\.org|pythoninstitute\.org|jsinstitute\.org|cppinstitute\.org|openedg\.org)$/.test(u.hostname); } catch { ok = false; }
    if (!ok) return el('span', text, cls);
    const a = link(url, text, cls); a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
  }
  const bi = (obj, fallback = '') => obj ? (obj[lang] || obj.en || fallback) : fallback;

  /* Base prefix: how deep this page sits under /courses/. The generator
     stamps it on <body data-courses-base="../"> so links stay relative. */
  const base = () => document.body?.dataset.coursesBase ?? './';

  let dataPromise = null;
  function loadData() {
    if (dataPromise) return dataPromise;
    const get = n => fetch(`${base()}data/${n}.json`, { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error(n); return r.json(); });
    dataPromise = Promise.all([get('courses'), get('pathways'), get('certifications'), get('careers')]).then(([c, p, ce, ca]) => ({
      raw: c, courses: c.courses, categories: c.categories, levels: c.levels, costLabels: c.costLabels,
      relationshipLabels: c.relationshipLabels, overlapGroups: c.contentOverlapGroups, dataAsOf: c.dataAsOf,
      pathways: p.pathways, certifications: ce.certifications, careers: ca.careers,
      courseById: new Map(c.courses.map(x => [x.id, x])),
      certById: new Map(ce.certifications.map(x => [x.id, x])),
      careerById: new Map(ca.careers.map(x => [x.id, x])),
      catById: new Map(c.categories.map(x => [x.id, x])),
    }));
    return dataPromise;
  }

  function costChip(db, course) {
    const free = course.costStatus === 'free' || course.costStatus === 'free-option-available';
    const text = lang === 'en' ? COST_CODE[course.costStatus] : bi(db.costLabels[course.costStatus]?.label);
    const s = el('span', text, `crs-chip ${free ? 'crs-chip--free' : 'crs-chip--money'}`);
    s.title = bi(db.costLabels[course.costStatus]?.label);
    return s;
  }
  function courseChips(db, course, { exam = true } = {}) {
    const t = T[lang]; const ul = el('ul', null, 'crs-chips');
    const add = n => { const li = document.createElement('li'); li.append(n); ul.append(li); };
    if (!course.availability.generallyAvailable) add(el('span', t.beta, 'crs-chip crs-chip--beta'));
    add(costChip(db, course));
    if (exam && course.examFeeSeparate) add(el('span', t.examSeparate, 'crs-chip crs-chip--money'));
    add(el('span', course.durationHours != null ? t.hours(course.durationHours) : t.hoursUnknown, 'crs-chip'));
    add(el('span', course.level ? bi(db.levels[course.level]) : t.levelUnknown, 'crs-chip'));
    return ul;
  }
  function modes(course) {
    const t = T[lang];
    if (!course.deliveryModes.length) return t.modeUnknown;
    return course.deliveryModes.map(m => m === 'self-paced' ? t.selfPaced : t.instructorLed).join(' · ');
  }
  function courseCard(db, course) {
    const t = T[lang]; const li = el('li', null, 'crs-card');
    li.append(courseChips(db, course));
    const h = el('h3'); const a = link(`${base()}course/${course.slug}/`, course.officialTitle); a.lang = 'en'; h.append(a); li.append(h);
    li.append(el('p', bi(course.description)));
    li.append(el('p', `${course.categories.map(c => bi(db.catById.get(c)?.name)).join(' · ')} — ${modes(course)}`, 'crs-card__meta'));
    li.append(el('p', course.digitalBadgeAvailable ? t.badgeYes : t.badgeUnknown, 'crs-card__meta'));
    const actions = el('div', null, 'crs-card__actions');
    actions.append(link(`${base()}course/${course.slug}/`, t.details, 'crs-btn'));
    const cmp = el('button', store.compare().includes(course.id) ? t.inCompare : t.compare, 'crs-btn'); cmp.type = 'button';
    cmp.dataset.compareCourse = course.id; cmp.setAttribute('aria-pressed', String(store.compare().includes(course.id)));
    const bm = el('button', store.roadmap()[course.id] ? t.bookmarked : t.bookmark, 'crs-btn'); bm.type = 'button';
    bm.dataset.bookmarkCourse = course.id;
    actions.append(cmp, bm); li.append(actions);
    return li;
  }

  /* Delegated compare / bookmark buttons, so static course pages and
     rendered cards behave identically without fetching the catalogue. */
  document.addEventListener('click', e => {
    const cmp = e.target.closest?.('[data-compare-course]');
    const bm = e.target.closest?.('[data-bookmark-course]');
    const st = e.target.closest?.('[data-status-course]');
    if (cmp) {
      const id = cmp.dataset.compareCourse; let ids = store.compare();
      if (ids.includes(id)) ids = ids.filter(x => x !== id);
      else if (ids.length >= 3) { const s = document.querySelector('[data-courses-live]'); if (s) s.textContent = T[lang].compareFull; return; }
      else ids = [...ids, id];
      store.setCompare(ids); syncButtons();
    }
    if (bm) { const id = bm.dataset.bookmarkCourse; store.setStatus(id, store.roadmap()[id] ? null : 'bookmarked'); syncButtons(); }
    if (st) { store.setStatus(st.dataset.statusCourse, st.dataset.status || null); syncButtons(); }
    const lb = e.target.closest?.('[data-courses-lang-btn]');
    if (lb) { writeKey('ib-courses-lang', lb.dataset.coursesLangBtn); applyLang(lb.dataset.coursesLangBtn); syncButtons(); }
  });
  function syncButtons() {
    const t = T[lang]; const ids = store.compare(); const road = store.roadmap();
    document.querySelectorAll('[data-compare-course]').forEach(b => {
      if (!b.querySelector('.en')) b.textContent = ids.includes(b.dataset.compareCourse) ? t.inCompare : t.compare;
      b.setAttribute('aria-pressed', String(ids.includes(b.dataset.compareCourse)));
    });
    document.querySelectorAll('[data-bookmark-course]').forEach(b => {
      if (!b.querySelector('.en')) b.textContent = road[b.dataset.bookmarkCourse] ? t.bookmarked : t.bookmark;
      b.setAttribute('aria-pressed', String(Boolean(road[b.dataset.bookmarkCourse])));
    });
    document.querySelectorAll('[data-status-course]').forEach(b =>
      b.setAttribute('aria-pressed', String((road[b.dataset.statusCourse] || '') === (b.dataset.status || ''))));
  }

  /* The theme, menu, palette and packet trace belong to the site's own
     scripts now, which these pages load like /about/ does. The one thing
     they can't know is that our headings carry both languages, so a
     trace node would announce the English and the Sinhala run together.
     Relabel the hops in whichever language is showing. */
  function labelTrace() {
    const nodes = [...document.querySelectorAll('.packet-trace__node')];
    nodes.forEach((n, i) => {
      const sec = document.getElementById(n.dataset.id);
      const h = sec?.querySelector('h1,h2');
      if (!h) return;
      const shown = h.querySelector(lang === 'si' ? '.si' : '.en');
      const title = (shown || h).textContent.replace(/\s+/g, ' ').trim();
      n.setAttribute('aria-label', `Hop ${i + 1} of ${nodes.length}: ${title}`);
    });
  }
  /* motion.js builds the trace in its own DOMContentLoaded handler, after this one. */
  document.addEventListener('DOMContentLoaded', () => { syncButtons(); setTimeout(labelTrace, 0); });
  window.addEventListener('courses:lang', labelTrace);

  window.Crs = { T, COST_CODE, STATUS, get lang() { return lang; }, t: () => T[lang], bi, el, link, extLink, base, loadData, store, syncButtons, costChip, courseChips, courseCard, modes, slugOk };
})();
