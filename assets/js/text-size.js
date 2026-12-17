/* text-size.js — wires the A- / 100% / A+ controls (90 / 100 / 110 /
   120%). The choice itself is applied before paint by preferences.js
   (see INTEGRATION.md), so a returning visitor never sees the page
   jump; this file only handles presses and keeps the two copies of
   the control — hamburger menu and footer — saying the same thing.

   This is the whole page's text, and it's separate from the Zen
   reading mode already in home.js, which enlarges only long-form
   reading blocks. The two multiply politely if someone uses both. */
(() => {
  'use strict';
  const STEPS = ['90', '100', '110', '120'];
  const root = document.documentElement;
  const controls = [...document.querySelectorAll('[data-text-size-control]')];
  if (!controls.length) return;

  const current = () =>
    STEPS.includes(root.dataset.textSize) ? root.dataset.textSize : '100';

  /* Prefer the shared preferences object, so the choice is saved the
     same way theme and scheme are and the portfolio:preferences
     event fires for anything listening. The fallback keeps this file
     working on its own if the preferences snippet isn't in yet. */
  function set(value) {
    if (!STEPS.includes(value)) return;
    if (window.PortfolioPreferences?.setTextSize) {
      window.PortfolioPreferences.setTextSize(value);
    } else {
      root.dataset.textSize = value;
      root.style.setProperty('--font-scale', String(Number(value) / 100));
      try { localStorage.setItem('ib-text-size', value); } catch (_) {}
    }
    sync();
  }

  function sync() {
    const value = current(), at = STEPS.indexOf(value);
    controls.forEach(control => {
      const down = control.querySelector('[data-text-size-step="-1"]');
      const up = control.querySelector('[data-text-size-step="1"]');
      const reset = control.querySelector('[data-text-size-reset]');
      down.disabled = at === 0;
      up.disabled = at === STEPS.length - 1;
      down.setAttribute('aria-label', at === 0
        ? 'Text is already at its smallest, 90 percent'
        : `Make text smaller, to ${STEPS[at - 1]} percent`);
      up.setAttribute('aria-label', at === STEPS.length - 1
        ? 'Text is already at its largest, 120 percent'
        : `Make text larger, to ${STEPS[at + 1]} percent`);
      reset.textContent = value + '%';
      reset.setAttribute('aria-label', value === '100'
        ? 'Text size 100 percent, the default'
        : `Text size ${value} percent. Activate to return to 100 percent`);
      const status = control.querySelector('[data-text-size-status]');
      if (status) status.textContent = `Text size ${value} percent`;
    });
  }

  controls.forEach(control => {
    control.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button || button.disabled) return;
      if (button.hasAttribute('data-text-size-reset')) { set('100'); return; }
      const step = Number(button.dataset.textSizeStep);
      if (step) set(STEPS[STEPS.indexOf(current()) + step]);
    });
    /* The markup ships hidden, because without JavaScript the buttons
       could only disappoint. Reveal it now that it works. */
    control.hidden = false;
  });

  window.addEventListener('portfolio:preferences', sync);
  sync();
})();
