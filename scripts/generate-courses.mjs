#!/usr/bin/env node
/* Generate /courses/ — the Learning Navigator — from courses/data/*.json.
 *
 *   node scripts/generate-courses.mjs            write the pages
 *   node scripts/generate-courses.mjs --check    fail if a committed page
 *                                                differs from the data
 *
 * Zero dependencies, in the style of scripts/feeds/generate.mjs. Output is
 * deterministic: no timestamps except dates that come from the data itself,
 * and every count on every page is derived from the records, because a
 * total typed into a template is a total that will one day be wrong.
 *
 * Why static pages: the service worker keys its cache by pathname and
 * ignores the query string, so course identity has to live in the path.
 * Static HTML also means real titles and link previews, content without
 * JavaScript, and course pages that never fetch the ~47 kB gzipped
 * catalogue just to describe one course. Find, Compare and the personal
 * roadmap stay client-rendered shells, because there the shell is identical
 * and the script reads the query itself.
 *
 * This script writes only inside courses/. It does not touch the sitemap,
 * the service worker, navigation or any other shared file; the manifest it
 * emits lists exactly what an integration pass needs to add. */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(root, 'courses', 'data');
const load = n => JSON.parse(readFileSync(join(DATA, `${n}.json`), 'utf8'));
const C = load('courses'), P = load('pathways'), CE = load('certifications'),
      CA = load('careers'), SO = load('sources'), IO = load('instructor-offerings');
const courses = C.courses, pathways = P.pathways;
const available = courses.filter(c => c.availability.generallyAvailable);
const beta = courses.filter(c => !c.availability.generallyAvailable);
const byId = new Map(courses.map(c => [c.id, c]));
const certById = new Map(CE.certifications.map(c => [c.id, c]));
const careerById = new Map(CA.careers.map(c => [c.id, c]));
const catById = new Map(C.categories.map(c => [c.id, c]));
const sourceById = new Map(SO.sources.map(s => [s.id, s]));
const overlapById = new Map(C.contentOverlapGroups.map(g => [g.id, g]));
const SITE = 'https://indrajithbandara.is-a.dev';
const ASOF = C.dataAsOf;
const freeCount = available.filter(c => c.costStatus === 'free').length;
const COST_CODE = { free: 'FREE', paid: 'PAID', 'academy-based': 'ACADEMY-BASED', 'free-option-available': 'FREE OPTION AVAILABLE', 'fee-not-confirmed': 'FEE NOT CONFIRMED' };
const EDGE_TYPES = ['official-prerequisite', 'recommended-prerequisite', 'recommended-next', 'optional-supporting', 'cross-pathway', 'certification-alignment', 'career-alignment'];

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* Both languages baked in, the credentials way. Course and certification
   names stay as published, in English, inside the Sinhala edition too. */
const B = (en, si) => `<span class="en">${en}</span><span class="si" lang="si">${si}</span>`;
const bt = (obj) => obj ? B(esc(obj.en), esc(obj.si)) : '';
const title = c => `<span lang="en">${esc(c.officialTitle)}</span>`;
const NC = B('Not confirmed', 'තහවුරු වී නැත');

function disclaimer() {
  return `<div class="crs-disclaimer"><p>${B(
    `<b>An independent guide by Indrajith Bandara — not an official Cisco website.</b> ${esc(C.disclaimer.en)} Cisco, Cisco Networking Academy, CCNA, CCNP, DevNet and the course titles are trademarks or names belonging to their owners. Availability, fees and course content may change at any time, so verify anything you are about to act on through official sources.`,
    `<b>ඉන්ද්‍රජිත් බණ්ඩාර විසින් සෑදූ ස්වාධීන මාර්ගෝපදේශයකි — මෙය නිල Cisco වෙබ් අඩවියක් නොවේ.</b> ${esc(C.disclaimer.si)} Cisco, Cisco Networking Academy, CCNA, CCNP, DevNet සහ පාඨමාලා නාම ඒවායේ හිමිකරුවන්ට අයත් වෙළඳ ලකුණු හෝ නාමය. ලබා ගත හැකි බව, ගාස්තු සහ පාඨමාලා අන්තර්ගතය ඕනෑම විටෙක වෙනස් විය හැකි බැවින්, ඔබ ක්‍රියාත්මක වීමට යන ඕනෑම දෙයක් නිල මූලාශ්‍ර වලින් තහවුරු කරගන්න.`)}</p></div>`;
}
function siteMap(r) {
  const g = (name, links) => `<details class="site-map__group"><summary>${name}</summary><ul>\n${links.map(([h, t]) => `<li><a href="${r}${h}">${t}</a></li>`).join('\n')}\n</ul></details>`;
  return `<nav class="site-map" aria-label="Site map">
<p class="site-map__cmd" aria-hidden="true">$ ls --site-map</p>
<div class="site-map__groups">
${g('The story', [['', 'Home'], ['about/', 'About — the longer story'], ['about/#now', "What I'm doing now"], ['about/#skills', 'Technical skills'], ['about/#achievements', 'Achievements &amp; honours'], ['about/#cv', 'CV'], ['#contact', 'Contact']])}
${g('Work &amp; record', [['work/', 'Work &amp; projects'], ['work/#github-stats', 'GitHub statistics'], ['work/#services', 'Work with me'], ['#badges', 'Credentials — the story'], ['credentials/', 'All 280 credential records'], ['research/', 'Research'], ['recommendations/', 'Recommendations'], ['platform.html', 'Technology platform']])}
${g('Networking Lab', [['courses/', 'Courses — the Learning Navigator'], ['courses/find/', 'Course Finder'], ['courses/compare/', 'Compare courses'], ['courses/roadmap/', 'My roadmap'], ['lab/', 'Lab — all five tools'], ['lab/subnet/', 'Subnet calculator'], ['lab/vlsm/', 'VLSM planner'], ['lab/packet/', 'A packet\u2019s journey'], ['lab/ports/', 'Ports worth knowing'], ['lab/practice/', 'Practice']])}
${g('Read, play, follow', [['writing/', 'Writing — The Indrajith Post'], ['games/', 'Games'], ['games/snakes-and-ladders/', 'Snakes and Ladders'], ['feeds/', 'Feeds &amp; subscriptions'], ['accessibility/', 'Accessibility'], ['about/#privacy', 'Privacy &amp; security']])}
</div></nav>`;
}

