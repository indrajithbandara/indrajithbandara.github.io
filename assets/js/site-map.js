/* site-map.js — the footer map's groups are <details>, closed in the
   HTML. When there's room for columns they open on their own; on a
   phone they stay four quiet rows, because a wall of 27 links isn't
   a map, it's homework. A group the visitor opened or closed by
   hand is left alone after that. */
(() => {
  const groups = [...document.querySelectorAll('.site-map__group')];
  if (!groups.length) return;
  const wide = matchMedia('(min-width: 641px)');
  const touched = new WeakSet();
  groups.forEach(g => g.querySelector('summary')
    ?.addEventListener('click', () => touched.add(g)));
  const sync = () => groups.forEach(g => {
    if (!touched.has(g)) g.open = wide.matches;
  });
  sync();
  wide.addEventListener?.('change', sync);
})();
