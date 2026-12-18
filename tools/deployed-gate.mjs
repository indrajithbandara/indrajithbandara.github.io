/* Shared gate for every suite that runs against the deployed site.
 *
 * Why this exists (CI runs 211/212/214, 2026-12-18):
 *  - production-test used to poll "?release=<sha>" URLs. A query string is
 *    a different Fastly cache key, so that poll can go green while the
 *    plain URLs the browser actually loads are still serving the previous
 *    deploy (GitHub Pages sends Cache-Control: max-age=600). The suites
 *    that followed then tested a mixed version of the site.
 *  - Run 211 was superseded 33 seconds after it was pushed; its exact
 *    bytes were never going to be live again, yet the test waited the full
 *    184 seconds and failed. A superseded commit's deployed verification
 *    belongs to the newer run — the local suites already validated the
 *    old commit — so the gate says so plainly instead of timing out.
 *  - A bare Playwright timeout told us nothing. The helpers below log
 *    failed same-origin requests and, when the service worker never takes
 *    control, exactly which precache paths are missing.
 *
 * The gate never weakens an assertion: it waits, with a deadline, for the
 * real precondition the suites already assumed (the plain URLs serve this
 * checkout), and it fails loudly, naming the stale paths, if that never
 * happens. Loopback bases skip it because the local server is the checkout.
 */