/* depth: segments below the site root. base: back to /courses/. */
function page({ path, title: t, desc, robots = 'index, follow', scripts = [], ld = [], body, small = false }) {
  const depth = path.split('/').filter(Boolean).length;
  const r = '../'.repeat(depth);
  const base = depth === 1 ? './' : '../'.repeat(depth - 1);
  const canonical = `${SITE}/${path}`;
  return `<!DOCTYPE html>
<!-- Generated by scripts/generate-courses.mjs from courses/data/*.json.
     Do not hand-edit: change the data or the generator, then rerun it. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self' mailto:">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t)} — Indrajith Bandara</title>
<meta name="description" content="${esc(desc)}">
<link rel="icon" href="${r}assets/icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" sizes="180x180" href="${r}assets/icons/apple-touch-icon.png">
<link rel="canonical" href="${canonical}">
<link rel="alternate" type="application/rss+xml" title="Indrajith Bandara — RSS" href="${SITE}/rss.xml">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${esc(t)} — Indrajith Bandara">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/assets/images/og-cover.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Learning Navigator — Indrajith Bandara">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}/assets/images/og-cover.png">
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#000000">
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
<script src="${r}assets/js/preferences.js"></script>
<link rel="stylesheet" href="${r}assets/css/style.css">
<link rel="stylesheet" href="${r}assets/css/text-size.css">
<link rel="stylesheet" href="${base}courses.css">
<script src="${r}assets/js/text-size.js" defer></script>
<script src="${base}courses.js" defer></script>
${scripts.map(s => `<script src="${base}${s}" defer></script>`).join('\n')}
</head>
<body class="crs-page${small ? ' crs-page--small' : ''}" data-courses-base="${base}">
<a class="crs-skip" href="#crsMain">${B('Skip to the courses', 'පාඨමාලා වෙත යන්න')}</a>
<header class="crs-top">
  <a class="crs-brand" href="${r}">&lt;IB/&gt; <span>indrajithbandara</span></a>
  <div class="crs-top__actions">
    <div class="crs-lang" role="group" aria-label="Explanation language / පැහැදිලි කිරීමේ භාෂාව">
      <button type="button" data-courses-lang-btn="en" aria-pressed="true">EN</button><button type="button" data-courses-lang-btn="si" aria-pressed="false" lang="si">සිංහල</button>
    </div>
    <a class="crs-home" href="${base}find/">${B('find', 'සොයන්න')}</a>
    <a class="crs-home crs-top__lab" href="${r}lab/">lab</a>
    <a class="crs-home" href="${r}">← ${B('home', 'මුල් පිටුව')}</a>
    <button type="button" class="crs-theme" id="theme-toggle" aria-label="Switch light or dark theme">◐</button>
  </div>
</header>
<main id="crsMain" class="crs-main">
${body}
${disclaimer()}
<footer class="crs-foot">
  <p>${B(
    `Built by <a href="${r}">Indrajith Bandara</a> in Diyathalawa, Sri Lanka, from Cisco Networking Academy\u2019s public pages checked on ${ASOF}. Search, the finder and your roadmap all run in your browser — no account, no tracking, and nothing you mark here is sent anywhere. If a course looks wrong to you, <a href="${r}#contact">tell me</a>; I\u2019d rather fix it than defend it.`,
    `ශ්‍රී ලංකාවේ දියතලාවේ ඉන්න <a href="${r}">ඉන්ද්‍රජිත් බණ්ඩාර</a> මෙය හැදුවේ ${ASOF} දින පරීක්ෂා කළ Cisco Networking Academy හි ප්‍රසිද්ධ පිටු ඇසුරෙනි. සෙවීම, finder එක සහ ඔබේ roadmap එක සියල්ල දුවන්නේ ඔබේ browser එක ඇතුළේය. ගිණුමක් නැත, ලුහුබැඳීමක් නැත, ඔබ මෙහි සලකුණු කරන කිසිවක් කොහෙවත් යවන්නේ නැත. පාඨමාලාවක් වැරදියි කියලා හිතෙනවා නම් <a href="${r}#contact">මට කියන්න</a>.`)}</p>
  <div class="text-size" data-text-size-control hidden><span class="text-size__label" id="textSizeLabelCrs">Text size</span><span class="text-size__group" role="group" aria-labelledby="textSizeLabelCrs"><button type="button" data-text-size-step="-1">A−</button><button type="button" data-text-size-reset>100%</button><button type="button" data-text-size-step="1">A+</button></span><span class="crs-sr" data-text-size-status role="status"></span></div>
  <p class="crs-foot__meta"><span>packet delivered ✓</span><a href="${base}">${B('Learning Navigator', 'Learning Navigator')}</a><a href="${base}find/">${B('Course Finder', 'Course Finder')}</a><a href="${base}compare/">${B('Compare', 'සසඳන්න')}</a><a href="${base}roadmap/">${B('My roadmap', 'මගේ roadmap එක')}</a><a href="${r}#contact">${B('Ask me', 'මගෙන් අසන්න')}</a></p>
  ${siteMap(r)}
</footer>
</main>
<script src="${r}assets/js/site-map.js" defer></script>
</body>
</html>
`;
}
const breadcrumbLd = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}/${path}` })) });
const crumbs = (r, items) => `<nav class="crs-crumbs" aria-label="Breadcrumb">${items.map(([href, label], i) => i < items.length - 1 ? `<a href="${href}">${label}</a><span aria-hidden="true">/</span>` : `<span aria-current="page">${label}</span>`).join('')}</nav>`;

function chips(c, { exam = true } = {}) {
  const free = ['free', 'free-option-available'].includes(c.costStatus);
  const li = [];
  if (!c.availability.generallyAvailable) li.push(`<li><span class="crs-chip crs-chip--beta">${B('BETA / RESTRICTED — NOT GENERALLY OPEN', 'BETA / සීමිතයි — පොදුවේ විවෘත නැත')}</span></li>`);
  li.push(`<li><span class="crs-chip ${free ? 'crs-chip--free' : 'crs-chip--money'}">${B(COST_CODE[c.costStatus], esc(C.costLabels[c.costStatus].label.si))}</span></li>`);
  if (exam && c.examFeeSeparate) li.push(`<li><span class="crs-chip crs-chip--money">${B('EXAM FEE SEPARATE', 'විභාග ගාස්තුව වෙනමයි')}</span></li>`);
  li.push(`<li><span class="crs-chip">${c.durationHours != null ? B(`${c.durationHours} hours`, `පැය ${c.durationHours}`) : B('Hours not confirmed', 'පැය ගණන තහවුරු වී නැත')}</span></li>`);
  li.push(`<li><span class="crs-chip">${c.level ? bt(C.levels[c.level]) : B('Level not confirmed', 'මට්ටම තහවුරු වී නැත')}</span></li>`);
  return `<ul class="crs-chips">${li.join('')}</ul>`;
}
const modes = c => !c.deliveryModes.length ? B('Delivery mode not confirmed', 'ලබා දෙන ආකාරය තහවුරු වී නැත')
  : c.deliveryModes.map(m => m === 'self-paced' ? B('Self-paced', 'Self-paced') : B('Instructor-led', 'ගුරුවරයෙකු මෙහෙයවන')).join(' · ');

function courseCard(c, base) {
  return `<li class="crs-card">${chips(c)}
<h3><a href="${base}course/${c.slug}/">${title(c)}</a></h3>
<p>${bt(c.description)}</p>
<p class="crs-card__meta">${c.categories.map(id => bt(catById.get(id).name)).join(' · ')} — ${modes(c)}</p>
<p class="crs-card__meta">${c.digitalBadgeAvailable ? B('Digital badge: yes', 'Digital badge: තිබේ') : B('Digital badge: not confirmed', 'Digital badge: තහවුරු වී නැත')}</p>
<div class="crs-card__actions"><a class="crs-btn" href="${base}course/${c.slug}/">${B('Course details', 'පාඨමාලා විස්තර')}</a><button type="button" class="crs-btn" data-compare-course="${c.id}" aria-pressed="false">${B('Compare', 'සසඳන්න')}</button><button type="button" class="crs-btn" data-bookmark-course="${c.id}" aria-pressed="false">${B('Bookmark', 'සලකුණු කරන්න')}</button></div></li>`;
}
const legend = () => `<ul class="crs-legend" aria-label="What each line means">${EDGE_TYPES.map(t => `<li><svg viewBox="0 0 52 14" aria-hidden="true"><path class="crs-edge" data-type="${t}" d="M2 7 H42"/><path d="M42 2 L50 7 L42 12 Z" fill="var(--text-dim)"/></svg><span>${bt(C.relationshipLabels[t])}</span></li>`).join('')}
<li><svg viewBox="0 0 52 14" aria-hidden="true"><rect x="4" y="1" width="20" height="12" rx="3" fill="none" stroke="var(--term-flag)" stroke-dasharray="4 3"/></svg><span>${B('Certification / milestone — a separate exam', 'Certification / සන්ධිස්ථානය — වෙනම විභාගයකි')}</span></li>
<li><svg viewBox="0 0 52 14" aria-hidden="true"><rect x="4" y="1" width="20" height="12" rx="3" fill="var(--accent-glow)" stroke="var(--accent)"/></svg><span>${B('Career destination', 'වෘත්තීය ගමනාන්තය')}</span></li></ul>`;

const pages = new Map();
const add = (path, html) => pages.set(path, html);
const sitemap = [];
const list = (path, index = true) => sitemap.push({ path: `/${path}`, lastmod: ASOF, index });

/* ---------------- hub ---------------- */
{
  const thin = pathways.filter(p => p.status !== 'available');
  const pathwayLinks = pathways.map(p => {
    const n = p.nodes.filter(x => x.kind === 'course' && byId.get(x.refId)?.availability.generallyAvailable).length;
    const note = p.status === 'available' ? B(`${n} available courses · ${p.stages.length} stages`, `ලබා ගත හැකි පාඨමාලා ${n} · අදියර ${p.stages.length}`)
      : p.status === 'thin' ? B(`${n} courses — thin, and the page says why`, `පාඨමාලා ${n} — සිහින්ය, හේතුව පිටුවේ කියා ඇත`)
      : p.status === 'no-generally-available-course' ? B('No generally available course — preparation only', 'පොදුවේ ලබා ගත හැකි පාඨමාලාවක් නැත — සූදානම පමණි')
      : B('One course — too thin for a pathway', 'එක පාඨමාලාවකි — pathway එකකට වඩා සිහින්ය');
    return `<li><a href="pathway/${p.slug}/"><b>${bt(p.name)}</b><small>${note}</small></a></li>`;
  }).join('\n');
  const catLinks = C.categories.map(cat => {
    const tagged = available.filter(c => c.categories.includes(cat.id));
    const primary = tagged.filter(c => c.categories[0] === cat.id);
    const note = tagged.length ? B(`${tagged.length} courses tagged · ${primary.length} primarily here`, `ලේබලය ඇති පාඨමාලා ${tagged.length} · ප්‍රධාන වශයෙන් මෙහි ${primary.length}`)
      : B('No generally available course — the gap, stated plainly', 'පොදුවේ ලබා ගත හැකි පාඨමාලාවක් නැත — හිඩැස කෙළින්ම කියා ඇත');
    return `<li><a href="category/${cat.id}/"><b>${bt(cat.name)}</b><small>${note}</small></a></li>`;
  }).join('\n');
  const filters = [
    ['q', 'Search', 'සොයන්න', 'input'], ['category', 'Category', 'කාණ්ඩය'], ['cost', 'Cost', 'වියදම'],
    ['level', 'Level', 'මට්ටම'], ['mode', 'Delivery mode', 'ලබා දෙන ආකාරය'], ['badge', 'Digital badge', 'Digital badge'],
    ['duration', 'Duration', 'කාලය'], ['sort', 'Sort by', 'පිළිවෙල'],
  ].map(([id, en, si, kind]) => `<label class="crs-field"><span>${B(en, si)}</span>${kind === 'input'
    ? `<input type="search" id="f-${id}" autocomplete="off" placeholder="CCNA, Python, ජාලකරණය…">`
    : `<select id="f-${id}"></select>`}</label>`).join('\n');

  const body = `
