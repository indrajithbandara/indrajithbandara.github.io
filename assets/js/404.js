/* Show the actual requested path in the terminal error. textContent only — no HTML injection. */
(() => {
  let path = location.pathname || '/requested-page';
  try { path = decodeURIComponent(path); } catch { /* keep raw path */ }
  if (path.length > 80) path = path.slice(0, 77) + '…';
  for (const id of ['req-path', 'req-path-2']) {
    const el = document.getElementById(id);
    if (el) el.textContent = path;
  }
})();
