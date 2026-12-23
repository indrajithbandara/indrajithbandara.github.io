#!/usr/bin/env node
// Weekly link checker: internal links must resolve to real files (and real
// fragments), external links must still answer.
//
// Zero dependencies (Node 18+, for global fetch). Usage:
//   node scripts/check-links.mjs [--root <dir>] [--internal-only] [--strict]
//                                [--timeout <ms>] [--concurrency <n>] [--json]
//
// Exit code: non-zero only when something is genuinely broken — a missing
// internal file or fragment, or an external URL returning 404/410. The
// internet is noisy, so bot walls (403/429/999), server errors and timeouts
// are reported as warnings and don't fail the run; a checker that cries wolf
// every week gets ignored within a month. --strict promotes warnings to
// failures if you ever want that.
//
// Sites known to block automated requests live in BOT_BLOCKED below, with
// the reason. Add an entry only after opening the link in a real browser and
// seeing it work there.

import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const root = resolve(flag('--root', join(dirname(fileURLToPath(import.meta.url)), '..')));
const timeoutMs = Number(flag('--timeout', 10000));
const concurrency = Math.max(1, Number(flag('--concurrency', 5)));
const internalOnly = args.includes('--internal-only');
const strict = args.includes('--strict');
const asJson = args.includes('--json');

const SITE_ORIGIN = 'https://indrajithbandara.is-a.dev';
const SKIP_DIRS = new Set(['.git', 'node_modules', 'qa-screenshots']);

// Hosts that answer automated requests with a bot wall even though the page
// works fine in a browser. `statuses` limits the exemption: if EverybodyWiki
// ever returns a real 404, this checker should still say so.
const BOT_BLOCKED = [
  { host: 'en.everybodywiki.com', statuses: [403], reason: 'EverybodyWiki returns 403 to non-browser clients; verified working in a browser' },
  { host: 'www.linkedin.com', statuses: [403, 999], reason: 'LinkedIn blocks automated requests (999 is their bot response)' },
  { host: 'linkedin.com', statuses: [403, 999], reason: 'LinkedIn blocks automated requests (999 is their bot response)' },
];

// platform.html is a hash-routed app: these fragments are views rendered by
// assets/js/platform.js, not ids in the HTML. Keep this in step with the
// platform navigation when a view is added or renamed.
const DYNAMIC_FRAGMENTS = {
  'platform.html': new Set([
    'activity', 'card', 'career', 'changelog', 'contact', 'credential',
    'credentials', 'dashboard', 'graph', 'issuer', 'issuers', 'journey',
    'opensource', 'project', 'projects', 'releases', 'research', 'search',
    'settings', 'skills', 'terminal',
  ]),
  'writing/index.html': new Set([
    'networking', 'security', 'ai', 'systems',
  ]),
};

const broken = [];
const warnings = [];
const allowed = [];
let internalChecked = 0;
let skipped = 0;

function htmlFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) out.push(...htmlFiles(join(dir, entry.name)));
    } else if (extname(entry.name).toLowerCase() === '.html') {
      out.push(join(dir, entry.name));
    }
  }
  return out.sort();
}

