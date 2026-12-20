/* find.js — the Course Finder page. The rules live in courses-core.js so
   they can be tested without a browser; this file only asks the questions
   and shows the answer with its reasons still attached. */
(() => {
  'use strict';
  const { el, link, bi, base } = window.Crs;
  const $ = id => document.getElementById(id);
  const si = () => window.Crs.lang === 'si';
  const t = () => window.Crs.t();
  let db = null, result = null;
  const params = new URLSearchParams(location.search);

  const OPTIONS = () => ({
    'q-level': si() ? [['new', 'මම සම්පූර්ණයෙන්ම අලුත්'], ['some', 'යම් දැනුමක් තිබේ'], ['intermediate', 'මධ්‍යම මට්ටම'], ['experienced', 'අත්දැකීම් සහිතයි']]
      : [['new', 'I am completely new'], ['some', 'I know some of this'], ['intermediate', 'Intermediate'], ['experienced', 'Experienced']],
    'q-experience': si() ? [['none', 'නැත'], ['under1', 'වසරකට අඩු'], ['1to3', 'වසර 1–3'], ['over3', 'වසර 3ට වැඩි']]
      : [['none', 'None yet'], ['under1', 'Under a year'], ['1to3', '1–3 years'], ['over3', 'More than 3 years']],
    'q-budget': si() ? [['free', 'නොමිලේ පමණි'], ['academy', 'Academy ගාස්තුවක් විය හැක'], ['any', 'ගෙවීම් ඇති පාඨමාලා ද හොඳයි'], ['unsure', 'තවම විශ්වාස නැත']]
      : [['free', 'Free only'], ['academy', 'An academy fee is possible'], ['any', 'Paid courses are fine too'], ['unsure', 'Not sure yet']],
    'q-language': si() ? [['si', 'සිංහල පැහැදිලි කිරීම්'], ['en', 'ඉංග්‍රීසි හොඳයි']] : [['si', 'Sinhala explanations'], ['en', 'English is fine']],
    'q-mode': si() ? [['either', 'දෙකම හොඳයි'], ['self-paced', 'Self-paced, මගේ වේගයෙන්'], ['instructor-led', 'ගුරුවරයෙකු මෙහෙයවන පන්තියක්']]
      : [['either', 'Either'], ['self-paced', 'Self-paced, at my speed'], ['instructor-led', 'An instructor-led class']],
  });
  function fill(id, pairs, keep = true) {
    const s = $(id); const was = keep ? s.value : '';
    s.replaceChildren();
    for (const [v, label] of pairs) { const o = el('option', label); o.value = v; s.append(o); }
    if (pairs.some(([v]) => v === was)) s.value = was;
    return s;
  }
  function fillAll() {
    for (const [id, pairs] of Object.entries(OPTIONS())) fill(id, pairs);
    fill('q-pathway', db.pathways.map(p => [p.id, bi(p.name)]));
    fill('q-career', [['', si() ? 'තවම තීරණය කර නැත' : 'Not decided yet'],
      ...db.careers.slice().sort((a, b) => bi(a.name).localeCompare(bi(b.name))).map(c => [c.id, bi(c.name)])]);
    fill('q-cert', [['none', si() ? 'Certification ඉලක්කයක් නැත' : 'No certification goal'], ['any', si() ? 'මාර්ගයේ ඇති සන්ධිස්ථාන පෙන්වන්න' : 'Show the milestones on the route'],
      ...db.certifications.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name])]);
    fillFocus();
  }
  function fillFocus() {
    const list = window.CoursesCore.FOCUS[$('q-pathway').value] || [];
    const s = fill('q-focus', list.length ? list.map(([v, en, s2]) => [v, si() ? s2 : en]) : [['', si() ? 'මෙම ක්ෂේත්‍රයේ තේරීමක් නැත' : 'No branch to choose here']]);
    s.disabled = !list.length;
  }
  const input = () => ({ level: $('q-level').value, experience: $('q-experience').value, pathwayId: $('q-pathway').value,
    focus: $('q-focus').value, careerId: $('q-career').value, certId: $('q-cert').value, weeklyHours: $('q-hours').value,
    budget: $('q-budget').value, language: $('q-language').value, mode: $('q-mode').value });

  function routeItem(c, extra) {
    const li = document.createElement('li');
    const d = document.createElement('div');
    d.append(window.Crs.courseChips(db, c));
    const h = el('h3'); const a = link(`${base()}course/${c.slug}/`, c.officialTitle); a.lang = 'en'; h.append(a); d.append(h);
    d.append(el('p', bi(c.description)));
    d.append(el('p', `${window.Crs.modes(c)} · ${c.digitalBadgeAvailable ? t().badgeYes : t().badgeUnknown}`, 'crs-card__meta'));
    if (extra) d.append(extra);
    const row = el('p', null, 'crs-row'); row.style.marginTop = '10px';
    const bm = el('button', null, 'crs-btn'); bm.type = 'button'; bm.dataset.bookmarkCourse = c.id;
    row.append(link(`${base()}course/${c.slug}/`, t().details, 'crs-btn'), bm);
    d.append(row); li.append(d); return li;
  }

  function render() {
    const box = $('findResult'); box.replaceChildren();
    if (!result) return;
    const r = result;
    const sec = el('section', null, 'crs-section');
    sec.append(el('p', `$ route --${r.pathway.id}${r.focus ? ` --${r.focus}` : ''}`, 'eyebrow'));
    sec.append(el('h2', si() ? `${bi(r.pathway.name)}: මෙතැනින් ආරම්භ කරන්න` : `${bi(r.pathway.name)}: start here`, 'section__title'));
    if (r.startingCourse) {
      const note = el('div', null, 'crs-note crs-note--mint');
      const p = el('p');
      p.append(el('b', si() ? 'ආරම්භක පාඨමාලාව: ' : 'Starting course: '),
        link(`${base()}course/${r.startingCourse.slug}/`, r.startingCourse.officialTitle));
      note.append(p, el('p', bi(r.startingCourse.description)));
      note.append(window.Crs.courseChips(db, r.startingCourse));
      sec.append(note);
    }
    /* The arithmetic, with the unknowns counted out loud. */
    const kv = el('dl', null, 'crs-kv');
    const cell = (k, v) => { const d = document.createElement('div'); d.append(el('dt', k), el('dd', v)); kv.append(d); };
    cell(si() ? 'මාර්ගයේ පාඨමාලා' : 'Courses in the route', String(r.route.length));
    cell(si() ? 'දන්නා පැය ගණන' : 'Known hours', r.knownHours
      ? (si() ? `පැය ${r.knownHours}${r.missingHours.length ? ` + තහවුරු නොවූ පාඨමාලා ${r.missingHours.length}ක කාලය` : ''}`
              : `${r.knownHours} hours${r.missingHours.length ? ` + ${r.missingHours.length} course${r.missingHours.length > 1 ? 's' : ''} with no verified duration` : ''}`)
      : (si() ? 'මෙම මාර්ගයේ කිසිම කාලයක් තහවුරු වී නැත' : 'No duration in this route is verified'));
    cell(si() ? 'ඇස්තමේන්තු කාලය' : 'Estimated period', r.weeksKnown
      ? (si() ? `සතියකට පැය ${r.weekly} බැගින් අවම වශයෙන් සති ${r.weeksKnown}${r.missingHours.length ? ' (තහවුරු නොවූ කාලය මෙයට එක් වේ)' : ''}`
              : `At least ${r.weeksKnown} weeks at ${r.weekly} hours a week${r.missingHours.length ? ' (the unconfirmed durations will add to this)' : ''}`)
      : (si() ? 'අවංකව ඇස්තමේන්තු කළ නොහැක' : 'Cannot be estimated honestly'));
    cell(si() ? 'නොමිලේ පියවර' : 'Free steps', `${r.freeCount} / ${r.route.length}`);
    cell(si() ? 'දන්නා වියදම්' : 'Known costs', r.paidKnown.length
      ? r.paidKnown.map(c => `${c.officialTitle}: ${c.verifiedPrice.currency} ${c.verifiedPrice.amount}`).join('; ')
      : (si() ? 'මිලක් ප්‍රකාශ කර නැත. Academy ගාස්තු සහ විභාග ගාස්තු වෙනම තහවුරු කළ යුතුය.' : 'No published price. Academy fees and exam fees still need checking separately.'));
    cell(si() ? 'වෙනම විභාග' : 'Separate exams', r.examSeparate.length
      ? (si() ? `පාඨමාලා ${r.examSeparate.length}කට අදාළ විභාගයක් වෙනම ගෙවිය යුතුය` : `${r.examSeparate.length} courses lead to an exam you pay for separately`)
      : (si() ? 'තහවුරු වී නැත' : 'None verified'));
    sec.append(kv);

    if (r.before.length) {
      sec.append(el('h3', si() ? 'ඔබේ ආරම්භයට පෙර — මඟ හැරීමට පෙර පරීක්ෂා කරන්න' : 'Before your starting point — check before you skip', 'crs-h2'));
      const ul = el('ul', null, 'crs-grid');
      r.before.forEach(c => ul.append(window.Crs.courseCard(db, c)));
      sec.append(ul);
    }
    sec.append(el('h3', si() ? 'මාර්ගය, පිළිවෙලින්' : 'The route, in order', 'crs-h2'));
    const ol = el('ol', null, 'crs-route');
    for (const c of r.route) {
      let extra = null;
      const notes = r.officialNotes.filter(x => x.courseId === c.id);
      if (notes.length) {
        extra = el('div', null, 'crs-note');
        extra.append(el('p', si() ? 'නිල පූර්ව අවශ්‍යතාව — මෙය මඟ හැරිය නොහැක:' : 'Official prerequisite — this one cannot be skipped:'));
        const ul = el('ul', null, 'crs-reasons');
        for (const n of notes) ul.append(el('li', n.note ? bi(n.note) : (db.courseById.get(n.prerequisiteId)?.officialTitle || '')));
        extra.append(ul);
      } else if (!window.CoursesCore.isFree(c)) {
        extra = el('p', `${t().moneyHere} — ${bi(db.costLabels[c.costStatus].explanation)}`, 'crs-card__meta');
      }
      ol.append(routeItem(c, extra));
    }
    sec.append(ol);

    if (r.milestones.length) {
      sec.append(el('h3', si() ? 'Certification සන්ධිස්ථාන' : 'Certification milestones', 'crs-h2'));
      sec.append(el('p', t().badgeNote));
      for (const m of r.milestones) {
        const d = el('div', null, 'crs-panel');
        const ul = el('ul', null, 'crs-chips'); const li = document.createElement('li');
        li.append(el('span', t().examSeparate, 'crs-chip crs-chip--money')); ul.append(li);
        if (m.detailsUnverified) { const x = document.createElement('li'); x.append(el('span', si() ? 'විස්තර තහවුරු වී නැත' : 'Details not verified', 'crs-chip')); ul.append(x); }
        const h = el('h3', m.name + (m.examCode ? ` (${m.examCode})` : '')); h.lang = 'en';
        d.append(ul, h, el('p', bi(m.summary))); sec.append(d);
      }
    }
    if (r.optional.length) {
      sec.append(el('h3', si() ? 'විකල්ප සහාය' : 'Optional, beside the route', 'crs-h2'));
      const ul = el('ul', null, 'crs-grid');
      r.optional.forEach(c => ul.append(window.Crs.courseCard(db, c)));
      sec.append(ul);
    }
    sec.append(el('h3', si() ? 'මෙම මාර්ගය ලැබුණේ ඇයි' : 'Why this route, in plain words', 'crs-h2'));
    const ul = el('ul', null, 'crs-reasons');
    r.reasons.forEach(x => ul.append(el('li', bi(x))));
    sec.append(ul);
    const row = el('p', null, 'crs-row'); row.style.marginTop = '18px';
    const add = el('button', si() ? 'මාර්ගය මගේ roadmap එකට එක් කරන්න' : 'Add this route to my roadmap', 'crs-btn crs-btn--solid'); add.type = 'button';
    add.addEventListener('click', () => {
      r.route.forEach(c => { if (!window.Crs.store.roadmap()[c.id]) window.Crs.store.setStatus(c.id, 'planned'); });
      const live = document.querySelector('[data-courses-live]');
      if (live) live.textContent = si() ? 'මාර්ගය සැලසුම් කළ පාඨමාලා ලෙස එක් කරන ලදී.' : 'Route added as planned courses.';
      add.textContent = si() ? 'එක් කරන ලදී ✓' : 'Added ✓';
    });
    row.append(add, link(`${base()}?pathway=${r.pathway.id}#topology`, si() ? 'සිතියමේ බලන්න' : 'See it on the map', 'crs-btn'),
      link(`${base()}roadmap/`, si() ? 'මගේ roadmap එක' : 'My roadmap', 'crs-btn'));
    sec.append(row);
    box.append(sec);
    window.Crs.syncButtons();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try { db = await window.Crs.loadData(); }
    catch { const d = el('div', null, 'crs-note'); d.append(el('p', t().loadFail)); $('findResult').append(d); return; }
    fillAll();
    if (params.get('pathway') && db.pathways.some(p => p.id === params.get('pathway'))) { $('q-pathway').value = params.get('pathway'); fillFocus(); }
    $('q-language').value = window.Crs.lang; $('q-cert').value = 'any';
    $('q-pathway').addEventListener('change', fillFocus);
    $('findForm').addEventListener('submit', e => {
      e.preventDefault();
      result = window.CoursesCore.recommend(db, input());
      render();
      $('findResult').scrollIntoView({ behavior: document.documentElement.dataset.motion === 'reduce' ? 'auto' : 'smooth', block: 'start' });
    });
    window.addEventListener('courses:lang', () => { const was = input(); fillAll();
      for (const [id, v] of [['q-level', was.level], ['q-experience', was.experience], ['q-pathway', was.pathwayId], ['q-career', was.careerId], ['q-cert', was.certId], ['q-budget', was.budget], ['q-language', was.language], ['q-mode', was.mode]]) $(id).value = v;
      fillFocus(); if (was.focus) $('q-focus').value = was.focus;
      if (result) { result = window.CoursesCore.recommend(db, input()); render(); } });
    /* A first answer on arrival beats an empty page, and the form above it
       says exactly which assumptions produced it. */
    result = window.CoursesCore.recommend(db, input()); render();
  });
})();