<section class="crs-hero">
  <p class="eyebrow term-heading" aria-hidden="true"><span class="eyebrow__dot"></span><span class="term-prompt">$</span> <span class="term-cmd">traceroute</span> <span class="term-path">./courses</span> <span class="term-flag">--verified ${ASOF}</span> <span class="term-caret">▋</span></p>
  <h1>${B('The whole catalogue is a network. <span class="h1-accent">Choose your route.</span>', 'මුළු catalog එකම ජාලයකි. <span class="h1-accent">ඔබේ මාර්ගය තෝරන්න.</span>')}</h1>
  <p class="crs-lede">${B(
    `${available.length} courses you can actually join, including a few that cover the same ground two ways — this guide tells you which to pick, where the free route ends, and where a catalogue promises more than it has. Courses are nodes, prerequisites are links, and every link says what kind it is.`,
    `ඔබට ඇත්තටම සම්බන්ධ විය හැකි පාඨමාලා ${available.length}කි. ඒ අතර එකම අන්තර්ගතය ආකාර දෙකකින් ආවරණය කරන කිහිපයක් ද ඇත. කුමක් තෝරාගත යුතුද, නොමිලේ මාර්ගය නතර වන්නේ කොතැනද, catalog එකක් තමන් සතුව ඇති දෙයට වඩා පොරොන්දු වන්නේ කොතැනද යන්න මෙම මාර්ගෝපදේශය කියයි. පාඨමාලා nodes වන අතර, පූර්ව අවශ්‍යතා ඒවා සම්බන්ධ කරන රේඛාය. සෑම රේඛාවක්ම එය කුමන වර්ගයේදැයි කියයි.`)}</p>
  <div class="crs-scope"><span>$ scope --honest</span>${B(
    `Checked against Cisco Networking Academy\u2019s public pages on ${ASOF}. A course badge is not a certification. Free enrolment does not include a free exam. ${beta.length} beta listings are flagged as not generally open, legacy courses are absent rather than dressed up as current, and anything Cisco does not publish reads \u201cnot confirmed\u201d instead of a guess.`,
    `${ASOF} දින Cisco Networking Academy හි ප්‍රසිද්ධ පිටු සමඟ පරීක්ෂා කර ඇත. පාඨමාලා badge එකක් යනු certification එකක් නොවේ. නොමිලේ ලියාපදිංචියට නොමිලේ විභාගයක් ඇතුළත් නොවේ. Beta ලැයිස්තුගත කිරීම් ${beta.length}ක් පොදුවේ විවෘත නැති බවට සලකුණු කර ඇත. පැරණි පාඨමාලා වත්මන් ඒවා ලෙස පෙන්වනවාට වඩා ඉවත් කර ඇත. Cisco ප්‍රකාශ නොකරන ඕනෑම දෙයක් අනුමානයක් වෙනුවට \u201cතහවුරු වී නැත\u201d ලෙස දැක්වේ.`)}</div>
  <dl class="crs-stats">
    <div><dt>${B('You can join', 'සම්බන්ධ විය හැක')}</dt><dd>${available.length}<small>${B('generally available courses, counted from the records', 'පොදුවේ ලබා ගත හැකි පාඨමාලා, වාර්තා වලින්ම ගණන් කර ඇත')}</small></dd></div>
    <div><dt>${B('Free', 'නොමිලේ')}</dt><dd>${freeCount}<small>${B('plus free options and academy routes, labelled course by course', 'ඊට අමතරව නොමිලේ විකල්ප සහ academy මාර්ග, පාඨමාලාවෙන් පාඨමාලාවට සලකුණු කර ඇත')}</small></dd></div>
    <div><dt>${B('Pathways', 'Pathways')}</dt><dd>${pathways.length}<small>${B(`${thin.length} of them exist mostly to tell the truth about a gap`, `ඒවායින් ${thin.length}ක් ඇත්තේ හිඩැසක් ගැන ඇත්ත කීමටය`)}</small></dd></div>
    <div><dt>${B('Not open yet', 'තවම විවෘත නැත')}</dt><dd>${beta.length}<small>${B('beta or restricted, kept out of every available count', 'beta හෝ සීමිතය, සෑම ලබා ගත හැකි ගණනකින්ම ඉවත් කර ඇත')}</small></dd></div>
  </dl>
  <p class="crs-row" style="margin-top:18px"><a class="crs-btn crs-btn--solid" href="find/">${B('Find my starting course →', 'මගේ ආරම්භක පාඨමාලාව සොයන්න →')}</a><a class="crs-btn" href="#catalogue">${B('Search all courses', 'සියලු පාඨමාලා සොයන්න')}</a><a class="crs-btn" href="roadmap/">${B('My roadmap', 'මගේ roadmap එක')}</a></p>
</section>

<section id="topology" class="crs-section" style="margin-top:34px">
  <p class="crs-term" aria-hidden="true"><b>$</b> show topology <span class="flag">--pathway</span></p>
  <h2 class="crs-h2">${B('Pick a pathway, then read it like a map', 'Pathway එකක් තෝරා, එය සිතියමක් සේ කියවන්න')}</h2>
  <p>${B('Stages run left to right. A thick solid line is a prerequisite Cisco actually states; a dashed one is our sequencing advice, and the legend under the map names every kind in words. On a phone this becomes a vertical roadmap instead of a diagram too small to read.',
         'අදියර වමේ සිට දකුණට යයි. ඝන තද රේඛාවක් යනු Cisco ඇත්තටම සඳහන් කරන පූර්ව අවශ්‍යතාවකි. ඉරි සහිත රේඛාවක් අපේ අනුපිළිවෙල උපදෙසකි. සිතියම යට ඇති විස්තරය සෑම වර්ගයක්ම වචන වලින් නම් කරයි. දුරකථනයක මෙය කියවීමට නොහැකි තරම් කුඩා රූප සටහනක් වෙනුවට සිරස් roadmap එකක් වේ.')}</p>
  <ul class="crs-pathways" id="pathwayPicker"></ul>
  <noscript><div class="crs-noscript"><p>${B('The interactive map needs JavaScript. Nothing is lost without it: every pathway below has its own page with the same stages, connections written in words, and warnings.', 'අන්තර්ක්‍රියාකාරී සිතියමට JavaScript අවශ්‍යය. එය නැතිව කිසිවක් නැති නොවේ. පහත සෑම pathway එකකටම එම අදියර, වචන වලින් ලියූ සම්බන්ධතා සහ අනතුරු ඇඟවීම් ඇති තමන්ගේම පිටුවක් ඇත.')}</p></div></noscript>
  <div id="pathwayInfo"></div>
  <div class="crs-graph" id="graphBox">
    <div class="crs-bar">
      <span class="crs-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="crs-seg" role="group" aria-label="View / දසුන">
        <button type="button" class="crs-btn" id="viewGraph" aria-pressed="true">${B('Map', 'සිතියම')}</button><button type="button" class="crs-btn" id="viewList" aria-pressed="false">${B('List', 'ලැයිස්තුව')}</button>
      </span>
      <button type="button" class="crs-btn" id="freeMode" aria-pressed="false">${B('Free Learning Mode', 'Free Learning Mode')}</button>
      <label class="crs-check" style="min-height:40px"><input type="checkbox" id="packetToggle"> ${B('Packets', 'Packets')}</label>
      <span class="crs-bar__sp"></span>
      <button type="button" class="crs-btn" id="zoomOut" aria-label="Zoom out">−</button>
      <button type="button" class="crs-btn" id="zoomIn" aria-label="Zoom in">+</button>
      <button type="button" class="crs-btn" id="zoomFit">${B('Fit', 'ගළපන්න')}</button>
      <button type="button" class="crs-btn" id="zoomReset">${B('Reset', 'මුලට')}</button>
      <button type="button" class="crs-btn" id="graphFull">${B('Fullscreen', 'සම්පූර්ණ තිරය')}</button>
    </div>
    <div class="crs-graph__stage" id="graphStage" tabindex="0" role="group" aria-label="Interactive pathway map. Use arrow keys to pan, plus and minus to zoom, Tab to reach a node, Enter to select it. The list view holds exactly the same information."></div>
    <p class="crs-graph__hint" id="graphHint">${B('Drag to pan · Ctrl or ⌘ + scroll to zoom · arrow keys pan when the map has focus · Tab reaches every node, Enter selects it. The list view is not a lesser version — it holds the same stages and the same connections, in words.',
      'ඇදගෙන යන්න · Ctrl හෝ ⌘ + scroll වලින් විශාල කරන්න · සිතියමට focus ඇති විට ඊතල යතුරු වලින් ගෙන යන්න · Tab වලින් සෑම node එකකටම ළඟා විය හැක, Enter වලින් එය තෝරන්න. ලැයිස්තු දසුන අඩු අනුවාදයක් නොවේ. එම අදියර සහ එම සම්බන්ධතා වචන වලින් එහි ද ඇත.')}</p>
    ${legend()}
  </div>
  <div id="moneyBox"></div>
  <div id="nodePanel" aria-live="off"></div>
  <div id="roadList" class="crs-hidden"></div>
  <p class="crs-sr" role="status" data-courses-live></p>
</section>

