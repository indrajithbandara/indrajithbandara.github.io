#!/usr/bin/env node
// Validate the Learning Navigator data in courses/data/.
//
// Zero dependencies (Node 18+). Run from anywhere:
//   node scripts/validate-courses.mjs [--root <dir>] [--today YYYY-MM-DD] [--json]
//
// This is a fail-closed check on claims, not just on shape. The data makes
// promises to students — this course is free, that one is only beta, this
// prerequisite is Cisco's rule rather than our advice — and most of what
// follows exists to stop a later edit from quietly breaking one of them.
//
// Four rules are worth knowing before you change anything here:
//
//   1. No counts are stored in the data. Every number below is derived from
//      the records, and the validator fails if a stats block appears, because
//      a stored total is a total that will one day be wrong on a live page.
//   2. Legacy and unverified courses don't live in courses.json at all. They
//      sit in the research reports, outside the site, so no interface can
//      forget a status flag and offer a course Cisco may no longer run.
//   3. Beta records stay, flagged, so the guide can explain a gap honestly.
//      They must never count as available or appear as an ordinary step.
//   4. Verification goes stale on purpose. Records warn after 90 days and
//      fail after 180, because a catalogue checked once and then trusted for
//      a year is how retired courses end up recommended to students.

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const root = flag('--root') ? resolve(flag('--root')) : resolve(dirname(fileURLToPath(import.meta.url)), '..');
const today = flag('--today') || new Date().toISOString().slice(0, 10);
const asJson = args.includes('--json');

const WARN_AFTER_DAYS = 90;
const FAIL_AFTER_DAYS = 180;
// Slugs the section itself needs. Course pages sit directly under /courses/,
// so a course called "find" would collide with the finder.
const RESERVED = new Set(['find', 'compare', 'categories', 'category', 'index', 'courses', 'data',
  'pathways', 'pathway', 'careers', 'certifications', 'sources', 'assets', 'api']);
const ALLOWED_HOSTS = new Set(['www.netacad.com', 'netacad.com', 'netacad.nl']);
const EDGE_TYPES = new Set(['official-prerequisite', 'recommended-prerequisite', 'recommended-next',
  'optional-supporting', 'cross-pathway', 'certification-alignment', 'career-alignment']);
const COURSE_REL_TYPES = new Set(['official-prerequisite', 'recommended-prerequisite', 'recommended-next', 'optional-supporting']);
const AVAILABILITY = new Set(['generally-available', 'beta-restricted']);
const PATHWAY_STATUS = new Set(['available', 'thin', 'no-generally-available-course', 'too-thin-for-a-pathway']);
const CERT_KINDS = new Set(['certification', 'exam', 'certificate', 'language-benchmark', 'pathway-exam']);
const DELIVERY = new Set(['self-paced', 'instructor-led']);
const SINHALA = /[඀-෿]/;

const errors = [], warnings = [];
const err = m => errors.push(m);
const warn = m => warnings.push(m);
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const slugOk = s => typeof s === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
// "C++" has to survive normalisation, or C++ Essentials reads as a duplicate
// of C Essentials and a real duplicate check becomes noise nobody trusts.
const titleKey = s => String(s).toLowerCase().replace(/^\[beta\]\s*/, '').replace(/\+\+/g, ' plusplus ')
  .replace(/[^a-z0-9]+/g, ' ').trim();

function load(name) {
  const p = join(root, 'courses/data', name);
  if (!existsSync(p)) { err(`missing courses/data/${name}`); return null; }
  try { return JSON.parse(readFileSync(p, 'utf8')); }
  catch (e) { err(`courses/data/${name} does not parse: ${e.message}`); return null; }
}
const coursesDoc = load('courses.json'), pathwaysDoc = load('pathways.json'),
  certsDoc = load('certifications.json'), careersDoc = load('careers.json'),
  sourcesDoc = load('sources.json'), offeringsDoc = load('instructor-offerings.json');
if (errors.length) { console.error('Course data validation FAILED:\n- ' + errors.join('\n- ')); process.exit(1); }
if (!isDate(today)) { console.error(`--today must be YYYY-MM-DD, got ${today}`); process.exit(1); }

const courses = coursesDoc.courses || [], pathways = pathwaysDoc.pathways || [],
  certifications = certsDoc.certifications || [], careers = careersDoc.careers || [],
  sources = sourcesDoc.sources || [], offerings = offeringsDoc.offerings || [];