const decodeEntities = (s) => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// Every href/src, plus og:image / twitter:image content — a missing social
// card image is exactly the kind of breakage nobody notices by browsing.
function extractLinks(html) {
  const links = [];
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const m of cleaned.matchAll(/\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    links.push(decodeEntities(m[1] ?? m[2] ?? ''));
  }
  for (const [tag] of cleaned.matchAll(/<meta\b[^>]*>/gi)) {
    if (!/\b(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["']/i.test(tag)) continue;
    const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (content) links.push(decodeEntities(content[1] ?? content[2] ?? ''));
  }
  return links;
}

const idCache = new Map();
function idsIn(file) {
  if (!idCache.has(file)) {
    const html = readFileSync(file, 'utf8');
    const ids = new Set();
    for (const m of html.matchAll(/\b(?:id|name)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) ids.add(m[1] ?? m[2]);
    idCache.set(file, ids);
  }
  return idCache.get(file);
}

// Resolve an internal URL path the way GitHub Pages does: a directory means
// its index.html, and an extensionless path may mean <path>.html.
function resolveInternal(urlPath) {
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
  const candidates = rel === ''
    ? ['index.html']
    : [rel, join(rel, 'index.html'), `${rel}.html`];
  for (const c of candidates) {
    const p = join(root, c);
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

function checkInternal(url, sourceRel) {
  internalChecked++;
  const target = resolveInternal(url.pathname);
  if (!target) {
    broken.push({ source: sourceRel, link: url.pathname + url.hash, problem: 'no such file in the repository' });
    return;
  }
  const fragment = url.hash ? decodeURIComponent(url.hash.slice(1)) : '';
  if (!fragment || extname(target).toLowerCase() !== '.html') return;
  const targetRel = relative(root, target).split('\\').join('/');
  // Hash routes can carry a detail id: #credential/<id>
  const view = fragment.split('/')[0];
  if (idsIn(target).has(fragment)) return;
  if (DYNAMIC_FRAGMENTS[targetRel]?.has(view)) return;
  broken.push({
    source: sourceRel,
    link: url.pathname + url.hash,
    problem: `${targetRel} has no id="${fragment}" (if this is a new JavaScript-rendered view, add it to DYNAMIC_FRAGMENTS in scripts/check-links.mjs)`,
  });
}

// --- Collect ----------------------------------------------------------------
const files = htmlFiles(root);
const external = new Map(); // url -> Set of source files

for (const file of files) {
  const sourceRel = relative(root, file).split('\\').join('/');
  const base = `${SITE_ORIGIN}/${sourceRel}`;
  for (const raw of extractLinks(readFileSync(file, 'utf8'))) {
    const link = raw.trim();
    if (!link || /^(?:mailto:|tel:|data:|javascript:|blob:|about:)/i.test(link)) { skipped++; continue; }
    let url;
    try {
      url = new URL(link, base);
    } catch {
      broken.push({ source: sourceRel, link, problem: 'not a valid URL' });
      continue;
    }
    if (url.origin === SITE_ORIGIN) {
      checkInternal(url, sourceRel);
    } else if (/^https?:$/.test(url.protocol)) {
      url.hash = ''; // fragments on other people's pages aren't ours to police
      if (!external.has(url.href)) external.set(url.href, new Set());
      external.get(url.href).add(sourceRel);
    } else {
      skipped++;
    }
  }
}

// --- External ---------------------------------------------------------------
async function request(url, method, redirect = 'follow') {
  return fetch(url, {
    method,
    redirect,
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'user-agent': 'indrajithbandara.is-a.dev link checker (+https://github.com/indrajithbandara/indrajithbandara.github.io)',
      accept: '*/*',
    },
  });
}

async function checkExternal(url, sources) {
  const source = [...sources].join(', ');
  let lastError = null;
  // One retry: a single timeout on a shared CI runner proves nothing.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      // A DOI is healthy if doi.org redirects it somewhere. Following the
      // redirect only tests the publisher's bot wall instead — Zenodo answers
      // automated clients with 403, or just stalls, for records that open
      // perfectly well in a browser.
      if (new URL(url).hostname === 'doi.org') {
        const res = await request(url, 'HEAD', 'manual');
        if (res.status >= 300 && res.status < 400) return { url, status: res.status, outcome: 'ok' };
        if (res.status === 404 || res.status === 410) {
          broken.push({ source, link: url, problem: `HTTP ${res.status} from doi.org — the DOI isn't registered` });
          return { url, status: res.status, outcome: 'broken' };
        }
        warnings.push({ source, link: url, problem: `HTTP ${res.status} from doi.org — unusual, worth a look if it repeats` });
        return { url, status: res.status, outcome: 'warning' };
      }
      let res = await request(url, 'HEAD');
      // Plenty of servers mishandle HEAD — 403/405/501, or a 404 for a page
      // that plainly exists. Confirm anything that isn't a success with GET
      // before believing it, but keep the HEAD answer if the GET stalls.
      if (!res.ok) {
        try {
          const get = await request(url, 'GET');
          await get.body?.cancel().catch(() => {});
          res = get;
        } catch { /* fall through with the HEAD status */ }
      } else {
        await res.body?.cancel().catch(() => {});
      }
      const { status } = res;
      if (status >= 200 && status < 400) return { url, status, outcome: 'ok' };

      const host = new URL(url).hostname;
      const exemption = BOT_BLOCKED.find((b) => b.host === host && b.statuses.includes(status));
      if (exemption) {
        allowed.push({ source, link: url, problem: `HTTP ${status} — ${exemption.reason}` });
        return { url, status, outcome: 'allowlisted' };
      }
      if (status === 404 || status === 410) {
        broken.push({ source, link: url, problem: `HTTP ${status} — the page is gone` });
        return { url, status, outcome: 'broken' };
      }
      warnings.push({
        source, link: url,
        problem: status === 403 || status === 401 || status === 429 || status === 999
          ? `HTTP ${status} — looks like a bot wall rather than a dead link; open it in a browser, and if it works there, add the host to BOT_BLOCKED`
          : `HTTP ${status} — server-side trouble at their end; worth another look if it repeats next week`,
      });
      return { url, status, outcome: 'warning' };
    } catch (err) {
      lastError = err;
    }
  }
  const why = lastError?.name === 'TimeoutError' || lastError?.name === 'AbortError'
    ? `no answer within ${timeoutMs / 1000}s, twice`
    : `could not connect (${lastError?.cause?.code ?? lastError?.message ?? 'unknown error'})`;
  // A domain that no longer resolves is a real break, not noise.
  const dns = lastError?.cause?.code === 'ENOTFOUND';
  (dns ? broken : warnings).push({ source, link: url, problem: dns ? 'the domain no longer resolves' : why });
  return { url, status: null, outcome: dns ? 'broken' : 'warning' };
}

const externalResults = [];
if (!internalOnly) {
  const queue = [...external.entries()];
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) {
      const [url, sources] = queue.shift();
      externalResults.push(await checkExternal(url, sources));
    }
  });
  await Promise.all(workers);
}