import {readFileSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

export const isLoopback = base => ['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname);

/* The service worker's precache list is the natural definition of "the
 * deployed site": it is derived from sw.js at run time, so moving homepage
 * sections to subpages needs no edit here as long as sw.js is updated. */
export function corePaths(){
  const sw = readFileSync('sw.js','utf8');
  const m = sw.match(/const CORE=\[(.*?)\];/s);
  assert.ok(m, 'sw.js no longer declares const CORE=[...]; update tools/deployed-gate.mjs');
  return [...m[1].matchAll(/'([^']+)'/g)].map(x=>x[1]);
}
const fileFor = path => {
  let f = path.replace(/^\//,'');
  if(f==='' ) f = 'index.html';
  if(f.endsWith('/')) f += 'index.html';
  return f;
};

function supersededBy(){
  const sha = process.env.GITHUB_SHA;
  if(!sha) return null;
  try{
    const out = execFileSync('git',['ls-remote','origin','refs/heads/main'],{encoding:'utf8',timeout:15000});
    const head = out.split(/\s+/)[0];
    return head && head !== sha ? head : null;
  }catch{ return null; } /* no network answer: keep waiting, never guess */
}

/* Wait until every plain URL in CORE (plus any extras the caller names)
 * serves exactly this checkout's bytes. Returns {superseded} instead of
 * throwing when a newer commit owns main, so callers can hand deployed
 * verification to that run. */
export async function awaitDeployed(base, {label='deployed', extra=[]} = {}){
  if(isLoopback(base)) return {};
  const wanted = new Map();
  for(const p of corePaths()) wanted.set(p.replace(/^\//,''), fileFor(p));
  for(const f of extra) if(!wanted.has(f)) wanted.set(f, f);
  for(const [url,f] of wanted) if(!existsSync(f)) wanted.delete(url);
  const deadline = Date.now() + Number(process.env.DEPLOYED_GATE_MS || 660000); /* > max-age=600 */
  let pending = [...wanted], attempt = 0, detail = '';
  while(true){
    attempt++;
    const stale = [];
    /* Bounded concurrency: 56 sockets at once is how the service worker
       got into trouble in the first place. */
    const queue=[...pending];
    await Promise.all(Array.from({length:Math.min(8,queue.length)},async()=>{
     while(queue.length){const [url,f]=queue.shift();
      try{
        const r = await fetch(base+url,{signal:AbortSignal.timeout(15000),cache:'no-store'});
        const body = Buffer.from(await r.arrayBuffer());
        if(!r.ok || !body.equals(readFileSync(f)))
          stale.push([url,f,`status ${r.status}, age ${r.headers.get('age')}, etag ${r.headers.get('etag')}, ${body.length}B vs ${readFileSync(f).length}B`]);
      }catch(e){ stale.push([url,f,`fetch failed: ${e.cause?.code || e.name}`]); }
     }}));
    if(!stale.length){
      console.log(`[${label}] deployed gate: ${wanted.size} plain URLs match this checkout (attempt ${attempt})`);
      return {};
    }
    pending = stale.map(([u,f])=>[u,f]);
    detail = stale.map(([u,,why])=>`  ${u||'/'} — ${why}`).join('\n');
    const newer = supersededBy();
    if(newer){
      console.log(`[${label}] ${process.env.GITHUB_SHA.slice(0,7)} was superseded on main by ${newer.slice(0,7)}; its bytes will never be the live site. Local suites already validated this commit, and the newer run owns deployed verification.`);
      return {superseded:newer};
    }
    if(Date.now() > deadline)
      assert.fail(`Deployed site still does not serve this checkout after ${attempt} attempts. Stale or unreachable plain URLs:\n${detail}`);
    console.log(`[${label}] awaiting Pages propagation (attempt ${attempt}, ${stale.length}/${wanted.size} not yet matching):\n${detail}`);
    await new Promise(r=>setTimeout(r,15000));
  }
}

/* Make a remote page diagnosable: real conditions get a realistic budget
 * over a network, and every failed same-origin request lands in the log
 * next to whatever eventually fails. Assertions are untouched. */
export function instrument(page, base, label){
  if(!isLoopback(base)){ page.setDefaultTimeout(60000); page.setDefaultNavigationTimeout(60000); }
  const origin = new URL(base).origin;
  page.on('requestfailed', r=>{ if(r.url().startsWith(origin)) console.log(`[${label}] request failed: ${r.url()} ${r.failure()?.errorText||''}`); });
  page.on('response', r=>{ if(r.url().startsWith(origin) && r.status()>=400) console.log(`[${label}] HTTP ${r.status()}: ${r.url()}`); });
  return page;
}

/* External providers are not what these suites verify, and a slow or down
 * GitHub/DEV/jogruber/Credly must not red the site's CI or shift the layout
 * mid-assertion. Aborting them exercises the site's own dated-snapshot
 * fallbacks, which is the behaviour a visitor gets during an outage.
 * platform-test keeps its richer fixtures for the views that render them. */
export async function isolateExternal(page){
  for(const host of ['api.github.com','dev.to','github-contributions-api.jogruber.de','images.credly.com'])
    await page.route(`https://${host}/**`, r=>r.abort());
}

/* Wait for the service worker to control the page AND for the precache to
 * be complete, which is what the offline assertions actually need. The old
 * check waited for a controller and a cache name, so a half-filled cache
 * passed here and failed obscurely offline — and a failed install produced
 * a bare 30s timeout with no cause. */
export async function waitForServiceWorker(page, label){
  const core = corePaths();
  let settled=false;
  try{
    settled = await page.waitForFunction(async paths=>{
      if(!navigator.serviceWorker?.controller) return false;
      const names = (await caches.keys()).filter(n=>n.startsWith('ib-public-'));
      if(!names.length) return false;
      const have = new Set();
      for(const n of names) for(const req of await (await caches.open(n)).keys()) have.add(new URL(req.url).pathname);
      if(paths.every(p=>have.has(p))) return 'complete';
      /* Active worker, nothing installing: the precache is as full as it
         will get, so report the missing paths now instead of in a minute. */
      const reg = await navigator.serviceWorker.getRegistration();
      return reg?.active && !reg.installing ? 'incomplete' : false;
    }, core, {timeout:60000}).then(h=>h.jsonValue());
    if(settled==='complete') return;
  }catch{}
  {
    const state = await page.evaluate(async paths=>{
      const reg = await navigator.serviceWorker?.getRegistration().catch(()=>null);
      const cachesOut = {};
      for(const n of await caches.keys())
        cachesOut[n] = (await (await caches.open(n)).keys()).map(r=>new URL(r.url).pathname);
      const have = new Set(Object.values(cachesOut).flat());
      return {
        controller: !!navigator.serviceWorker?.controller,
        registration: reg ? {active:!!reg.active, installing:!!reg.installing, waiting:!!reg.waiting, scope:reg.scope} : null,
        caches: Object.fromEntries(Object.entries(cachesOut).map(([n,p])=>[n,p.length])),
        missing: paths.filter(p=>!have.has(p)),
      };
    }, core).catch(e=>({evaluateFailed:e.message}));
    assert.fail(`[${label}] service worker did not reach a complete precache within 60s: ${JSON.stringify(state,null,2)}`);
  }
}
