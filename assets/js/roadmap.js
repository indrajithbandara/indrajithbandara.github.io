document.addEventListener('DOMContentLoaded', () => {
  const summary = document.getElementById('github-live-summary');
  const languages = document.getElementById('github-live-languages');
  const projects = document.getElementById('github-recent-projects');
  if (!summary || !languages || !projects) return;

  const base = 'https://api.github.com/users/indrajithbandara';
  const CACHE_KEY = 'ib_github_stats_v1';
  const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

  /* Dated fallback snapshot, verified against the GitHub API on
     2026-12-16. Shown only when live data and cache are both
     unavailable, and always labelled with its date. */
  const SNAPSHOT = {
    date: '16 Dec 2026',
    profile: { public_repos: 46, followers: 1469, following: 9 },
    sampleSize: 46,
    stars: 3,
    languages: [['HTML', 9], ['Python', 4], ['Kotlin', 1], ['TypeScript', 1], ['JavaScript', 1], ['C#', 1], ['CSS', 1]],
    projects: [
      ['nettrace-sentry-agent', 'NetTrace: a deterministic network-planning agent traced with Sentry Agent Tracing (DEV Sentry Challenge submission)', '2026-12-16', 'Python', 'https://github.com/indrajithbandara/nettrace-sentry-agent'],
      ['Privacy-Lock-App', 'Offline-first open-source Android app lock — PIN + biometric, no internet permission, no tracking. Kotlin + Jetpack Compose.', '2026-12-14', 'Kotlin', 'https://github.com/indrajithbandara/Privacy-Lock-App'],
      ['portfolio-thedevxyz-redirect', 'Public repository', '2026-12-03', 'HTML', 'https://github.com/indrajithbandara/portfolio-thedevxyz-redirect'],
      ['digital-business-card', 'A premium, privacy-focused, interactive digital business card for Indrajith Bandara.', '2026-11-27', 'HTML', 'https://github.com/indrajithbandara/digital-business-card'],
      ['link-shortener', 'Public repository', '2026-11-27', 'HTML', 'https://github.com/indrajithbandara/link-shortener'],
      ['portfolio-gooddev-redirect', 'Public repository', '2026-11-27', 'HTML', 'https://github.com/indrajithbandara/portfolio-gooddev-redirect']
    ]
  };

  const get = async url => {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw Error('GitHub API unavailable');
    return r.json();
  };
  function element(tag, text) { const e = document.createElement(tag); e.textContent = text; return e; }
  function render(container, title, rows, note) {
    container.replaceChildren(element('h3', title));
    for (const [label, value] of rows) container.append(element('p', label + ': ' + value));
    if (note) container.append(element('p', note));
  }
  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Number.isFinite(parsed.savedAt)) return null;
      return parsed;
    } catch { return null; }
  }
  function writeCache(patch) {
    try {
      const current = readCache() || {};
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ...current, ...patch, savedAt: Date.now() }));
    } catch { /* storage unavailable: live rendering still works */ }
  }
  function cacheNote(savedAt) {
    const when = new Date(savedAt);
    return 'Cached · ' + when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function renderProfile(u, note) {
    render(summary, 'GitHub profile',
      [['Public repositories', u.public_repos], ['Followers', u.followers], ['Following', u.following]], note);
    const f = document.getElementById('ghFollowers');
    if (f) f.textContent = u.followers;
  }
  async function profile() {
    const cached = readCache();
    if (cached?.profile && Date.now() - cached.savedAt < CACHE_TTL_MS) {
      renderProfile(cached.profile, cacheNote(cached.savedAt));
      return;
    }
    try {
      const u = await get(base);
      if (![u.public_repos, u.followers, u.following].every(Number.isFinite)) throw Error();
      const data = { public_repos: u.public_repos, followers: u.followers, following: u.following };
      writeCache({ profile: data });
      renderProfile(data);
    } catch {
      if (cached?.profile) renderProfile(cached.profile, cacheNote(cached.savedAt));
      else renderProfile(SNAPSHOT.profile, 'Snapshot · ' + SNAPSHOT.date + ' (live data unavailable)');
    }
  }

  function renderRepos(data, note) {
    render(languages, 'Recently updated public repositories',
      [['Sample size', data.sampleSize], ['Stars in sample', data.stars], ...data.languages], note);
    projects.replaceChildren();
    for (const [name, description, updated, language, url] of data.projects) {
      let u;
      try {
        u = new URL(url);
        if (u.protocol !== 'https:' || u.hostname !== 'github.com' || !u.pathname.startsWith('/indrajithbandara/')) continue;
      } catch { continue; }
      const card = element('article', '');
      card.className = 'project-card';
      const a = element('a', 'Repository and documentation');
      a.href = u.href; a.rel = 'noopener noreferrer'; a.target = '_blank';
      card.append(element('h3', name), element('p', description),
        element('p', 'Updated: ' + updated + ' · ' + language), a);
      projects.append(card);
    }
    if (!projects.children.length) projects.textContent = 'No public project results available.';
  }
  async function repos() {
    const cached = readCache();
    if (cached?.repos && Date.now() - cached.savedAt < CACHE_TTL_MS) {
      renderRepos(cached.repos, cacheNote(cached.savedAt));
      return;
    }
    try {
      const raw = await get(base + '/repos?per_page=100&sort=updated&direction=desc&type=owner');
      if (!Array.isArray(raw)) throw Error();
      const pub = raw.filter(r => r.private === false && r.owner?.login === 'indrajithbandara');
      const counts = new Map();
      for (const r of pub) if (!r.fork && r.language) counts.set(r.language, (counts.get(r.language) || 0) + 1);
      const data = {
        sampleSize: pub.length,
        stars: pub.reduce((n, r) => n + (Number.isFinite(r.stargazers_count) ? r.stargazers_count : 0), 0),
        languages: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8),
        projects: pub.filter(r => !r.fork).slice(0, 6).map(r => [
          r.name, r.description || 'Public repository',
          r.updated_at?.slice(0, 10) || 'Unavailable',
          r.language || 'Language unavailable', r.html_url
        ])
      };
      writeCache({ repos: data });
      renderRepos(data);
    } catch {
      if (cached?.repos) renderRepos(cached.repos, cacheNote(cached.savedAt));
      else renderRepos(SNAPSHOT, 'Snapshot · ' + SNAPSHOT.date + ' (live data unavailable)');
    }
  }

  function whenVisible(target, callback) {
    if (!target || !('IntersectionObserver' in window)) { callback(); return; }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); callback(); }
    }, { rootMargin: '350px' });
    io.observe(target);
  }
  whenVisible(summary, profile);
  whenVisible(languages, repos);
});