<section id="catalogue" class="crs-section">
  <p class="crs-term" aria-hidden="true"><b>$</b> ls ./courses <span class="flag">--all ${available.length}</span></p>
  <h2 class="crs-h2">${B('Search the catalogue', 'Catalog එක සොයන්න')}</h2>
  <p>${B('Names, skills, careers, certifications and the Sinhala and English descriptions all answer here. Filters never reload the page, and a course whose hours Cisco does not publish sorts last rather than pretending to be short.',
         'නාම, කුසලතා, වෘත්තීන්, certifications සහ සිංහල හා ඉංග්‍රීසි විස්තර සියල්ල මෙහි පිළිතුරු දෙයි. පෙරහන් නිසා පිටුව නැවත පූරණය නොවේ. Cisco පැය ගණන ප්‍රකාශ නොකරන පාඨමාලාවක් කෙටි එකක් ලෙස පෙන්වනවාට වඩා අගට යයි.')}</p>
  <form class="crs-filters" id="filterForm">
    <div class="crs-bar"><span class="crs-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="crs-term" style="margin:0">courses — catalogue</span></div>
    <div class="crs-filters__grid">${filters}</div>
    <div class="crs-filters__foot">
      <label class="crs-check"><input type="checkbox" id="f-beta"> ${B(`Also show the ${beta.length} beta listings, flagged`, `Beta ලැයිස්තුගත කිරීම් ${beta.length} ද සලකුණු සහිතව පෙන්වන්න`)}</label>
      <span class="crs-bar__sp"></span><button type="button" class="crs-btn" id="filterReset">${B('Reset filters', 'පෙරහන් ඉවත් කරන්න')}</button>
    </div>
  </form>
  <div id="activeFilters" style="margin-top:14px"></div>
  <p class="crs-status" id="catalogueStatus" role="status" style="margin-top:14px"></p>
  <ul class="crs-grid" id="catalogueGrid"></ul>
  <div id="catalogueMore"></div>
  <div id="compareTray"></div>
  <noscript><div class="crs-noscript"><p>${B('Search needs JavaScript, but the categories below list every course as plain pages.', 'සෙවීමට JavaScript අවශ්‍යය. එහෙත් පහත කාණ්ඩ සෑම පාඨමාලාවක්ම සරල පිටු ලෙස ලැයිස්තුගත කරයි.')}</p></div></noscript>
</section>

<section id="pathways" class="crs-section">
  <p class="crs-term" aria-hidden="true"><b>$</b> ls ./pathways</p>
  <h2 class="crs-h2">${B('Ten pathways, three of them honest about a gap', 'Pathways දහයක්, ඉන් තුනක් හිඩැසක් ගැන අවංකය')}</h2>
  <ul class="crs-linklist">${pathwayLinks}</ul>
</section>

<section id="categories" class="crs-section">
  <p class="crs-term" aria-hidden="true"><b>$</b> ls ./categories</p>
  <h2 class="crs-h2">${B('Categories', 'කාණ්ඩ')}</h2>
  <p>${B('A course can carry more than one tag, so each category says both numbers: how many courses carry the tag, and how many belong primarily there. Adding the tagged counts together would count some courses twice.',
         'පාඨමාලාවකට ලේබල එකකට වඩා තිබිය හැකි බැවින් සෑම කාණ්ඩයක්ම සංඛ්‍යා දෙකම කියයි: ලේබලය ඇති පාඨමාලා ගණන සහ ප්‍රධාන වශයෙන් එහි ඇති ගණන. ලේබල ගණන් එකතු කළහොත් සමහර පාඨමාලා දෙවරක් ගණන් වේ.')}</p>
  <ul class="crs-linklist">${catLinks}</ul>
</section>

<section id="not-open" class="crs-section">
  <p class="crs-term" aria-hidden="true"><b>$</b> ls ./beta <span class="flag">--not-open</span></p>
  <h2 class="crs-h2">${B('Not open yet', 'තවම විවෘත නැත')}</h2>
  <p>${B(`These ${beta.length} listings exist, and pretending otherwise would leave a silence where a student needs an explanation. They are not in the available count, not steps in any pathway, and not courses you can join today.`,
         `මෙම ලැයිස්තුගත කිරීම් ${beta.length} ඇත්තටම තිබේ. නැති බව පෙන්වුවහොත් ශිෂ්‍යයෙකුට පැහැදිලි කිරීමක් අවශ්‍ය තැන නිහඬතාවක් ඉතිරි වේ. ඒවා ලබා ගත හැකි ගණනේ නැත, කිසිම pathway එකක පියවර නොවේ, අද ඔබට සම්බන්ධ විය හැකි පාඨමාලා ද නොවේ.`)}</p>
  <ul class="crs-grid">${beta.map(c => courseCard(c, './')).join('\n')}</ul>
</section>

<section id="classes" class="crs-section">
  <p class="crs-term" aria-hidden="true"><b>$</b> cat ./my-classes</p>
  <h2 class="crs-h2">${B('Classes with me', 'මගේ පන්ති')}</h2>
  <div class="crs-note crs-note--mint"><p>${bt(IO.publicMessage)}</p>
  <p style="margin-top:12px" class="crs-row"><a class="crs-btn crs-btn--solid" href="../#contact">${B('Ask what is actually running', 'ඇත්තටම පැවැත්වෙන්නේ මොනවාදැයි අසන්න')}</a>
  <a class="crs-btn" href="mailto:indrajithbandarasl@gmail.com?subject=${encodeURIComponent('[Student] Course question')}">${B('Email me instead', 'මට ඊමේල් කරන්න')}</a></p>
  <p style="margin-top:10px">${B('The contact form prepares a message in your own email app. This site does not send or store it, so it will never claim your packet was delivered.', 'සම්බන්ධතා පෝරමය ඔබේම ඊමේල් යෙදුමේ පණිවිඩයක් සූදානම් කරයි. මෙම වෙබ් අඩවිය එය නොයවන අතර ගබඩා ද නොකරයි. එබැවින් ඔබේ පණිවිඩය ලැබුණු බවට එය කිසිවිටෙක නොකියයි.')}</p></div>
</section>`;
  add('courses/index.html', page({
    path: 'courses/', title: 'Courses — The Learning Navigator',
    desc: `An independent, bilingual guide to ${available.length} generally available Cisco Networking Academy courses: an interactive topology of ${pathways.length} pathways, free routes with the money marked, and every unconfirmed fact labelled as unconfirmed.`,
    scripts: ['courses-core.js', 'navigator.js'],
    ld: [breadcrumbLd([['Home', ''], ['Courses', 'courses/']]),
      { '@context': 'https://schema.org', '@type': 'WebPage', name: 'The Learning Navigator', url: `${SITE}/courses/`, inLanguage: ['en', 'si'], isPartOf: { '@id': `${SITE}/#website` }, author: { '@id': `${SITE}/#person` } }],
    body,
  }));
  list('courses/');
}

