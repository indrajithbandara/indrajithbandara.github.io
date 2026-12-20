/* roadmap.js — the personal roadmap. Self-reported, local, exportable.
   Sharing is a link the visitor chooses to copy, and it carries course ids
   and statuses and nothing else, because there is nothing else to carry. */
(() => {
  'use strict';
  const { el, link, bi, base, store } = window.Crs;
  const si = () => window.Crs.lang === 'si';
  const t = () => window.Crs.t();
  let db = null;

  const encode = items => Object.entries(items).map(([id, s]) => `${id}:${s}`).join(',');
  function decode(text) {
    const out = {};
    for (const part of String(text || '').split(',')) {
      const [id, s] = part.split(':');
      if (db.courseById.get(id) && window.Crs.STATUS.includes(s)) out[id] = s;
    }
    return out;
  }

  function render() {
    const box = document.getElementById('roadmapResult'); box.replaceChildren();
    const items = store.roadmap();
    const sum = window.CoursesCore.roadmapSummary(db, items);
    const note = el('div', null, 'crs-note crs-note--mint'); note.append(el('p', t().selfReported)); box.append(note);
    if (!sum.rows.length) {
      const d = el('div', null, 'crs-empty'); d.style.marginTop = '18px';
      d.append(el('p', si() ? 'ඔබේ roadmap එක තවම හිස්ය. Catalog එකේ පාඨමාලාවක් සලකුණු කරන්න, නැතහොත් Course Finder එකට සම්පූර්ණ මාර්ගයක් මෙහි තැබීමට ඉඩ දෙන්න.'
        : 'Your roadmap is empty so far. Bookmark a course in the catalogue, or let the Course Finder put a whole route here at once.'));
      const row = el('p', null, 'crs-row'); row.style.marginTop = '12px';
      row.append(link(`${base()}find/`, si() ? 'Course Finder එක විවෘත කරන්න' : 'Open the Course Finder', 'crs-btn crs-btn--solid'),
        link(`${base()}#catalogue`, si() ? 'Catalog එක බලන්න' : 'Browse the catalogue', 'crs-btn'));
      d.append(row); box.append(d); return;
    }
    const kv = el('dl', null, 'crs-kv');
    const cell = (k, v) => { const d = document.createElement('div'); d.append(el('dt', k), el('dd', v)); kv.append(d); };
    cell(si() ? 'පාඨමාලා' : 'Courses', String(sum.rows.length));
    cell(si() ? 'අවසන් කර ඇත (ඔබේ සටහන)' : 'Completed (your word for it)', String(sum.completed));
    cell(si() ? 'ඉතිරි දන්නා පැය' : 'Remaining known hours', sum.remainingKnownHours
      ? (si() ? `පැය ${sum.remainingKnownHours}${sum.remainingUnknown ? ` + තහවුරු නොවූ පාඨමාලා ${sum.remainingUnknown}ක කාලය` : ''}`
              : `${sum.remainingKnownHours} hours${sum.remainingUnknown ? ` + ${sum.remainingUnknown} courses with no verified duration` : ''}`)
      : (si() ? 'තහවුරු වූ කාලයක් නැත' : 'No verified duration to add up'));
    box.append(kv);

    for (const status of window.Crs.STATUS) {
      const rows = sum.rows.filter(r => r.status === status);
      if (!rows.length) continue;
      const sec = el('section', null, 'crs-section');
      sec.append(el('h2', `${t().statuses[status]} · ${rows.length}`, 'section__title'));
      const ol = el('ol', null, 'crs-route');
      for (const { course: c } of rows) {
        const li = document.createElement('li'); const d = document.createElement('div');
        d.append(window.Crs.courseChips(db, c));
        const h = el('h3'); const a = link(`${base()}course/${c.slug}/`, c.officialTitle); a.lang = 'en'; h.append(a); d.append(h);
        d.append(el('p', bi(c.description)));
        const row = el('p', null, 'crs-statuspick'); row.style.marginTop = '12px';
        for (const s of [...window.Crs.STATUS, '']) {
          const b = el('button', s ? t().statuses[s] : t().clearStatus, 'crs-btn'); b.type = 'button';
          b.setAttribute('aria-pressed', String(s === status));
          b.addEventListener('click', () => { store.setStatus(c.id, s || null); render(); });
          row.append(b);
        }
        d.append(row); li.append(d); ol.append(li);
      }
      sec.append(ol); box.append(sec);
    }

    const sec = el('section', null, 'crs-section');
    sec.append(el('h2', si() ? 'එය ඔබ සමඟ ගෙන යන්න' : 'Take it with you', 'section__title'));
    const live = () => document.querySelector('[data-courses-live]');
    const row = el('p', null, 'crs-row');
    const dl = el('button', si() ? 'JSON බාගන්න' : 'Download JSON', 'crs-btn'); dl.type = 'button';
    dl.addEventListener('click', () => {
      const payload = { v: 1, exportedFrom: 'The Learning Navigator', dataAsOf: db.dataAsOf, selfReported: true,
        items: sum.rows.map(r => ({ id: r.course.id, title: r.course.officialTitle, status: r.status, durationHours: r.course.durationHours, costStatus: r.course.costStatus })) };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
      a.download = 'my-learning-roadmap.json'; a.click(); URL.revokeObjectURL(a.href);
    });
    const txt = el('button', si() ? 'පෙළ ලෙස පිටපත් කරන්න' : 'Copy as text', 'crs-btn'); txt.type = 'button';
    txt.addEventListener('click', async () => {
      const lines = sum.rows.map(r => `- [${t().statuses[r.status]}] ${r.course.officialTitle} (${r.course.durationHours != null ? r.course.durationHours + 'h' : t().hoursUnknown})`);
      try { await navigator.clipboard.writeText(lines.join('\n')); live().textContent = si() ? 'පිටපත් කරන ලදී ✓' : 'Copied ✓'; } catch { live().textContent = lines.join(' '); }
    });
    const share = el('button', si() ? 'බෙදාගත හැකි සබැඳිය පිටපත් කරන්න' : 'Copy shareable link', 'crs-btn'); share.type = 'button';
    share.addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}?roadmap=${encodeURIComponent(encode(items))}`;
      try { await navigator.clipboard.writeText(url); live().textContent = si() ? 'සබැඳිය පිටපත් කරන ලදී ✓' : 'Link copied ✓'; } catch { live().textContent = url; }
    });
    row.append(dl, txt, share); sec.append(row);
    sec.append(el('p', si() ? 'බෙදාගත් සබැඳියක් විවෘත කළ විට, එය ඔබේ roadmap එක වෙනස් කිරීමට පෙර ඔබෙන් අසයි. සබැඳියේ ඇත්තේ පාඨමාලා නාම සහ තත්ත්ව පමණි.'
      : 'Opening a shared link asks before it touches your own roadmap, and the link carries course ids and statuses and nothing else.', 'crs-card__meta'));
    box.append(sec);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    try { db = await window.Crs.loadData(); }
    catch { const d = el('div', null, 'crs-note'); d.append(el('p', t().loadFail)); document.getElementById('roadmapResult').append(d); return; }
    const shared = new URLSearchParams(location.search).get('roadmap');
    if (shared) {
      const incoming = decode(shared);
      if (Object.keys(incoming).length) {
        const box = document.getElementById('roadmapResult');
        const n = el('div', null, 'crs-note');
        n.append(el('p', si() ? `මෙම සබැඳියේ පාඨමාලා ${Object.keys(incoming).length}ක roadmap එකක් ඇත. එය ඔබේ එකට එක් කළ යුතුද, නැතහොත් ඔබේ එක එසේම තැබිය යුතුද?`
          : `This link carries a roadmap of ${Object.keys(incoming).length} courses. Add it to yours, or leave yours exactly as it is?`));
        const row = el('p', null, 'crs-row'); row.style.marginTop = '12px';
        const yes = el('button', si() ? 'මගේ එකට එක් කරන්න' : 'Add it to mine', 'crs-btn crs-btn--solid'); yes.type = 'button';
        yes.addEventListener('click', () => { Object.entries(incoming).forEach(([id, s]) => store.setStatus(id, s)); history.replaceState(null, '', location.pathname); render(); });
        const no = el('button', si() ? 'නැත, ස්තුතියි' : 'No, thanks', 'crs-btn'); no.type = 'button';
        no.addEventListener('click', () => { history.replaceState(null, '', location.pathname); render(); });
        row.append(yes, no); n.append(row); box.append(n);
        window.addEventListener('courses:lang', render, { once: true });
        return;
      }
    }
    window.addEventListener('courses:lang', render);
    render();
  });
})();
