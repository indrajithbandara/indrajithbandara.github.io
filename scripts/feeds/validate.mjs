// Validate generated feeds. Fails (exit 1) on malformed mandatory feeds.
// Run: node scripts/feeds/validate.mjs
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEntries, feedDefs, render, guid } from './lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { site, entries } = loadEntries(root);
const defs = feedDefs(site, entries);
const errors = [];
const ids = new Set();
for (const e of entries) {
  if (ids.has(e.id)) errors.push(`duplicate entry id ${e.id}`);
  ids.add(e.id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.datePublished) || Number.isNaN(Date.parse(e.datePublished)))
    errors.push(`bad date ${e.id}`);
  if (!e.url.startsWith('https://')) errors.push(`non-https url ${e.id}`);
  if (/<script|javascript:/i.test(e.summary || '')) errors.push(`unsafe summary ${e.id}`);
}
for (const def of defs) {
  const p = join(root, def.path);
  if (!existsSync(p)) { errors.push(`missing ${def.path}`); continue; }
  const actual = readFileSync(p, 'utf8');
  if (actual !== render(site, def)) errors.push(`${def.path} is stale; run node scripts/feeds/generate.mjs`);
  if (def.format === 'json') {
    try {
      const j = JSON.parse(actual);
      if (j.version !== 'https://jsonfeed.org/version/1.1') errors.push('feed.json version');
      if (!Array.isArray(j.items) || j.items.length !== def.entries.length) errors.push('feed.json item count');
      const seen = new Set(j.items.map(i => i.id));
      if (seen.size !== j.items.length) errors.push('feed.json duplicate ids');
    } catch { errors.push('feed.json does not parse'); }
  } else {
    if (!actual.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) errors.push(`${def.path} xml declaration`);
    const tag = def.format === 'atom' ? 'entry' : 'item';
    const count = (actual.match(new RegExp(`<${tag}>`, 'g')) || []).length;
    if (count !== def.entries.length) errors.push(`${def.path} ${tag} count ${count} != ${def.entries.length}`);
    for (const e of def.entries) if (!actual.includes(guid(site, e))) errors.push(`${def.path} missing guid ${e.id}`);
    if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/.test(actual)) errors.push(`${def.path} unescaped ampersand`);
  }
}
for (const page of ['index.html', 'research/index.html', 'feeds/index.html']) {
  const html = readFileSync(join(root, page), 'utf8');
  for (const type of ['application/rss+xml', 'application/atom+xml', 'application/feed+json'])
    if (!html.includes(`rel="alternate" type="${type}"`)) errors.push(`${page} missing autodiscovery ${type}`);
}
if (errors.length) { console.error('Feed validation FAILED:\n- ' + errors.join('\n- ')); process.exit(1); }
console.log(`Feed validation passed: ${defs.length} feeds, ${entries.length} entries, autodiscovery present.`);
