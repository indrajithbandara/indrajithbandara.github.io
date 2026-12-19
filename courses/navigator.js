/* navigator.js — the /courses/ hub: an SVG topology with no library behind
   it, a vertical roadmap that holds exactly the same information, and the
   catalogue search.
 *
 * Layout is deterministic rather than simulated. Stages are columns and
 * nodes stack in pathway order, so the map a student saw yesterday is the
 * map they see today, and "the CCNA course, third column" stays a sentence
 * that means something. A force simulation would look cleverer and teach
 * less.
 *
 * Every edge kind has its own line pattern as well as its colour, and the
 * legend names them in words. Packets run only along the selected route,
 * they stop when the visitor asks for reduced motion, and the toggle is
 * theirs. On a phone the default is the list, because a miniature diagram
 * nobody can read is not a mobile version of anything. */
(() => {
  'use strict';
  const { el, link, extLink, bi, base, store } = window.Crs;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const NODE_W = 216, NODE_H = 78, COL = 282, ROW = 96, TOP = 54, LEFT = 24;
  const params = new URLSearchParams(location.search);
  const reduced = () => document.documentElement.dataset.motion === 'reduce';
  const state = {
    db: null, pathwayId: params.get('pathway') || 'networking', nodeId: params.get('node') || null,
    view: window.innerWidth <= 760 ? 'list' : 'graph', free: params.get('free') === '1',
    packets: !reduced(), vb: null, fit: null, initial: null, layout: new Map(),
    filters: { q: params.get('q') || '', category: '', cost: '', level: '', mode: '', badge: '', duration: '', sort: 'title', includeBeta: false },
    shown: 24,
  };
  const $ = id => document.getElementById(id);
  const t = () => window.Crs.t();
  const pathway = () => state.db.pathways.find(p => p.id === state.pathwayId) || state.db.pathways[0];
  const isFreeCourse = c => c && window.CoursesCore.isFree(c) && c.availability.generallyAvailable;

  function nodeCourse(n) { return n.kind === 'course' ? state.db.courseById.get(n.refId) : null; }
  function nodeTitle(n) {
    const db = state.db;
    if (n.kind === 'course') return db.courseById.get(n.refId)?.officialTitle || n.id;
    if (n.kind === 'certification') return db.certById.get(n.refId)?.name || n.id;
    if (n.kind === 'career') return bi(db.careerById.get(n.refId)?.name);
    return bi(n.label);
  }
  function nodeKindLabel(n) { return t()[n.kind === 'certification' ? 'certification' : n.kind] || n.kind; }
  function nodeDescription(n) {
    const db = state.db;
    if (n.kind === 'course') return bi(db.courseById.get(n.refId)?.description);
    if (n.kind === 'certification') return bi(db.certById.get(n.refId)?.summary);
    if (n.kind === 'career') { const c = db.careerById.get(n.refId); return c ? `${bi(c.description)} ${bi(c.readinessNote)}` : ''; }
    return bi(n.note);
  }
  function nodeIsMoney(n) {
    if (n.kind === 'certification') return true;               // the exam is a separate fee
    const c = nodeCourse(n); return Boolean(c && !isFreeCourse(c));
  }

  /* The selected route: everything upstream and downstream of the node,
     following real edges only. */
  function routeOf(p, id) {
    const nodes = new Set([id]), edges = new Set();
    const walk = (start, dir) => {
      const queue = [start];
      while (queue.length) {
        const cur = queue.shift();
        for (const e of p.edges) {
          if (dir === 'down' ? e.from !== cur : e.to !== cur) continue;
          edges.add(e);
          const next = dir === 'down' ? e.to : e.from;
          if (!nodes.has(next)) { nodes.add(next); queue.push(next); }
        }
      }
    };
    if (id) { walk(id, 'down'); walk(id, 'up'); }
    return { nodes, edges };
  }

  /* ---------- pathway picker and introduction ---------- */
  function renderPicker() {
    const ul = $('pathwayPicker'); ul.replaceChildren();
    for (const p of state.db.pathways) {
      const n = p.nodes.filter(x => x.kind === 'course' && state.db.courseById.get(x.refId)?.availability.generallyAvailable).length;
      const b = el('button'); b.type = 'button';
      b.setAttribute('aria-pressed', String(p.id === state.pathwayId));
      if (p.status !== 'available') b.className = 'is-thin';
      b.append(el('b', bi(p.name)));
      b.append(el('small', p.status === 'available' ? `${t().courses(n)} · ${t().stages(p.stages.length)}`
        : p.status === 'thin' ? t().thin : p.status === 'no-generally-available-course' ? t().gap : t().tooThin));
      b.addEventListener('click', () => { state.pathwayId = p.id; state.nodeId = null; state.vb = null; syncUrl(); renderAll(); });
      const li = document.createElement('li'); li.append(b); ul.append(li);
    }
  }
  function renderInfo() {
    const p = pathway(); const box = $('pathwayInfo'); box.replaceChildren();
    const panel = el('div', null, 'crs-panel'); panel.style.marginTop = '14px';
    panel.append(el('h3', bi(p.name)), el('p', bi(p.intro)));
    if (p.warnings.length) {
      const d = document.createElement('details'); d.style.marginTop = '12px';
      const sm = el('summary', window.Crs.lang === 'si' ? `කියවීම වටිනා අනතුරු ඇඟවීම් ${p.warnings.length}ක්` : `${p.warnings.length} warnings worth reading before you plan`);
      sm.style.cssText = 'cursor:pointer;color:var(--term-flag);min-height:44px;display:flex;align-items:center;font-size:14px';
      d.append(sm);
      for (const w of p.warnings) { const n = el('div', null, 'crs-note'); n.append(el('p', bi(w))); d.append(n); }
      panel.append(d);
    }
    const row = el('p', null, 'crs-row'); row.style.marginTop = '12px';
    row.append(link(`${base()}pathway/${p.slug}/`, t().pathwayPage, 'crs-btn'),
      link(`${base()}find/?pathway=${p.id}`, window.Crs.lang === 'si' ? 'මගේ ආරම්භක පාඨමාලාව සොයන්න' : 'Find my starting course', 'crs-btn'));
    panel.append(row); box.append(panel);
  }
  function renderMoney() {
    const box = $('moneyBox'); box.replaceChildren();
    if (!state.free) return;
    const p = pathway();
    const money = p.nodes.map(nodeCourse).filter(c => c && c.availability.generallyAvailable && !window.CoursesCore.isFree(c));
    const note = el('div', null, 'crs-note crs-money');
    note.append(el('p', t().freeModeOn));
    const h = el('p'); h.style.marginTop = '10px'; h.append(el('b', t().whereMoney)); note.append(h);
    if (money.length) {
      const ul = el('ul', null, 'crs-reasons');
      for (const c of money) {
        const li = document.createElement('li');
        li.append(link(`${base()}course/${c.slug}/`, c.officialTitle),
          document.createTextNode(` — ${window.Crs.lang === 'en' ? window.Crs.COST_CODE[c.costStatus] : bi(state.db.costLabels[c.costStatus].label)}${c.verifiedPrice ? ` (${c.verifiedPrice.currency} ${c.verifiedPrice.amount})` : ''}`));
        ul.append(li);
      }
      note.append(ul);
    } else note.append(el('p', t().noMoney));
    const ex = el('p', t().examMoney); ex.style.marginTop = '10px'; note.append(ex);
    box.append(note);
  }

  /* ---------- the map ---------- */
  const svgEl = (tag, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  function wrap(text, max = 27, lines = 3) {
    const words = String(text).split(/\s+/); const out = []; let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
      if (out.length === lines) break;
    }
    if (cur && out.length < lines) out.push(cur);
    if (out.join(' ').length < String(text).length - 1) out[lines - 1] = out[lines - 1].replace(/.{1}$/, '…');
    return out;
  }
  function edgePath(a, b) {
    if (b.x >= a.x + NODE_W - 4) {
      const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = b.x - 7, y2 = b.y + NODE_H / 2, d = Math.max(34, (x2 - x1) / 2);
      return `M${x1} ${y1} C${x1 + d} ${y1}, ${x2 - d} ${y2}, ${x2} ${y2}`;
    }
    if (Math.abs(b.x - a.x) < 4) {   // same stage: bow out to the right, come back in
      const x = a.x + NODE_W, y1 = a.y + NODE_H / 2, y2 = b.y + NODE_H / 2, bow = x + 52;
      return `M${x} ${y1} C${bow} ${y1}, ${bow} ${y2}, ${x + 7} ${y2}`;
    }
    const x1 = a.x + NODE_W / 2, y1 = a.y + NODE_H, x2 = b.x + NODE_W / 2, y2 = b.y - 7;
    return `M${x1} ${y1} C${x1} ${y1 + 50}, ${x2} ${y2 - 50}, ${x2} ${y2}`;
  }
  let packetFrame = null;
  function renderGraph() {
    const p = pathway(); const stage = $('graphStage');
    cancelAnimationFrame(packetFrame);
    stage.replaceChildren();
    state.layout = new Map();
    let maxRows = 1;
    p.stages.forEach((st, col) => {
      const nodes = p.nodes.filter(n => n.stage === st.id).sort((a, b) => a.order - b.order);
      maxRows = Math.max(maxRows, nodes.length);
      nodes.forEach((n, i) => state.layout.set(n.id, { x: LEFT + col * COL, y: TOP + i * ROW, node: n }));
    });
    const W = LEFT * 2 + (p.stages.length - 1) * COL + NODE_W + 40;
    const H = TOP + maxRows * ROW + 16;
    state.fit = { x: 0, y: 0, w: W, h: H };
    /* A phone gets a readable window onto the map, never the whole thing
       shrunk to a postage stamp. Fit is still there when they ask for it. */
    state.initial = stage.clientWidth && stage.clientWidth < 760
      ? { x: 0, y: 0, w: Math.min(W, 430), h: Math.min(H, 430 * (stage.clientHeight / Math.max(1, stage.clientWidth))) }
      : { ...state.fit };
    if (!state.vb) state.vb = { ...state.initial };

    const route = state.nodeId ? routeOf(p, state.nodeId) : { nodes: new Set(), edges: new Set() };
    const svg = svgEl('svg', { role: 'group', 'aria-label': `${bi(p.name)} — ${p.nodes.length} nodes, ${p.edges.length} connections` });
    const defs = svgEl('defs');
    for (const [id, fill] of [['ar-accent', 'var(--accent)'], ['ar-dim', 'var(--text-dim)'], ['ar-amber', 'var(--term-flag)']]) {
      const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6.5, markerHeight: 6.5, orient: 'auto-start-reverse' });
      m.append(svgEl('path', { d: 'M0 0 L10 5 L0 10 z', fill })); defs.append(m);
    }
    svg.append(defs);
    p.stages.forEach((st, col) => {
      const tx = svgEl('text', { x: LEFT + col * COL, y: 30, class: 'crs-stage-label' });
      tx.textContent = bi(st.name).toUpperCase().slice(0, 34);
      if (window.Crs.lang === 'si') { tx.textContent = bi(st.name); tx.removeAttribute('class'); tx.setAttribute('class', 'crs-stage-label'); tx.style.letterSpacing = '0'; }
      svg.append(tx);
      svg.append(svgEl('line', { x1: LEFT + col * COL, x2: LEFT + col * COL + NODE_W, y1: 40, y2: 40, stroke: 'var(--border)', 'stroke-width': 1 }));
    });
    const markerFor = type => ['certification-alignment', 'cross-pathway'].includes(type) ? 'url(#ar-amber)'
      : ['official-prerequisite', 'recommended-next'].includes(type) ? 'url(#ar-accent)' : 'url(#ar-dim)';
    const edgeEls = [];
    for (const e of p.edges) {
      const a = state.layout.get(e.from), b = state.layout.get(e.to);
      if (!a || !b) continue;
      const path = svgEl('path', { d: edgePath(a, b), class: `crs-edge${route.edges.has(e) ? ' is-linked' : ''}`, 'data-type': e.type, 'marker-end': markerFor(e.type) });
      const titleEl = svgEl('title');
      titleEl.textContent = `${nodeTitle(a.node)} → ${nodeTitle(b.node)} — ${bi(state.db.relationshipLabels[e.type])}`;
      path.append(titleEl); svg.append(path);
      if (state.nodeId && (e.from === state.nodeId || e.to === state.nodeId)) edgeEls.push(path);
    }
    for (const n of p.nodes) {
      const pos = state.layout.get(n.id); if (!pos) continue;
      const c = nodeCourse(n);
      const g = svgEl('g', { class: ['crs-node', n.id === state.nodeId ? 'is-selected' : '', route.nodes.has(n.id) && n.id !== state.nodeId ? 'is-linked' : '',
        c && !c.availability.generallyAvailable ? 'is-beta' : '', nodeIsMoney(n) ? 'is-money' : 'is-free'].filter(Boolean).join(' '),
        'data-kind': n.kind, tabindex: 0, role: 'button',
        'aria-label': `${nodeTitle(n)}. ${nodeKindLabel(n)}${c ? `. ${window.Crs.COST_CODE[c.costStatus]}${c.durationHours != null ? `. ${t().hours(c.durationHours)}` : `. ${t().hoursUnknown}`}` : ''}${c && !c.availability.generallyAvailable ? `. ${t().beta}` : ''}` });
      g.append(svgEl('rect', { x: pos.x, y: pos.y, width: NODE_W, height: NODE_H, rx: 12 }));
      g.append(svgEl('circle', { cx: pos.x + 16, cy: pos.y + 17, r: 5, class: 'crs-node__dot' }));
      const meta = svgEl('text', { x: pos.x + 29, y: pos.y + 21, class: 'crs-node__meta' });
      meta.textContent = c ? `${c.availability.generallyAvailable ? window.Crs.COST_CODE[c.costStatus] : 'BETA'}${c.durationHours != null ? ` · ${c.durationHours}h` : ''}`
        : n.kind === 'certification' ? 'EXAM · FEE SEPARATE' : n.kind === 'career' ? 'CAREER' : 'CHOICE';
      g.append(meta);
      wrap(nodeTitle(n)).forEach((line, i) => {
        const tx = svgEl('text', { x: pos.x + 15, y: pos.y + 42 + i * 16 });
        tx.textContent = line; g.append(tx);
      });
      const choose = () => { state.nodeId = state.nodeId === n.id ? null : n.id; syncUrl(); renderGraph(); renderPanel(); };
      g.addEventListener('click', e => { if (state.dragged) return; e.stopPropagation(); choose(); });
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
      svg.append(g);
    }
    stage.append(svg);
    $('graphBox').classList.toggle('has-selection', Boolean(state.nodeId));
    $('graphBox').classList.toggle('free-mode', state.free);
    applyVb();

    /* Packets: the selected route only, one per lit link, and never when
       reduced motion is in force or the toggle is off. */
    if (state.packets && !reduced() && edgeEls.length && state.view === 'graph') {
      const dots = edgeEls.map((path, i) => {
        const dot = svgEl('circle', { r: 4.5, class: 'crs-packet' }); svg.append(dot);
        return { path, dot, offset: (i % 5) / 5, len: path.getTotalLength() };
      });
      const t0 = performance.now();
      const tick = now => {
        if (!stage.isConnected || !dots[0].dot.isConnected) return;
        for (const d of dots) {
          const k = ((now - t0) / 2600 + d.offset) % 1;
          const pt = d.path.getPointAtLength(k * d.len);
          d.dot.setAttribute('cx', pt.x); d.dot.setAttribute('cy', pt.y);
          d.dot.setAttribute('opacity', k < .06 || k > .94 ? .25 : 1);
        }
        packetFrame = requestAnimationFrame(tick);
      };
      packetFrame = requestAnimationFrame(tick);
    }
  }
  function applyVb() {
    const svg = $('graphStage').querySelector('svg');
    if (svg && state.vb) svg.setAttribute('viewBox', `${state.vb.x} ${state.vb.y} ${state.vb.w} ${state.vb.h}`);
  }
  function zoom(factor, cx, cy) {
    const vb = state.vb; if (!vb) return;
    const w = Math.max(240, Math.min(state.fit.w * 1.6, vb.w * factor));
    const k = w / vb.w;
    const px = cx ?? vb.x + vb.w / 2, py = cy ?? vb.y + vb.h / 2;
    state.vb = { x: px - (px - vb.x) * k, y: py - (py - vb.y) * k, w, h: vb.h * k };
    applyVb();
  }

  /* ---------- selected node ---------- */
  function renderPanel() {
    const box = $('nodePanel'); box.replaceChildren();
    const p = pathway();
    const n = p.nodes.find(x => x.id === state.nodeId);
    if (!n) { const d = el('div', null, 'crs-note crs-note--mint'); d.append(el('p', t().selectNode)); box.append(d); return; }
    const c = nodeCourse(n);
    const panel = el('div', null, 'crs-panel');
    const grid = el('div', null, 'crs-panel__grid');
    const left = document.createElement('div');
    if (c) left.append(window.Crs.courseChips(state.db, c));
    else { const ul = el('ul', null, 'crs-chips'); const li = document.createElement('li');
      li.append(el('span', n.kind === 'certification' ? `${t().certification} — ${t().examSeparate}` : nodeKindLabel(n), `crs-chip ${n.kind === 'certification' ? 'crs-chip--money' : ''}`));
      ul.append(li); left.append(ul); }
    const h = el('h3', nodeTitle(n)); if (n.kind === 'course' || n.kind === 'certification') h.lang = 'en';
    left.append(h, el('p', nodeDescription(n)));
    if (c) {
      const meta = el('p', `${window.Crs.modes(c)} · ${c.digitalBadgeAvailable ? t().badgeYes : t().badgeUnknown} · ${t().verified(c.lastVerified)}`, 'crs-card__meta');
      meta.style.marginTop = '10px'; left.append(meta);
      const note = el('p', t().badgeNote); note.style.marginTop = '8px'; left.append(note);
      if (c.availability.note) { const w = el('div', null, 'crs-note'); w.append(el('p', bi(c.availability.note))); left.append(w); }
      const row = el('p', null, 'crs-row'); row.style.marginTop = '14px';
      row.append(link(`${base()}course/${c.slug}/`, t().details, 'crs-btn crs-btn--solid'),
        extLink(c.officialUrl, c.officialUrlKind === 'course-page' ? t().official : t().officialCatalog, 'crs-btn'));
      if (c.availability.generallyAvailable) {
        const cmp = el('button', null, 'crs-btn'); cmp.type = 'button'; cmp.dataset.compareCourse = c.id;
        const bm = el('button', null, 'crs-btn'); bm.type = 'button'; bm.dataset.bookmarkCourse = c.id;
        row.append(cmp, bm);
      }
      left.append(row);
    }
    const ordered = p.nodes.slice().sort((a, b) => a.order - b.order);
    const i = ordered.indexOf(n);
    const nav = el('p', null, 'crs-row'); nav.style.marginTop = '16px';
    for (const [label, target] of [[t().previous, ordered[i - 1]], [t().next, ordered[i + 1]]]) {
      const b = el('button', target ? `${label}: ${nodeTitle(target).slice(0, 42)}` : label, 'crs-btn');
      b.type = 'button'; b.disabled = !target;
      if (target) b.addEventListener('click', () => { state.nodeId = target.id; syncUrl(); renderGraph(); renderPanel(); renderList(); });
      nav.append(b);
    }
    left.append(nav);

    const right = document.createElement('div');
    right.append(el('h3', t().connections));
    const conns = [...p.edges.filter(e => e.to === n.id).map(e => [t().comesFrom, e, e.from]),
                   ...p.edges.filter(e => e.from === n.id).map(e => [t().leadsTo, e, e.to])];
    if (!conns.length) right.append(el('p', t().notConfirmed));
    const ul = el('ul', null, 'crs-conn');
    for (const [dir, e, otherId] of conns) {
      const other = p.nodes.find(x => x.id === otherId); if (!other) continue;
      const b = el('button'); b.type = 'button';
      b.append(el('small', `${dir} · ${bi(state.db.relationshipLabels[e.type])}`), el('span', nodeTitle(other)));
      if (e.note) b.append(el('span', bi(e.note)));
      b.addEventListener('click', () => { state.nodeId = other.id; syncUrl(); renderGraph(); renderPanel(); renderList(); });
      const li = document.createElement('li'); li.append(b); ul.append(li);
    }
    right.append(ul);
    grid.append(left, right); panel.append(grid); box.append(panel);
    window.Crs.syncButtons();
  }

  /* ---------- vertical roadmap (the accessible equal) ---------- */
  function renderList() {
    const box = $('roadList'); box.replaceChildren();
    const p = pathway();
    box.append(el('p', t().expandHint, 'crs-term'));
    for (const st of p.stages) {
      const nodes = p.nodes.filter(n => n.stage === st.id).sort((a, b) => a.order - b.order);
      if (!nodes.length) continue;
      box.append(el('h3', bi(st.name), 'crs-road__stage'));
      const ol = el('ol', null, 'crs-road');
      for (const n of nodes) {
        const c = nodeCourse(n);
        const li = document.createElement('li'); li.dataset.kind = n.kind;
        if (state.free && nodeIsMoney(n)) li.className = 'is-money-free-mode';
        const d = document.createElement('details');
        if (n.id === state.nodeId) d.open = true;
        const s = document.createElement('summary');
        if (c) s.append(window.Crs.courseChips(state.db, c));
        else { const ul = el('ul', null, 'crs-chips'); const x = document.createElement('li');
          x.append(el('span', n.kind === 'certification' ? `${t().certification} — ${t().examSeparate}` : nodeKindLabel(n), `crs-chip ${n.kind === 'certification' ? 'crs-chip--money' : ''}`));
          ul.append(x); s.append(ul); }
        if (state.free && nodeIsMoney(n)) s.append(el('small', t().moneyHere, 'crs-card__meta'));
        const b = el('b', nodeTitle(n)); if (c) b.lang = 'en'; s.append(b);
        const body = el('div', null, 'crs-road__body');
        body.append(el('p', nodeDescription(n)));
        const conns = [...p.edges.filter(e => e.to === n.id).map(e => [t().comesFrom, e, e.from]),
                       ...p.edges.filter(e => e.from === n.id).map(e => [t().leadsTo, e, e.to])];
        if (conns.length) {
          const ul = el('ul', null, 'crs-reasons');
          for (const [dir, e, otherId] of conns) {
            const other = p.nodes.find(x => x.id === otherId); if (!other) continue;
            ul.append(el('li', `${dir} ${nodeTitle(other)} — ${bi(state.db.relationshipLabels[e.type])}${e.note ? `. ${bi(e.note)}` : ''}`));
          }
          body.append(ul);
        }
        if (c) { const row = el('p', null, 'crs-row');
          row.append(link(`${base()}course/${c.slug}/`, t().details, 'crs-btn'));
          const sel = el('button', window.Crs.lang === 'si' ? 'සිතියමේ පෙන්වන්න' : 'Show on the map', 'crs-btn'); sel.type = 'button';
          sel.addEventListener('click', () => { state.nodeId = n.id; setView('graph'); });
          row.append(sel); body.append(row); }
        d.append(s, body); li.append(d); ol.append(li);
      }
      box.append(ol);
    }
  }

  function setView(view) {
    state.view = view;
    $('viewGraph').setAttribute('aria-pressed', String(view === 'graph'));
    $('viewList').setAttribute('aria-pressed', String(view === 'list'));
    $('graphStage').classList.toggle('crs-hidden', view !== 'graph');
    $('graphHint').classList.toggle('crs-hidden', view !== 'graph');
    document.querySelector('#graphBox .crs-legend')?.classList.toggle('crs-hidden', view !== 'graph');
    $('roadList').classList.toggle('crs-hidden', view !== 'list');
    $('nodePanel').classList.toggle('crs-hidden', view !== 'graph');
    for (const id of ['zoomIn', 'zoomOut', 'zoomFit', 'zoomReset', 'graphFull']) $(id).disabled = view !== 'graph';
    if (view === 'graph') { state.vb = state.vb || null; renderGraph(); renderPanel(); } else renderList();
    syncUrl();
  }
  function syncUrl() {
    const q = new URLSearchParams();
    q.set('pathway', state.pathwayId);
    if (state.nodeId) q.set('node', state.nodeId);
    if (state.free) q.set('free', '1');
    history.replaceState(null, '', `${location.pathname}?${q}#topology`);
  }

  /* ---------- catalogue ---------- */
  function optionList(id, pairs, value) {
    const s = $(id); s.replaceChildren();
    for (const [v, label] of pairs) { const o = el('option', label); o.value = v; s.append(o); }
    s.value = value;
  }
  function renderFilterOptions() {
    const si = window.Crs.lang === 'si'; const db = state.db; const f = state.filters;
    const any = si ? 'සියල්ල' : 'All';
    optionList('f-category', [['', any], ...db.categories.map(c => [c.id, bi(c.name)])], f.category);
    optionList('f-cost', [['', any], ...Object.keys(window.Crs.COST_CODE).map(k => [k, si ? bi(db.costLabels[k].label) : window.Crs.COST_CODE[k]])], f.cost);
    optionList('f-level', [['', any], ...Object.entries(db.levels).map(([k, v]) => [k, bi(v)]), ['unknown', t().levelUnknown]], f.level);
    optionList('f-mode', [['', any], ['self-paced', t().selfPaced], ['instructor-led', t().instructorLed]], f.mode);
    optionList('f-badge', [['', any], ['yes', t().badgeYes], ['unknown', t().badgeUnknown]], f.badge);
    optionList('f-duration', [['', any], ['short', si ? 'පැය 10 හෝ අඩු' : '10 hours or less'], ['medium', si ? 'පැය 11–40' : '11–40 hours'], ['long', si ? 'පැය 40ට වැඩි' : 'Over 40 hours'], ['unknown', t().hoursUnknown]], f.duration);
    optionList('f-sort', [['title', si ? 'නාමය' : 'Name'], ['hours-asc', si ? 'කෙටිම පළමුව' : 'Shortest first'], ['hours-desc', si ? 'දිගුම පළමුව' : 'Longest first'], ['level', si ? 'මට්ටම' : 'Level']], f.sort);
  }
  function renderCatalogue() {
    const db = state.db; const f = state.filters;
    const results = window.CoursesCore.filterCourses(db, f);
    const total = db.courses.filter(c => f.includeBeta || c.availability.generallyAvailable).length;
    $('catalogueStatus').textContent = t().results(results.length, total);
    const grid = $('catalogueGrid'); grid.replaceChildren();
    if (!results.length) { const d = el('li', null, 'crs-empty'); d.style.gridColumn = '1/-1'; d.append(el('p', t().noResults)); grid.append(d); }
    for (const c of results.slice(0, state.shown)) grid.append(window.Crs.courseCard(db, c));
    const more = $('catalogueMore'); more.replaceChildren();
    if (results.length > state.shown) {
      const b = el('button', t().showMore(results.length - state.shown), 'crs-btn'); b.type = 'button';
      b.addEventListener('click', () => { state.shown += 24; renderCatalogue(); });
      const all = el('button', t().showAll, 'crs-btn'); all.type = 'button';
      all.addEventListener('click', () => { state.shown = results.length; renderCatalogue(); });
      const row = el('p', null, 'crs-row'); row.append(b, all); more.append(row);
    }
    /* Active filters, each removable on its own. */
    const box = $('activeFilters'); box.replaceChildren();
    const active = Object.entries(f).filter(([k, v]) => v && k !== 'sort' && k !== 'includeBeta');
    if (f.includeBeta) active.push(['includeBeta', 'beta']);
    if (active.length) {
      const ul = el('ul', null, 'crs-chips'); ul.setAttribute('aria-label', t().activeFilters);
      for (const [k, v] of active) {
        const li = document.createElement('li');
        const chip = el('span', k === 'q' ? `“${v}”` : String(v), 'crs-chip crs-chip--free');
        const x = el('button', '×'); x.type = 'button'; x.setAttribute('aria-label', `${t().reset}: ${k}`);
        x.addEventListener('click', () => {
          if (k === 'includeBeta') { f.includeBeta = false; $('f-beta').checked = false; }
          else { f[k] = ''; const input = $(`f-${k}`); if (input) input.value = ''; }
          state.shown = 24; renderCatalogue();
        });
        chip.append(x); li.append(chip); ul.append(li);
      }
      box.append(ul);
    }
    renderTray();
  }
  function renderTray() {
    const box = $('compareTray'); if (!box) return; box.replaceChildren();
    const ids = store.compare().filter(id => state.db?.courseById.get(id));
    if (!ids.length) return;
    const tray = el('div', null, 'crs-tray');
    tray.append(el('b', t().compareTray(ids.length)),
      el('span', ids.map(id => state.db.courseById.get(id).officialTitle).join(' · '), 'crs-card__meta'));
    const sp = el('span', null, 'crs-bar__sp'); tray.append(sp);
    tray.append(link(`${base()}compare/?ids=${ids.join(',')}`, t().openCompare, 'crs-btn crs-btn--solid'));
    const clear = el('button', t().clear, 'crs-btn'); clear.type = 'button';
    clear.addEventListener('click', () => { store.setCompare([]); window.Crs.syncButtons(); renderTray(); });
    tray.append(clear); box.append(tray);
  }

  function renderAll() { renderPicker(); renderInfo(); renderMoney(); setView(state.view); }

  /* ---------- wiring ---------- */
  function wire() {
    const stage = $('graphStage');
    let drag = null;
    stage.addEventListener('pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY, vb: { ...state.vb } }; state.dragged = false;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (!drag) return;
      const scale = Math.min(stage.clientWidth / state.vb.w, stage.clientHeight / state.vb.h);
      const dx = (e.clientX - drag.x) / scale, dy = (e.clientY - drag.y) / scale;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 5) state.dragged = true;
      state.vb = { ...drag.vb, x: drag.vb.x - dx, y: drag.vb.y - dy }; applyVb();
    });
    const end = () => { drag = null; setTimeout(() => { state.dragged = false; }, 0); };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
    stage.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey) return;    // plain scrolling still scrolls the page
      e.preventDefault();
      const r = stage.getBoundingClientRect();
      const scale = Math.min(r.width / state.vb.w, r.height / state.vb.h);
      const ox = (r.width - state.vb.w * scale) / 2, oy = (r.height - state.vb.h * scale) / 2;
      zoom(e.deltaY > 0 ? 1.16 : 0.86, state.vb.x + (e.clientX - r.left - ox) / scale, state.vb.y + (e.clientY - r.top - oy) / scale);
    }, { passive: false });
    stage.addEventListener('keydown', e => {
      const step = state.vb.w * 0.12;
      if (e.key === 'ArrowLeft') state.vb.x -= step;
      else if (e.key === 'ArrowRight') state.vb.x += step;
      else if (e.key === 'ArrowUp') state.vb.y -= step;
      else if (e.key === 'ArrowDown') state.vb.y += step;
      else if (e.key === '+' || e.key === '=') { zoom(.8); e.preventDefault(); return; }
      else if (e.key === '-') { zoom(1.25); e.preventDefault(); return; }
      else return;
      e.preventDefault(); applyVb();
    });
    $('zoomIn').addEventListener('click', () => zoom(.78));
    $('zoomOut').addEventListener('click', () => zoom(1.28));
    $('zoomFit').addEventListener('click', () => { state.vb = { ...state.fit }; applyVb(); });
    $('zoomReset').addEventListener('click', () => { state.vb = { ...state.initial }; applyVb(); });
    $('graphFull').addEventListener('click', () => {
      const box = $('graphBox');
      if (document.fullscreenElement) document.exitFullscreen();
      else box.requestFullscreen?.().then(() => setTimeout(() => { state.vb = { ...state.fit }; applyVb(); }, 120)).catch(() => {});
    });
    $('viewGraph').addEventListener('click', () => setView('graph'));
    $('viewList').addEventListener('click', () => setView('list'));
    $('freeMode').addEventListener('click', () => {
      state.free = !state.free; $('freeMode').setAttribute('aria-pressed', String(state.free));
      renderMoney(); if (state.view === 'graph') renderGraph(); else renderList(); syncUrl();
    });
    const packet = $('packetToggle');
    packet.checked = state.packets;
    packet.addEventListener('change', () => { state.packets = packet.checked; renderGraph(); });
    window.addEventListener('portfolio:preferences', () => { if (reduced()) { state.packets = false; packet.checked = false; renderGraph(); } });

    const form = $('filterForm');
    form.addEventListener('submit', e => e.preventDefault());
    form.addEventListener('input', () => {
      state.filters = { q: $('f-q').value, category: $('f-category').value, cost: $('f-cost').value, level: $('f-level').value,
        mode: $('f-mode').value, badge: $('f-badge').value, duration: $('f-duration').value, sort: $('f-sort').value, includeBeta: $('f-beta').checked };
      state.shown = 24; renderCatalogue();
    });
    $('filterReset').addEventListener('click', () => {
      state.filters = { q: '', category: '', cost: '', level: '', mode: '', badge: '', duration: '', sort: 'title', includeBeta: false };
      form.reset(); renderFilterOptions(); state.shown = 24; renderCatalogue();
    });
    window.addEventListener('courses:store', renderTray);
    window.addEventListener('courses:lang', () => { renderAll(); renderFilterOptions(); renderCatalogue(); });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    $('catalogueStatus').textContent = t().loading;
    try { state.db = await window.Crs.loadData(); }
    catch {
      const d = el('div', null, 'crs-note'); d.append(el('p', t().loadFail));
      $('pathwayInfo').append(d); $('catalogueStatus').textContent = ''; return;
    }
    if (!state.db.pathways.some(p => p.id === state.pathwayId)) state.pathwayId = 'networking';
    const career = params.get('career');
    if (career) { const hit = state.db.pathways.find(p => p.careerDestinations.some(x => x.careerId === career));
      if (hit) { state.pathwayId = hit.id; state.nodeId = hit.nodes.find(n => n.refId === career)?.id || state.nodeId; } }
    if (state.nodeId && !pathway().nodes.some(n => n.id === state.nodeId)) state.nodeId = null;
    $('freeMode').setAttribute('aria-pressed', String(state.free));
    wire(); renderAll(); renderFilterOptions(); renderCatalogue();
    if (params.get('view') === 'list') setView('list');
    if (params.get('view') === 'graph') setView('graph');
  });
})();