// ------------------------------------------------------------- translations
// Any {en, si} object anywhere must carry both. Prose gets the stricter test:
// the Sinhala side must actually contain Sinhala, which catches the classic
// accident of pasting the English in twice. Short labels are exempt, because
// "Linux" and "CCNA" are correct Sinhala-side text.
function walkBilingual(value, path) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) return value.forEach((v, i) => walkBilingual(v, `${path}[${i}]`));
  const keys = Object.keys(value);
  if (keys.includes('en') || keys.includes('si')) {
    for (const lang of ['en', 'si'])
      if (typeof value[lang] !== 'string' || !value[lang].trim()) err(`${path}: missing ${lang} translation`);
    return;
  }
  // A JSON Schema describing {en, si} is not itself a translation.
  for (const [k, v] of Object.entries(value)) if (k !== 'offeringSchema') walkBilingual(v, `${path}.${k}`);
}
function prose(value, path) {
  if (value === null || value === undefined) return;
  if (typeof value?.en !== 'string' || !value.en.trim()) return err(`${path}: missing English prose`);
  if (typeof value?.si !== 'string' || !SINHALA.test(value.si))
    err(`${path}: Sinhala prose is missing or contains no Sinhala script`);
  if (value.en.trim() === value.si.trim()) err(`${path}: English and Sinhala are identical`);
}
for (const [name, doc] of [['courses', coursesDoc], ['pathways', pathwaysDoc], ['certifications', certsDoc],
  ['careers', careersDoc], ['instructor-offerings', offeringsDoc]]) {
  walkBilingual(doc, name);
  if (doc.schemaVersion !== 1) err(`${name}.json: schemaVersion must be 1`);
  if (!isDate(doc.dataAsOf)) err(`${name}.json: dataAsOf is not a date`);
  prose(doc.disclaimer, `${name}.disclaimer`);
  // Rule 1. A stored total is a future lie; the interface derives its numbers.
  for (const k of ['stats', 'counts', 'totals', 'courseCount', 'totalCourses', 'summary'])
    if (k in doc) err(`${name}.json: "${k}" stores derived numbers. Derive them where they are shown instead.`);
}

// ------------------------------------------------------------------ sources
const sourceById = new Map(), sourceUrls = new Set();
for (const s of sources) {
  if (sourceById.has(s.id)) err(`duplicate source id ${s.id}`);
  sourceById.set(s.id, s);
  if (sourceUrls.has(s.url)) err(`duplicate source URL ${s.url} (deduplicate by URL)`);
  sourceUrls.add(s.url);
  let u = null;
  try { u = new URL(s.url); } catch { err(`source ${s.id}: URL does not parse`); }
  if (u) {
    if (u.protocol !== 'https:') err(`source ${s.id}: URL is not https`);
    if (!ALLOWED_HOSTS.has(u.hostname)) err(`source ${s.id}: host ${u.hostname} is not allowlisted`);
    if (u.searchParams.has('instance_id'))
      err(`source ${s.id}: an academy instance_id is not the canonical public course`);
  }
  if (!s.title?.trim()) err(`source ${s.id}: missing title`);
  if (!isDate(s.accessed)) err(`source ${s.id}: accessed is not a date`);
}

// ------------------------------------------------------------------ courses
const courseById = new Map(), slugs = new Set(), titles = new Map();
const categoryIds = new Set((coursesDoc.categories || []).map(c => c.id));
const costLabels = coursesDoc.costLabels || {};
for (const [status, entry] of Object.entries(costLabels)) {
  if (!entry.label?.en || !entry.label?.si) err(`costLabels.${status}: missing a label`);
  prose(entry.explanation, `costLabels.${status}.explanation`);
}
if (costLabels['academy-based'] && /\bpaid\b/i.test(costLabels['academy-based'].label.en))
  err('costLabels.academy-based must not say "paid": Cisco does not publish the fee and academies differ');

