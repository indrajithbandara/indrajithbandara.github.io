/* credentials.js — the full directory at /credentials/.
   The logic is the old homepage directory's, moved rather than
   rewritten: same dataset (../credential-directory.json, the one
   source of truth), same URL parameters, same CSV/JSON/print, so
   links minted years ago (?cd-topic=…, ?cd-search=…) still land on
   the right records. The homepage now redirects its old ?cd-* links
   here, and issuer rows there link in with ?issuer=.

   What changed is the honesty of the rendering. Authorizing
   organization (14 records) and type (21, all inferred from titles)
   lost their filter dropdowns, because a filter over almost nothing
   promises an order the data doesn't have. Cards only carry a status
   pill when Credly actually stated one. Topic stays, labelled
   inferred, because skills evidence links depend on it. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);

  /* Chrome: language and theme, the lab's pattern. Record titles stay
     as published, in English, in both languages. */
  let lang = 'en';
  const langButtons = document.querySelectorAll('[data-cred-lang]');
  let rerender = () => {};
  function setLang(next) {
    lang = next;
    document.documentElement.dataset.credLang = next;
    langButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.credLang === next)));
    try { localStorage.setItem('ib-cred-lang', next); } catch (e) {}
    rerender();
  }
  langButtons.forEach(b => b.addEventListener('click', () => setLang(b.dataset.credLang)));
  try { if (localStorage.getItem('ib-cred-lang') === 'si') setLang('si'); } catch (e) {}
  const themeBtn = $('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    const P = window.PortfolioPreferences;
    if (P) P.setTheme(P.effectiveTheme === 'dark' ? 'light' : 'dark');
  });

  const grid = $('cd-grid'), status = $('cd-status');
  if (!grid) return;
  const el = (tag, value, cls) => { const n = document.createElement(tag); if (value != null) n.textContent = value; if (cls) n.className = cls; return n; };
  const states = { active: 'Active', expired: 'Expired', 'no-expiration': 'No expiration', unavailable: 'No status from Credly' };
  const safe = (value, host) => { try { const u = new URL(value); return u.protocol === 'https:' && u.hostname === host ? u.href : null; } catch { return null; } };
  const t = {
    en: { showing: (a, b, n) => `Showing ${a}–${b} of ${n} records`, none: '0 matching records', page: (p, n) => `Page ${p} of ${n}`,
      empty: 'Nothing matches that. The record is broad, but it isn’t everything — loosen a filter and it’ll come back.',
      verify: 'Verify on Credly →', details: 'Details', noVerify: 'No public card', issued: 'Issued ', expiredOn: 'expired ', activeTo: 'active through ',
      compact: 'Compact view', cards: 'Card view', records: n => `${n} records` },
    si: { showing: (a, b, n) => `වාර්තා ${n}න් ${a}–${b} පෙන්වනවා`, none: 'ගැළපෙන වාර්තා 0යි', page: (p, n) => `පිටුව ${p} / ${n}`,
      empty: 'ඒකට කිසිම දෙයක් ගැළපෙන්නේ නැහැ. වාර්තාව පුළුල් වුණාට, හැම දේම එතන නැහැ — filter එකක් ලිහිල් කරන්න.',
      verify: 'Credly එකේ තහවුරු කරන්න →', details: 'විස්තර', noVerify: 'Public card එකක් නැහැ', issued: 'නිකුත් කළේ ', expiredOn: 'කල් ඉකුත් වුණේ ', activeTo: 'active, ',
      compact: 'කෙටි ලැයිස්තුව', cards: 'කාඩ් විදිහට', records: n => `වාර්තා ${n}යි` }
  };

  async function load() {
    try {
      const dataset = await fetch('../credential-directory.json', { credentials: 'same-origin' })
        .then(r => { if (!r.ok) throw Error('Unavailable'); return r.json(); });
      const data = dataset.records.map(r => ({ ...r, year: r.issueDate.slice(0, 4) }));
      const fields = { 'cd-issuer': 'issuer', 'cd-year': 'year', 'cd-topic': 'domains', 'cd-state': 'status' };
      const values = key => [...new Set(data.flatMap(r => r[key] ?? []))].sort();
      for (const [id, key] of Object.entries(fields)) {
        /* Status options come from the data, so "No expiration: 0"
           never gets a dropdown entry for a status that doesn't occur. */
        const opts = key === 'status' ? Object.keys(states).filter(s => data.some(r => r.status === s)) : values(key);
        if (key === 'year') opts.reverse();
        for (const v of opts) $(id).add(new Option(key === 'status' ? `${states[v]} (${data.filter(r => r.status === v).length})` : v, v));
      }
      let page = 1, filtered = [], compact = false, print = false;
      const size = 18, ids = ['cd-search', ...Object.keys(fields), 'cd-sort'];
      const params = new URLSearchParams(location.search);
      if (params.get('issuer') && !params.get('cd-issuer')) params.set('cd-issuer', params.get('issuer'));
      for (const id of ids) { const v = params.get(id); if (v !== null && ($(id).tagName === 'INPUT' || [...$(id).options].some(o => o.value === v))) $(id).value = v; }
      const dialog = $('cd-dialog');
      function details(r) {
        const body = $('cd-detail');
        body.replaceChildren(el('h2', r.title),
          el('p', r.issuer + (r.authorizingOrganization ? ' · authorized by ' + r.authorizingOrganization : '')),
          el('p', 'Issued ' + r.issueDate + (r.expirationDate ? ' · expiration ' + r.expirationDate : '') + ' · ' + states[r.status], 'cd-detail__meta'),
          el('p', 'Topics (inferred from the title): ' + r.domains.join(', '), 'cd-detail__meta'),
          el('p', r.description ?? 'The transcript doesn’t carry a description for this one.'),
          el('p', 'Source: ' + r.source, 'cd-detail__meta'));
        const url = safe(r.verificationUrl, 'www.credly.com');
        if (url) { const a = el('a', 'Verify on Credly →', 'btn btn--solid'); a.href = url; a.rel = 'noopener'; body.append(a); }
        const deep = el('a', 'Shareable record page', 'btn btn--outline');
        deep.href = '../platform.html#credential/' + encodeURIComponent(r.id);
        body.append(deep);
        dialog.showModal();
      }
      function card(r) {
        const s = t[lang], item = el('article', null, 'cd-card'), top = el('div', null, 'cd-card-top');
        const img = safe(r.badgeImage, 'images.credly.com');
        if (img) {
          const image = el('img', null, 'cd-badge');
          image.src = img; image.alt = ''; image.loading = 'lazy'; image.width = 68; image.height = 68;
          image.addEventListener('error', () => image.replaceWith(el('span', r.issuer.split(' ')[0], 'cd-badge-fallback')), { once: true });
          top.append(image);
        } else top.append(el('span', 'no public card', 'cd-badge-fallback'));
        if (r.status === 'expired' || r.status === 'active') top.append(el('span', states[r.status], 'cd-tag cd-tag--' + r.status));
        item.append(top, el('h3', r.title), el('p', r.issuer, 'cd-issuer-name'));
        const when = el('time', s.issued + r.issueDate + (r.status === 'expired' && r.expirationDate ? ' · ' + s.expiredOn + r.expirationDate : r.status === 'active' && r.expirationDate ? ' · ' + s.activeTo + r.expirationDate : ''));
        when.dateTime = r.issueDate;
        item.append(when, el('p', r.domains.join(' · '), 'cd-note'));
        const actions = el('div', null, 'cd-card__actions'), url = safe(r.verificationUrl, 'www.credly.com');
        if (url) { const a = el('a', s.verify); a.href = url; a.rel = 'noopener'; actions.append(a); }
        else actions.append(el('span', s.noVerify, 'cd-note'));
        const btn = el('button', s.details); btn.type = 'button';
        btn.setAttribute('aria-label', s.details + ': ' + r.title);
        btn.addEventListener('click', () => details(r));
        actions.append(btn); item.append(actions);
        return item;
      }
      function render() {
        const s = t[lang];
        const q = $('cd-search').value.trim().toLowerCase().split(/\s+/).filter(Boolean), sort = $('cd-sort').value;
        filtered = data.filter(r => Object.entries(fields).every(([id, key]) => !$(id).value || (Array.isArray(r[key]) ? r[key].includes($(id).value) : r[key] === $(id).value))
          && q.every(w => [r.title, r.issuer, r.authorizingOrganization, ...r.domains].join(' ').toLowerCase().includes(w)))
          .sort((a, b) => sort === 'az' ? a.title.localeCompare(b.title) : sort === 'old' ? a.issueDate.localeCompare(b.issueDate) : b.issueDate.localeCompare(a.issueDate));
        const pages = Math.max(1, Math.ceil(filtered.length / size));
        page = Math.max(1, Math.min(page, pages));
        grid.replaceChildren(...(print ? filtered : filtered.slice((page - 1) * size, page * size)).map(card));
        grid.classList.toggle('cd-compact', compact);
        if (!filtered.length) grid.append(el('p', s.empty, 'cd-empty'));
        status.textContent = filtered.length ? s.showing((page - 1) * size + 1, Math.min(page * size, filtered.length), filtered.length) : s.none;
        $('cd-count').textContent = s.records(filtered.length);
        $('cd-view').textContent = compact ? s.cards : s.compact;
        $('cd-page').textContent = s.page(page, pages);
        $('cd-prev').disabled = page === 1; $('cd-more').disabled = page === pages; $('cd-export').disabled = !filtered.length;
        const target = new URL(location.href);
        for (const id of ids) { target.searchParams.delete(id); if ($(id).value && !(id === 'cd-sort' && $(id).value === 'new')) target.searchParams.set(id, $(id).value); }
        target.searchParams.delete('issuer');
        history.replaceState(null, '', target);
      }
      rerender = render;
      for (const id of ids) $(id).addEventListener(id === 'cd-search' ? 'input' : 'change', () => { page = 1; render(); });
      $('cd-reset').addEventListener('click', () => { for (const id of ids) $(id).value = id === 'cd-sort' ? 'new' : ''; page = 1; render(); });
      $('cd-prev').addEventListener('click', () => { page--; render(); grid.scrollIntoView({ block: 'start' }); });
      $('cd-more').addEventListener('click', () => { page++; render(); grid.scrollIntoView({ block: 'start' }); });
      $('cd-view').addEventListener('click', () => { compact = !compact; $('cd-view').setAttribute('aria-pressed', String(compact)); render(); });
      function download(content, type, name) { const url = URL.createObjectURL(new Blob([content], { type })), a = el('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
      $('cd-export').addEventListener('click', () => {
        const quote = v => { let s = String(v ?? ''); if (/^[\s\uFEFF]*[=+@\-]|^[\t\r\n]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
        download('\uFEFF' + [['Title', 'Issuer', 'Authorizing organization', 'Issued', 'Expiration', 'Status', 'Inferred topics', 'Verification link'],
          ...filtered.map(r => [r.title, r.issuer, r.authorizingOrganization, r.issueDate, r.expirationDate, states[r.status], r.domains.join('; '), r.verificationUrl])]
          .map(row => row.map(quote).join(',')).join('\r\n'), 'text/csv;charset=utf-8', 'credentials-filtered.csv');
      });
      $('cd-json').addEventListener('click', () => download(JSON.stringify(dataset, null, 2), 'application/json', 'public-credentials.json'));
      $('cd-print').addEventListener('click', () => window.print());
      window.addEventListener('beforeprint', () => { print = true; render(); });
      window.addEventListener('afterprint', () => { print = false; render(); });
      render();
    } catch (error) {
      status.textContent = '';
      const a = el('a', 'The directory data couldn’t load — the public Credly profile has the same records →');
      a.href = 'https://www.credly.com/users/indrajithbandara'; a.rel = 'noopener';
      grid.replaceChildren(el('p', null, 'cd-empty'));
      grid.firstChild.append(a);
    }
  }
  load();
})();

/* The traceroute lights up as the packet passes. The graph itself
   is baked into the HTML and fully readable without this file —
   lighting a hop only fills its node, so nothing here can hide a
   count. Reduced motion, a missing observer, or a visitor who
   jumps straight to the bottom all end the same way: lit. */
(() => {
  'use strict';
  const hops = document.querySelectorAll('.tr-hop');
  if (!hops.length) return;
  const light = hop => hop.classList.add('is-lit');
  const reduced = () => document.documentElement.dataset.motion === 'reduce'
    || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced() || !('IntersectionObserver' in window)) { hops.forEach(light); return; }
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
        light(entry.target); io.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -18% 0px', threshold: 0.05 });
  hops.forEach(hop => io.observe(hop));
})();
