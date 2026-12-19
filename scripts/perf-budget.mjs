#!/usr/bin/env node
// Performance budget for the home page's critical path.
//
// Zero dependencies (Node 18+). Run from anywhere:
//   node scripts/perf-budget.mjs [--root <dir>] [--json]
//
// Budgets were set on 2026-12-17 from the measured sizes at commit 6aa9240,
// plus roughly 20% headroom, rounded up. They are a tripwire against
// accidental bloat (a pasted-in library, an uncompressed hero image, a
// second render-blocking stylesheet), not a target to grow into. If a
// deliberate change needs more room, raise the number here in the same
// commit and say why in the commit message — don't delete the check.
//
// Rebalanced again 2026-12-18, shorter homepage: eleven sections moved
// to /about/, /work/ and /writing/, so index.html gave up about 22 kB
// and its budget dropped with it. home.css gained the footer site map
// and the two new pages' hero (they load this bundle on purpose, so
// they can't drift into a second design language), which cost about
// 1 kB after dead blog CSS came out. The 360 kB core didn't move, and
// the core itself fell from 355,343 to about 341,000 bytes.
//
// Rebalanced 2026-12-18, credentials rework: eight curated cards moved
// content out of home.js/home.css (the directory left the homepage) and
// into baked HTML, so index.html gained room that home.js and home.css
// gave up with interest. The 360 kB core budget didn't move, and the
// core itself got smaller.
//
// Rebalanced 2026-12-18, "Send a packet" contact: the chooser, three
// real mailto forms (six course disclosures included) and the ports row
// are markup and CSS, so index.html and home.css grew on purpose.
// home.js paid for most of it — its roadmap/skills/articles copies could
// no longer run on the homepage (GitHub stats, skills and writing have
// their own pages, which load the source files themselves), so about
// 16 kB of dead bundle came out and its budget dropped with it. The
// 360 kB core and the wire budget didn't move; the core went from
// 341,986 to about 351,000 bytes.
//
// sw.js raw raised 6,000 -> 7,600 on 2026-12-19 for the Learning
// Navigator, and only the raw number. It was already failing before
// this work (6,186 bytes at 792b5bc, games pushed it over), so part
// of the raise is admitting that rather than pretending courses did
// it all. The rest is the explicit allowlist: 21 /courses/ paths in
// PATHS, 17 of them precached, plus one narrow runtime rule so the
// 95 course pages cache on visit instead of being listed — listing
// them would have cost several kilobytes more. An explicit list is
// the security property here (the worker caches nothing it wasn't
// told about, that one /courses/ page rule excepted), so shortening
// it with globs would trade the property for the budget. Measured
// now: 7,429 raw / about 2.1 kB gzipped. The gzip budget didn't
// move, and neither did the 360 kB core or the wire budget — the
// navigator added roughly 2.5 kB to the homepage critical path
// (a card, a nav link, four footer links, a terminal command) and
// the core sits at about 353.6 kB.
//
// Measured at 6aa9240 (raw / gzip-9):
//   index.html                 64,829 / 15,165
//   assets/css/home.css       108,100 / 23,254
//   assets/js/home.js          99,038 / 30,373
//   assets/js/preferences.js    5,550 /  2,182
//   assets/images/profile.webp 22,844 (already compressed)
//   core total                300,361 raw, 70,974 gzip for the text files
//   render-blocking refs in index.html: 2
//     (preferences.js, which must run before paint to avoid a theme flash,
//      and home.css; the <noscript> stylesheet doesn't block anything)

import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const rootFlag = args.indexOf('--root');
const root = rootFlag >= 0 && args[rootFlag + 1]
  ? resolve(args[rootFlag + 1])
  : resolve(dirname(fileURLToPath(import.meta.url)), '..');