for (const c of courses) {
  const at = `course ${c.id || '(no id)'}`;
  if (!slugOk(c.id)) err(`${at}: id is not a slug`);
  if (courseById.has(c.id)) err(`duplicate course id ${c.id}`);
  courseById.set(c.id, c);
  if (!slugOk(c.slug)) err(`${at}: slug "${c.slug}" is not a slug`);
  if (slugs.has(c.slug)) err(`duplicate course slug ${c.slug}`);
  slugs.add(c.slug);
  if (RESERVED.has(c.slug)) err(`${at}: slug "${c.slug}" is reserved by the section itself`);
  const tk = titleKey(c.officialTitle);
  if (titles.has(tk)) err(`${at}: official title duplicates ${titles.get(tk)} ("${c.officialTitle}")`);
  titles.set(tk, c.id);
  if (!c.officialTitle?.trim() || !c.provider?.trim()) err(`${at}: missing title or provider`);
  prose(c.description, `${at}.description`);

  if (!Array.isArray(c.categories) || !c.categories.length) err(`${at}: no categories`);
  if (new Set(c.categories).size !== (c.categories || []).length) err(`${at}: duplicate category`);
  for (const x of c.categories || []) if (!categoryIds.has(x)) err(`${at}: unknown category ${x}`);
  if (c.level !== null && !(c.level in (coursesDoc.levels || {}))) err(`${at}: unknown level ${c.level}`);
  if (c.durationHours !== null && !(typeof c.durationHours === 'number' && c.durationHours > 0))
    err(`${at}: durationHours must be a positive number or null, never a guess dressed as 0`);
  for (const d of c.deliveryModes || []) if (!DELIVERY.has(d)) err(`${at}: unknown delivery mode ${d}`);
  for (const k of ['digitalBadgeAvailable', 'completionCertificateAvailable', 'examFeeSeparate'])
    if (c[k] !== null && typeof c[k] !== 'boolean') err(`${at}: ${k} must be true, false or null`);

  // Cost. The label comes from one shared table, so consistency here means the
  // record can't contradict its own status with a stray price.
  if (!(c.costStatus in costLabels)) err(`${at}: costStatus "${c.costStatus}" has no shared label`);
  if (c.costStatus === 'paid') {
    if (!c.verifiedPrice || typeof c.verifiedPrice.amount !== 'number' || !/^[A-Z]{3}$/.test(c.verifiedPrice.currency || ''))
      err(`${at}: labelled paid without a verified price and currency`);
    else prose(c.verifiedPrice.basis, `${at}.verifiedPrice.basis`);
  } else if (c.verifiedPrice !== null) {
    err(`${at}: carries a price but its costStatus is "${c.costStatus}". Only a verified paid course may state one.`);
  }
  if ((c.certificationAlignments || []).length && c.examFeeSeparate !== true)
    err(`${at}: prepares for a credential but does not say the exam fee is separate`);

  // Availability and retired visibility.
  const a = c.availability || {};
  if (!AVAILABILITY.has(a.status))
    err(`${at}: availability "${a.status}" may not ship. Legacy and unverified courses belong in the research reports, outside the site.`);
  if (a.generallyAvailable !== (a.status === 'generally-available'))
    err(`${at}: generallyAvailable disagrees with status "${a.status}"`);
  if (a.status === 'beta-restricted') {
    if (!a.note) err(`${at}: beta course without a visitor-facing note`);
    else prose(a.note, `${at}.availability.note`);
    if (!(c.flags || []).includes('beta')) err(`${at}: beta course without the beta flag`);
    if (c.costStatus === 'free') err(`${at}: beta course labelled free; nobody verified that`);
  }
  if (a.note) prose(a.note, `${at}.availability.note`);

  let u = null;
  try { u = new URL(c.officialUrl); } catch { err(`${at}: officialUrl does not parse`); }
  if (u) {
    if (u.protocol !== 'https:') err(`${at}: officialUrl is not https`);
    if (!ALLOWED_HOSTS.has(u.hostname)) err(`${at}: officialUrl host ${u.hostname} is not allowlisted`);
    if (u.searchParams.has('instance_id')) err(`${at}: officialUrl carries an academy instance_id`);
    const kind = u.pathname.startsWith('/catalogs/') ? 'catalog' : u.pathname.startsWith('/career-paths/')
      ? 'career-path-page' : u.pathname.startsWith('/trainings/') ? 'training-page' : 'course-page';
    if (c.officialUrlKind !== kind) err(`${at}: officialUrlKind "${c.officialUrlKind}" should be "${kind}"`);
    if (!sourceUrls.has(c.officialUrl)) err(`${at}: officialUrl is not among the recorded sources`);
  }
  if (!Array.isArray(c.sourceIds) || !c.sourceIds.length) err(`${at}: no sources`);
  if (new Set(c.sourceIds).size !== (c.sourceIds || []).length) err(`${at}: duplicate source reference`);
  for (const id of c.sourceIds || []) if (!sourceById.has(id)) err(`${at}: source "${id}" does not exist`);

  if (!isDate(c.lastVerified)) err(`${at}: lastVerified is not a date`);
  else {
    const age = daysBetween(c.lastVerified, today);
    if (age < 0) err(`${at}: lastVerified ${c.lastVerified} is in the future`);
    else if (age > FAIL_AFTER_DAYS) err(`${at}: verification is ${age} days old (limit ${FAIL_AFTER_DAYS}). Re-check the official page.`);
    else if (age > WARN_AFTER_DAYS) warn(`${at}: verification is ${age} days old`);
  }
}

