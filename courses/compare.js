/* compare.js — up to three courses, with the unknowns left unknown.
   The ids live in ?ids= so a comparison can be shared, and in localStorage
   so the tray survives a walk around the site. Unknown ids are dropped
   quietly: a shared link from last year shouldn't produce an error page. */
(() => {
  'use strict';
  const { el, link, extLink, bi, base, store } = window.Crs;
  const $ = id => document.getElementById(id);
  const si = () => window.Crs.lang === 'si';
  const t = () => window.Crs.t();
  let db = null, ids = [];

  function renderPicker() {
    const box = $('comparePicker'); box.replaceChildren();
    const options = db.courses.filter(c => c.availability.generallyAvailable).slice().sort((a, b) => a.officialTitle.localeCompare(b.officialTitle));
    for (let i = 0; i < 3; i++) {
      const label = el('label', null, 'crs-field');
      label.append(el('span', si() ? `පාඨමාලාව ${i + 1}` : `Course ${i + 1}`));
      const s = document.createElement('select');
      const none = el('option', si() ? 'තෝරා නැත' : 'Not chosen'); none.value = ''; s.append(none);
      for (const c of options) { const o = el('option', c.officialTitle); o.value = c.id; s.append(o); }
      s.value = ids[i] || '';
      s.addEventListener('change', () => {
        const next = [...ids]; next[i] = s.value;
        ids = [...new Set(next.filter(Boolean))].slice(0, 3);
        store.setCompare(ids); syncUrl(); renderPicker(); render();
      });
      label.append(s); box.append(label);
    }
  }
  const syncUrl = () => history.replaceState(null, '', ids.length ? `?ids=${ids.join(',')}` : location.pathname);

  function render() {
    const box = $('compareResult'); box.replaceChildren();
    const courses = ids.map(id => db.courseById.get(id)).filter(Boolean);
    if (!courses.length) {
      const d = el('div', null, 'crs-empty'); d.style.marginTop = '20px';
      d.append(el('p', si() ? 'තවම කිසිවක් තෝරා නැත. ඉහළින් පාඨමාලා තුනක් දක්වා තෝරන්න, නැතහොත් catalog එකේ ඕනෑම කාඩ් එකක “සසඳන්න” ඔබන්න.'
        : 'Nothing chosen yet. Pick up to three courses above, or press Compare on any card in the catalogue.'));
      const row = el('p', null, 'crs-row'); row.style.marginTop = '12px';
      row.append(link(`${base()}#catalogue`, si() ? 'Catalog එකට යන්න' : 'Go to the catalogue', 'crs-btn'));
      d.append(row); box.append(d); return;
    }
    const overlap = courses.map(c => c.contentOverlap?.groupId).filter(Boolean);
    if (new Set(overlap).size < overlap.length) {
      const g = db.overlapGroups.find(x => x.id === overlap.find((v, i) => overlap.indexOf(v) !== i));
      if (g) { const n = el('div', null, 'crs-note'); n.append(el('p', `${bi(g.name)} — ${bi(g.explanation)}`)); box.append(n); }
    }
    const wrap = el('div', null, 'crs-tablewrap');
    wrap.tabIndex = 0; wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', si() ? 'පාඨමාලා සැසඳීම' : 'Course comparison');
    const table = el('table', null, 'crs-table');
    const thead = document.createElement('thead'); const hr = document.createElement('tr');
    hr.append(el('th', si() ? 'විස්තරය' : 'Detail'));
    hr.firstChild.scope = 'col';
    for (const c of courses) { const th = el('th'); th.scope = 'col'; const a = link(`${base()}course/${c.slug}/`, c.officialTitle); a.lang = 'en'; th.append(a); hr.append(th); }
    thead.append(hr); table.append(thead);
    const rel = (c, type) => c.relationships.filter(x => x.type === type)
      .map(x => x.courseId ? db.courseById.get(x.courseId)?.officialTitle : bi(x.note)).filter(Boolean).join('; ') || '—';
    const rows = [
      [si() ? 'වියදම' : 'Cost', c => `${si() ? bi(db.costLabels[c.costStatus].label) : window.Crs.COST_CODE[c.costStatus]}${c.verifiedPrice ? ` · ${c.verifiedPrice.currency} ${c.verifiedPrice.amount}` : ''} — ${bi(db.costLabels[c.costStatus].explanation)}`],
      [si() ? 'විභාගය' : 'Exam', c => c.examFeeSeparate ? t().examSeparate : (si() ? 'වෙනම විභාගයක් තහවුරු වී නැත' : 'No separate exam verified')],
      [si() ? 'කාලය' : 'Duration', c => c.durationHours != null ? t().hours(c.durationHours) : t().hoursUnknown],
      [si() ? 'මට්ටම' : 'Level', c => c.level ? bi(db.levels[c.level]) : t().levelUnknown],
      [si() ? 'ලබා දෙන ආකාරය' : 'Delivery', c => window.Crs.modes(c)],
      [si() ? 'කාණ්ඩ' : 'Categories', c => c.categories.map(id => bi(db.catById.get(id)?.name)).join(' · ')],
      [si() ? 'විස්තරය' : 'What it is', c => bi(c.description)],
      [si() ? 'කුසලතා' : 'Skills', c => c.skills.join(' · ') || t().notConfirmed],
      [bi(db.relationshipLabels['official-prerequisite']), c => rel(c, 'official-prerequisite')],
      [bi(db.relationshipLabels['recommended-prerequisite']), c => rel(c, 'recommended-prerequisite')],
      [bi(db.relationshipLabels['recommended-next']), c => rel(c, 'recommended-next')],
      ['Digital badge', c => c.digitalBadgeAvailable ? t().badgeYes : t().badgeUnknown],
      [si() ? 'අවසන් කිරීමේ සහතිකය' : 'Completion certificate', () => t().certUnknown],
      [si() ? 'Certifications' : 'Prepares for', c => c.certificationAlignments.map(a => {
        const x = db.certById.get(a.certificationId);
        return x ? `${x.name}${a.scopeNote ? ` (${bi(a.scopeNote)})` : ''}` : '';
      }).filter(Boolean).join('; ') || '—'],
      [si() ? 'වෘත්තීන්' : 'Relevant work', c => c.careerIds.map(id => bi(db.careerById.get(id)?.name)).filter(Boolean).join(' · ') || '—'],
      [si() ? 'අතිච්ඡාදනය' : 'Content overlap', c => c.contentOverlap ? bi(db.overlapGroups.find(g => g.id === c.contentOverlap.groupId)?.name) : '—'],
      [si() ? 'අවසන් තහවුරු කිරීම' : 'Last verified', c => c.lastVerified],
    ];
    const tbody = document.createElement('tbody');
    for (const [label, fn] of rows) {
      const tr = document.createElement('tr');
      const th = el('th', label); th.scope = 'row'; tr.append(th);
      for (const c of courses) tr.append(el('td', fn(c)));
      tbody.append(tr);
    }
    const tr = document.createElement('tr');
    const th = el('th', si() ? 'නිල පිටුව' : 'Official page'); th.scope = 'row'; tr.append(th);
    for (const c of courses) { const td = document.createElement('td');
      td.append(extLink(c.officialUrl, c.officialUrlKind === 'course-page' ? t().official : t().officialCatalog));
      tr.append(td); }
    tbody.append(tr); table.append(tbody); wrap.append(table); box.append(wrap);
    const note = el('div', null, 'crs-note crs-note--mint'); note.append(el('p', t().badgeNote)); box.append(note);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try { db = await window.Crs.loadData(); }
    catch { const d = el('div', null, 'crs-note'); d.append(el('p', t().loadFail)); $('compareResult').append(d); return; }
    const q = new URLSearchParams(location.search).get('ids');
    ids = (q ? q.split(',') : store.compare()).filter(id => db.courseById.get(id)?.availability.generallyAvailable).slice(0, 3);
    store.setCompare(ids);
    $('compareClear').addEventListener('click', () => { ids = []; store.setCompare(ids); syncUrl(); renderPicker(); render(); });
    $('compareCopy').addEventListener('click', async () => {
      const live = document.querySelector('[data-courses-live]');
      try { await navigator.clipboard.writeText(location.href); live.textContent = si() ? 'සබැඳිය පිටපත් කරන ලදී ✓' : 'Link copied ✓'; }
      catch { live.textContent = location.href; }
    });
    window.addEventListener('courses:lang', () => { renderPicker(); render(); });
    renderPicker(); render();
  });
})();