// file -> { raw, gzip } byte budgets. gzip is null for already-compressed
// files, where gzipping again only measures noise.
const BUDGETS = {
  'index.html': { raw: 74_000, gzip: 19_200 },
  'assets/css/home.css': { raw: 139_500, gzip: 31_200 },
  'assets/js/home.js': { raw: 102_000, gzip: 32_500 },
  'assets/js/preferences.js': { raw: 8_000, gzip: 3_500 },
  'assets/images/profile.webp': { raw: 30_000, gzip: null },
  'sw.js': { raw: 7_600, gzip: 2_500 },
};

// The home page critical path: index.html, every local stylesheet and script
// it references (discovered from the HTML, so a newly added deferred script
// can't slip past the total), and the preloaded hero image. sw.js is
// excluded — it registers after load.
const CORE_EXTRAS = ['index.html', 'assets/images/profile.webp'];
const CORE_RAW_BUDGET = 360_000;   // measured 300,361
const CORE_GZIP_BUDGET = 115_000;  // text gzip 70,974 + profile.webp 22,844 = 93,818

// Render-blocking references in index.html: stylesheets outside <noscript>,
// plus classic scripts without defer/async (module scripts are deferred by
// default). Currently exactly 2, and the budget keeps it that way — bundling
// the home page down to one CSS and one JS file was the whole point of the
// December 2026 performance work.
const RENDER_BLOCKING_BUDGET = 2;

const kb = (n) => `${(n / 1000).toFixed(1)} kB`;
const failures = [];
const rows = [];

function measure(rel) {
  const path = join(root, rel);
  if (!existsSync(path)) {
    failures.push(`${rel} is missing — the budget can't check a file that isn't there. If it was renamed, update scripts/perf-budget.mjs.`);
    return null;
  }
  const data = readFileSync(path);
  return { file: rel, raw: data.length, gzip: gzipSync(data, { level: 9 }).length, data };
}

const measured = new Map();
for (const [rel, budget] of Object.entries(BUDGETS)) {
  const m = measure(rel);
  if (!m) continue;
  measured.set(rel, m);
  rows.push({ ...m, data: undefined, budgetRaw: budget.raw, budgetGzip: budget.gzip });
  if (m.raw > budget.raw) {
    failures.push(`${rel} is ${kb(m.raw)} raw, over its ${kb(budget.raw)} budget by ${kb(m.raw - budget.raw)}. Trim it, split the non-critical part out, or raise the budget in scripts/perf-budget.mjs with a reason.`);
  }
  if (budget.gzip !== null && m.gzip > budget.gzip) {
    failures.push(`${rel} is ${kb(m.gzip)} gzipped, over its ${kb(budget.gzip)} budget by ${kb(m.gzip - budget.gzip)}. Gzip is what visitors actually download, so this one matters more than the raw size.`);
  }
}