// Relationships need the whole catalogue in hand, so they get their own pass.
for (const c of courses) {
  const seen = new Set();
  for (const r of c.relationships || []) {
    const at = `course ${c.id} relationship ${r.type} -> ${r.courseId || '(knowledge)'}`;
    if (!COURSE_REL_TYPES.has(r.type)) err(`${at}: unknown type`);
    const key = `${r.type}|${r.courseId}|${r.note?.en || ''}`;
    if (seen.has(key)) err(`${at}: duplicate`);
    seen.add(key);
    if (r.courseId === null) {
      if (!r.note) err(`${at}: a knowledge prerequisite needs a bilingual note`);
      else prose(r.note, `${at}.note`);
      continue;
    }
    const target = courseById.get(r.courseId);
    if (!target) { err(`${at}: course does not exist`); continue; }
    if (r.courseId === c.id) err(`${at}: a course cannot relate to itself`);
    if (c.availability.generallyAvailable && !target.availability.generallyAvailable)
      err(`${at}: an available course points learners at a beta course`);
    if (r.note) prose(r.note, `${at}.note`);
  }
  // The same course can't be both Cisco's rule and our suggestion.
  const official = new Set((c.relationships || []).filter(r => r.type === 'official-prerequisite' && r.courseId).map(r => r.courseId));
  for (const r of c.relationships || [])
    if (r.type === 'recommended-prerequisite' && official.has(r.courseId))
      err(`course ${c.id}: ${r.courseId} is listed as both an official and a recommended prerequisite`);
}

// Circular mandatory prerequisites. Only official prerequisites can trap a
// learner, so recommendations are deliberately not part of this graph —
// mutually helpful courses are normal, a mandatory loop is not.
{
  const graph = new Map(courses.map(c => [c.id, (c.relationships || [])
    .filter(r => r.type === 'official-prerequisite' && r.courseId).map(r => r.courseId)]));
  const state = new Map(), stack = [];
  const visit = id => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'open') return err(`circular official prerequisites: ${[...stack.slice(stack.indexOf(id)), id].join(' -> ')}`);
    state.set(id, 'open'); stack.push(id);
    for (const next of graph.get(id) || []) if (graph.has(next)) visit(next);
    stack.pop(); state.set(id, 'done');
  };
  for (const id of graph.keys()) visit(id);
}

// Content overlap groups: the routes a learner must choose between.
const overlapGroups = new Map();
for (const g of coursesDoc.contentOverlapGroups || []) {
  if (overlapGroups.has(g.id)) err(`duplicate overlap group ${g.id}`);
  overlapGroups.set(g.id, g);
  prose(g.explanation, `overlap ${g.id}.explanation`);
  const inGroup = [];
  for (const r of g.routes || []) for (const id of r.courseIds) {
    inGroup.push(id);
    const c = courseById.get(id);
    if (!c) err(`overlap ${g.id}: course ${id} does not exist`);
    else if (c.contentOverlap?.groupId !== g.id || c.contentOverlap?.routeId !== r.id)
      err(`overlap ${g.id}: ${id} does not point back at route ${r.id}`);
  }
  if (new Set(inGroup).size !== inGroup.length) err(`overlap ${g.id}: a course sits in two routes`);
  if ((g.routes || []).length < 2) err(`overlap ${g.id}: a choice needs at least two routes`);
}
for (const c of courses) if (c.contentOverlap && !overlapGroups.has(c.contentOverlap.groupId))
  err(`course ${c.id}: overlap group ${c.contentOverlap.groupId} does not exist`);