/* ---------------- course pages ---------------- */
const REL_ORDER = ['official-prerequisite', 'recommended-prerequisite', 'recommended-next', 'optional-supporting'];
for (const c of courses) {
  const base = '../../', r = '../../../';
  const open = c.availability.generallyAvailable;
  const rels = REL_ORDER.map(type => {
    const items = c.relationships.filter(x => x.type === type);
    if (!items.length) return '';
    return `<h3 style="color:var(--text);margin:20px 0 8px">${bt(C.relationshipLabels[type])}</h3><ul class="crs-conn">${items.map(x => {
      const other = x.courseId ? byId.get(x.courseId) : null;
      const inner = `${other ? `<b>${title(other)}</b>` : ''}${x.note ? `<span>${bt(x.note)}</span>` : ''}${other ? `<small>${COST_CODE[other.costStatus]}${other.durationHours != null ? ` · ${other.durationHours}h` : ''}</small>` : ''}`;
      return `<li>${other ? `<a href="${base}course/${other.slug}/">${inner}</a>` : `<span>${inner}</span>`}</li>`;
    }).join('')}</ul>`;
  }).join('');
  const overlap = c.contentOverlap ? overlapById.get(c.contentOverlap.groupId) : null;
  const inPathways = pathways.filter(p => p.nodes.some(n => n.refId === c.id));
  const subject = encodeURIComponent(`[Student · ${c.officialTitle}] Course question`);
  const kv = [
    [B('Cost', 'වියදම'), `${B(COST_CODE[c.costStatus], esc(C.costLabels[c.costStatus].label.si))}<br><small>${bt(C.costLabels[c.costStatus].label)}</small>${c.verifiedPrice ? `<br><b>${c.verifiedPrice.currency} ${c.verifiedPrice.amount}</b> — ${bt(c.verifiedPrice.basis)}` : ''}`],
    [B('Certification exam', 'Certification විභාගය'), c.examFeeSeparate ? B('EXAM FEE SEPARATE — the course fee, free or not, does not include it. No exam fee is recorded here.', 'විභාග ගාස්තුව වෙනමයි — නොමිලේ වුවත් නැතත් පාඨමාලා ගාස්තුවට එය ඇතුළත් නොවේ. මෙහි විභාග ගාස්තුවක් සටහන් කර නැත.') : B('No separate exam verified for this course', 'මෙම පාඨමාලාවට වෙනම විභාගයක් තහවුරු වී නැත')],
    [B('Duration', 'කාලය'), c.durationHours != null ? B(`${c.durationHours} hours, as published`, `පැය ${c.durationHours}, ප්‍රකාශ කර ඇති පරිදි`) : B('Not confirmed — Cisco\u2019s public page did not state it', 'තහවුරු වී නැත — Cisco හි ප්‍රසිද්ධ පිටුවේ එය සඳහන් වී නැත')],
    [B('Level', 'මට්ටම'), c.level ? bt(C.levels[c.level]) : NC],
    [B('Delivery', 'ලබා දෙන ආකාරය'), modes(c)],
    [B('Digital badge', 'Digital badge'), c.digitalBadgeAvailable ? B('Yes', 'තිබේ') : NC],
    [B('Completion certificate', 'අවසන් කිරීමේ සහතිකය'), c.completionCertificateAvailable == null ? B('Not confirmed — a badge does not prove a certificate', 'තහවුරු වී නැත — badge එකකින් සහතිකයක් ඔප්පු නොවේ') : String(c.completionCertificateAvailable)],
    [B('Categories', 'කාණ්ඩ'), c.categories.map(id => `<a href="${base}category/${id}/">${bt(catById.get(id).name)}</a>`).join(' · ')],
    [B('Last verified', 'අවසන් වරට තහවුරු කළේ'), `<time datetime="${c.lastVerified}">${c.lastVerified}</time>`],
    [B('Availability', 'ලබා ගත හැකි බව'), bt(C.availabilityLabels[c.availability.status])],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');

  const body = `
${crumbs(r, [[r, 'home'], [base, B('courses', 'පාඨමාලා')], [null, `<span lang="en">${esc(c.officialTitle)}</span>`]])}
<section class="crs-hero crs-hero--small" style="padding-top:22px">
  <p class="crs-term" aria-hidden="true"><b>$</b> show course <span class="flag">--${esc(c.slug)}</span></p>
  ${chips(c)}
  <h1 lang="en" style="margin-top:14px">${esc(c.officialTitle)}</h1>
  <p class="crs-lede">${bt(c.description)}</p>
  ${c.availability.note ? `<div class="crs-note"><p>${bt(c.availability.note)}</p></div>` : ''}
  <p class="crs-row" style="margin-top:16px">
    <a class="crs-btn crs-btn--solid" href="${esc(c.officialUrl)}" target="_blank" rel="noopener noreferrer">${c.officialUrlKind === 'course-page' ? B('Official course page ↗', 'නිල පාඨමාලා පිටුව ↗') : B('Official catalog — no course page verified ↗', 'නිල catalog එක — පාඨමාලා පිටුවක් තහවුරු වී නැත ↗')}</a>
    ${open ? `<button type="button" class="crs-btn" data-compare-course="${c.id}" aria-pressed="false">${B('Compare', 'සසඳන්න')}</button>` : ''}
  </p>
</section>
<dl class="crs-kv">${kv}</dl>
<div class="crs-note crs-note--mint"><p>${bt(C.costLabels[c.costStatus].explanation)}</p>
<p style="margin-top:8px"><b>${B('A badge is not a certification.', 'Badge එකක් යනු certification එකක් නොවේ.')}</b> ${B('Finishing this course, badge included, does not award any certification listed below and does not pass its exam.', 'Badge එක ද ඇතුළුව මෙම පාඨමාලාව අවසන් කිරීමෙන් පහත ඇති කිසිම certification එකක් නොලැබෙන අතර, එහි විභාගය සමත් වීමක් ද නොවේ.')}</p></div>
${overlap ? `<section class="crs-section"><h2 class="crs-h2">${B('Before you study the same thing twice', 'එකම දෙය දෙවරක් හැදෑරීමට පෙර')}</h2>
<div class="crs-note"><p><b>${bt(overlap.name)}</b></p><p style="margin-top:8px">${bt(overlap.explanation)}</p>
${overlap.routes.map(rt => `<p style="margin-top:12px"><b>${bt(rt.label)}${rt.id === c.contentOverlap.routeId ? B(' — this course is here', ' — මෙම පාඨමාලාව ඇත්තේ මෙහිය') : ''}:</b> ${rt.courseIds.map(id => id === c.id ? title(c) : `<a href="${base}course/${byId.get(id).slug}/">${title(byId.get(id))}</a>`).join(' → ')}</p>`).join('')}
</div></section>` : ''}
${c.skills.length ? `<section class="crs-section"><h2 class="crs-h2">${B('What it covers', 'එය ආවරණය කරන්නේ')}</h2><ul class="crs-chips">${c.skills.map(s => `<li><span class="crs-chip" lang="en">${esc(s)}</span></li>`).join('')}</ul></section>` : ''}
${rels ? `<section class="crs-section"><h2 class="crs-h2">${B('Before it, after it', 'ඊට පෙර, ඊට පසු')}</h2><p>${B('Only a line Cisco states is called official here. Everything else is sequencing advice, and the labels refuse to shorten themselves into a gate.', 'මෙහි නිල යැයි කියන්නේ Cisco සඳහන් කරන සම්බන්ධතාවකට පමණි. අනෙක් සියල්ල අනුපිළිවෙල උපදෙස් වන අතර, එම ලේබල තමන්ව අනිවාර්ය කොන්දේසියක් බවට කෙටි නොකරයි.')}</p>${rels}</section>` : ''}
${c.certificationAlignments.length ? `<section class="crs-section"><h2 class="crs-h2">${B('Certifications it prepares for', 'එය සූදානම් කරන certifications')}</h2>
${c.certificationAlignments.map(a => { const x = certById.get(a.certificationId); if (!x) return '';
  return `<div class="crs-panel"><ul class="crs-chips"><li><span class="crs-chip crs-chip--money">${B('EXAM FEE SEPARATE', 'විභාග ගාස්තුව වෙනමයි')}</span></li>${x.detailsUnverified ? `<li><span class="crs-chip">${B('Details not verified', 'විස්තර තහවුරු වී නැත')}</span></li>` : ''}</ul>
<h3 lang="en">${esc(x.name)}${x.examCode ? ` <small>(${esc(x.examCode)})</small>` : ''}</h3><p>${bt(x.summary)}</p>
${a.scopeNote ? `<p style="margin-top:8px"><b>${B('Scope:', 'විෂය පථය:')}</b> ${bt(a.scopeNote)}</p>` : ''}
<p style="margin-top:8px">${B(`Issued by ${esc(x.issuer)}. This guide records no exam fee, because none was verified.`, `නිකුත් කරන්නේ ${esc(x.issuer)} ය. විභාග ගාස්තුවක් තහවුරු නොවූ බැවින් මෙම මාර්ගෝපදේශය එවැන්නක් සටහන් නොකරයි.`)}</p></div>`; }).join('')}</section>` : ''}
${c.careerIds.length ? `<section class="crs-section"><h2 class="crs-h2">${B('Work it is relevant to', 'එය අදාළ වන වැඩ')}</h2>
<p>${B('Relevant is the honest word. A course builds knowledge; employers also look for hands-on practice, projects and experience beside it.', 'අදාළ යන්න අවංක වචනයයි. පාඨමාලාවකින් දැනුම ගොඩනැගේ. සේවායෝජකයින් ඒ සමඟ ප්‍රායෝගික පුහුණුව, projects සහ අත්දැකීම් ද බලාපොරොත්තු වේ.')}</p>
<ul class="crs-linklist">${c.careerIds.map(id => { const x = careerById.get(id); return x ? `<li><a href="${base}?career=${id}#topology"><b>${bt(x.name)}</b><small>${bt(x.readinessNote)}</small></a></li>` : ''; }).join('')}</ul></section>` : ''}
${inPathways.length ? `<section class="crs-section"><h2 class="crs-h2">${B('Where it sits', 'එය ඇත්තේ කොතැනද')}</h2><ul class="crs-linklist">${inPathways.map(p => `<li><a href="${base}?pathway=${p.id}&amp;node=${c.id}#topology"><b>${bt(p.name)}</b><small>${B('See it on the map, with its connections lit', 'එහි සම්බන්ධතා සමඟ සිතියමේ බලන්න')}</small></a></li>`).join('')}</ul></section>` : ''}
${open ? `<section class="crs-section"><h2 class="crs-h2">${B('Your roadmap', 'ඔබේ roadmap එක')}</h2>
<p>${B('Self-reported, stored only in this browser, and not synced with Cisco. Marking a course complete here does not award a badge or a certification, and it needs no registration.', 'ඔබම සටහන් කරන එකකි. එය ගබඩා වන්නේ මෙම browser එකේ පමණක් වන අතර Cisco සමඟ සමමුහුර්ත නොවේ. මෙහි අවසන් කළ බවට සලකුණු කිරීමෙන් badge එකක් හෝ certification එකක් නොලැබේ. ලියාපදිංචියක් ද අවශ්‍ය නැත.')}</p>
<p class="crs-statuspick" style="margin-top:14px">${[['bookmarked', 'Bookmarked', 'සලකුණු කර ඇත'], ['planned', 'Planned', 'සැලසුම් කර ඇත'], ['in-progress', 'In progress', 'කරමින් සිටී'], ['completed', 'Completed', 'අවසන් කර ඇත'], ['', 'Remove', 'ඉවත් කරන්න']].map(([s, en, si]) => `<button type="button" class="crs-btn" data-status-course="${c.id}" data-status="${s}" aria-pressed="false">${B(en, si)}</button>`).join('')}
<a class="crs-btn" href="${base}roadmap/">${B('Open my roadmap', 'මගේ roadmap එක විවෘත කරන්න')}</a></p></section>` : ''}
<section class="crs-section"><h2 class="crs-h2">${B('Asking me about this course', 'මෙම පාඨමාලාව ගැන මගෙන් ඇසීම')}</h2>
<div class="crs-note crs-note--mint"><p>${bt(IO.publicMessage)}</p>
<p class="crs-row" style="margin-top:12px"><a class="crs-btn" href="mailto:indrajithbandarasl@gmail.com?subject=${subject}">${B('Email me about this course', 'මෙම පාඨමාලාව ගැන මට ඊමේල් කරන්න')}</a><a class="crs-btn" href="${r}#contact">${B('Contact terminal', 'සම්බන්ධතා පිටුව')}</a></p></div></section>
<section class="crs-section"><h2 class="crs-h2">${B('Sources', 'මූලාශ්‍ර')}</h2>
<ul class="crs-reasons">${c.sourceIds.map(id => { const s = sourceById.get(id); return s ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(s.title)} ↗</a> — ${esc(s.publisher)}, ${B('accessed', 'පරීක්ෂා කළේ')} ${s.accessed}</li>` : ''; }).join('')}</ul></section>`;

  const ld = [breadcrumbLd([['Home', ''], ['Courses', 'courses/'], [c.officialTitle, `courses/course/${c.slug}/`]])];
  /* Course structured data only where it's accurate, and the provider is
     Cisco Networking Academy — never Indrajith, who doesn't provide a
     catalogue he merely explains. No offers, no price, no rating, no
     instance, because none of those facts are ours to claim. */
  if (open) ld.push({ '@context': 'https://schema.org', '@type': 'Course', name: c.officialTitle, description: c.description.en,
    url: `${SITE}/courses/course/${c.slug}/`, inLanguage: ['en', 'si'],
    provider: { '@type': 'Organization', name: c.provider },
    ...(c.level ? { educationalLevel: C.levels[c.level].en } : {}),
    ...(c.durationHours != null ? { timeRequired: `PT${c.durationHours}H` } : {}),
    ...(c.skills.length ? { teaches: c.skills } : {}) });
  add(`courses/course/${c.slug}/index.html`, page({
    path: `courses/course/${c.slug}/`, title: c.officialTitle,
    desc: `${open ? '' : 'Beta and not generally open. '}${c.description.en} Cost: ${C.costLabels[c.costStatus].label.en.toLowerCase()}. Verified ${c.lastVerified}.`.slice(0, 300),
    robots: open ? 'index, follow' : 'noindex, follow', ld, body, small: true,
  }));
  list(`courses/course/${c.slug}/`, open);
}

/* ---------------- categories ----------------
   Data centre & cloud and sustainability get pages precisely because the
   verified content is a gap. A missing page would leave a silence, and a
   silence is where somebody sells a student a track that doesn't exist. */
const GAP_PATHWAY = { 'data-center-cloud': 'data-center-cloud', sustainability: 'sustainability', 'network-automation': 'automation-programmability' };
for (const cat of C.categories) {
  const base = '../../', r = '../../../';
  const tagged = available.filter(c => c.categories.includes(cat.id)).slice().sort((a, b) => a.officialTitle.localeCompare(b.officialTitle));
  const primary = tagged.filter(c => c.categories[0] === cat.id);
  const catBeta = beta.filter(c => c.categories.includes(cat.id));
  const gap = GAP_PATHWAY[cat.id] ? pathways.find(p => p.id === GAP_PATHWAY[cat.id]) : null;
  const related = pathways.filter(p => p.nodes.some(n => byId.get(n.refId)?.categories.includes(cat.id)));
  const body = `
