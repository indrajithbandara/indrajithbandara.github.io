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

/* ===== site-17 A, item 17: search from the 404 =====
   A small static list of the site's pages and homepage sections, kept
   here rather than fetched, so the search works offline, works when
   the network is the thing that's broken, and never sends a query
   anywhere. Section ids mirror platform-data.js, and tools/validate.mjs fails
   if this list and the homepage sections drift apart again. */
(() => {
  const PAGES = [
    ['Homepage', '/', 'home start indrajith bandara portfolio'],
    ['Interactive Terminal', '/#terminal', 'terminal commands shell help whoami'],
    ['About', '/#about', 'about biography profile who'],
    ['Now', '/about/#now', 'now current working on'],
    ['Technical Skills', '/about/#skills', 'skills networking cisco cybersecurity cloud linux ai'],
    ['Professional Focus', '/about/#experience', 'experience work focus career'],
    ['Education', '/about/#education', 'education study qualifications'],
    ['Credentials — the story', '/#badges', 'badges credentials credly teaching ccna ccnp courses'],
    ['All 280 Credential Records', '/credentials/', 'credentials directory search filter credly 280 records expired issuers'],
    ['Credential Timeline', '/#credential-timeline', 'credential timeline how the learning grew years credly 2019 2023 chart'],
    ['GitHub Statistics', '/work/#github-stats', 'github statistics contributions code repositories'],
    ['Featured Projects', '/work/#projects', 'projects privacy lock undisturbed netintel open source'],
    ['Work With Me', '/work/#services', 'services work with me hire consulting'],
    ['Teaching & Training', '/#teaching', 'teaching training cisco academy students courses'],
    ['Achievements', '/about/#achievements', 'achievements awards honours recognition'],
    ['Writing — The Indrajith Post', '/writing/', 'blog writing articles dev hashnode posts paper'],
    ['Voices of My Professional Network', '/#recommendations', 'recommendations testimonials network voices'],
    ['Connect With Me', '/about/#social', 'social connect linkedin github links'],
    ['CV', '/about/#cv', 'cv resume curriculum vitae pdf'],
    ['CV as a PDF', '/assets/cv/Indrajith-Bandara-CV.pdf', 'cv resume pdf download'],
    ['Contact', '/#contact', 'contact email message reach hire'],
    ['Privacy & Security', '/about/#privacy', 'privacy security policy data'],
    ['Explore the Site', '/#explore', 'explore overview lab writing games work platform site map'],
    ['Research Summary', '/#research', 'research forgotten networks zenodo doi summary'],
    ['The Longer Story', '/about/', 'about longer story journey honours education cv detail'],
    ['Work & Projects', '/work/', 'work projects github privacy lock undisturbed services'],
    ['Games', '/games/', 'games snakes ladders play boards site agent'],
    ['Technology Platform', '/platform.html', 'platform technology skills matrix settings'],
    ['Research', '/research/', 'research publications papers forgotten networks security posture rti'],
    ['All Recommendations', '/recommendations/', 'recommendations all testimonials'],
    ['Feeds & Subscriptions', '/feeds/', 'feeds rss atom json subscribe'],
    ['Learning Navigator — Courses', '/courses/', 'courses learning navigator cisco netacad ccna ccnp pathways free map sinhala'],
    ['Course Finder', '/courses/find/', 'course finder route where start beginner budget free'],
    ['Compare Courses', '/courses/compare/', 'compare courses side by side overlap'],
    ['My Roadmap', '/courses/roadmap/', 'roadmap bookmarks planned progress courses'],
    ['Networking Lab', '/lab/', 'lab subnet subnetting vlsm calculator ports packet practice ccna'],
    ['Subnet Calculator', '/lab/subnet/', 'lab subnet subnetting calculator cidr mask broadcast bits ccna'],
    ['VLSM Planner', '/lab/vlsm/', 'lab vlsm planner variable length subnet mask'],
    ["A Packet's Journey", '/lab/packet/', 'lab packet journey trace traceroute arp nat ttl simulation'],
    ['Ports Worth Knowing', '/lab/ports/', 'lab ports tcp udp ccna binary decimal hex convert'],
    ['Subnetting Practice', '/lab/practice/', 'lab practice questions quiz exam streak subnetting'],
    ['Accessibility', '/accessibility/', 'accessibility a11y statement keyboard']
  ];

  /* Pure, so it can be tested without a browser. Every word you type has
     to match something, titles beat keywords, and a word that starts a
     title or keyword beats one buried in the middle. */
  /* find:start */
  const searchPages = (query, pages, limit = 6) => {
    const words = String(query).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    if (!words.length) return [];
    const scored = [];
    for (const page of pages) {
      const title = page[0].toLowerCase(), keys = page[2];
      let score = 0;
      for (const word of words) {
        if (title === word) score += 40;
        else if (title.startsWith(word)) score += 24;
        else if (title.includes(' ' + word)) score += 16;
        else if (title.includes(word)) score += 10;
        else if (keys.split(' ').some(k => k.startsWith(word))) score += 6;
        else if (keys.includes(word)) score += 3;
        else { score = 0; break; }
      }
      if (score) scored.push([score, page]);
    }
    return scored.sort((a, b) => b[0] - a[0] || a[1][0].localeCompare(b[1][0]))
      .slice(0, limit).map(([, page]) => page);
  };
  /* find:end */

  const form = document.getElementById('find-form');
  const input = document.getElementById('find-input');
  const list = document.getElementById('find-results');
  const status = document.getElementById('find-status');
  if (!form || !input || !list || !status) return;
  let current = [];

  /* Results are ordinary links in a list, not a fake combobox. Tab
     reaches them, a screen reader reads them as links, and Enter in the
     box takes the best one. textContent throughout — a query can never
     become markup. */
  const render = (pages, message) => {
    current = pages;
    list.textContent = '';
    for (const [title, href] of pages) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = href;
      const name = document.createElement('span');
      name.textContent = title;
      const path = document.createElement('span');
      path.className = 'find__path';
      path.textContent = href;
      a.append(name, path);
      li.append(a);
      list.append(li);
    }
    status.textContent = message;
  };

  input.addEventListener('input', () => {
    const q = input.value.trim();
    if (!q) { render([], ''); return; }
    const found = searchPages(q, PAGES);
    render(found, found.length
      ? found.length + (found.length === 1 ? ' match' : ' matches') + ' for "' + q + '".'
      : 'Nothing matches "' + q + '". Try projects, research, credentials or contact.');
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Escape' && input.value) {
      e.preventDefault(); input.value = ''; render([], '');
    }
    if (e.key === 'ArrowDown' && list.firstElementChild) {
      e.preventDefault(); list.querySelector('a')?.focus();
    }
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const found = current.length ? current : searchPages(input.value, PAGES);
    if (found.length) { location.href = found[0][1]; return; }
    status.textContent = input.value.trim()
      ? 'Nothing matches "' + input.value.trim() + '", so there is nowhere honest to send you. The links below still work.'
      : 'Type something first — projects, research, contact.';
    input.focus();
  });

  /* A mistyped or moved link often carries its own clue, so the path
     gets one quiet look before you type anything. Nothing is filled in
     for you and nothing navigates on its own. */
  let path = location.pathname || '';
  try { path = decodeURIComponent(path); } catch { /* keep raw path */ }
  const words = path.replace(/\.(html?|php|aspx?)$/i, '').split(/[^a-z0-9]+/i)
    .filter(w => w.length > 2 && !/^\d+$/.test(w));
  /* Whole path first, then its longest words on their own — a moved
     /blog/old-post should still find the writing, even though no page
     matches every word in that address. */
  let found = words.length ? searchPages(words.join(' '), PAGES, 4) : [];
  if (!found.length) {
    for (const word of [...words].sort((a, b) => b.length - a.length)) {
      found = searchPages(word, PAGES, 4);
      if (found.length) break;
    }
  }
  if (found.length) render(found, 'Possible matches for the address you asked for:');
})();