// ---------------------------------------------------- certifications, careers
const certById = new Map(), careerById = new Map();
for (const x of certifications) {
  if (certById.has(x.id)) err(`duplicate certification id ${x.id}`);
  if (!slugOk(x.id)) err(`certification ${x.id}: id is not a slug`);
  certById.set(x.id, x);
  if (!CERT_KINDS.has(x.kind)) err(`certification ${x.id}: unknown kind ${x.kind}`);
  if (courseById.has(x.id)) err(`certification ${x.id}: shares an id with a course, which invites counting it as one`);
  prose(x.summary, `certification ${x.id}.summary`);
  if (x.fee !== null && x.fee !== undefined)
    err(`certification ${x.id}: carries an exam fee. None was verified from an official page.`);
  if (x.officialUrl) {
    try { const u = new URL(x.officialUrl); if (u.protocol !== 'https:') err(`certification ${x.id}: URL is not https`); }
    catch { err(`certification ${x.id}: URL does not parse`); }
  }
  for (const id of x.preparingCourseIds || []) if (!courseById.has(id)) err(`certification ${x.id}: preparing course ${id} does not exist`);
}
for (const x of careers) {
  if (careerById.has(x.id)) err(`duplicate career id ${x.id}`);
  careerById.set(x.id, x);
  prose(x.description, `career ${x.id}.description`);
  prose(x.readinessNote, `career ${x.id}.readinessNote`);
  for (const id of x.courseIds || []) if (!courseById.has(id)) err(`career ${x.id}: course ${id} does not exist`);
}
for (const c of courses) {
  const seenCerts = new Set();
  for (const a of c.certificationAlignments || []) {
    if (!certById.has(a.certificationId)) err(`course ${c.id}: certification ${a.certificationId} does not exist`);
    if (seenCerts.has(a.certificationId)) err(`course ${c.id}: duplicate certification alignment ${a.certificationId}`);
    seenCerts.add(a.certificationId);
    if (a.scopeNote) prose(a.scopeNote, `course ${c.id} alignment ${a.certificationId}.scopeNote`);
    if (certById.get(a.certificationId) && !certById.get(a.certificationId).preparingCourseIds.includes(c.id))
      err(`course ${c.id}: ${a.certificationId} does not list it back as a preparing course`);
  }
  if (new Set(c.careerIds).size !== (c.careerIds || []).length) err(`course ${c.id}: duplicate career`);
  for (const id of c.careerIds || []) {
    if (!careerById.has(id)) err(`course ${c.id}: career ${id} does not exist`);
    else if (!careerById.get(id).courseIds.includes(c.id)) err(`course ${c.id}: career ${id} does not list it back`);
  }
}

