/* Single source for counts that change often (2026-12-27).
Finished films: through Film 141, excluding Film 136, which is
still awaiting its voice — 141 - 1 = 140. Static HTML carries the
same number as the no-JS fallback; update both together, here first.
Also: the main-page Sinhala toggle (data-si attributes in index.html)
and the date-aware label for the 27 Dec anniversary film. */
(() => {
const data = {
filmsFinished: 140,
filmsThrough: 141,
filmsAwaitingVoice: [136],
todayFilm: { number: 3, date: '2026-12-27', anniversaryYears: 162 }
};
window.SiteData = data;
const apply = () => {
document.querySelectorAll('[data-films-count]').forEach(el => {
el.textContent = String(data.filmsFinished);
});
/* "Today" is only true on the day, in Sri Lanka time. After that
the card keeps its date and stops claiming to be today's film. */
const label = document.querySelector('[data-today-film-label]');
if (label) {
let today = '';
try {
today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
} catch (_) { /* keep the static dated label */ }
if (today === data.todayFilm.date) {
label.textContent = document.documentElement.lang === 'si'
? 'අද film එක · 2026 දෙසැම්බර් 27'
: "Today's film · 27 Dec 2026";
} else if (today > data.todayFilm.date) {
label.textContent = document.documentElement.lang === 'si'
? '2026 දෙසැම්බර් 27 film එක'
: 'Film of 27 Dec 2026';
}
}
/* Sinhala toggle: elements carry data-i18n keys; the Sinhala dictionary
(i18n-si.js) loads lazily on first use;
the English original is kept in memory and restored exactly.
The choice persists in localStorage; preferences.js sets the
html lang before paint so assistive tech hears the right one. */
const toggle = document.getElementById('langToggle');
if (!toggle) return;
const items = [...document.querySelectorAll('[data-i18n]')];
items.forEach(el => { el.dataset.enHtml = el.innerHTML; });
let dictPromise = null;
const loadDict = () => dictPromise ??= new Promise(resolve => {
if (window.SiteSinhala) return resolve(window.SiteSinhala);
const sc = document.createElement('script');
sc.src = 'assets/js/i18n-si.js';
sc.onload = () => resolve(window.SiteSinhala || {});
sc.onerror = () => resolve({});
document.head.append(sc);
});
const setLang = async lang => {
const si = lang === 'si';
const dict = si ? await loadDict() : {};
document.documentElement.lang = si ? 'si' : 'en';
items.forEach(el => {
if (si && dict[el.dataset.i18n]) el.textContent = dict[el.dataset.i18n];
else if (!si) el.innerHTML = el.dataset.enHtml;
});
toggle.setAttribute('aria-pressed', String(si));
toggle.textContent = si ? 'English' : 'සිංහල';
toggle.setAttribute('aria-label', si
? 'Switch main page language to English'
: 'ප්‍රධාන පිටුව සිංහලට මාරු කරන්න');
try { localStorage.setItem('ib-lang', si ? 'si' : 'en'); } catch (_) {}
};
let saved = 'en';
try { saved = localStorage.getItem('ib-lang') || 'en'; } catch (_) {}
if (saved === 'si') setLang('si');
toggle.addEventListener('click', () =>
setLang(document.documentElement.lang === 'si' ? 'en' : 'si'));
};
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', apply);
} else apply();
})();
