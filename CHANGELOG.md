# Changelog

## 2027-01-02 — Films Catalogue Completed
- Films catalogue now lists all 173 finished films (001–174, Film 136 still awaiting its voice), total runtime 13h 00m 27s, with the same full list in the no-JavaScript fallback.
- Business card PDF download added on /contact/.
## 2027-01-02 — Re-audit Fixes
- /contact/ is now a real page in the site chrome (six courses, mailto-only, no message delivered until you press send in your own email app) and is back in the sitemap with current lastmod dates.
- No-JavaScript fallbacks now list the films cards, all 280 credential records, all 91 generally available courses, the writing archive, all seven tools and all 18 game boards as plain HTML.
- Films total runtime shown (12h 57m 58s); courses fee breakdown completed (57 free, 4 free option, 16 academy-based, 12 fees not confirmed, 2 paid); CV honours labelled self-reported; feed summaries no longer cut mid-word; more Sinhala on Writing and Feeds.
## 2027-01-02 — Site Audit Fixes
- Credentials now label the 22 November 2026 snapshot prominently as an as-of date, with a no-JavaScript summary of all 280 records (29 issuers, 18 expired, 1 active, 261 with no status; badges are not certification exams).
- Courses state the catalogue snapshot date honestly (checked 19 December 2026, not rechecked since), note that the CCNP Enterprise Core Networking v8 retiring window has passed, explain that 103 pathway slots cover 91 unique courses, clarify the 57 free-to-enrol courses, and label the remaining beta listing.
- Feeds updated: 172 finished මෙන්න මෙහෙම films, The Dead Internet live in the Kindle Store and enrolled in KDP Select since 31 December 2026 (no buy link until the ASINs are confirmed), and HAVOC live at /havoc/. The one-a-day film claim is removed and undisturbed is lowercase everywhere in the feeds.
- CV regenerated without the old packet-delivered line: 172 films, The Dead Internet live, 27 DEV Community and 27 Hashnode articles, dated 2 January 2027.
- Sitemap adds /havoc/, drops the /contact/ redirect stub, and refreshes lastmod for the pages changed in this audit pass. Accessibility statement reviewed, with the plain-text CV location corrected to the About page. Tools page metadata no longer describes the films page.
## 2026-12-19 — The Learning Navigator
- Added `/courses/`, an independent guide to Cisco Networking Academy's current catalogue in English and Sinhala: 91 generally available courses (57 free) across 10 pathways, drawn as one map with prerequisites and routes marked honestly. Four beta listings stay flagged and out of the sitemap; legacy courses aren't shown as current.
- Course Finder at `/courses/find/` builds an explained route from what a student already knows, keeping official prerequisites and naming where money appears instead of hiding paid steps. Compare and a browser-only personal roadmap sit beside it.
- 123 generated pages work without JavaScript, with sources and access dates on each course. Unverified fees, durations and availability stay unverified. Indrajith's own classes aren't listed — he hasn't confirmed courses taught, fees or dates, so no price, date or enrolment appears anywhere.
- Header and footer links, Ctrl+K, the 404 search, the terminal `courses` command, 117 sitemap entries and offline support (the hub and tools precached, course pages kept on visit) all came with it. The service worker's raw perf budget rose from 6,000 to 7,600 bytes in the same commit, with the reason written down: it was already over before this work, and the explicit allowlist is worth keeping.
## 2026-12-15 — Light-Mode Audit Fixes
- On-accent text token for solid buttons/selection, visible hero grid in light mode, softer terminal shadow, stronger light borders and dim text, underlined prose links, readable placeholders, card shadows in light mode, shared skip-link styling (recommendations page showed it permanently), tighter mobile section spacing.
## 2026-12-15 — Footer Completion
- Added Writing & Records column (DEV.to, Hashnode, Credly, ORCID, EverybodyWiki), contact QR, Sinhala line, packet-delivered meta row with live Diyathalawa time, no-tracking note and update date.
## 2026-12-15 — PR #26 Salvage
- Applied the still-valuable parts of PR #26 directly to main: research publications page with citation metadata and footer link, package lockfile, stronger HSTS, deployment-verification fixes. Superseded parts were already fixed differently on main.
## 2026-12-15 — Deep Error Sweep
- Guarded Zen-mode storage access, added explicit button types and sitemap lastmod dates, and removed 39 dead CSS rules (5.1 KB) for components no longer on the site.
## 2026-12-15 — Error Sweep Fixes
- Repaired duplicated/corrupt offline page, stray brace in platform.css, and 404 page stray character and missing main landmark.
## 2026-12-15 — Removed Unreferenced Badge Images
- Deleted 12 unused badge PNGs (2.6 MB) from `assets/images/badges/` with owner approval.
## 2026-12-15 — Content and Accessibility Fixes
- Removed broken X link and unverified meta keywords, aligned hero identity with confirmed titles, clarified 14 skill categories vs 13 inferred transcript domains, added NetIntel AI project card, Services section, Sinhala intro and EverybodyWiki link, completed platform/recommendations social meta, and fixed skip-link order, nav aria-controls and form autocomplete.
## 2026-12-15 — Motion Cleanup: One Timing System
- Removed hero fade-slide entrances (kinetic title then terminal typing only), infinite eyebrow pulse and endless scroll cue (cursor blink is the only loop), unified all transitions on Quiet Precision timing, reduced skills cards to a single accent-line animation and removed dead cinematic-icon code, shortened skill bars and mobile menu, and limited packet-trace nodes to eight major stops with a mobile rail clear of the text.
## 2026-12-15 — Hashnode Writing Link
- Linked Hashnode from the Latest Writing section (Medium/Blogspot links deferred by owner decision).
## 2026-12-15 — Packet Trace, Count-Ups, CV and Project Updates
- Added the Packet Trace signature motion (a packet routes down a left-edge rail, lighting a node per section) replacing the Spatial Scroll Navigator; sequenced terminal typing after the kinetic hero title; extended count-up to bento and credential-center numbers; removed Fluid Spatial Motion remnants from platform/recommendations CSS; added Privacy Lock to Featured Projects and a downloadable one-page CV (`assets/cv/Indrajith-Bandara-CV.pdf`). Bumped the service worker cache.
## 2026-12-15 — Restored Stat Count-Up
- Restored the count-up animation for the headline stats (280 transcript credentials, 29 issuer names, 13 learning domains) and numeric achievement cards, lost in the Quiet Precision Motion rewrite. Real values stay in the DOM for screen readers and no-JS; reduced-motion visitors see final numbers immediately. Bumped the service worker cache.
## 2026-11-29 — Phase 2 Quality & Accessibility Remediation
- Fixed `404.html` / `404.css` Light Mode support and recovery links, updated `offline.html` to use root-relative paths, improved Light Mode navigation and interactive border contrast in `style.css`, and bumped the service worker cache in `sw.js`.
## 2026-11-27 — Multi-Platform Deployment Synchronization & Infrastructure Hardening
- Added `.github/workflows/deploy-multi-platform.yml` to synchronize and verify deployments across GitHub Pages, Cloudflare Pages, Netlify, Vercel, and Surge after Portfolio quality passes on `main`, plus `DEPLOYMENT.md` documenting hosting platforms, redirect domains, secrets, SEO `X-Robots-Tag` headers, tooling scripts, rollback, and free-tier limits.