${crumbs(r, [[r, 'home'], [base, B('courses', 'පාඨමාලා')], [null, bt(cat.name)]])}
<section class="crs-hero crs-hero--small" style="padding-top:22px">
  <p class="crs-term" aria-hidden="true"><b>$</b> ls ./categories/<span class="flag">${cat.id}</span></p>
  <h1>${bt(cat.name)}</h1>
  <p class="crs-lede">${tagged.length
    ? B(`${tagged.length} generally available courses carry this tag, and ${primary.length} of them belong primarily here. Both numbers are on the page because they answer different questions, and adding tagged counts across categories would count some courses twice.`,
        `පොදුවේ ලබා ගත හැකි පාඨමාලා ${tagged.length}කට මෙම ලේබලය ඇති අතර, ඉන් ${primary.length}ක් ප්‍රධාන වශයෙන් අයත් වන්නේ මෙහිය. සංඛ්‍යා දෙකම පිටුවේ ඇත්තේ ඒවා වෙනස් ප්‍රශ්න දෙකකට පිළිතුරු දෙන බැවිනි. කාණ්ඩ අතර ලේබල ගණන් එකතු කළහොත් සමහර පාඨමාලා දෙවරක් ගණන් වේ.`)
    : B('There is no generally available course in this category. That is the verified finding, not a page that failed to load, and the explanation below is the useful part.',
        'මෙම කාණ්ඩයේ පොදුවේ ලබා ගත හැකි පාඨමාලාවක් නැත. එය පූරණය නොවූ පිටුවක් නොව තහවුරු කළ සොයාගැනීමකි. පහත පැහැදිලි කිරීම ප්‍රයෝජනවත් කොටසයි.')}</p>
</section>
${gap ? `<div class="crs-note"><p>${bt(gap.intro)}</p>${gap.warnings.map(w => `<p style="margin-top:10px">${bt(w)}</p>`).join('')}
<p style="margin-top:12px"><a class="crs-btn" href="${base}pathway/${gap.slug}/">${B('Read the full pathway page', 'සම්පූර්ණ pathway පිටුව කියවන්න')}</a></p></div>` : ''}
${tagged.length ? `<section class="crs-section"><h2 class="crs-h2">${B('Courses you can join', 'ඔබට සම්බන්ධ විය හැකි පාඨමාලා')}</h2><ul class="crs-grid">${tagged.map(c => courseCard(c, base)).join('\n')}</ul></section>`
  : `<section class="crs-section"><h2 class="crs-h2">${B('Preparation you can do now', 'ඔබට දැන් කළ හැකි සූදානම')}</h2><p>${B('Borrowed from other pathways, and labelled as borrowed. None of this is a data centre or cloud qualification.', 'වෙනත් pathways වලින් ණයට ගත් ඒවාය. ඒ බව සලකුණු කර ඇත. මෙයින් කිසිවක් data centre හෝ cloud සුදුසුකමක් නොවේ.')}</p>
<ul class="crs-grid">${(gap?.nodes.filter(n => n.kind === 'course').map(n => byId.get(n.refId)).filter(c => c?.availability.generallyAvailable) || []).map(c => courseCard(c, base)).join('\n')}</ul></section>`}
${catBeta.length ? `<section class="crs-section"><h2 class="crs-h2">${B('Not open yet', 'තවම විවෘත නැත')}</h2><ul class="crs-grid">${catBeta.map(c => courseCard(c, base)).join('\n')}</ul></section>` : ''}
${related.length ? `<section class="crs-section"><h2 class="crs-h2">${B('Pathways that use these courses', 'මෙම පාඨමාලා භාවිතා කරන pathways')}</h2><ul class="crs-linklist">${related.map(p => `<li><a href="${base}pathway/${p.slug}/"><b>${bt(p.name)}</b><small>${B(`${p.stages.length} stages`, `අදියර ${p.stages.length}`)}</small></a></li>`).join('')}</ul></section>` : ''}`;
  add(`courses/category/${cat.id}/index.html`, page({
    path: `courses/category/${cat.id}/`, title: `${cat.name.en} courses`,
    desc: tagged.length ? `${tagged.length} generally available Cisco Networking Academy courses tagged ${cat.name.en.toLowerCase()}, ${primary.length} of them primarily here, with cost labels, prerequisites and unconfirmed facts marked. Verified ${ASOF}.`
      : `No generally available Cisco Networking Academy course exists in ${cat.name.en.toLowerCase()} as of ${ASOF}. This page explains the gap and the honest preparation instead.`,
    ld: [breadcrumbLd([['Home', ''], ['Courses', 'courses/'], [cat.name.en, `courses/category/${cat.id}/`]]),
      { '@context': 'https://schema.org', '@type': 'ItemList', name: `${cat.name.en} courses`, numberOfItems: tagged.length,
        itemListElement: tagged.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.officialTitle, url: `${SITE}/courses/course/${c.slug}/` })) }],
    body, small: true,
  }));
  list(`courses/category/${cat.id}/`);
}

/* ---------------- pathway pages ---------------- */
function nodeName(n) {
  if (n.kind === 'course') return title(byId.get(n.refId));
  if (n.kind === 'certification') return `<span lang="en">${esc(certById.get(n.refId)?.name || n.refId)}</span>`;
  if (n.kind === 'career') return bt(careerById.get(n.refId)?.name);
  return bt(n.label);
}
for (const p of pathways) {
  const base = '../../', r = '../../../';
  const nodeById = new Map(p.nodes.map(n => [n.id, n]));
  const courseNodes = p.nodes.filter(n => n.kind === 'course').map(n => byId.get(n.refId)).filter(Boolean);
  const money = courseNodes.filter(c => c.availability.generallyAvailable && !['free', 'free-option-available'].includes(c.costStatus));
  const stages = p.stages.map(st => {
    const nodes = p.nodes.filter(n => n.stage === st.id).sort((a, b) => a.order - b.order);
    if (!nodes.length) return '';
    return `<h3 class="crs-road__stage">${bt(st.name)}</h3><ol class="crs-road">${nodes.map(n => {
      const c = n.kind === 'course' ? byId.get(n.refId) : null;
      const cert = n.kind === 'certification' ? certById.get(n.refId) : null;
      const career = n.kind === 'career' ? careerById.get(n.refId) : null;
      const conns = [...p.edges.filter(e => e.to === n.id).map(e => [B('Comes after', 'මෙය එන්නේ'), e, nodeById.get(e.from)]),
                     ...p.edges.filter(e => e.from === n.id).map(e => [B('Leads to', 'මෙය යොමු කරන්නේ'), e, nodeById.get(e.to)])];
      return `<li data-kind="${n.kind}"><details${n.order <= 2 ? ' open' : ''}><summary>
${c ? chips(c) : `<ul class="crs-chips"><li><span class="crs-chip ${cert ? 'crs-chip--money' : ''}">${cert ? B('CERTIFICATION — EXAM FEE SEPARATE', 'CERTIFICATION — විභාග ගාස්තුව වෙනමයි') : career ? B('CAREER DESTINATION', 'වෘත්තීය ගමනාන්තය') : B('A CHOICE', 'තීරණයක්')}</span></li></ul>`}
<b>${nodeName(n)}</b></summary><div class="crs-road__body">
${c ? `<p>${bt(c.description)}</p>` : cert ? `<p>${bt(cert.summary)}</p>` : career ? `<p>${bt(career.description)}</p><p>${bt(career.readinessNote)}</p>` : n.note ? `<p>${bt(n.note)}</p>` : ''}
${n.note && n.kind !== 'choice' ? `<p>${bt(n.note)}</p>` : ''}
${conns.length ? `<ul class="crs-reasons">${conns.map(([dir, e, other]) => `<li>${dir} <b>${other ? nodeName(other) : ''}</b> — ${bt(C.relationshipLabels[e.type])}${e.note ? `. ${bt(e.note)}` : ''}</li>`).join('')}</ul>` : ''}
${c ? `<p class="crs-row"><a class="crs-btn" href="${base}course/${c.slug}/">${B('Course details', 'පාඨමාලා විස්තර')}</a><a class="crs-btn" href="${base}?pathway=${p.id}&amp;node=${c.id}#topology">${B('See on the map', 'සිතියමේ බලන්න')}</a></p>` : ''}
</div></details></li>`;
    }).join('')}</ol>`;
  }).join('');
  const body = `