// ----------------------------------------------------------------- pathways
const pathwaySlugs = new Set(), coursesInPathways = new Set();
for (const p of pathways) {
  const at = `pathway ${p.id}`;
  if (!slugOk(p.slug) || RESERVED.has(p.slug)) err(`${at}: slug "${p.slug}" is unusable`);
  if (pathwaySlugs.has(p.slug)) err(`duplicate pathway slug ${p.slug}`);
  pathwaySlugs.add(p.slug);
  if (!PATHWAY_STATUS.has(p.status)) err(`${at}: unknown status ${p.status}`);
  prose(p.intro, `${at}.intro`);
  for (const [i, w] of (p.warnings || []).entries()) prose(w, `${at}.warnings[${i}]`);
  if (p.status !== 'available' && !(p.warnings || []).length)
    err(`${at}: a thin or empty pathway must explain itself in warnings`);
  for (const q of p.routeChoices || []) {
    if (q.overlapGroupId && !overlapGroups.has(q.overlapGroupId)) err(`${at}: route choice ${q.id} points at a missing overlap group`);
    if (!q.overlapGroupId) prose(q.explanation, `${at} route choice ${q.id}.explanation`);
  }
  const stageIds = new Set((p.stages || []).map(s => s.id));
  if (stageIds.size !== (p.stages || []).length) err(`${at}: duplicate stage id`);
  const nodes = new Map();
  for (const [i, n] of (p.nodes || []).entries()) {
    if (nodes.has(n.id)) err(`${at}: duplicate node ${n.id}`);
    nodes.set(n.id, n);
    if (n.order !== i + 1) err(`${at}: node ${n.id} order is ${n.order}, expected ${i + 1} (ordered nodes stay sequential)`);
    if (!stageIds.has(n.stage)) err(`${at}: node ${n.id} sits in unknown stage ${n.stage}`);
    if (n.note) prose(n.note, `${at} node ${n.id}.note`);
    if (n.kind === 'course') {
      const c = courseById.get(n.refId);
      if (!c) err(`${at}: course node ${n.refId} does not exist`);
      else {
        coursesInPathways.add(n.refId);
        // A beta course may appear only where the page is about the gap, and
        // only wearing its flag. Anywhere else it reads as a step you can take.
        if (!c.availability.generallyAvailable && (n.route !== 'beta' || !n.note))
          err(`${at}: beta course ${n.refId} appears as an ordinary step`);
      }
    } else if (n.kind === 'certification') {
      if (!certById.has(n.refId)) err(`${at}: certification node ${n.refId} does not exist`);
    } else if (n.kind === 'career') {
      if (!careerById.has(n.refId)) err(`${at}: career node ${n.refId} does not exist`);
    } else if (n.kind === 'choice') {
      if (n.refId !== null || !n.label?.en || !n.label?.si) err(`${at}: choice node ${n.id} needs a bilingual label and no refId`);
    } else err(`${at}: node ${n.id} has unknown kind ${n.kind}`);
  }
  const seenEdges = new Set();
  for (const e of p.edges || []) {
    if (!EDGE_TYPES.has(e.type)) err(`${at}: edge ${e.from} -> ${e.to} has unknown type ${e.type}`);
    if (!nodes.has(e.from)) err(`${at}: edge starts at missing node ${e.from}`);
    if (!nodes.has(e.to)) err(`${at}: edge ends at missing node ${e.to}`);
    if (e.from === e.to) err(`${at}: node ${e.from} points at itself`);
    const key = `${e.from}|${e.to}|${e.type}`;
    if (seenEdges.has(key)) err(`${at}: duplicate edge ${key}`);
    seenEdges.add(key);
    if (e.note) prose(e.note, `${at} edge ${e.from} -> ${e.to}.note`);
    const from = nodes.get(e.from), to = nodes.get(e.to);
    if (!from || !to) continue;
    if (e.type === 'certification-alignment' && to.kind !== 'certification')
      err(`${at}: certification-alignment must end at a certification, not ${to.kind} ${to.id}`);
    if (e.type === 'career-alignment' && to.kind !== 'career')
      err(`${at}: career-alignment must end at a career, not ${to.kind} ${to.id}`);
    if (e.type === 'official-prerequisite') {
      if (from.kind !== 'course' || to.kind !== 'course') err(`${at}: an official prerequisite runs between courses`);
      else {
        // The pathway may not invent a gate the course data doesn't record.
        const recorded = (courseById.get(to.refId)?.relationships || [])
          .some(r => r.type === 'official-prerequisite' && (r.courseId === from.refId || r.courseId === null));
        if (!recorded) err(`${at}: ${from.id} -> ${to.id} claims an official prerequisite the course data doesn't record`);
      }
    }
  }
  // A mandatory loop inside one pathway, even if the catalogue as a whole is clean.
  const mandatory = new Map([...nodes.keys()].map(id => [id, []]));
  for (const e of p.edges || []) if (e.type === 'official-prerequisite' && mandatory.has(e.to)) mandatory.get(e.to).push(e.from);
  const state = new Map();
  const visit = id => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'open') return err(`${at}: circular official prerequisites at ${id}`);
    state.set(id, 'open');
    for (const n of mandatory.get(id) || []) visit(n);
    state.set(id, 'done');
  };
  for (const id of mandatory.keys()) visit(id);

  const touched = new Set((p.edges || []).flatMap(e => [e.from, e.to]));
  for (const n of p.nodes || []) if ((p.nodes || []).length > 1 && !touched.has(n.id))
    err(`${at}: node ${n.id} floats unconnected, which reads as a step to nowhere`);
  const careerNodes = (p.nodes || []).filter(n => n.kind === 'career').map(n => n.refId).sort();
  const destinations = (p.careerDestinations || []).map(d => d.careerId).sort();
  if (JSON.stringify(careerNodes) !== JSON.stringify(destinations))
    err(`${at}: career nodes and careerDestinations disagree`);
  for (const d of p.careerDestinations || []) {
    if (!careerById.has(d.careerId)) err(`${at}: destination ${d.careerId} does not exist`);
    if (!d.readiness) err(`${at}: destination ${d.careerId} has no readiness level`);
  }
  if (p.status === 'no-generally-available-course') {
    const dedicated = (p.nodes || []).filter(n => n.kind === 'course' && n.route !== 'supporting' && n.route !== 'beta');
    if (dedicated.length) err(`${at}: claims no generally available course but lists dedicated steps: ${dedicated.map(n => n.id).join(', ')}`);
  }
}
for (const c of courses)
  if (c.availability.generallyAvailable && !coursesInPathways.has(c.id))
    warn(`course ${c.id} is available but appears in no pathway`);

