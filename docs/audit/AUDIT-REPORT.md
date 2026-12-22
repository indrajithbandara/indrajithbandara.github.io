# Audit report — 2026-12-22

Baseline: main 147a5e0, 143 HTML pages, sitemap 135 URLs, all pages have title+description, no duplicate titles, canonical missing only on 404/offline (intentional), OG missing on 404/offline/feeds.

## Fixed in this branch
1. CRITICAL siteUpdated drift (index 2026-12-20 vs sw.js 20261221) broke Portfolio quality validate step, gating deploy workflow. Fixed; courses generator now derives footer date from sw.js VERSION (single source). validate PASS.
2. CRITICAL writing workflow pointed at missing scripts/fetch-writing.mjs + data/writing.json (checkout v4/Node20). Replaced with docs/ci version (snapshot.mjs, writing/articles.json, v6/Node22). snapshot --check: DEV 25 + Hashnode 23 = 48.
3. HIGH CSP drift: vercel.json and HTML meta lacked media2.dev.to/cdn.hashnode.com (img) and jogruber (connect) vs _headers. Aligned; courses keep style unsafe-inline (inline styles present).
4. HIGH deploy workflow: SURGE_TOKEN indent bug, surge@latest unpinned with secret, checkout not pinned to workflow_run head_sha. Fixed (surge@0.59.0).
5. MEDIUM verify-deployments timeouts caused false primary failure; added 30s timeout + 3 retries. Result: primary/Cloudflare/Netlify synced (SW ib-public-v20261221-researchgate-127), Vercel/Surge stale (owner reconnect deferred), go-live.me responds but not redirecting to canonical, is-pro.dev/thedev.id fetch failed (pending/external).

## Verified passing
- node tools/validate.mjs PASS (280 records, 29 issuers)
- courses tests 13/13; validate-courses 95 records 0 warnings; 91 available courses
- check-links internal: 143 files, 13,269 refs, no broken links
- perf-budget inside budget (index 100%, home.css 99%, sw.js 99% — tight)
- feeds tests (per audit child) 10/10

## Remaining / owner steps
- Copy docs/ci/{feeds,link-check,perf-budget,portfolio-quality}.yml to .github/workflows/ (GitHub App lacks workflows permission); portfolio-quality docs version adds courses checks + cancel-in-progress + 30min timeout.
- Vercel/Surge mirrors stale; reconnect needs his deploy hooks/tokens (deferred 2026-12-15).
- is-a.dev domain Verify; revoke chat-pasted GitHub token.
- Anatomy of the Internet / DPSTF / Hashing Algorithms: no verified record in repo; not published.
- Browser/Lighthouse/axe full runs: CI installs pinned deps; local node_modules absent — PR CI is the evidence.
- PR #1 Cloudflare autoconfig stale; decision needed, not merged.

## Additional findings fixed
- Game share-link player names escaped in renderTokenPickers (HTML injection, CSP-mitigated).
- Research JSON-LD sameAs now version DOI only; concept DOI 10.5281/zenodo.25003718 as isVersionOf; dataset/monograph/verification as isRelatedTo.
- Header CSP style-src aligned with meta (inline styles site-wide; externalising is future work).
- DPSTF verified: Zenodo 2026-12-06, DOI 10.5281/zenodo.24885404, v0.4.0, not peer reviewed — added to /research/ and feeds on owner approval 2026-12-22.
- Anatomy of the Internet / Hashing Algorithms: NOT FOUND, correctly absent.
- Courses: counts reconcile (91 GA + 4 beta), no cycles/orphans; beta course referenced by 2 careers and cert asymmetry noted for owner decision.