${crumbs(r, [[r, 'home'], [base, B('courses', 'පාඨමාලා')], [null, bt(p.name)]])}
<section class="crs-hero crs-hero--small" style="padding-top:22px">
  <p class="crs-term" aria-hidden="true"><b>$</b> traceroute <span class="flag">--${p.id}</span></p>
  <h1>${bt(p.name)}</h1>
  <p class="crs-lede">${bt(p.intro)}</p>
  <p class="crs-row" style="margin-top:16px"><a class="crs-btn crs-btn--solid" href="${base}?pathway=${p.id}#topology">${B('Open this pathway on the map', 'මෙම pathway එක සිතියමේ විවෘත කරන්න')}</a><a class="crs-btn" href="${base}find/?pathway=${p.id}">${B('Find my starting course', 'මගේ ආරම්භක පාඨමාලාව සොයන්න')}</a></p>
</section>
${p.warnings.map(w => `<div class="crs-note"><p>${bt(w)}</p></div>`).join('')}
${p.routeChoices.length ? `<section class="crs-section"><h2 class="crs-h2">${B('Choices in this pathway', 'මෙම pathway එකේ තීරණ')}</h2>${p.routeChoices.map(ch => {
    const g = ch.overlapGroupId ? overlapById.get(ch.overlapGroupId) : null;
    return `<div class="crs-note crs-note--mint"><p><b>${g ? bt(g.name) : bt(ch.name)}</b></p><p style="margin-top:8px">${g ? bt(g.explanation) : bt(ch.explanation)}</p>
${g ? g.routes.map(rt => `<p style="margin-top:10px"><b>${bt(rt.label)}:</b> ${rt.courseIds.map(id => `<a href="${base}course/${byId.get(id).slug}/">${title(byId.get(id))}</a>`).join(' → ')}</p>`).join('') : ''}</div>`;
  }).join('')}</section>` : ''}
<section class="crs-section"><h2 class="crs-h2">${B('Where money appears', 'මුදල් වැය වන්නේ කොතැනද')}</h2>
${money.length ? `<p>${B('Free courses stay free, and these are the steps where a fee, an academy or an unconfirmed price enters. Certification exams are separate throughout, including after free courses.',
    'නොමිලේ පාඨමාලා නොමිලේම තිබේ. ගාස්තුවක්, academy එකක් හෝ තහවුරු නොවූ මිලක් එන්නේ මෙම පියවර වලය. නොමිලේ පාඨමාලා වලින් පසුව වුවත් certification විභාග සැමවිටම වෙනමය.')}</p>
<ul class="crs-reasons">${money.map(c => `<li><a href="${base}course/${c.slug}/">${title(c)}</a> — ${B(COST_CODE[c.costStatus], esc(C.costLabels[c.costStatus].label.si))}${c.verifiedPrice ? ` (${c.verifiedPrice.currency} ${c.verifiedPrice.amount})` : ''}</li>`).join('')}</ul>`
  : `<p>${B('No course here has a confirmed fee. A related certification exam, where one exists, is still a separate cost.', 'මෙහි කිසිම පාඨමාලාවකට තහවුරු කළ ගාස්තුවක් නැත. අදාළ certification විභාගයක් තිබේ නම් එය තවමත් වෙනම වියදමකි.')}</p>`}</section>
<section class="crs-section"><h2 class="crs-h2">${B('The roadmap, in words', 'Roadmap එක, වචන වලින්')}</h2>
<p>${B('The same stages and the same connections as the map, for a phone, a screen reader, a printer, or anyone who would rather read than pan.', 'සිතියමේ ඇති එම අදියර සහ එම සම්බන්ධතා, දුරකථනයකට, screen reader එකකට, මුද්‍රණයකට, හෝ ඇදගෙන යනවාට වඩා කියවීමට කැමති ඕනෑම අයෙකුට.')}</p>
${stages}</section>
${p.careerDestinations.length ? `<section class="crs-section"><h2 class="crs-h2">${B('Where it leads, honestly', 'එය යොමු කරන තැන, අවංකව')}</h2>
${p.careerDestinations.map(d => { const x = careerById.get(d.careerId); if (!x) return '';
  const readiness = { 'entry-direction': B('A realistic entry direction', 'යථාර්ථවාදී ආරම්භක දිශාවකි'), 'experienced-role': B('An experienced role — courses alone will not get you hired into it', 'අත්දැකීම් අවශ්‍ය තනතුරකි — පාඨමාලා පමණකින් එය නොලැබේ'), 'supporting-skill': B('A supporting skill, not a job on its own', 'සහායක කුසලතාවකි, තනිවම රැකියාවක් නොවේ'), 'not-prepared-here': B('Not prepared by this catalogue', 'මෙම catalog එකෙන් සූදානම් නොවේ') }[d.readiness];
  return `<div class="crs-panel"><ul class="crs-chips"><li><span class="crs-chip">${readiness}</span></li></ul><h3>${bt(x.name)}</h3><p>${bt(x.description)}</p><p style="margin-top:8px">${bt(x.readinessNote)}</p>${d.note ? `<p style="margin-top:8px"><b>${bt(d.note)}</b></p>` : ''}</div>`; }).join('')}</section>`
  : `<section class="crs-section"><h2 class="crs-h2">${B('Where it leads', 'එය යොමු කරන තැන')}</h2><p>${B('This pathway claims no career destination, on purpose. Inventing one would be the easiest thing on the page and the least true.', 'මෙම pathway එක හිතාමතාම වෘත්තීය ගමනාන්තයක් ප්‍රකාශ නොකරයි. එවැන්නක් හදාගැනීම පිටුවේ ඇති පහසුම දේ වුවත්, එය ඇත්තටම දුරස්ථම දේය.')}</p></section>`}`;
  add(`courses/pathway/${p.slug}/index.html`, page({
    path: `courses/pathway/${p.slug}/`, title: `${p.name.en} pathway`,
    desc: `${p.intro.en.slice(0, 220)} Verified ${ASOF}.`,
    ld: [breadcrumbLd([['Home', ''], ['Courses', 'courses/'], [p.name.en, `courses/pathway/${p.slug}/`]])],
    body, small: true,
  }));
  list(`courses/pathway/${p.slug}/`);
}

/* ---------------- client shells ---------------- */
const noscriptCats = (base) => `<noscript><div class="crs-noscript"><p>${B('This tool runs in your browser, so it needs JavaScript. The catalogue itself does not: every category, pathway and course below is a plain page.',
  'මෙම මෙවලම ඔබේ browser එකේ දුවන බැවින් එයට JavaScript අවශ්‍යය. Catalog එකට එසේ නොවේ. පහත සෑම කාණ්ඩයක්ම, pathway එකක්ම සහ පාඨමාලාවක්ම සරල පිටුවකි.')}</p>
<ul class="crs-reasons">${C.categories.map(c => `<li><a href="${base}category/${c.id}/">${bt(c.name)}</a></li>`).join('')}</ul></div></noscript>`;

{
  const field = (id, en, si, wide = false) => `<label class="crs-field${wide ? ' crs-form__wide' : ''}"><span>${B(en, si)}</span><select id="${id}"></select></label>`;
  const body = `
${crumbs('../../', [['../../', 'home'], ['../', B('courses', 'පාඨමාලා')], [null, B('Course Finder', 'Course Finder')]])}
<section class="crs-hero crs-hero--small" style="padding-top:22px">
  <p class="crs-term" aria-hidden="true"><b>$</b> ./find <span class="flag">--explain</span></p>
  <h1>${B('Where should I <span class="h1-accent">start?</span>', 'මම ආරම්භ කළ යුත්තේ <span class="h1-accent">කොතැනින්ද?</span>')}</h1>
  <p class="crs-lede">${B('Eight questions, then a route with its reasons attached. The rules are ordinary code you could read — no AI service, nothing sent anywhere, and no promise of a job or a passed exam. If a fact is unconfirmed, the route says so instead of smoothing it over.',
    'ප්‍රශ්න අටක්, ඉන්පසු හේතු සහිත මාර්ගයක්. එම නීති ඔබට කියවිය හැකි සාමාන්‍ය කේතයකි. AI සේවාවක් නැත, කිසිවක් කොහෙවත් යවන්නේ නැත, රැකියාවක් හෝ සමත් වූ විභාගයක් පොරොන්දු ද නොවේ. කරුණක් තහවුරු වී නැති නම්, මාර්ගය එය සඟවනවාට වඩා ඒ බව කියයි.')}</p>