// --- Report -----------------------------------------------------------------
const failed = broken.length > 0 || (strict && warnings.length > 0);
if (asJson) {
  console.log(JSON.stringify({
    files: files.length, internalChecked, externalChecked: internalOnly ? 0 : external.size,
    skipped, broken, warnings, allowed,
  }, null, 2));
} else {
  console.log('Link check\n');
  console.log(`  ${files.length} HTML files, ${internalChecked} internal references, ` +
    `${internalOnly ? 'external skipped' : `${external.size} unique external URLs`}, ${skipped} skipped (mailto:, data:, …)`);
  const section = (title, items, mark) => {
    if (!items.length) return;
    console.log(`\n${title}\n`);
    for (const i of items) console.log(`  ${mark} ${i.link}\n      in ${i.source} — ${i.problem}`);
  };
  section('Broken:', broken, '✗');
  section('Warnings (not failing the run):', warnings, '!');
  section('Allowlisted bot walls:', allowed, '·');
  console.log(broken.length
    ? `\n✗ ${broken.length} broken link${broken.length === 1 ? '' : 's'} to fix.`
    : `\n✓ No broken links${warnings.length ? ` (${warnings.length} warning${warnings.length === 1 ? '' : 's'} above — noise unless they repeat)` : ''}.`);
  if (strict && warnings.length) console.log('  --strict is on, so the warnings fail this run too.');
}

process.exit(failed ? 1 : 0);
