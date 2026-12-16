// Copy-feed-URL buttons on /feeds/. Progressive enhancement only.
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.getAttribute('data-copy'));
      const old = btn.textContent;
      btn.textContent = 'Copied';
      setTimeout(() => { btn.textContent = old; }, 2000);
    } catch { /* clipboard unavailable; the URL is visible as a link */ }
  });
});