</section>
${noscriptCats('../')}
<form class="crs-form" id="findForm">
${field('q-level', 'What do you already know?', 'ඔබ දැනටමත් දන්නේ කුමක්ද?')}
${field('q-experience', 'Hands-on experience', 'ප්‍රායෝගික අත්දැකීම්')}
${field('q-pathway', 'Area you are drawn to', 'ඔබ කැමති ක්ෂේත්‍රය')}
${field('q-focus', 'Focus inside that area', 'එම ක්ෂේත්‍රය ඇතුළත අවධානය')}
${field('q-career', 'Career direction (optional — it overrides the area)', 'වෘත්තීය දිශාව (විකල්පය — එය ක්ෂේත්‍රයට වඩා බලපායි)')}
${field('q-cert', 'Certification goal', 'Certification ඉලක්කය')}
<label class="crs-field"><span>${B('Hours you can study each week', 'සතියකට ඔබට ඉගෙන ගත හැකි පැය ගණන')}</span><input type="number" id="q-hours" min="1" max="40" step="1" value="5" inputmode="numeric"></label>
${field('q-budget', 'Budget', 'අයවැය')}
${field('q-language', 'Explanations you prefer', 'ඔබ කැමති පැහැදිලි කිරීම්')}
${field('q-mode', 'How you like to learn', 'ඔබ ඉගෙන ගැනීමට කැමති ආකාරය')}
<p class="crs-form__wide crs-row"><button type="submit" class="crs-btn crs-btn--solid">${B('Show my route', 'මගේ මාර්ගය පෙන්වන්න')}</button>
<span class="crs-term" style="margin:0">${B('The dataset does not verify the language of Cisco\u2019s own materials, so that answer changes the guidance, never the filter.', 'Cisco හිම අන්තර්ගතයේ භාෂාව දත්ත වලින් තහවුරු වී නැති බැවින්, එම පිළිතුරෙන් වෙනස් වන්නේ මග පෙන්වීම පමණි, පෙරහන නොවේ.')}</span></p>
</form>
<p class="crs-sr" role="status" data-courses-live></p>
<div id="findResult" aria-live="polite"></div>`;
  add('courses/find/index.html', page({ path: 'courses/find/', title: 'Course Finder',
    desc: 'A deterministic, explainable course finder over the verified catalogue: your level, time, budget and goal in, a starting course and a route with reasons out. No AI service and no job promises.',
    scripts: ['courses-core.js', 'find.js'], ld: [breadcrumbLd([['Home', ''], ['Courses', 'courses/'], ['Course Finder', 'courses/find/']])], body, small: true }));
  list('courses/find/');
}
{
  const body = `
${crumbs('../../', [['../../', 'home'], ['../', B('courses', 'පාඨමාලා')], [null, B('Compare', 'සසඳන්න')]])}
<section class="crs-hero crs-hero--small" style="padding-top:22px">
  <p class="crs-term" aria-hidden="true"><b>$</b> diff <span class="flag">--courses 3</span></p>
  <h1>${B('Three courses, <span class="h1-accent">side by side.</span>', 'පාඨමාලා තුනක්, <span class="h1-accent">එක ළඟින්.</span>')}</h1>
  <p class="crs-lede">${B('The unconfirmed cells stay unconfirmed here too. A comparison that quietly turns a missing duration into a short one is how a student picks the wrong course with complete confidence.',
    'තහවුරු නොවූ කොටු මෙහි ද තහවුරු නොවූ ලෙසම තිබේ. නැති කාලයක් නිහඬව කෙටි කාලයක් බවට පත් කරන සැසඳීමක් නිසා ශිෂ්‍යයෙකු සම්පූර්ණ විශ්වාසයෙන් වැරදි පාඨමාලාව තෝරාගනී.')}</p>
</section>
${noscriptCats('../')}
<div class="crs-picker" id="comparePicker"></div>
<p class="crs-row" style="margin-top:14px"><button type="button" class="crs-btn" id="compareClear">${B('Clear comparison', 'සැසඳීම හිස් කරන්න')}</button><button type="button" class="crs-btn" id="compareCopy">${B('Copy shareable link', 'බෙදාගත හැකි සබැඳිය පිටපත් කරන්න')}</button><span class="crs-status" role="status" data-courses-live></span></p>
<div id="compareResult"></div>`;
  add('courses/compare/index.html', page({ path: 'courses/compare/', title: 'Compare courses',
    desc: 'Compare up to three verified Cisco Networking Academy courses on cost, hours, prerequisites, badges and certifications, with unconfirmed facts left unconfirmed.',
    robots: 'noindex, follow', scripts: ['courses-core.js', 'compare.js'],
    ld: [breadcrumbLd([['Home', ''], ['Courses', 'courses/'], ['Compare', 'courses/compare/']])], body, small: true }));
  list('courses/compare/', false);
}
{
  const body = `
${crumbs('../../', [['../../', 'home'], ['../', B('courses', 'පාඨමාලා')], [null, B('My roadmap', 'මගේ roadmap එක')]])}
<section class="crs-hero crs-hero--small" style="padding-top:22px">
  <p class="crs-term" aria-hidden="true"><b>$</b> cat <span class="flag">~/.roadmap</span></p>
  <h1>${B('Your roadmap, <span class="h1-accent">on your device.</span>', 'ඔබේ roadmap එක, <span class="h1-accent">ඔබේ උපාංගයේ.</span>')}</h1>
  <p class="crs-lede">${B('Bookmarked, planned, in progress, completed — self-reported, stored only in this browser, and never synced with Cisco. No registration, because a list of courses you mean to take is nobody else\u2019s business.',
    'සලකුණු කර ඇත, සැලසුම් කර ඇත, කරමින් සිටී, අවසන් කර ඇත — ඔබම සටහන් කරන ඒවාය. ඒවා ගබඩා වන්නේ මෙම browser එකේ පමණක් වන අතර Cisco සමඟ කිසිවිටෙක සමමුහුර්ත නොවේ. ලියාපදිංචියක් නැත. ඔබ කිරීමට බලාපොරොත්තු වන පාඨමාලා ලැයිස්තුවක් වෙනත් කාගේවත් වැඩක් නොවේ.')}</p>
</section>
${noscriptCats('../')}
<div id="roadmapResult"></div>
<p class="crs-sr" role="status" data-courses-live></p>`;
  add('courses/roadmap/index.html', page({ path: 'courses/roadmap/', title: 'My roadmap',
    desc: 'A personal, self-reported course roadmap stored only in your browser, with remaining known hours, export and a shareable link. No registration and no syncing with Cisco.',
    robots: 'noindex, follow', scripts: ['courses-core.js', 'roadmap.js'],
    ld: [breadcrumbLd([['Home', ''], ['Courses', 'courses/'], ['My roadmap', 'courses/roadmap/']])], body, small: true }));
  list('courses/roadmap/', false);
}

/* ---------------- write, or check ---------------- */
const manifest = {
  generatedBy: 'scripts/generate-courses.mjs',
  dataAsOf: ASOF,
  derivedCounts: { availableCourses: available.length, betaCourses: beta.length, pathways: pathways.length, categories: C.categories.length, pages: pages.size },
  instructorOfferings: { published: IO.published, offerings: IO.offerings.length },
  sitemapEntries: sitemap.filter(s => s.index),
  noindex: sitemap.filter(s => !s.index).map(s => s.path),
  integrationStillNeeded: [
    'sitemap.xml: add sitemapEntries above (lastmod comes from the data, not from the run date)',
    'sw.js: bump VERSION with index.html siteUpdated, precache /courses/, /courses/find/, /courses/compare/, /courses/roadmap/, courses.css, the courses scripts and courses/data/*.json, and add one narrow runtime rule for /courses/ pathnames ending in / or .html',
    'navigation and the 15 footer site-map copies: courses pages already carry the links, the other copies do not',
    'tools/validate.mjs, tools/validate-structured.mjs, scripts/perf-budget.mjs, platform-data.js, 404.js, terminal commands, docs/ci workflows',
  ],
};
pages.set('courses/generated-manifest.json', JSON.stringify(manifest, null, 2) + '\n');

const check = process.argv.includes('--check');
let drift = 0;
for (const [path, content] of pages) {
  const out = join(root, path);
  if (check) {
    if (!existsSync(out) || readFileSync(out, 'utf8') !== content) { console.error(`drift: ${path}`); drift++; }
    continue;
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, content);
}
/* Stale generated directories are named, never silently eaten: a deleted URL
   needs a redirect decision from a human. */
for (const dir of ['course', 'category', 'pathway']) {
  const p = join(root, 'courses', dir);
  if (!existsSync(p)) continue;
  for (const name of readdirSync(p)) {
    if (!pages.has(`courses/${dir}/${name}/index.html`)) {
      console.error(`stale generated page (left in place, needs a redirect decision): courses/${dir}/${name}/`);
      if (check) drift++;
    }
  }
}
if (check && drift) { console.error(`\n${drift} generated file(s) differ from courses/data. Run: node scripts/generate-courses.mjs`); process.exit(1); }
console.log(check
  ? `Courses check passed: ${pages.size} generated files match the data (${available.length} available, ${beta.length} beta, ${pathways.length} pathways).`
  : `Generated ${pages.size} files under courses/ — ${available.length} available courses, ${beta.length} beta, ${pathways.length} pathways, ${C.categories.length} categories, plus find/compare/roadmap. Nothing outside courses/ was touched.`);