## 2026-11-26 — Quiet Precision Motion & Original Terminal Restoration
- Restored the original terminal typing experience (`typeTerminal()`), replaced Fluid Spatial Motion with Quiet Precision Motion, refined Kinetic Editorial Typography, and preserved Calm Obsidian, Calm Editorial, and all five Premium Visual Experience features.
- 
## 2026-11-26 — Premium Visual Experience & Kinetic Editorial Typography
- Introduced Kinetic Editorial Typography, Dynamic Bento Grid overview, Spatial Scroll Navigator, Seamless View Transitions, Zen Reading Mode, and a Signature Generative Background across the platform.
  
## 2026-11-26 — Calm Obsidian Dark Mode & Calm Editorial Light Mode
- Centralized semantic design tokens (`--bg`, `--surface`, `--text`, `--text-dim`, `--accent`, `--border`) across `style.css`, `platform.css`, `credentials.css`, `recommendations.css`, and `404.css` for Calm Obsidian dark mode and Calm Editorial light mode, alongside Fluid Spatial Motion refinements.
## 2026-11-26 — Fluid Spatial Motion Experience
- Replaced the legacy terminal typing and cinematic trace animations with the new GPU-composited Fluid Spatial Motion system (masked typography reveals, scroll-driven spatial section transitions, desktop pointer-tracked surface spotlight, refined skills/recommendations motion, and reduced-motion/no-JS fallbacks).
  
## 2026-11-26

- Published all 36 LinkedIn recommendations after the owner confirmed republication permission. Six representative cards are featured; the archive preserves full original wording and historical attribution. Updated offline cache and optimized client-side filtering.

## 2026-11-25

- Added Voices of My Professional Network, a privacy-gated recommendations homepage section and static searchable archive. Unapproved LinkedIn records remain private; no original export is shipped.

- Introduced Cinematic Terminal scroll motion: section typography, staggered card entrances, emerald signature lines, quiet ambient accents, platform motion and progress tracking. Preserved native scrolling and reduced-motion behavior.

- Redesigned Technical Skills in both the homepage and platform with 14 evidence-based categories, expandable credential links and decorative motion. Deferred dashboard API requests and reused the credential dataset across views; stabilized the mobile header and added cross-browser and production performance checks.

- Added the integrated professional platform with search and command palette, simulated terminal, deep-linkable credentials, issuer directory, evidence-based skills, learning and career timelines, knowledge graph, project case studies, public repositories/releases, article research and activity views.
- Added local display preferences, reading progress, PWA and offline public cache, digital business card, categorized contact handoff and interactive changelog.

- Restored the terminal typing sequence and finite cursor/scroll-indicator motion. Added opt-in viewport reveals, staggered dynamic credential cards, accessible data-driven counters and micro-interactions. Content remains visible without JavaScript and respects reduced motion.

- Added a normalized public credential model, explicit unknown validity, multi-domain classification, detailed filtering, shareable URLs and detail dialogs.
- Reconciled 279 public Credly badge cards against the 280 transcript records with official image URLs and individual verification paths (including 18 expired and one explicitly unexpired credential).
- Added JSON and printable exports, improved CSV escaping, and removed obsolete backups from the published tree.
- Removed the unsupported partnership count, corrected vocational qualification dates, and replaced SVG sharing metadata with PNG.
- Moved DEV article rendering into an external script and tightened script CSP.
