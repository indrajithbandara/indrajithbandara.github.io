// Generate all feeds + subscription center + manifest from content/publications.json and CHANGELOG.md.
// Deterministic: output depends only on source content. Run: node scripts/feeds/generate.mjs
import { writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEntries, feedDefs, render, esc, CATEGORIES, LANGUAGES } from './lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { site, entries } = loadEntries(root);
const defs = feedDefs(site, entries);

// Remove stale category/language feeds whose content no longer exists.
for (const name of [...CATEGORIES, ...LANGUAGES]) {
  const p = join(root, 'feeds', `${name}.xml`);
  if (!defs.some(d => d.path === `feeds/${name}.xml`) && existsSync(p)) rmSync(p);
}

for (const def of defs) {
  const out = join(root, def.path);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, render(site, def));
}

const manifest = {
  generatedFrom: ['content/publications.json', 'CHANGELOG.md'],
  feeds: defs.map(d => ({ path: `/${d.path}`, format: d.format, title: d.title,
    entries: d.entries.length, latest: d.entries[0]?.datePublished || null })),
  skipped: [...CATEGORIES, ...LANGUAGES]
    .filter(n => !defs.some(d => d.path === `feeds/${n}.xml`))
    .map(n => ({ path: `/feeds/${n}.xml`, reason: 'no published public content in this category/language yet' })),
};
writeFileSync(join(root, 'feeds/feeds-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

const rssIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4.44v2.83c7.03 0 12.73 5.7 12.73 12.73h2.83c0-8.59-6.97-15.56-15.56-15.56zm0 5.66v2.83c3.9 0 7.07 3.17 7.07 7.07h2.83c0-5.47-4.43-9.9-9.9-9.9zM6.18 15.64a2.18 2.18 0 1 0 0 4.36 2.18 2.18 0 0 0 0-4.36z"/></svg>';
const rows = manifest.feeds.map(f => {
  const url = `${site.url}${f.path}`;
  const enc = encodeURIComponent(url);
  return `      <li class="feed-card">
        <h3>${rssIcon} ${esc(f.title)}</h3>
        <p>${f.entries} ${f.entries === 1 ? 'entry' : 'entries'} · latest ${esc(f.latest || '—')} · ${esc(f.format.toUpperCase())}</p>
        <p class="feed-url"><a href="${esc(f.path)}">${esc(url)}</a>
        <button type="button" data-copy="${esc(url)}">Copy feed URL</button></p>
        <p><a href="https://feedly.com/i/subscription/feed/${enc}" target="_blank" rel="noopener noreferrer">Subscribe in Feedly</a> ·
        <a href="https://www.inoreader.com/?add_feed=${enc}" target="_blank" rel="noopener noreferrer">Subscribe in Inoreader</a></p>
      </li>`;
}).join('\n');
const preview = entries.slice(0, 8).map(e =>
  `      <li><time datetime="${esc(e.datePublished)}">${esc(e.datePublished)}</time> <a href="${esc(e.url)}">${esc(e.title)}</a></li>`).join('\n');
const latest = entries[0]?.datePublished || '—';

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Feeds &amp; Subscriptions — Indrajith Bandara</title>
<meta name="description" content="Subscribe to research, projects and site updates from Indrajith Bandara via RSS, Atom or JSON Feed. No account, no tracking.">
<link rel="icon" href="../assets/icons/favicon.svg" type="image/svg+xml">
<link rel="canonical" href="${site.url}/feeds/">
<link rel="alternate" type="application/rss+xml" title="Indrajith Bandara — RSS" href="${site.url}/rss.xml">
<link rel="alternate" type="application/atom+xml" title="Indrajith Bandara — Atom" href="${site.url}/atom.xml">
<link rel="alternate" type="application/feed+json" title="Indrajith Bandara — JSON Feed" href="${site.url}/feed.json">
<meta name="robots" content="index, follow">
<script src="../assets/js/preferences.js"></script>
<link rel="stylesheet" href="../assets/css/style.css">
<style>
main{max-width:52rem;margin:3rem auto;padding:0 1.25rem;line-height:1.65}
main a{color:var(--accent);text-decoration:underline;text-underline-offset:2px}
.feed-list{list-style:none;padding:0;display:grid;gap:1rem}
.feed-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg);padding:1rem 1.25rem}
.feed-card h3{margin:0 0 .35rem;color:var(--text)}
.feed-card p{margin:.3rem 0}
.feed-url{word-break:break-all}
button{background:var(--surface-2);color:var(--text);border:1px solid var(--border-strong);border-radius:var(--radius);padding:.3rem .7rem;cursor:pointer;font:inherit}
button:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.preview li{margin:.35rem 0}
@media (max-width:640px){main{margin:1.5rem auto}}
</style>
</head>
<body>
<main>
<h1>Feeds &amp; Subscriptions</h1>
<p>Follow new research, projects and site updates without an account and without tracking.
A feed is a simple file your reader app checks for new entries — paste a feed URL below into
an app such as Feedly or Inoreader, or use the one-tap subscribe links.</p>
<p>Latest publication: <time datetime="${esc(latest)}">${esc(latest)}</time> · ${entries.length} entries in the main feed.</p>
<h2>Available feeds</h2>
<ul class="feed-list">
${rows}
</ul>
<h2>Latest entries</h2>
<ul class="preview">
${preview}
</ul>
<p>Category and language feeds appear here automatically when matching published content exists.
Feeds are generated from the site's public content only; nothing private is syndicated.</p>
<p><a href="/">Back to home</a></p>
</main>
<script src="../assets/js/feeds-copy.js" defer></script>
</body>
</html>
`;
mkdirSync(join(root, 'feeds'), { recursive: true });
writeFileSync(join(root, 'feeds/index.html'), page);
console.log(`Generated ${defs.length} feeds, ${entries.length} entries, subscription center, manifest.`);
for (const f of manifest.feeds) console.log(`  ${f.path} (${f.format}, ${f.entries} entries, latest ${f.latest})`);
for (const s of manifest.skipped) console.log(`  skipped ${s.path}: ${s.reason}`);