// -------------------------------------------------------- instructor offerings
// Empty is the correct state until Indrajith confirms a class himself. These
// checks exist so that filling it in later can't skip the confirmation.
{
  const policy = offeringsDoc.confirmationPolicy || {};
  prose(offeringsDoc.publicMessage, 'instructor-offerings.publicMessage');
  if (!offerings.length && offeringsDoc.published !== false)
    err('instructor-offerings: no offerings, so published must be false');
  if (!policy.rule || !Number.isInteger(policy.staleAfterDays))
    err('instructor-offerings: the confirmation policy must state its rule and staleAfterDays');
  const ids = new Set();
  for (const o of offerings) {
    const at = `offering ${o.id || '(no id)'}`;
    if (ids.has(o.id)) err(`duplicate offering id ${o.id}`);
    ids.add(o.id);
    const c = courseById.get(o.courseId);
    if (!c) err(`${at}: course ${o.courseId} does not exist`);
    else if (!c.availability.generallyAvailable) err(`${at}: ${o.courseId} is beta and cannot be offered`);
    if (!['draft', 'confirmed', 'published', 'closed'].includes(o.status)) err(`${at}: unknown status ${o.status}`);
    const statesFacts = o.fee || o.startDate || o.endDate || o.seats || o.enrolmentUrl || o.schedule;
    if ((o.status === 'published' || statesFacts) && (!o.confirmedBy?.trim() || !isDate(o.confirmedAt)))
      err(`${at}: states fees, dates or seats without a confirmation and its date. The contact page is not confirmation.`);
    if (isDate(o.confirmedAt)) {
      const age = daysBetween(o.confirmedAt, today);
      if (age < 0) err(`${at}: confirmedAt is in the future`);
      if (o.status === 'published' && age > policy.staleAfterDays)
        err(`${at}: confirmation is ${age} days old (limit ${policy.staleAfterDays}). Re-confirm it or unpublish it.`);
    }
    if (o.fee) {
      if (typeof o.fee.amount !== 'number' || o.fee.amount < 0 || !/^[A-Z]{3}$/.test(o.fee.currency || ''))
        err(`${at}: fee needs an amount and a currency`);
      if (typeof o.fee.includesExamFee !== 'boolean')
        err(`${at}: fee must say explicitly whether the exam fee is included`);
    }
    for (const k of ['startDate', 'endDate']) if (o[k] !== null && o[k] !== undefined && !isDate(o[k])) err(`${at}: ${k} is not a date`);
    if (isDate(o.startDate) && isDate(o.endDate) && o.endDate < o.startDate) err(`${at}: ends before it starts`);
    if (o.status === 'published' && isDate(o.startDate) && o.startDate < today)
      err(`${at}: published with a start date that has already passed`);
    if (o.enrolmentUrl) {
      try { if (new URL(o.enrolmentUrl).protocol !== 'https:') err(`${at}: enrolmentUrl is not https`); }
      catch { err(`${at}: enrolmentUrl does not parse`); }
    }
    if (o.schedule) prose(o.schedule, `${at}.schedule`);
    if (o.notes) prose(o.notes, `${at}.notes`);
  }
}