function localRefs(html) {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '');
  const refs = new Set();
  for (const [tag] of cleaned.matchAll(/<(?:link|script)\b[^>]*>/gi)) {
    if (tag.startsWith('<link') && !/\brel\s*=\s*["'][^"']*\bstylesheet\b/i.test(tag)) continue;
    const ref = tag.match(/\b(?:href|src)\s*=\s*["']([^"']*)["']/i)?.[1];
    if (ref && !/^(?:https?:)?\/\//i.test(ref) && !ref.startsWith('data:')) {
      refs.add(ref.split(/[?#]/)[0].replace(/^\//, ''));
    }
  }
  return [...refs];
}

let core = null;
const indexForCore = measured.get('index.html');
if (indexForCore) {
  const coreFiles = [...new Set([...CORE_EXTRAS, ...localRefs(indexForCore.data.toString('utf8'))])];
  for (const f of coreFiles) if (!measured.has(f)) { const m = measure(f); if (m) measured.set(f, m); }
  const present = coreFiles.filter((f) => measured.has(f));
  const raw = present.reduce((s, f) => s + measured.get(f).raw, 0);
  // Count images at their real size; only text compresses on the wire.
  const wire = present.reduce(
    (s, f) => s + (/\.(?:webp|png|jpe?g|gif|avif|woff2)$/i.test(f) ? measured.get(f).raw : measured.get(f).gzip), 0);
  core = { files: present, raw, wire, budgetRaw: CORE_RAW_BUDGET, budgetWire: CORE_GZIP_BUDGET };
  if (raw > CORE_RAW_BUDGET) {
    failures.push(`Home page core is ${kb(raw)} raw, over the ${kb(CORE_RAW_BUDGET)} total budget by ${kb(raw - CORE_RAW_BUDGET)}. Individual files can each look fine while the page as a whole gets heavy — that's what this total catches.`);
  }
  if (wire > CORE_GZIP_BUDGET) {
    failures.push(`Home page core is ${kb(wire)} on the wire (gzipped text + hero image), over the ${kb(CORE_GZIP_BUDGET)} budget by ${kb(wire - CORE_GZIP_BUDGET)}.`);
  }
}

// --- Render-blocking references -------------------------------------------
function renderBlocking(html) {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '');
  const refs = [];
  for (const [tag] of cleaned.matchAll(/<link\b[^>]*>/gi)) {
    if (!/\brel\s*=\s*["'][^"']*\bstylesheet\b[^"']*["']/i.test(tag)) continue;
    if (/\bdisabled\b/i.test(tag)) continue;
    // A stylesheet scoped to a non-matching medium (e.g. print) doesn't block screen rendering.
    const media = tag.match(/\bmedia\s*=\s*["']([^"']*)["']/i)?.[1]?.trim().toLowerCase();
    if (media && !/^(all|screen)\b/.test(media)) continue;
    refs.push(tag.match(/\bhref\s*=\s*["']([^"']*)["']/i)?.[1] ?? tag);
  }
  for (const [tag] of cleaned.matchAll(/<script\b[^>]*>/gi)) {
    const src = tag.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1];
    if (!src) continue;                       // inline JSON-LD etc.
    if (/\b(defer|async)\b/i.test(tag)) continue;
    if (/\btype\s*=\s*["']module["']/i.test(tag)) continue;
    refs.push(src);
  }
  return refs;
}

let blocking = null;
const index = measured.get('index.html');
if (index) {
  blocking = renderBlocking(index.data.toString('utf8'));
  if (blocking.length > RENDER_BLOCKING_BUDGET) {
    failures.push(`index.html has ${blocking.length} render-blocking references (${blocking.join(', ')}), over the budget of ${RENDER_BLOCKING_BUDGET}. Add defer to scripts that don't need to run before paint, and fold new styles into home.css instead of linking another stylesheet.`);
  }
}

// --- Report -----------------------------------------------------------------
if (asJson) {
  console.log(JSON.stringify({ root, files: rows, core, renderBlocking: blocking, failures }, null, 2));
} else {
  console.log('Performance budget — home page critical path\n');
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`  ${pad('file', 30)}${pad('raw', 22)}${pad('gzip', 22)}`);
  for (const r of rows) {
    const rawCell = `${kb(r.raw)} / ${kb(r.budgetRaw)}`;
    const gzipCell = r.budgetGzip === null ? '—' : `${kb(r.gzip)} / ${kb(r.budgetGzip)}`;
    const pct = Math.round((r.raw / r.budgetRaw) * 100);
    console.log(`  ${pad(r.file, 30)}${pad(rawCell, 22)}${pad(gzipCell, 22)}${pct}% of budget`);
  }
  if (core) {
    console.log(`\n  Core total (${core.files.join(', ')}):`);
    console.log(`    ${kb(core.raw)} raw / ${kb(CORE_RAW_BUDGET)}, ${kb(core.wire)} on the wire / ${kb(CORE_GZIP_BUDGET)}`);
  }
  if (blocking) {
    console.log(`  Render-blocking in index.html: ${blocking.length} / ${RENDER_BLOCKING_BUDGET} (${blocking.join(', ') || 'none'})`);
  }
  if (failures.length) {
    console.log('\nOver budget:\n');
    for (const f of failures) console.log(`  ✗ ${f}`);
    console.log('\nBudgets live at the top of scripts/perf-budget.mjs, with the measurements they came from.');
  } else {
    console.log('\n✓ Everything is inside budget.');
  }
}

process.exit(failures.length ? 1 : 0);