// --------------------------------------------------------------------- stats
// Derived here, and cross-checked against each other. If a future edit adds a
// course to one file and not another, these are the checks that notice.
const available = courses.filter(c => c.availability.generallyAvailable);
const beta = courses.filter(c => !c.availability.generallyAvailable);
const count = (list, key) => list.reduce((m, x) => (m[key(x)] = (m[key(x)] || 0) + 1, m), {});
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const stats = {
  courses: { published: courses.length, generallyAvailable: available.length, betaRestricted: beta.length },
  availableByPrimaryCategory: count(available, c => c.categories[0]),
  availableByCategoryTag: count(available.flatMap(c => c.categories.map(x => ({ x }))), o => o.x),
  availableByCost: count(available, c => c.costStatus),
  availableByLevel: count(available, c => c.level || 'not-confirmed'),
  unknown: {
    durationHours: available.filter(c => c.durationHours === null).length,
    digitalBadge: available.filter(c => c.digitalBadgeAvailable === null).length,
    completionCertificate: available.filter(c => c.completionCertificateAvailable === null).length,
    feeNotConfirmed: available.filter(c => c.costStatus === 'fee-not-confirmed').length,
    catalogUrlOnly: courses.filter(c => c.officialUrlKind === 'catalog').length,
  },
  credentials: { total: certifications.length, byKind: count(certifications, x => x.kind), countedAsCourses: 0 },
  careers: careers.length,
  sources: sources.length,
  pathways: Object.fromEntries(pathways.map(p => [p.id, {
    status: p.status, nodes: p.nodes.length, edges: p.edges.length,
    courses: p.nodes.filter(n => n.kind === 'course').length,
    destinations: p.careerDestinations.length,
  }])),
  offerings: { published: offeringsDoc.published, count: offerings.length },
  // Unique content is smaller than the course count, because the Essentials
  // routes repeat the split paths. Reporting both is the honest version.
  overlap: Object.fromEntries([...overlapGroups.values()].map(g => [g.id,
    Object.fromEntries(g.routes.map(r => [r.id, r.courseIds.length]))])),
};
if (sum(stats.availableByPrimaryCategory) !== available.length) err('stats: primary categories do not sum to the available courses');
if (sum(stats.availableByCost) !== available.length) err('stats: cost statuses do not sum to the available courses');
if (sum(stats.availableByLevel) !== available.length) err('stats: levels do not sum to the available courses');
if (available.length + beta.length !== courses.length) err('stats: availability does not sum to the published courses');
for (const id of categoryIds) if (!(id in stats.availableByPrimaryCategory)) stats.availableByPrimaryCategory[id] = 0;
for (const s of sources)
  if (!courses.some(c => c.sourceIds.includes(s.id))) warn(`source ${s.id} is not cited by any course`);

if (asJson) console.log(JSON.stringify({ ok: !errors.length, today, stats, errors, warnings }, null, 2));
else {
  const line = (label, value) => console.log(`  ${label.padEnd(28)} ${value}`);
  console.log(`Learning Navigator data — verified ${coursesDoc.dataAsOf}, checked ${today}`);
  line('generally available', `${available.length} courses`);
  line('beta / restricted', `${beta.length} (${beta.map(c => c.id).join(', ')})`);
  line('legacy in site data', '0 by design — see the research reports');
  line('by cost', Object.entries(stats.availableByCost).map(([k, v]) => `${k} ${v}`).join(', '));
  line('by primary category', Object.entries(stats.availableByPrimaryCategory).map(([k, v]) => `${k} ${v}`).join(', '));
  line('by level', Object.entries(stats.availableByLevel).map(([k, v]) => `${k} ${v}`).join(', '));
  line('not confirmed', Object.entries(stats.unknown).map(([k, v]) => `${k} ${v}`).join(', '));
  line('credentials', `${certifications.length} (${Object.entries(stats.credentials.byKind).map(([k, v]) => `${k} ${v}`).join(', ')}), none counted as a course`);
  line('careers / sources', `${careers.length} / ${sources.length}`);
  line('pathways', pathways.map(p => `${p.id} ${p.status}`).join('\n' + ' '.repeat(30)));
  line('instructor offerings', offerings.length ? `${offerings.length}` : 'empty and unpublished, awaiting confirmation');
  for (const w of warnings) console.log(`  warning: ${w}`);
}
if (errors.length) {
  console.error(`\nCourse data validation FAILED (${errors.length}):\n- ` + errors.join('\n- '));
  process.exit(1);
}
if (!asJson) console.log(`\nCourse data validation passed: ${courses.length} records, ${pathways.length} pathways, ${sources.length} sources, ${warnings.length} warnings.`);
